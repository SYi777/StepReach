@echo off
setlocal
cd /d "%~dp0"
set "PYTHON=%~dp0.venv\Scripts\python.exe"
set "SCENE=%~dp0assets\shahe_campus.xml"

if not exist "%PYTHON%" (
  echo Python environment not found: %PYTHON%
  pause
  exit /b 1
)
if not exist "%SCENE%" (
  echo Scene file not found: %SCENE%
  pause
  exit /b 1
)

"%PYTHON%" -m mujoco.viewer --mjcf="%SCENE%"
if errorlevel 1 pause
