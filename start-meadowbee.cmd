@echo off
REM Double-click launcher for MeadowBee. Kills orphaned MeadowBee servers, starts one on port 3001.
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0scripts\start-meadowbee.ps1" %*
