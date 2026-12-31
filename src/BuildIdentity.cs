using System.Reflection;
using System.Text.RegularExpressions;

// .NET SDK includes SourceRevisionId in informational version when built from Git.
// Never expose arbitrary build metadata or read the user's checkout at runtime.
internal static class BuildIdentity
{
    private static readonly string[] Parts = typeof(BuildIdentity).Assembly
        .GetCustomAttribute<AssemblyInformationalVersionAttribute>()!.InformationalVersion.Split('+', 2);

    public static string Version => Parts[0];
    public static string Revision => Parts.Length == 2 && Regex.IsMatch(Parts[1], @"\A[0-9a-fA-F]{40}\z")
        ? Parts[1][..12].ToLowerInvariant() : "unknown";
}
