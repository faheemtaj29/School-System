[Setup]
AppId=SabaqSchoolServer
AppName=Sabaq School Server
AppVersion={#ReleaseVersion}
DefaultDirName={autopf}\Sabaq School Server
DisableDirPage=yes
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=dist
OutputBaseFilename=SeekSchoolServer-Setup
Compression=lzma2/fast
Uninstallable=no
SetupLogging=yes

[Files]
Source: "{#RuntimeStage}\*"; DestDir: "{app}\runtime"; Flags: recursesubdirs ignoreversion
Source: "{#PackageDirectory}\school-update.json"; DestDir: "{tmp}\sabaq-release"; Flags: deleteafterinstall
Source: "{#PackageDirectory}\school-update.sig"; DestDir: "{tmp}\sabaq-release"; Flags: deleteafterinstall
Source: "{#PackageDirectory}\school-update.zip"; DestDir: "{tmp}\sabaq-release"; Flags: deleteafterinstall

[Icons]
Name: "{commonprograms}\Sabaq School Server\Open School"; Filename: "http://localhost:3002/login"
Name: "{commonprograms}\Sabaq School Server\Install Update from Folder"; Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\runtime\local-update.ps1"""
Name: "{commonprograms}\Sabaq School Server\Show First Admin Setup Key"; Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\runtime\show-setup-key.ps1"""

[Code]
function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  if FileExists(ExpandConstant('{commonappdata}\SabaqSchoolServer\version\active.txt')) or
     FileExists(ExpandConstant('{commonappdata}\SeekSchoolServer\active.txt')) then
    Result := 'A school server is already installed. Use its signed update utility.';
end;

procedure CurStepChanged(CurStep: TSetupStep);
var
  ExitCode: Integer;
  Diagnostics: String;
begin
  if CurStep <> ssPostInstall then Exit;
  Diagnostics := ExpandConstant('{app}\runtime\setup-diagnostics.log');
  if not Exec(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'),
    '-NoProfile -NonInteractive -ExecutionPolicy Bypass -File "' + ExpandConstant('{app}\runtime\Install-WithDiagnostics.ps1') +
    '" -PackageDirectory "' + ExpandConstant('{tmp}\sabaq-release') + '"',
    '', SW_SHOWNORMAL, ewWaitUntilTerminated, ExitCode) then
    RaiseException('Windows could not start the Sabaq installation script. See the Inno Setup log.');
  if ExitCode <> 0 then
  begin
    Log('Sabaq installer exit code: ' + IntToStr(ExitCode) + '. Diagnostics: ' + Diagnostics);
    RaiseException('Sabaq School Server could not finish setup (exit code ' + IntToStr(ExitCode) +
      '). Open this diagnostic log for the cause:' + #13#10 + Diagnostics);
  end;
end;
