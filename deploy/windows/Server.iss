[Setup]
AppId=SeekSchoolServer
AppName=Seek School Server
AppVersion={#ReleaseVersion}
DefaultDirName={autopf}\SeekSchoolServer
PrivilegesRequired=admin
ArchitecturesAllowed=x64compatible
ArchitecturesInstallIn64BitMode=x64compatible
OutputDir=dist
OutputBaseFilename=SeekSchoolServer-Setup
Compression=lzma2/fast
Uninstallable=no

[Files]
Source: "stage\tools\*"; DestDir: "{app}"; Flags: ignoreversion
Source: "dist\school-update.zip"; DestDir: "{tmp}"; Flags: deleteafterinstall
Source: "dist\school-update.zip.sig"; DestDir: "{tmp}"; Flags: deleteafterinstall
Source: "stage\mongodb.msi"; DestDir: "{tmp}"; Flags: deleteafterinstall; Check: NeedsMongo

[Icons]
Name: "{commonprograms}\Seek School Server\Select local update"; Filename: "{sys}\WindowsPowerShell\v1.0\powershell.exe"; Parameters: "-NoProfile -ExecutionPolicy Bypass -File ""{app}\server.ps1"" -Mode Select"

[Code]
function NeedsMongo: Boolean;
begin
  Result := not RegKeyExists(HKLM, 'SYSTEM\CurrentControlSet\Services\MongoDB');
end;

function PrepareToInstall(var NeedsRestart: Boolean): String;
begin
  Result := '';
  if FileExists(ExpandConstant('{commonappdata}\SeekSchoolServer\active.txt')) then
    Result := 'This server is already installed. Use the signed update package.';
end;

procedure CurStepChanged(CurStep: TSetupStep);
var ExitCode: Integer;
begin
  if CurStep <> ssPostInstall then Exit;
  if NeedsMongo then begin
    if not Exec(ExpandConstant('{sys}\msiexec.exe'), '/i "' + ExpandConstant('{tmp}\mongodb.msi') + '" /qn /norestart ADDLOCAL=ServerService SHOULD_INSTALL_COMPASS=0', '', SW_HIDE, ewWaitUntilTerminated, ExitCode) or (ExitCode <> 0) then
      RaiseException('MongoDB Community MSI setup failed. Exit code: ' + IntToStr(ExitCode));
  end;
  if not Exec(ExpandConstant('{sys}\WindowsPowerShell\v1.0\powershell.exe'), '-NoProfile -ExecutionPolicy Bypass -File "' + ExpandConstant('{app}\server.ps1') + '" -Mode Install -Package "' + ExpandConstant('{tmp}\school-update.zip') + '"', '', SW_SHOWNORMAL, ewWaitUntilTerminated, ExitCode) or (ExitCode <> 0) then
    RaiseException('School server setup failed. Exit code: ' + IntToStr(ExitCode));
end;
