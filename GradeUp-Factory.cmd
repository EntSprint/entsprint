@echo off
setlocal EnableExtensions DisableDelayedExpansion
cd /d "%~dp0" || goto failed
if exist ".tools\node\node-v22.23.5-win-x64\node.exe" set "PATH=%CD%\.tools\node\node-v22.23.5-win-x64;%PATH%"
if /i "%~1"=="-DisableAutoStart" goto settings
if /i "%~1"=="-DisableCloud" goto settings
where node.exe >nul 2>&1 || goto missing
node.exe scripts\factory-bootstrap.cjs || goto failed
if not "%~1"=="" goto settings
if exist "%LOCALAPPDATA%\GradeUpFactory\workers-ai.dpapi" goto settings
if exist "%LOCALAPPDATA%\GradeUpFactory\wrangler-free.txt" goto settings
node.exe scripts\open-avatar-studio.cjs || goto failed
exit /b 0
:settings
powershell.exe -NoProfile -File "%~dp0scripts\factory-windows.ps1" %*
if errorlevel 1 goto failed
exit /b 0
:missing
echo GradeUp needs Node.js 22.13 or newer with npm.
:failed
pause
exit /b 1
