using System.IO;
using System.Windows;
using System.Windows.Media;
using Microsoft.Web.WebView2.Core;
using ODMS.Desktop;

internal static class Program
{
    [STAThread]
    static int Main()
    {
        try { Console.WriteLine("Runtime " + CoreWebView2Environment.GetAvailableBrowserVersionString()); }
        catch (WebView2RuntimeNotFoundException) { return 77; }
        var folder = Directory.CreateTempSubdirectory("odms-native-");
        var app = new Application { ShutdownMode = ShutdownMode.OnExplicitShutdown };
        app.Startup += async (_, _) =>
        {
            try
            {
                await Exercise(folder.FullName).WaitAsync(TimeSpan.FromSeconds(60));
                app.Shutdown(0);
            }
            catch (Exception e)
            {
                Console.Error.WriteLine($"Native test failed: {e.GetType().Name} {e.Message}");
                Environment.Exit(1);
            }
        };
        try { return app.Run(); }
        finally
        {
            for (int i=0; i<20; i++)
            {
                try { folder.Delete(true); break; }
                catch (IOException) { Thread.Sleep(150); }
                catch (UnauthorizedAccessException) { break; }
            }
        }
    }

    static async Task Exercise(string folder)
    {
        var preferences = Path.Combine(folder,"desktop-window.json");
        File.WriteAllText(preferences, "{invalid");
        for (int attempt=0; attempt<2; attempt++)
        {
            var window = new MainWindow(folder);
            if (attempt==1 && window.WindowStartupLocation!=WindowStartupLocation.Manual)
                throw new InvalidOperationException("Preferences not restored");
            window.Show();
            while (window.StartupMessage.IsVisible || window.Browser.CoreWebView2 is null)
            {
                if (window.HostStatus.Text=="DESKTOP_STARTUP_FAILED") throw new InvalidOperationException("Startup");
                await Task.Delay(100);
            }
            var core = window.Browser.CoreWebView2;
            if (core.Source!="https://odms.local/index.html" || core.Settings.AreHostObjectsAllowed ||
                core.Settings.AreDevToolsEnabled || core.Settings.IsPasswordAutosaveEnabled ||
                !window.HostStatus.Text.Contains("Direct Execution 禁用"))
                throw new InvalidOperationException("Host policy");
            async Task Check(string script)
            {
                if (await core.ExecuteScriptAsync(script)!="true") throw new InvalidOperationException(script);
            }
            await Check("!window.odmsHasDrafts() && document.querySelector('#versionWarning').hidden");
            await Check("document.querySelector('#side [data-go=batch]').click(),!!document.querySelector('#data').offsetWidth");
            await Check("document.querySelector('#stage [data-go=s1]').click(),!!document.querySelector('#procedure').offsetWidth");
            window.Width=960;
            await Task.Delay(350);
            await Check("document.documentElement.scrollWidth<=innerWidth+2 && !window.odmsHasDrafts()");
            Console.WriteLine($"WPF {attempt+1} DPI {VisualTreeHelper.GetDpi(window).PixelsPerInchX} · {window.HostStatus.Text}");
            var closed=new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            window.Closed+=(_,_)=>closed.SetResult(true);
            window.Close();
            await closed.Task;
            if (!File.Exists(preferences)) throw new InvalidOperationException("No window settings");
        }
    }
}
