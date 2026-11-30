$ErrorActionPreference = 'Stop'
$root = Split-Path -Parent $PSScriptRoot
$output = Join-Path $root 'School System.exe'
$source = @"
using System;
using System.Diagnostics;
using System.IO;
using System.Windows.Forms;

public static class SchoolSystemLauncher {
  [STAThread]
  public static void Main() {
    var root = AppDomain.CurrentDomain.BaseDirectory;
    var script = Path.Combine(root, "scripts", "run-school-production.ps1");
    if (!File.Exists(script)) { MessageBox.Show("School System files are missing.", "School System"); return; }
    try {
      Process.Start(new ProcessStartInfo("powershell.exe", "-NoProfile -ExecutionPolicy Bypass -WindowStyle Hidden -File \\\"" + script + "\\\"") { UseShellExecute = false, CreateNoWindow = true });
    } catch (Exception ex) { MessageBox.Show(ex.Message, "School System"); }
  }
}
"@
Add-Type -TypeDefinition $source -ReferencedAssemblies System.Windows.Forms -OutputAssembly $output -OutputType WindowsApplication
Write-Host "Created $output"
