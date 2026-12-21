# ODMS v2.2.1 — Phase 5B: Enterprise Governance Integration (DEV only)

## Status / 安全界線

本版為企業治理整合基礎，不是 Production Ready，也不是已完成部署的 SSO 或不可竄改 Audit Log。原有離線 SQL、唯讀、Profile、Object Explorer、Procedure Explorer 保留。PROD 連線禁止，UAT 仍僅限唯讀；任何連線執行仍限定隔離 DEV、獨立執行帳戶、DBA 已審核的 standalone Procedure、資料及交易限制。不提供任意 SQL 或自動重試。

**重大相容性變更：** v2.2.1 需要啟用 enterprise-policy.json 及獨立中央稽核服務憑證，才能啟用 rollback/commit pilot。僅有舊的三個執行政策或環境變數不足。未配置企業模式時，保留舊有 localhost + launch token 的唯讀功能；不會連線外部 IdP/稽核服務。啟用企業模式後，每一 API 請求均需同時符合 localhost token、Host、Origin、JWT 及 Profile 授權。離線 HTML 無需登入。

## 安裝（由 v2.2.0 升級）

停止 Connector。備份全部實際設定檔、交易日誌及原始碼，再解壓縮 Upgrade Only ZIP 至專案根目錄。不要刪除舊日誌或將 UNKNOWN 改為成功。無須刪除任何檔案。

```powershell
cd C:\Tools\Oracle_Data_Maintenance_Studio\Connector
dotnet restore
dotnet list package --vulnerable --include-transitive
dotnet build --no-restore
dotnet run --no-build --no-launch-profile -- --validate-profiles
python ..\tests\test_profile_validation.py
python ..\tests\test_pilot_policy.py
python ..\tests\test_commit_policy.py
dotnet run --project ..\tests\GovernanceChecks\GovernanceChecks.csproj
dotnet run --project ..\tests\EnterpriseChecks\EnterpriseChecks.csproj
```

Expected: `PROFILE_VALIDATION_OK v2.2.1 (no database connection)`; do not continue on warnings/errors or failed tests. Keep enterprise/pilot policies disabled for existing HTTP smoke test with all profiles disabled; start Connector and run `python ..\tests\test_http_smoke.py` in another shell. Restore profiles after testing. Use `Start-Connector.ps1` daily; do not expose launch tokens. Browser regression scripts use Playwright and Chromium and may need local executable path changes on Windows.

## Enterprise policy

`Connector/enterprise-policy.example.json` is a disabled template only. Copy to `enterprise-policy.json` only after enterprise administrator configures the IdP and audit collector. Do not copy placeholder values into enabled config. Actual policy is deliberately absent from upgrade ZIP.

- `authority`: corporate OIDC discovery authority (HTTPS), single trusted tenant. `issuer`: exact JWT issuer including any trailing slash. `audience`: **dedicated API audience** distinct from browser client ID. `requiredScope`: dedicated delegated API scope (default `odms.access`); IdP must issue only to approved human users/applications. Do not use app-only or ID tokens. RS256 supported. `JWT` and `at+jwt` types accepted only alongside valid dedicated API scope and allowlisted subject. No token is generated locally.
- `members`: each unique stable `sub` claim maps to an administrator-assigned ID, `READER` or `OPERATOR`, explicit allowed active profile IDs. `READER` cannot run; `OPERATOR` limited to DEV. Token roles alone cannot elevate permissions. Issuer, signature, audience, lifetime and required scope validated by JWT bearer handler and server policy; local token remains mandatory. Use current patched .NET 10 and run NuGet vulnerability scan.
- `reviewers`: RSA `keyId` from `governance-policy.json` maps to the reviewer's distinct enterprise subject. Duplicate subjects across operators/readers/reviewers and duplicate reviewer keys rejected. Existing RSA exact-byte verification remains required. Enterprise admin must verify mapping and control key custody independently. This is registered separation, not live OIDC authentication of the reviewer; no reviewer JWT should be shared with the operator.
- `auditEndpoint`: independently administered HTTPS collector URL with no query or fragment. No redirects, no automatic application-level resend. Use trusted TLS certificate and private network; the collector service credential is separate from human JWT and DB passwords. `ODMS_AUDIT_BEARER` process environment variable, prompted by launcher when enterprise mode and execution flag are enabled. Never save secrets in JSON, shell history, source, or logs.

In Studio, open Database Connector > 企業身分驗證, paste a short-lived delegated API access JWT obtained through an approved corporate login client, and click 套用並重新取得 Profile. The input clears, token is held in JS memory for this tab, never stored in localStorage/JSON. Clear Token removes auth and UI state; reload also clears the local launch token, so use fresh launch link when necessary. Enterprise mode is not an interactive SSO redirect/PKCE flow; corporate IdP details and an approved token acquisition client must be configured and tested separately. Avoid sharing tokens, screenshots or approval request contents. User closes Studio tab when finished. This local workstation must be trusted; a local admin or malicious process can access or alter files/memory. Not a central multi-user trust boundary.

