@echo off
title Kitaphana
cd /d "%~dp0"

where node >nul 2>nul
if errorlevel 1 (
  echo Node.js was not found, so accounts and My Books are turned off.
  echo Install Node.js from https://nodejs.org to use them.
  echo Opening the catalog directly...
  start "" "%~dp0public\index.html"
  pause
  exit /b
)

echo Starting Kitaphana...
start "" "http://127.0.0.1:4173"
node server.cjs
pause
