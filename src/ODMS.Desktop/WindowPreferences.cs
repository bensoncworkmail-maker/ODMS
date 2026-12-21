using System.IO;
using System.Text.Json;
using System.Windows;

namespace ODMS.Desktop;

// UI preferences are separate from database configuration, policies and journals.
internal static class WindowPreferences {
    sealed record Layout(double Left,double Top,double Width,double Height,bool Maximized);
    const string FileName="desktop-window.json";
    internal static void Restore(Window window,string directory) {
        try {
            var path=Path.Combine(directory,FileName);
            var file=new FileInfo(path);
            if(!file.Exists||file.Length>4096)return;
            var layout=JsonSerializer.Deserialize<Layout>(File.ReadAllText(path));
            if(layout is null||!double.IsFinite(layout.Left)||!double.IsFinite(layout.Top)||!double.IsFinite(layout.Width)||!double.IsFinite(layout.Height)||layout.Width<window.MinWidth||layout.Height<window.MinHeight||layout.Width>10000||layout.Height>10000)return;
            // Use primary work area for predictable recovery after a monitor is removed.
            var area=SystemParameters.WorkArea;
            window.Width=Math.Max(window.MinWidth,Math.Min(layout.Width,area.Width));
            window.Height=Math.Max(window.MinHeight,Math.Min(layout.Height,area.Height));
            window.WindowStartupLocation=WindowStartupLocation.Manual;
            window.Left=Math.Clamp(layout.Left,area.Left,Math.Max(area.Left,area.Right-window.Width));
            window.Top=Math.Clamp(layout.Top,area.Top,Math.Max(area.Top,area.Bottom-window.Height));
            if(layout.Maximized)window.WindowState=WindowState.Maximized;
        } catch { /* Corrupt, missing or unavailable preference: use default window. */ }
    }
    internal static void Save(Window window,string directory) {
        string? temp=null;
        try {
            var bounds=window.RestoreBounds;
            if(bounds.IsEmpty||!double.IsFinite(bounds.Left)||!double.IsFinite(bounds.Top)||!double.IsFinite(bounds.Width)||!double.IsFinite(bounds.Height)||bounds.Width<window.MinWidth||bounds.Height<window.MinHeight)return;
            Directory.CreateDirectory(directory);
            temp=Path.Combine(directory,"desktop-window-"+Guid.NewGuid().ToString("N")+".tmp");
            File.WriteAllText(temp,JsonSerializer.Serialize(new Layout(bounds.Left,bounds.Top,bounds.Width,bounds.Height,window.WindowState==WindowState.Maximized)));
            File.Move(temp,Path.Combine(directory,FileName),true);
        } catch { /* UI preferences must never block safe shutdown. */ }
        finally { if(temp is not null)try{File.Delete(temp);}catch{} }
    }
}
