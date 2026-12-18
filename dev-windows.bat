@echo off
setlocal
chcp 65001 >nul
cd /d "%~dp0"
title Paperpuff FR - mode developpement
rem Lance l'appli en mode dev (rechargement a chaud). Ctrl+C pour arreter.
if not exist node_modules call npm ci || goto :fail
call npm run tauri dev
exit /b %errorlevel%

:fail
echo Echec de npm ci.
pause
exit /b 1
