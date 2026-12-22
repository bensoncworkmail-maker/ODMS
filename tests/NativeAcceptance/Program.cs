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
        // Previous layout schema with the old monitor disconnected.
        var legacy = new Window { MinWidth=900, MinHeight=620 };
        File.WriteAllText(preferences, """{"Left":90000,"Top":90000,"Width":960,"Height":640,"Maximized":false}""");
        WindowPreferences.Restore(legacy,folder);
        if (legacy.WindowStartupLocation!=WindowStartupLocation.Manual ||
            legacy.Left>=SystemParameters.WorkArea.Right || legacy.Top>=SystemParameters.WorkArea.Bottom ||
            legacy.Width!=Math.Clamp(SystemParameters.WorkArea.Width,900,960))
            throw new InvalidOperationException("Previous layout migration");
        legacy.Close();
        File.WriteAllText(preferences, "{invalid");
        for (int attempt=0; attempt<2; attempt++)
        {
            var window = new MainWindow(folder);
            if (attempt==1 && window.WindowStartupLocation!=WindowStartupLocation.Manual)
                throw new InvalidOperationException("Preferences not restored");
            if (attempt==1 && Math.Abs(window.Width-Math.Clamp(SystemParameters.WorkArea.Width,900,960))>2)
                throw new InvalidOperationException("Saved width");
            window.Width=1200;
            window.Height=720;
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
            async Task Capture(string scene)
            {
                await Task.Delay(500);
                var dpi = VisualTreeHelper.GetDpi(window);
                if (dpi.DpiScaleX<=0 || dpi.DpiScaleY<=0 ||
                    Math.Abs(window.Browser.ActualWidth - window.ActualWidth)>50)
                    throw new InvalidOperationException("Unexpected WPF bounds");
                await Check("document.documentElement.scrollWidth<=innerWidth+2 && devicePixelRatio>0 && innerHeight>300");
                if (core.Source!="https://odms.local/index.html") throw new InvalidOperationException("Unexpected origin");
                var view = await core.ExecuteScriptAsync("[innerWidth,innerHeight,document.querySelector('#side').offsetWidth,document.querySelector('#density').selectedIndex,devicePixelRatio]");
                Console.WriteLine(FormattableString.Invariant($"VIEW {scene} {dpi.PixelsPerInchX} {window.Browser.ZoomFactor} {view}"));
                using var image = new MemoryStream();
                await core.CapturePreviewAsync(CoreWebView2CapturePreviewImageFormat.Png,image);
                if (image.Length<1000 || image.Length>8000000) throw new InvalidOperationException("Capture size");
                Console.WriteLine($"CAPTURE {scene} {Convert.ToBase64String(image.ToArray())}");
            }
            await Check("!window.odmsHasDrafts() && document.querySelector('#versionWarning').hidden");
            if (attempt==0) await Capture("home");
            await Check("document.querySelector('#side [data-go=batch]').click(),!!document.querySelector('#data').offsetWidth");
            await Check("document.querySelector('#stage [data-go=s1]').click(),!!document.querySelector('#procedure').offsetWidth");
            if (attempt==0)
            {
                await Capture("mapping");
                foreach (double zoom in new[] {1.25,1.5,1.0})
                {
                    window.Browser.ZoomFactor=zoom;
                    await Task.Delay(400);
                    if (Math.Abs(window.Browser.ZoomFactor-zoom)>0.02)
                        throw new InvalidOperationException("Zoom not applied");
                    await Check("innerWidth>400 && document.querySelector('#procedure').offsetWidth>0 && document.querySelector('#stage').getBoundingClientRect().width<=innerWidth+2");
                }
                Console.WriteLine("WPF WebView2 zoom 125%, 150%, 100%");
            }
            window.Width=960;
            await Task.Delay(350);
            await Check("document.documentElement.scrollWidth<=innerWidth+2 && !window.odmsHasDrafts()");
            if (attempt==0) await Capture("narrow");
            else await Capture("reopen");
            Console.WriteLine($"WPF {attempt+1} DPI {VisualTreeHelper.GetDpi(window).PixelsPerInchX} · {window.HostStatus.Text}");
            var closed=new TaskCompletionSource<bool>(TaskCreationOptions.RunContinuationsAsynchronously);
            window.Closed+=(_,_)=>closed.SetResult(true);
            window.Close();
            await closed.Task;
            if (!File.Exists(preferences)) throw new InvalidOperationException("No window settings");
        }
    }
}
