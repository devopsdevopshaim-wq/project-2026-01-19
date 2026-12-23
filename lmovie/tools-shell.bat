@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Lmovie - tools
set "PY="
if exist ".venv\Scripts\python.exe" set "PY=%CD%\.venv\Scripts\python.exe"
if not defined PY if exist "python.txt" set /p PY=<"python.txt"
if defined PY for %%I in ("%PY%") do set "PATH=%%~dpI;%PATH%"
set "PATH=%CD%\bin;%CD%\tools\ffmpeg\bin;%CD%\tools\node;%CD%\tools\editly\node_modules\.bin;%PATH%"
set "PYTHONUTF8=1"
echo Ready: yt-dlp, editly, ffmpeg. For all the skills type: claude
cmd /k
