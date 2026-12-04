param(
    [ValidateSet(8180, 8181)][int]$Port = 8180,
    [ValidateSet('gradeup_synthetic_auth', 'gradeup_synthetic_auth_restore')][string]$Database = 'gradeup_synthetic_auth'
)
$ErrorActionPreference = 'Stop'
$taskRoot = Split-Path -Parent $PSScriptRoot
$taskIdentity = Get-Content -LiteralPath (Join-Path $taskRoot '.private/kz-local/identity.json') -Raw | ConvertFrom-Json
$taskDatabase = Get-Content -LiteralPath (Join-Path $taskRoot '.private/native-postgres/config.json') -Raw | ConvertFrom-Json
$env:JAVA_HOME = Join-Path $taskRoot '.tools/java/jdk-21.0.13.1+2'
$env:KC_BOOTSTRAP_ADMIN_USERNAME = $taskIdentity.adminUsername
$env:KC_BOOTSTRAP_ADMIN_PASSWORD = $taskIdentity.adminPassword
$env:KC_DB_USERNAME = 'synthetic_auth'
$env:KC_DB_PASSWORD = $taskDatabase.authPassword
$env:KC_DB_URL = 'jdbc:postgresql://127.0.0.1:5433/' + $Database
$env:JAVA_OPTS_APPEND = '-Xms128m -Xmx768m'
& (Join-Path $taskRoot '.tools/keycloak/keycloak-26.8.2/bin/kc.bat') start-dev --db=postgres --http-host=127.0.0.1 --http-port=$Port --import-realm --http-access-log-enabled=false --db-pool-initial-size=1 --db-pool-min-size=1 --db-pool-max-size=8
exit $LASTEXITCODE
