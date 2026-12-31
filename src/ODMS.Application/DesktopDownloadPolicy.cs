using System.Globalization;
using System.Text.RegularExpressions;

// Evaluated after trusted-origin and blob checks, before the native Save dialog.
public static class DesktopDownloadPolicy {
    public static bool Allows(string name) =>
        !string.IsNullOrWhiteSpace(name) && name.IndexOfAny(['/', '\\', ':']) < 0 &&
        (Path.GetExtension(name).ToLowerInvariant() switch {
            ".zip" => name=="ODMS_AI_Context.zip" || DdlArchive(name),
            ".md" => name=="ODMS_AI_Context.md",
            ".sql" or ".json" or ".csv" or ".txt" => true,
            _ => false
        });

    static bool DdlArchive(string name){
        if(name.Length>48)return false;
        var match=Regex.Match(name,@"\AODMS_DDL(?:_([0-9]{8}_[0-9]{6}))?(?: \([1-9][0-9]{0,5}\))?\.zip\z");
        return match.Success && (!match.Groups[1].Success ||
            DateTime.TryParseExact(match.Groups[1].Value,"yyyyMMdd_HHmmss",CultureInfo.InvariantCulture,DateTimeStyles.None,out _));
    }
}
