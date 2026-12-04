# Sabaq School Windows server

Follow [RELEASING.md](../../RELEASING.md) for the complete release process.

Build the full setup EXE with Inno Setup 6 after the signed release package passes its package and startup checks:

```powershell
.\deploy\windows\build.ps1 -Version X.Y.Z -PackageDirectory .\dist\release `
  -BootstrapRuntime 'C:\Program Files\Sabaq School Server\runtime' `
  -InnoCompiler 'C:\Path\To\ISCC.exe'
```

Use a known-good Sabaq runtime on the release machine. The build takes only the listed bootstrap files and binaries from it. The application, migration files, and managed updater scripts come from the current release. Setup validates the embedded signed package before activation. The installer is written to `deploy/windows/dist/SeekSchoolServer-Setup.exe`.

Setup registers the Sabaq app and private MongoDB services and the maintenance task. Runtime state and school data live under `%ProgramData%\SabaqSchoolServer`. The app is available on TCP 3002 and its private MongoDB instance listens on loopback. Use the Start menu shortcuts to open the app and show the first-admin setup key.

If setup fails after copying its files, the error dialog points to `%ProgramFiles%\Sabaq School Server\runtime\setup-diagnostics.log`. Setup also writes an Inno log in the installation user's temporary directory.

For an existing server, use Software Updates in Settings or select **Install Update from Folder** from the Start menu. A local update folder contains `school-update.json`, `school-update.sig` and `school-update.zip` from the same release.

Before rolling out a changed installer, test first install, first-admin setup, service restart and signed update on a disposable Windows machine. Verify backup and recovery with disposable school data.
