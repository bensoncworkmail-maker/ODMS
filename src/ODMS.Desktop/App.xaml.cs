using System.Threading;
using System.Windows;
namespace ODMS.Desktop;
public partial class App : Application {
    Mutex? instance;
    bool owns;
    protected override void OnStartup(StartupEventArgs e) {
        base.OnStartup(e);
        instance=new Mutex(true,@"Local\ODMS.Desktop.v3",out owns);
        if(!owns){MessageBox.Show("ODMS 已在此 Windows 工作階段執行。");Shutdown();return;}
        MainWindow=new MainWindow();MainWindow.Show();
    }
    protected override void OnExit(ExitEventArgs e){if(owns)instance?.ReleaseMutex();instance?.Dispose();base.OnExit(e);}
}
