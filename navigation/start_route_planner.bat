@echo off
cd /d "%~dp0\.."
where py >nul 2>nul
if %errorlevel%==0 (
  py -3 navigation\route_planner_server.py
) else (
  python navigation\route_planner_server.py
)
if errorlevel 1 pause
