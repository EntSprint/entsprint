@echo off
setlocal
cd /d "%~dp0"
if not "%~1"=="" goto settings
if exist "%LOCALAPPDATA%\GradeUpFactory\workers-ai.dpapi" goto settings
where node.exe >nul 2>&1 || goto missing
node.exe -e "process.exit(Number(process.versions.node.split('.')[0]) >= 22 ? 0 : 1)" || goto missing
if not exist node_modules\sharp goto install
if not exist node_modules\playwright goto install
if exist node_modules\esbuild goto backend
:install
call npm.cmd ci --no-audit --no-fund || goto failed
:backend
if exist functions\node_modules\firebase-functions goto launch
call npm.cmd ci --prefix functions --no-audit --no-fund || goto failed
:launch
node.exe scripts/open-avatar-studio.cjs || goto failed
exit /b 0
:settings
powershell.exe -NoProfile -File "%~dp0scripts\factory-windows.ps1" %*
if errorlevel 1 goto failed
exit /b 0
:missing
echo Install Node.js 22 or newer with npm.
:failed
pause
exit /b 1
