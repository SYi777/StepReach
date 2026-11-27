@echo off
setlocal
cd /d "%~dp0"
set "PYTHON=%~dp0.venv\Scripts\python.exe"
set "SCENE=%~dp0assets\shahe_campus.xml"

if not exist "%SCENE%" (
  echo Scene file not found: %SCENE%
  pause
  exit /b 1
)

if not exist "%PYTHON%" (
  echo Creating local Python environment...
  where py >nul 2>&1
  if not errorlevel 1 (
    py -3 -m venv .venv
  ) else (
    where python >nul 2>&1
    if errorlevel 1 goto setup_failed
    python -m venv .venv
  )
  if errorlevel 1 goto setup_failed
)

"%PYTHON%" -c "import mujoco, PIL, shapely" >nul 2>&1
if errorlevel 1 (
  echo Installing project dependencies...
  "%PYTHON%" -m pip install -r requirements.txt
  if errorlevel 1 goto setup_failed
)

"%PYTHON%" -m mujoco.viewer --mjcf="%SCENE%"
if errorlevel 1 pause
exit /b %errorlevel%

:setup_failed
echo Setup failed. Install Python 3 and check your internet connection, then run this file again.
pause
exit /b 1
