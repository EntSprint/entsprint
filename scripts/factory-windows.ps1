param([switch]$ConfigureCloud, [switch]$DisableCloud, [switch]$AutoStart, [switch]$DisableAutoStart)
$ErrorActionPreference = 'Stop'
Set-Location (Split-Path $PSScriptRoot)
$startup = Join-Path ([Environment]::GetFolderPath('Startup')) 'GradeUp Avatar Factory.lnk'
if ($DisableAutoStart) { if (Test-Path $startup) { Remove-Item -LiteralPath $startup }; exit }
if ($AutoStart) {
    $link = (New-Object -ComObject WScript.Shell).CreateShortcut($startup)
    $link.TargetPath = (Resolve-Path .\GradeUp-Factory.cmd).Path
    $link.WorkingDirectory = $PWD.Path
    $link.Save()
}
$vault = Join-Path $env:LOCALAPPDATA 'GradeUpFactory'
$secret = Join-Path $vault 'workers-ai.dpapi'
if ($DisableCloud) { if (Test-Path $secret) { Remove-Item -LiteralPath $secret }; exit }
if ($ConfigureCloud) {
    $account = Read-Host 'Workers Free account ID (32 hex digits)'
    if ($account -notmatch '^[0-9a-f]{32}$') { throw 'Invalid account' }
    $token = Read-Host 'New Workers AI token (masked)' -AsSecureString
    if (!$token.Length) { throw 'Empty token' }
    New-Item -Force -ItemType Directory $vault | Out-Null
    @($account, (ConvertFrom-SecureString $token)) | Set-Content -LiteralPath $secret
}
$env:AVATAR_FACTORY_PORT = '4183'
$url = 'http://127.0.0.1:4183/factory.html'
function Test-FactoryPage {
    try { return (Invoke-WebRequest -UseBasicParsing -MaximumRedirection 0 -TimeoutSec 2 $url).Content.Contains('factory.mjs') }
    catch { return $false }
}
if (Test-FactoryPage) {
    if ($ConfigureCloud) { Write-Warning 'Restart the running factory to apply new settings.' }
    Start-Process $url
    exit
}
if ([int](node -p "process.versions.node.split('.')[0]") -lt 22) { throw 'Install Node.js 22 or newer' }
if (!(Test-Path node_modules/sharp) -or !(Test-Path node_modules/playwright) -or !(Test-Path node_modules/esbuild)) {
    npm.cmd ci --no-audit --no-fund
    if ($LASTEXITCODE) { throw 'npm ci failed' }
}
if (!(Test-Path functions/node_modules/firebase-functions)) {
    npm.cmd ci --prefix functions --no-audit --no-fund
    if ($LASTEXITCODE) { throw "functions npm ci failed" }
}
if (Test-Path $secret) {
    $values = Get-Content -LiteralPath $secret
    $env:CLOUDFLARE_ACCOUNT_ID = $values[0]
    $env:CLOUDFLARE_API_TOKEN = [Net.NetworkCredential]::new('',(ConvertTo-SecureString $values[1])).Password
    $env:AVATAR_CF_FREE = '1'
}
if ($ConfigureCloud) {
    node.exe scripts/check-workers-ai.cjs
    if ($LASTEXITCODE) { Write-Warning "Check network access and Workers AI permissions. Local tools remain available." }
}
$server = Start-Process node.exe -ArgumentList 'scripts/serve-avatar-factory.cjs' -NoNewWindow -PassThru
Remove-Item Env:CLOUDFLARE_API_TOKEN -ErrorAction SilentlyContinue
for ($i=0; $i -lt 60; $i++) {
    if ($server.HasExited) { throw 'Factory failed to start' }
    if (Test-FactoryPage) { Start-Process $url; $server.WaitForExit(); exit $server.ExitCode }
    Start-Sleep -Milliseconds 500
}
throw 'Factory readiness timeout'
