@echo off
setlocal
cd /d "%~dp0" || exit /b 1
title StepReach - Dispatch simulation
if exist ".venv\Scripts\python.exe" (
  ".venv\Scripts\python.exe" -B -c "import PIL, shapely" >nul 2>&1
  if not errorlevel 1 goto venv
)
python -B -c "import PIL, shapely" >nul 2>&1
if not errorlevel 1 goto python
py -3 -B -c "import PIL, shapely" >nul 2>&1
if not errorlevel 1 goto py
echo Python, Pillow or Shapely is missing. Opening the offline replay.
echo See docs\dispatch_demo.md for interactive mode.
start "" "%~dp0demo3d\StepReach-3D.html"
exit /b 0

:venv
".venv\Scripts\python.exe" -B serve_demo.py
goto done

:python
python -B serve_demo.py
goto done

:py
py -3 -B serve_demo.py

:done
if errorlevel 1 pause
