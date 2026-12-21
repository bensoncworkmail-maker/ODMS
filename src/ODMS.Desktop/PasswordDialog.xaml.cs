using System.Windows;
namespace ODMS.Desktop;
public partial class PasswordDialog : Window {
    public PasswordDialog(Profile profile,Window owner){InitializeComponent();Owner=owner;Target.Text=$"{profile.Label} · {profile.Environment}\n{profile.User} @ {profile.Host}:{profile.Port}/{profile.Service}";Loaded+=(_,_)=>Secret.Focus();Closed+=(_,_)=>{if(DialogResult!=true)Secret.Clear();};}
    void Accept(object sender,RoutedEventArgs e){using var secure=Secret.SecurePassword;if(secure.Length>0)DialogResult=true;}
    public System.Security.SecureString TakeSecret(){var value=Secret.SecurePassword;Secret.Clear();value.MakeReadOnly();return value;}
}
