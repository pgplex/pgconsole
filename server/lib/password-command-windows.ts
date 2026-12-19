import { spawn } from 'node:child_process'
import { win32 } from 'node:path'

// Node cannot assign a suspended process to a Windows job. Instead the launcher
// joins a non-breakaway job before starting the helper. Only the launcher holds
// its handle, so killing it also terminates the helper and its descendants.
// The script is constant. Read the launch specification once and remove it
// before starting the compiler or the helper. No pipe EOF handshake is needed.
const launcher = String.raw`
$ErrorActionPreference = 'Stop'
try {
  $inputData = $env:PGCONSOLE_HELPER_SPEC
  [Environment]::SetEnvironmentVariable('PGCONSOLE_HELPER_SPEC', $null)
  Add-Type -TypeDefinition @'
using System;
using System.Runtime.InteropServices;
public static class HelperJob {
  [DllImport("kernel32.dll")]
  static extern IntPtr CreateJobObjectW(IntPtr attributes, IntPtr name);
  [DllImport("kernel32.dll")]
  static extern bool SetInformationJobObject(IntPtr job, int info, byte[] data, int length);
  [DllImport("kernel32.dll")]
  static extern bool AssignProcessToJobObject(IntPtr job, IntPtr process);

  public static bool Join(IntPtr process) {
    IntPtr job = CreateJobObjectW(IntPtr.Zero, IntPtr.Zero);
    // JOBOBJECT_EXTENDED_LIMIT_INFORMATION, BasicLimitInformation.LimitFlags
    // follows two LARGE_INTEGER fields. Only JOB_OBJECT_LIMIT_KILL_ON_JOB_CLOSE.
    byte[] limits = new byte[IntPtr.Size == 8 ? 144 : 112];
    BitConverter.GetBytes(0x2000).CopyTo(limits, 16);
    return job != IntPtr.Zero &&
      SetInformationJobObject(job, 9, limits, limits.Length) &&
      AssignProcessToJobObject(job, process);
  }
}
'@
  if (![HelperJob]::Join([Diagnostics.Process]::GetCurrentProcess().Handle)) { exit 2 }
  $spec = ConvertFrom-Json -InputObject $inputData
  $info = New-Object Diagnostics.ProcessStartInfo
  $info.UseShellExecute = $false
  $info.CreateNoWindow = $true
  $info.FileName = $spec.file
  $info.Arguments = $spec.args
  $info.EnvironmentVariables.Clear()
  foreach ($key in $spec.keys) { $info.EnvironmentVariables[$key] = [Environment]::GetEnvironmentVariable($key) }
  $info.RedirectStandardInput = $true
  $info.RedirectStandardOutput = $true
  $child = [Diagnostics.Process]::Start($info)
  $child.StandardInput.Close()
  $child.StandardOutput.BaseStream.CopyTo([Console]::OpenStandardOutput())
  $child.WaitForExit()
  if ($child.ExitCode -ne 0) { exit 1 }
  exit 0
} catch { exit 2 }
`

// ProcessStartInfo on Windows PowerShell takes a single Windows argv string.
// Double backslashes before quotes and the closing delimiter.
function quoteArgument(arg: string) {
  return '"' + arg.replace(/(\\*)"/g, '$1$1\\"').replace(/(\\+)$/, '$1$1') + '"'
}

export function spawnWindowsHelper([file, ...args]: string[], env: NodeJS.ProcessEnv) {
  if (!env.SystemRoot) throw new Error('Missing Windows system directory')
  const powershell = win32.join(env.SystemRoot, 'System32', 'WindowsPowerShell', 'v1.0', 'powershell.exe')
  const spec = JSON.stringify({ file, args: args.map(quoteArgument).join(' '), keys: Object.keys(env).filter(key => env[key] !== undefined) })
  // Windows PowerShell and the .NET compiler need their own runtime paths.
  // The helper receives only spec.keys, after clearing the launcher environment.
  const runtime: NodeJS.ProcessEnv = {
    // Avoid searching user module directories when loading Add-Type and ConvertFrom-Json.
    PSModulePath: win32.join(win32.dirname(powershell), 'Modules'),
  }
  for (const key of [
    'windir', 'SystemDrive', 'ProgramFiles', 'ProgramFiles(x86)', 'ProgramData',
    'APPDATA', 'LOCALAPPDATA', 'TMP', 'ComSpec', 'PATHEXT', 'PROCESSOR_ARCHITECTURE',
    'OS', 'COMPUTERNAME', 'USERDOMAIN', 'USERNAME', 'HOMEDRIVE', 'HOMEPATH',
    'NUMBER_OF_PROCESSORS', 'CommonProgramFiles', 'ALLUSERSPROFILE', 'PUBLIC',
    'ProgramW6432', 'PROCESSOR_IDENTIFIER',
  ]) {
    runtime[key] = process.env[key]
  }
  return spawn(powershell, [
    '-NoLogo', '-NoProfile', '-NonInteractive', '-EncodedCommand', Buffer.from(launcher, 'utf16le').toString('base64'),
  ], {
    shell: false,
    windowsHide: true,
    stdio: ['ignore', 'pipe', 'ignore'],
    env: { ...runtime, ...env, PGCONSOLE_HELPER_SPEC: spec },
  })
}