## Central audit collector contract (external service not included)

POST HTTPS to configured `auditEndpoint`, `Authorization: Bearer <service credential>`, JSON schemaVersion 1. Fields include unique eventId (`<batchId>:START|COMMIT_INTENT|END`), batchId, phase, actorId, actorSubject, issuer, profile, verified DB identity, routine, caseId, mode, rowCount, reviewerId, reviewerKeyFingerprint, reviewTicket, status, UTC. No input values, cursor outputs, passwords, user JWT, approval signature or connection strings. Treat case IDs and identity as restricted operational metadata. Collector should authenticate producer, validate schema, enforce unique eventId, reject different payload with same ID, store durably in append-only/immutable storage with separate administrators, retention and monitoring, then respond 2xx and exact `X-ODMS-Audit-Receipt: <eventId>` header. Receipt alone cannot prove immutability; deployment must validate actual persistence and independent access controls. This release implements client integration, not a collector, SIEM, WORM storage or cross-machine deduplication service. Operator cannot configure collector via browser.

| Phase | Failure handling |
|---|---|
| START before first Procedure | No procedure call without receipt; attempt cleanup and record outcome. |
| COMMIT_INTENT before commit | No commit without receipt; attempt rollback. |
| END after driver outcome | If receipt missing/invalid, mark UNKNOWN, preserve observed driver state, block later execution until DBA reconciliation. |

Local journal version 3 includes actor ID and acknowledgement flags, with old v1/v2 compatibility. Journal Viewer v2.2.1 flags operator mismatch, missing central receipt and displays driver evidence. It does not verify actual remote receipt or change journals. Existing local duplicate barrier is not global exactly-once. External collector must reconcile missing END, duplicates and clock/retention policies.

## Transaction Guard evidence / recovery

If ODP.NET exposes `OracleException.OracleLogicalTransaction` on a commit exception, journal may capture `Committed`, `UserCallCompleted` and a bounded hex LTXID. The connection string is never saved. Status remains UNKNOWN, even if driver reports committed/not committed. No automated `GetOutcome`, no replay, no endpoint to clear UNKNOWN. A local transaction ID from DBMS_TRANSACTION is not the logical transaction ID used by Transaction Guard. DBA must verify actual Oracle service COMMIT_OUTCOME and retention, check driver/server support and permissions, verify target identity, and reconcile Oracle records against both journals. Do not change production services from this tool. If LTXID is absent or expired, use business reconciliation; do not guess. Test lost response, database outage, failure before/after commit, cancellation and audit failure using disposable synthetic data before considering any expansion.

## Release gates / remaining work

1. Zero-warning C# build, NuGet audit, policy tests, localhost HTTP tests; re-test Oracle authentication (`ORA-01017` previously reported), NNE and DB grants.
2. Verify real IdP access token issuance; missing/expired/wrong issuer/audience/signature/scope, unknown member, reader execution, cross-profile access, token change between prepare/run and independent reviewer key mapping. Test expiry during execution and commit.
3. Deploy and independently verify collector durability, TLS trust, wrong receipt, outage before call and before commit, END loss, retention and operational access separation. Use test collector only in isolated DEV.
4. Run actual Phase 4A/4B rollback/commit and failure injection tests with disposable data; verify no internal commit/DDL/autonomous or external side effects.
5. Full enterprise OIDC login (approved client, PKCE or appropriate flow), live reviewer identity, hardened central API/identity boundary, immutable central storage, Transaction Guard outcome query and formally governed reconciliation still pending. Production stays disabled. Do not enable pilots in real HR/customer data until required security and integration tests are approved.

## References (official)

- Microsoft: https://learn.microsoft.com/aspnet/core/security/authentication/configure-jwt-bearer-authentication?view=aspnetcore-10.0
- NuGet: https://www.nuget.org/packages/Microsoft.AspNetCore.Authentication.JwtBearer/10.0.15
- OWASP Logging: https://cheatsheetseries.owasp.org/cheatsheets/Logging_Cheat_Sheet.html
- OWASP Authorization: https://cheatsheetseries.owasp.org/cheatsheets/Authorization_Cheat_Sheet.html
- Oracle Transaction Guard: https://docs.oracle.com/en/database/oracle/oracle-database/19/adfns/transaction-guard.html
- Oracle ODP.NET: https://docs.oracle.com/en/database/oracle/oracle-database/26/odpnt/featTG.html
