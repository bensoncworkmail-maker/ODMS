// Evaluated after trusted-origin and blob checks, before the native Save dialog.
public static class DesktopDownloadPolicy {
    public static bool Allows(string name) =>
        !string.IsNullOrWhiteSpace(name) && name.IndexOfAny(['/', '\\', ':']) < 0 &&
        (Path.GetExtension(name).ToLowerInvariant() switch {
            ".zip" => name is "ODMS_AI_Context.zip" or "ODMS_DDL.zip",
            ".md" => name == "ODMS_AI_Context.md",
            ".sql" or ".json" or ".csv" or ".txt" => true,
            _ => false
        });
}
