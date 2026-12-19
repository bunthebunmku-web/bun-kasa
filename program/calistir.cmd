@echo off
title BuN Kasa - bu pencereyi kapatma
cd /d "%~dp0"
set BUN_ILK=1
:don
"%NODE%" sunucu.js
if not errorlevel 42 exit /b
if errorlevel 43 exit /b
set BUN_ILK=0
goto don
