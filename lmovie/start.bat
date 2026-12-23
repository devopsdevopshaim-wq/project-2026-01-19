@echo off
setlocal
cd /d "%~dp0"
title LMOVIE
if exist ".venv\Scripts\python.exe" goto run
set "PY="
py -3 -c "import sys;sys.exit(sys.version_info<(3,9))" >nul 2>&1 && set "PY=py -3"
if not defined PY python -c "import sys;sys.exit(sys.version_info<(3,9))" >nul 2>&1 && set "PY=python"
if not defined PY (
  echo Python 3.9 or newer is needed. Install it from https://www.python.org/downloads/
  echo Mark "Add python.exe to PATH", then run this file again.
  pause
  exit /b 1
)
echo First run: preparing LMOVIE...
%PY% -m venv .venv
if errorlevel 1 goto failed
:run
".venv\Scripts\python.exe" -c "import imageio_ffmpeg" >nul 2>&1 || ".venv\Scripts\python.exe" -m pip install --quiet imageio-ffmpeg
if errorlevel 1 goto failed
".venv\Scripts\python.exe" lmovie.py
pause
exit /b
:failed
echo Setup failed. Check the internet connection and run again.
pause
exit /b 1
