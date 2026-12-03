@echo off
chcp 65001 >nul
cd /d "%~dp0"
where node >nul 2>nul || (echo Node.js가 필요해요: https://nodejs.org 에서 설치한 뒤 다시 실행해 주세요. & pause & exit /b 1)
echo 위젯에 필요한 파일을 받는 중... (처음 한 번, 1~2분)
call npm install --no-audit --no-fund || (echo 설치 실패 & pause & exit /b 1)
node setup-plugin.js
echo 끝! start.cmd 를 실행하면 위젯이 떠요.
pause
