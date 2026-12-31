@echo off
rem Double-click on Windows: installs what is missing, starts Reel Maker and opens the browser.
title Reel Maker
if not exist "%~dp0app\windows-setup.ps1" (
  echo Please unzip the download first: right-click the ZIP file, choose "Extract All",
  echo then open the new folder and double-click "Start on Windows" there.
  pause
  exit /b 1
)
cd /d "%~dp0app"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0app\windows-setup.ps1"
if errorlevel 1 pause & exit /b 1
