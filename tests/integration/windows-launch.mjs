// Trace fixed startup milestones only. This probe runs a known harmless node command.
import { spawn } from 'node:child_process'
import { readFileSync } from 'node:fs'
import { join } from 'node:path'
const code = readFileSync('server/lib/password-command-windows.ts','utf8').split('String.raw\x60')[1].split('\x60')[0]
const stages = ['try {', '  Add-Type', '  if (![HelperJob]', '  $spec =', '  $child =', '  $child.StandardInput', '  $child.WaitForExit', '  exit 0']
const script = code.split('\n').map(line => {
  const i = stages.findIndex(s=>line.startsWith(s))
  return i < 0 ? line : `[Console]::Out.WriteLine("stage${i}")\n${line}`
}).join('\n')
const classic=join(process.env.SystemRoot,'System32','WindowsPowerShell','v1.0','powershell.exe')
const modern=join(process.env.ProgramFiles,'PowerShell','7','pwsh.exe')
const base = ['SystemRoot','USERPROFILE','TEMP','PATH','HOME','TMPDIR','LANG']
const paths = ['windir','ProgramFiles','ProgramFiles(x86)','ProgramData','APPDATA','LOCALAPPDATA','TMP','ComSpec','PATHEXT']
const extra=['SystemDrive','PROCESSOR_ARCHITECTURE','COMPUTERNAME','OS','USERDOMAIN','USERNAME','HOMEDRIVE','HOMEPATH','NUMBER_OF_PROCESSORS','PSModulePath','CommonProgramFiles','ALLUSERSPROFILE','PUBLIC','ProgramW6432','PROCESSOR_IDENTIFIER']
await Promise.all([['stock',classic,paths],['extended',classic,paths.concat(extra)],['modern',modern,paths],['basic',classic,[]]].map(([label,exe,keys]) => new Promise(resolve=>{
  const env = Object.fromEntries([...base,...keys].map(k=>[k,process.env[k]]))
  env.PGCONSOLE_HELPER_SPEC=JSON.stringify({file:process.execPath,args:'--version',keys:base.filter(k=>env[k])})
  const p=spawn(exe,['-NoLogo','-NoProfile','-NonInteractive','-EncodedCommand',Buffer.from(script,'utf16le').toString('base64')],{env,windowsHide:true,stdio:['ignore','pipe','pipe'],timeout:13000})
  const codes=[]
  p.stdout.on('data',b=>codes.push(...(b.toString().match(/stage[0-9]/g)??[])))
  p.stderr.resume()
  p.on('error',()=>{})
  p.on('close',(code,signal)=>{console.log('PROBE',label,code,signal,codes.join(','));resolve()})
})))
