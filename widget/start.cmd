@echo off
cd /d "%~dp0"
if not exist node_modules\electron (echo 먼저 install.cmd 를 실행해 주세요. & pause & exit /b 1)
start "" "node_modules\electron\dist\electron.exe" "%~dp0."
