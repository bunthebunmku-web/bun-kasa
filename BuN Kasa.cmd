@echo off
title BuN Kasa
cd /d "%~dp0program"
set "NODE=%ProgramFiles%\nodejs\node.exe"
if exist "%NODE%" goto baslat
where node >nul 2>nul
if errorlevel 1 goto kur
set "NODE=node"
goto baslat
:kur
echo Bu bilgisayarda Node.js yok. Resmi surum Microsoft winget ile kurulacak.
pause
winget install --id OpenJS.NodeJS.LTS -e --source winget
if not exist "%ProgramFiles%\nodejs\node.exe" goto olmadi
set "NODE=%ProgramFiles%\nodejs\node.exe"
:baslat
start "BuN Kasa" /min cmd /c calistir.cmd
exit /b
:olmadi
echo Kurulamadi. https://nodejs.org adresinden LTS surumunu kurup tekrar ac.
pause
