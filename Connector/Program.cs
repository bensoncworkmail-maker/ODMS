using System.Net;
using System.Reflection;
using Microsoft.AspNetCore.Authentication;
using Microsoft.AspNetCore.Authentication.JwtBearer;
using System.Security.Cryptography;
using System.Text;
using System.Text.Json;
using System.Text.Json.Serialization;
using Microsoft.AspNetCore.Server.Kestrel.Core;
using Oracle.ManagedDataAccess.Client;

// Phase 6A: fixed loopback, no arbitrary SQL; direct execution remains blocked pending independent acceptance.
var productVersion = Assembly.GetExecutingAssembly()
    .GetCustomAttribute<AssemblyInformationalVersionAttribute>()!.InformationalVersion.Split('+')[0];
const int port = 18765;
const string origin = "http://127.0.0.1:18765";
var json = new JsonSerializerOptions(JsonSerializerDefaults.Web) { UnmappedMemberHandling = JsonUnmappedMemberHandling.Disallow, AllowDuplicateProperties = false };
var validateOnly = args.Length == 1 && args[0] == "--validate-profiles";
if (args.Length != 0 && !validateOnly) { Console.Error.WriteLine("UNKNOWN_STARTUP_ARGUMENT"); Environment.ExitCode = 2; return; }
AppContext.SetSwitch("Microsoft.AspNetCore.Authentication.SuppressAutoDefaultScheme",true);
var builder = WebApplication.CreateBuilder(Array.Empty<string>());
builder.Logging.ClearProviders(); // Never write request payloads or Oracle exception messages to application logs.
builder.WebHost.ConfigureKestrel(o => {
    o.Listen(IPAddress.Loopback, port, x => x.Protocols = HttpProtocols.Http1);
    o.Limits.MaxRequestBodySize = 64 * 1024;
    o.Limits.MaxRequestHeadersTotalSize = 16 * 1024;
    o.Limits.MaxConcurrentConnections = 32;
    o.Limits.RequestHeadersTimeout = TimeSpan.FromSeconds(10);
    o.AddServerHeader = false;
});
var configPath = Path.Combine(builder.Environment.ContentRootPath, "profiles.json");
Profile[] profiles;
try {
    profiles = JsonSerializer.Deserialize<Profile[]>(File.ReadAllText(configPath), json) ?? throw new InvalidOperationException();
    Policy.Validate(profiles);
} catch (Exception ex) {
    var code = ex switch {
        PolicyException pe => pe.Code,
        JsonException => "PROFILE_JSON_INVALID_OR_UNSUPPORTED_FIELD",
        IOException => "PROFILE_FILE_UNREADABLE",
        UnauthorizedAccessException => "PROFILE_FILE_UNREADABLE",
        _ => "PROFILE_CONFIG_INVALID"
    };
    Console.Error.WriteLine($"{code}; profiles.json; no listener started. See README (v{productVersion}).");
    Environment.ExitCode = 2; return;
}
var active = profiles.Where(p => p.Enabled).ToDictionary(p => p.Id, StringComparer.Ordinal);
PilotConfig pilotConfig;
try { pilotConfig=ExecutionPilot.Load(Path.Combine(builder.Environment.ContentRootPath,"execution-policy.json"),json,active); }
catch(Exception ex){Console.Error.WriteLine($"{(ex is PolicyException pe?pe.Code:"PILOT_CONFIG_INVALID")}; execution-policy.json; no listener started.");Environment.ExitCode=2;return;}
CommitConfig commitConfig;
try { commitConfig=CommitPolicy.Load(Path.Combine(builder.Environment.ContentRootPath,"commit-policy.json"),json,pilotConfig); }
catch(Exception ex){Console.Error.WriteLine($"{(ex is PolicyException pe?pe.Code:"COMMIT_CONFIG_INVALID")}; commit-policy.json; no listener started.");Environment.ExitCode=2;return;}
GovernanceConfig governance;
try { governance=GovernancePolicy.Load(Path.Combine(builder.Environment.ContentRootPath,"governance-policy.json"),json,active); }
catch(Exception ex){Console.Error.WriteLine($"{(ex is PolicyException pe?pe.Code:"GOVERNANCE_CONFIG_INVALID")}; governance-policy.json; no listener started.");Environment.ExitCode=2;return;}
EnterpriseConfig enterprise;
try { enterprise=EnterprisePolicy.Load(Path.Combine(builder.Environment.ContentRootPath,"enterprise-policy.json"),json,active,governance); }
catch(Exception ex){Console.Error.WriteLine($"{(ex is PolicyException pe?pe.Code:"ENTERPRISE_CONFIG_INVALID")}; enterprise-policy.json; no listener started.");Environment.ExitCode=2;return;}
if (validateOnly) { Console.WriteLine($"PROFILE_VALIDATION_OK v{productVersion} (no database connection)");
    Console.WriteLine($"POLICY_CHECK_OK; enabledProfiles={active.Count}; enterpriseConfigured={enterprise.Enabled}; executionConfigured={pilotConfig.Enabled}; commitConfigured={commitConfig.Enabled}; governanceConfigured={governance.Enabled}; executionAvailable=false; commitAvailable=false; no database connection"); return; }
