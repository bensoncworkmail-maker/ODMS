Oracle Data Maintenance Studio __ODMS_VERSION__ (unsigned release candidate)
Windows x64 / read-only and offline. Direct Execution and Commit are disabled.

Extract the entire folder. Do not run the EXE inside the ZIP.
Verify the ZIP SHA-256 against a separately trusted value before extraction.
Optional per-file check from PowerShell: .\Verify-Portable.ps1
A matching hash proves integrity, not the identity of the publisher.
Double-click ODMS.Desktop.exe. .NET SDK and Python are not needed for this self-contained build.
Microsoft Edge WebView2 Evergreen Runtime is required. Use your approved installation source.
If Runtime is missing, open OfflineTools/ODMS_Offline.html directly.

Profiles and policies are not bundled. Use Settings > Open configuration folder.
Keep the complete administrator-approved policy bundle together in %LOCALAPPDATA%\ODMS.
Never omit enterprise policy or clear UNKNOWN transaction records to enable a connection.
Use the native settings validation menu and isolated DEV read-only acceptance before database use.
Connect once using the native password dialog. A verified profile uses a native memory-only credential lease (15 minutes idle / 2 hours absolute); disconnect to clear it. No passwords are saved to disk or passed to WebView. Each read still opens a separate verified Oracle connection.

This is not a signed installer or approved Stable/production release.
No auto-update. Close ODMS before replacing program files, and preserve settings and journals separately.

Object Explorer: use the left navigation or toolbar; test an approved connection first.
Browse permitted schemas and paged metadata only. Source and explicit exports may contain internal information; keep them protected.
