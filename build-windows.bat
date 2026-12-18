@echo off
setlocal EnableExtensions
chcp 65001 >nul
cd /d "%~dp0"
title Paperpuff FR - compilation Windows

echo.
echo  ============================================================
echo   Paperpuff (fork local FR) - installation et compilation
echo  ============================================================
echo.

rem ---------- 1. Outils requis ----------
set "MISSING="
where node >nul 2>nul || set "MISSING=%MISSING% node"
where cargo >nul 2>nul || set "MISSING=%MISSING% rust"
set "VSWHERE=%ProgramFiles(x86)%\Microsoft Visual Studio\Installer\vswhere.exe"
set "HASVC="
where cl >nul 2>nul && set "HASVC=1"
if exist "%VSWHERE%" for /f "usebackq delims=" %%i in (`"%VSWHERE%" -products * -requires Microsoft.VisualStudio.Component.VC.Tools.x86.x64 -property installationPath`) do set "HASVC=1"
if not defined HASVC set "MISSING=%MISSING% msvc"

if not "%MISSING%"=="" (
  echo  Outils manquants :%MISSING%
  echo.
  where winget >nul 2>nul
  if errorlevel 1 (
    echo  winget est introuvable. Installe manuellement :
    echo    - Node.js LTS      : https://nodejs.org
    echo    - Rust ^(rustup^)    : https://rustup.rs
    echo    - Build Tools C++  : https://visualstudio.microsoft.com/visual-cpp-build-tools/
    echo  puis relance ce script.
    goto :fail
  )
  choice /C ON /M " Les installer maintenant avec winget (O = oui, N = non)"
  if errorlevel 2 goto :fail
  echo %MISSING% | find "node" >nul && winget install -e --id OpenJS.NodeJS.LTS --accept-source-agreements --accept-package-agreements
  echo %MISSING% | find "rust" >nul && winget install -e --id Rustlang.Rustup --accept-source-agreements --accept-package-agreements
  echo %MISSING% | find "msvc" >nul && winget install -e --id Microsoft.VisualStudio.2022.BuildTools --accept-source-agreements --accept-package-agreements --override "--wait --passive --add Microsoft.VisualStudio.Workload.VCTools --includeRecommended"
  echo.
  echo  Installation terminee. FERME cette fenetre, ouvre-en une nouvelle
  echo  ^(pour recharger le PATH^) puis relance build-windows.bat.
  pause
  exit /b 0
)

for /f "delims=" %%v in ('node -v') do echo  Node   : %%v
for /f "delims=" %%v in ('cargo -V') do echo  Cargo  : %%v

rem ---------- 2. Ollama (facultatif) ----------
where ollama >nul 2>nul
if errorlevel 1 (
  echo  Ollama : non detecte. L'appli marchera avec le moteur hors ligne,
  echo           installe Ollama ^(https://ollama.com^) pour l'IA locale.
) else (
  echo  Ollama : detecte. Modeles installes :
  ollama list
)
echo.

rem ---------- 3. Dependances + tests ----------
echo  [1/3] Installation des dependances npm...
call npm ci || goto :fail

echo  [2/3] Verification et tests...
call npm run typecheck || goto :fail
call npm test || goto :fail

rem ---------- 4. Compilation ----------
echo  [3/3] Compilation de l'installeur (la 1re fois peut prendre 10-20 min)...
call npm run tauri build -- --bundles nsis,msi || goto :fail

if not exist installeurs mkdir installeurs
copy /Y "src-tauri\target\release\bundle\nsis\*.exe" installeurs\ >nul
copy /Y "src-tauri\target\release\bundle\msi\*.msi" installeurs\ >nul

echo.
echo  ============================================================
echo   OK ! Installeurs copies dans le dossier "installeurs" :
dir /b installeurs
echo  ============================================================
start "" "%~dp0installeurs"
pause
exit /b 0

:fail
echo.
echo  *** Echec. Lis le message ci-dessus (ou copie-le a Claude). ***
pause
exit /b 1
