@echo off
rem First double-click on Windows: installs Reel Maker on this PC and adds a Reel Maker icon to the Desktop.
title Reel Maker
set "SETUP=%~dp0app\windows-setup.ps1"
if exist "%SETUP%" goto start
rem Opened from inside the ZIP file. If Reel Maker is already installed, just start it.
set "SETUP=%LOCALAPPDATA%\ReelMaker\app\windows-setup.ps1"
if exist "%SETUP%" goto start
echo Please unzip the download first: right-click the ZIP file, choose "Extract All",
echo then open the new folder and double-click "Start on Windows" there.
pause
exit /b 1

:start
powershell -NoProfile -ExecutionPolicy Bypass -File "%SETUP%"
if errorlevel 1 pause & exit /b 1
