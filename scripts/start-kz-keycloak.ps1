$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
$taskConfig = Get-Content -LiteralPath (Join-Path $taskRoot '.private/kz-local/identity.json') -Raw | ConvertFrom-Json
$env:JAVA_HOME = Join-Path $taskRoot '.tools/java/jdk-21.0.13.1+2'
$env:KC_BOOTSTRAP_ADMIN_USERNAME = $taskConfig.adminUsername
$env:KC_BOOTSTRAP_ADMIN_PASSWORD = $taskConfig.adminPassword
$env:JAVA_OPTS_APPEND = '-Xms128m -Xmx768m'
& (Join-Path $taskRoot '.tools/keycloak/keycloak-26.8.2/bin/kc.bat') start-dev --http-host=127.0.0.1 --http-port=8180 --import-realm --http-access-log-enabled=false
exit $LASTEXITCODE
