@echo off
title Budget Buckets
cd /d "%~dp0"

where npm >nul 2>nul
if errorlevel 1 (
    echo ERROR: Node.js not found. Install it from https://nodejs.org and rerun.
    pause
    exit /b 1
)

REM First run only: install dependencies
if not exist node_modules (
    echo Installing dependencies...
    call npm install
    if errorlevel 1 (
        pause
        exit /b 1
    )
)

echo Starting Budget Buckets at http://localhost:5180
echo Close this window to stop the app.
echo.
call npm run dev -- --open
if errorlevel 1 pause
