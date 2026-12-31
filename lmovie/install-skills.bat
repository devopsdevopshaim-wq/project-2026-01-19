@echo off
chcp 65001 >nul
cd /d "%~dp0"
title Lmovie - skills and tools
set "PY="
if exist ".venv\Scripts\python.exe" set "PY=%CD%\.venv\Scripts\python.exe"
if not defined PY if exist "python.txt" set /p PY=<"python.txt"
if not defined PY goto nopython
if not exist "%PY%" goto nopython
set "PYTHONUTF8=1"
if exist "studio-ai\pro.py" "%PY%" studio-ai\pro.py
"%PY%" install_tools.py
"%PY%" skills.py
echo.
echo Open tools-shell.bat and type: claude
pause
exit /b 0

:nopython
echo Python was not found. Run install.bat (or start.bat) first, then this file again.
pause
exit /b 1
