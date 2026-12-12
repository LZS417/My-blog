@echo off
setlocal
cd /d "%~dp0"
where.exe npm.cmd >nul 2>nul
if errorlevel 1 (
  echo Please install Node.js 22 or later from https://nodejs.org/
  pause
  exit /b 1
)
if not exist "node_modules\@toast-ui\editor\package.json" (
  call npm.cmd ci
  if errorlevel 1 (
    pause
    exit /b 1
  )
)
call npm.cmd run docs:dev -- --open
if errorlevel 1 pause
