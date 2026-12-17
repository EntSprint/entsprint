param([switch]$ConfigureCloud, [switch]$UseWranglerFree, [switch]$DisableCloud, [switch]$AutoStart, [switch]$DisableAutoStart)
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
$profileFile = Join-Path $vault 'wrangler-free.txt'
if ($DisableCloud) {
    foreach ($file in @($secret,$profileFile)) { if (Test-Path $file) { Remove-Item -LiteralPath $file } }
    exit
}
if ($UseWranglerFree) {
    if (Test-Path $secret) { throw 'Disable the existing token profile first.' }
    $account = (Get-Content -Raw worker/wrangler.local.jsonc | ConvertFrom-Json).account_id
    if ($account -notmatch '^[0-9a-f]{32}$') { throw 'Invalid account' }
    New-Item -Force -ItemType Directory $vault | Out-Null
    Set-Content -LiteralPath $profileFile -Value $account -Encoding ASCII
}
if ($ConfigureCloud) {
    $account = Read-Host 'Workers Free account ID (32 hex digits)'
    if ($account -notmatch '^[0-9a-f]{32}$') { throw 'Invalid account' }
    $token = Read-Host 'New Workers AI token (masked)' -AsSecureString
    if (!$token.Length) { throw 'Empty token' }
    New-Item -Force -ItemType Directory $vault | Out-Null
    $tmp = Join-Path $vault ([guid]::NewGuid().ToString() + '.tmp')
    try {
        @($account, (ConvertFrom-SecureString $token)) | Set-Content -Encoding ASCII -LiteralPath $tmp
        $check = Get-Content -LiteralPath $tmp
        if ($check.Count -ne 2 -or (ConvertTo-SecureString $check[1]).Length -ne $token.Length) { throw 'DPAPI validation failed' }
        if (Test-Path -LiteralPath $secret) { [IO.File]::Replace($tmp, $secret, $null) }
        else { [IO.File]::Move($tmp, $secret) }
    } finally {
        $token.Dispose()
        Remove-Item -LiteralPath $tmp -ErrorAction SilentlyContinue
    }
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
if (Test-Path $secret) {
    $values = Get-Content -LiteralPath $secret
    if ($values.Count -ne 2 -or $values[0] -notmatch '^[0-9a-f]{32}$') { throw 'Invalid Workers AI vault' }
    $env:CLOUDFLARE_ACCOUNT_ID = $values[0]
    $env:CLOUDFLARE_API_TOKEN = [Net.NetworkCredential]::new('',(ConvertTo-SecureString $values[1])).Password
    $env:AVATAR_CF_FREE = '1'
} elseif (Test-Path $profileFile) {
    # Bundled npm otherwise misses Wrangler's existing Windows Credential Manager binding.
    if (!$env:npm_config_prefix -and (Test-Path "$env:APPDATA\npm\node_modules\@napi-rs\keyring\index.js")) {
        $env:npm_config_prefix = "$env:APPDATA\npm"
    }
    $env:CLOUDFLARE_ACCOUNT_ID = (Get-Content -Raw -LiteralPath $profileFile).Trim()
    $env:AVATAR_CF_WRANGLER = '1'
    $env:AVATAR_CF_FREE = '1'
}
if ($ConfigureCloud) {
    node.exe scripts/check-workers-ai.cjs
    if ($LASTEXITCODE) { Write-Warning "Check network access and Workers AI permissions. Local tools remain available." }
}
try {
    $server = Start-Process node.exe -ArgumentList 'scripts/serve-avatar-factory.cjs' -NoNewWindow -PassThru
} finally {
    Remove-Item Env:CLOUDFLARE_API_TOKEN, Env:CLOUDFLARE_ACCOUNT_ID -ErrorAction SilentlyContinue
}
for ($i=0; $i -lt 60; $i++) {
    if ($server.HasExited) { throw 'Factory failed to start' }
    if (Test-FactoryPage) { Start-Process $url; $server.WaitForExit(); exit $server.ExitCode }
    Start-Sleep -Milliseconds 500
}
throw 'Factory readiness timeout'
