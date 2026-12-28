@echo off
setlocal
cd /d "%~dp0"
set "PY=Backend\venv\Scripts\python.exe"
if not exist "%PY%" set "PY=.venv\Scripts\python.exe"
if not exist "%PY%" (
  echo Create Backend\venv and install requirements.txt first. See docs\OCEAN.md.
  pause
  exit /b 1
)
"%PY%" local_app.py %*
if errorlevel 1 (
  echo Check docs\OCEAN.md and your local startup log.
  pause
  exit /b 1
)
if /i "%~1"=="submit" pause
