using System.Runtime.InteropServices;
using System.Security;
using System.Text.Json;

// One verified profile per desktop workspace. Called only on the WPF dispatcher.
// This is a short-lived credential lease, not an open Oracle connection.
public sealed class ReadOnlySession(TimeProvider? clock = null) : IDisposable {
    readonly TimeProvider time = clock ?? TimeProvider.System;
    static readonly TimeSpan Idle = TimeSpan.FromMinutes(15), Absolute = TimeSpan.FromHours(2);
    SecureString? secret;
    string? fingerprint;
    long started, lastUsed;
    static string Fingerprint(Profile profile) => JsonSerializer.Serialize(profile, ReadOnlyOperations.StrictJson);
    public bool HasSession => secret is not null;
    public bool Expired => HasSession && (time.GetElapsedTime(started) >= Absolute || time.GetElapsedTime(lastUsed) >= Idle);
    public void Start(Profile profile, SecureString password) {
        Clear();
        if (password.Length == 0) throw new PolicyException("PROFILE_OR_PASSWORD_INVALID");
        fingerprint = Fingerprint(profile);
        secret = password.Copy(); secret.MakeReadOnly();
        started = lastUsed = time.GetTimestamp();
    }
    public void Verify(Profile profile) {
        if (!HasSession || Expired) { Clear(); throw new PolicyException("SESSION_EXPIRED_OR_DISCONNECTED"); }
        if (!string.Equals(fingerprint, Fingerprint(profile), StringComparison.Ordinal)) { Clear(); throw new PolicyException("PROFILE_CHANGED_RETRY_REQUIRED"); }
    }
    public string Acquire(Profile profile) {
        Verify(profile);
        return Reveal(secret!);
    }
    public void Touch() {
        // A late response must not renew an already expired lease between dispatcher ticks.
        if (Expired) { Clear(); throw new PolicyException("SESSION_EXPIRED_OR_DISCONNECTED"); }
        if (HasSession) lastUsed = time.GetTimestamp();
    }
    public static string Reveal(SecureString value) {
        var ptr = Marshal.SecureStringToGlobalAllocUnicode(value);
        try { return Marshal.PtrToStringUni(ptr, value.Length) ?? string.Empty; }
        finally { Marshal.ZeroFreeGlobalAllocUnicode(ptr); }
    }
    public void Clear() { secret?.Dispose(); secret = null; fingerprint = null; }
    public void Dispose() => Clear();
}
