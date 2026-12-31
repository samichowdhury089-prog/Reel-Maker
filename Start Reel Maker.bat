@echo off
rem Double-click on Windows: installs what is missing, starts Reel Maker and opens the browser.
title Reel Maker
cd /d "%~dp0"
powershell -NoProfile -ExecutionPolicy Bypass -File "%~dp0windows-setup.ps1"
if errorlevel 1 pause & exit /b 1