if(enterprise.Enabled)builder.Services.AddAuthentication().AddJwtBearer(EnterprisePolicy.Scheme,o=>EnterprisePolicy.Configure(o,enterprise));
var audit=new EnterpriseAudit(enterprise);
// Validate configured policies above, but do not activate them until the independent execution gate passes.
var pilot=new ExecutionPilot(new PilotConfig(),commitConfig,governance,enterprise,audit,Path.Combine(builder.Environment.ContentRootPath,"execution-journal"));

string html;
try {
    html = File.ReadAllText(Path.Combine(builder.Environment.ContentRootPath, "wwwroot", "index.html"));
    if (!html.Contains("connect-src 'none'", StringComparison.Ordinal)) throw new InvalidOperationException();
} catch { Console.Error.WriteLine("UI_ASSET_INVALID; no listener started."); Environment.ExitCode = 2; return; }
html = html.Replace("connect-src 'none'", "connect-src 'self'", StringComparison.Ordinal);
var token = Convert.ToHexString(RandomNumberGenerator.GetBytes(32));
var tokenBytes = Encoding.ASCII.GetBytes(token);
using var slot = new SemaphoreSlim(1, 1);
var app = builder.Build();
app.Use(async (ctx, next) => {
    ctx.Response.Headers["Cache-Control"] = "no-store";
    ctx.Response.Headers["Pragma"] = "no-cache";
    ctx.Response.Headers["Referrer-Policy"] = "no-referrer";
    ctx.Response.Headers["X-Content-Type-Options"] = "nosniff";
    ctx.Response.Headers["X-Frame-Options"] = "DENY";
    ctx.Response.Headers["Content-Security-Policy"] = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'self'; object-src 'none'; base-uri 'none'; form-action 'none'; frame-ancestors 'none'";
    if (ctx.Connection.RemoteIpAddress is not { } ip || !IPAddress.IsLoopback(ip) ||
        !string.Equals(ctx.Request.Host.Value, $"127.0.0.1:{port}", StringComparison.Ordinal)) { ctx.Response.StatusCode = 403; return; }
    if (ctx.Request.Path.StartsWithSegments("/api")) {
        var t = ctx.Request.Headers["X-ODMS-Token"];
        if (!HttpMethods.IsPost(ctx.Request.Method) || ctx.Request.Headers["Origin"].Count != 1 ||
            ctx.Request.Headers["Origin"].ToString() != origin || t.Count != 1 || t.ToString().Length != token.Length ||
            !CryptographicOperations.FixedTimeEquals(Encoding.ASCII.GetBytes(t.ToString()), tokenBytes) ||
            !ctx.Request.HasJsonContentType()) { ctx.Response.StatusCode = 403; return; }
        if (!slot.Wait(0)) { ctx.Response.StatusCode = 429; return; }
        try {
            if(enterprise.Enabled){
                if(ctx.Request.Headers.Authorization.Count!=1){ctx.Response.StatusCode=401;await ctx.Response.WriteAsJsonAsync(new {error="ENTERPRISE_TOKEN_REQUIRED"});return;}
                var auth=await ctx.AuthenticateAsync(EnterprisePolicy.Scheme);
                if(!auth.Succeeded||auth.Principal is null){ctx.Response.StatusCode=401;await ctx.Response.WriteAsJsonAsync(new {error="ENTERPRISE_TOKEN_INVALID"});return;}
                try{ctx.Items["ODMS_ACTOR"]=EnterprisePolicy.Resolve(enterprise,auth.Principal,auth.Properties?.ExpiresUtc);}
                catch(PolicyException pe){ctx.Response.StatusCode=403;await ctx.Response.WriteAsJsonAsync(new {error=pe.Code});return;}
            }
            await next(ctx);
        }
        catch (Exception ex) when (!ctx.Response.HasStarted) {
            var code = ex is OracleException oe ? $"ORA-{oe.Number:D5}" : ex is OperationCanceledException ? "TIMEOUT_OR_CANCELLED" : ex is PolicyException pe ? pe.Code : "REQUEST_FAILED";
            // A log is diagnostic only, not an authenticated corporate audit record.
            Console.WriteLine($"{DateTimeOffset.UtcNow:O} {ctx.Request.Path.Value switch { "/api/test" => "test", "/api/diagnostics" => "diagnostics", "/api/search" => "search", "/api/arguments" => "arguments", "/api/read" => "read", "/api/objects" => "objects", "/api/columns" => "columns", _ => "other" }} {code}");
            ctx.Response.StatusCode = ex is PolicyException ? 400 : 502;
            await ctx.Response.WriteAsJsonAsync(new { error = code });
        } finally { slot.Release(); }
        return;
    }
    await next(ctx);
});
app.MapGet("/", () => Results.Content(html, "text/html; charset=utf-8"));
EnterpriseActor? Actor(HttpContext ctx)=>ctx.Items["ODMS_ACTOR"] as EnterpriseActor;
app.MapPost("/api/profiles", (HttpContext ctx) => Results.Json(active.Values.Where(p=>!enterprise.Enabled||Actor(ctx)?.CanAccess(p.Id)==true).Select(p => new { p.Id, p.Label, p.Environment, p.Owners, p.Transport, p.MetadataScope, pilotRoutines=Actor(ctx)?.CanExecute==true?pilot.List(p):Array.Empty<object>(), views = p.Views.Select(v => new { v.Id, v.Label, v.Key, v.Columns }) })));
Profile Find(HttpContext ctx,string? id) => id != null && active.TryGetValue(id, out var p) && (!enterprise.Enabled||Actor(ctx)?.CanAccess(id)==true) ? p : throw new PolicyException("PROFILE_NOT_ALLOWED");
app.MapPost("/api/diagnostics", (Func<HttpContext, Task<IResult>>)(async ctx => {
    TestRequest request;
    try { request = await JsonSerializer.DeserializeAsync<TestRequest>(ctx.Request.Body, json, ctx.RequestAborted) ?? throw new JsonException(); }
    catch (JsonException) { throw new PolicyException("INVALID_REQUEST"); }
    var p = Find(ctx, request.ProfileId);
    using var deadline = CancellationTokenSource.CreateLinkedTokenSource(ctx.RequestAborted);
    deadline.CancelAfter(TimeSpan.FromSeconds(25));
    var result = await ConnectionDiagnostics.Run(p, deadline.Token);
    Console.WriteLine($"{DateTimeOffset.UtcNow:O} profile={p.Id} diagnostics={result.Outcome}");
    return Results.Json(result);
}));
async Task<IResult> Run<T>(HttpContext ctx, Func<T, Profile, OracleConnection, DbIdentity, CancellationToken, Task<object>> action) where T : RequestBase {
    T request;
    try { request = await JsonSerializer.DeserializeAsync<T>(ctx.Request.Body, json, ctx.RequestAborted) ?? throw new JsonException(); }
    catch (JsonException) { throw new PolicyException("INVALID_REQUEST"); }
    var p = Find(ctx,request.ProfileId);
    using var deadline = CancellationTokenSource.CreateLinkedTokenSource(ctx.RequestAborted);
    deadline.CancelAfter(TimeSpan.FromSeconds(25));
    var ct = deadline.Token;
    await using var db = await Db.Open(p, ct);
    var identity = await Db.Verify(db, p, ct);
    var result = await action(request, p, db, identity, ct);
    // No COMMIT; pooling disabled; dispose closes this read-only session.
    Console.WriteLine($"{DateTimeOffset.UtcNow:O} profile={p.Id} read-operation=OK");
    return Results.Json(result);
}
app.MapPost("/api/test", (Func<HttpContext, Task<IResult>>)(ctx => Run<TestRequest>(ctx, ReadOnlyOperations.Test)));
app.MapPost("/api/search", (Func<HttpContext, Task<IResult>>)(ctx => Run<SearchRequest>(ctx, ReadOnlyOperations.Search)));
app.MapPost("/api/arguments", (Func<HttpContext, Task<IResult>>)(ctx => Run<ArgumentsRequest>(ctx, ReadOnlyOperations.Arguments)));
app.MapPost("/api/read", (Func<HttpContext, Task<IResult>>)(ctx => Run<ReadRequest>(ctx, ReadOnlyOperations.Read)));
app.MapPost("/api/objects", (Func<HttpContext, Task<IResult>>)(ctx => Run<ObjectsRequest>(ctx, ReadOnlyOperations.Objects)));
app.MapPost("/api/columns", (Func<HttpContext, Task<IResult>>)(ctx => Run<ColumnsRequest>(ctx, ReadOnlyOperations.Columns)));
async Task<IResult> PilotRequest<T>(HttpContext ctx,Func<Profile,T,EnterpriseActor,CancellationToken,Task<object>> action,Func<T,string?> profileId) where T:class {
    if(!pilot.Enabled)throw new PolicyException("PILOT_DISABLED");
    T req;
    try {req=await JsonSerializer.DeserializeAsync<T>(ctx.Request.Body,json,ctx.RequestAborted)??throw new JsonException();}
    catch(JsonException){throw new PolicyException("INVALID_REQUEST");}
    var p=Find(ctx,profileId(req));
    var actor=Actor(ctx);if(actor is null||!actor.CanExecute)throw new PolicyException("ENTERPRISE_OPERATOR_REQUIRED");
    actor.CheckFresh();
    using var deadline=CancellationTokenSource.CreateLinkedTokenSource(ctx.RequestAborted);
    deadline.CancelAfter(TimeSpan.FromSeconds(60));
    return Results.Json(await action(p,req,actor,deadline.Token));
}
app.MapPost("/api/pilot/prepare",(Func<HttpContext,Task<IResult>>)(ctx=>PilotRequest<PilotPrepare>(ctx,pilot.Prepare,r=>r.ProfileId)));
app.MapPost("/api/pilot/run",(Func<HttpContext,Task<IResult>>)(ctx=>PilotRequest<PilotRun>(ctx,pilot.Run,r=>r.ProfileId)));
app.Lifetime.ApplicationStarted.Register(() => Console.WriteLine($"Open locally (private launch link): {origin}/#odms={token}\nODMS v{productVersion} | Metadata/read-only; enterprise {(enterprise.Enabled?"ENABLED":"DISABLED")}; rollback pilot {(pilot.Enabled?"ENABLED":"DISABLED")}; commit pilot {(pilot.CommitEnabled?"ENABLED":"DISABLED")}; {active.Count} enabled profiles. Ctrl+C stops connector."));
await app.RunAsync();

