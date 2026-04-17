@echo off
setlocal

cd /d "%~dp0"

if not exist "package.json" (
  echo package.json not found.
  echo Please place this file in the project root.
  pause
  exit /b 1
)

where npm >nul 2>nul
if errorlevel 1 (
  echo npm was not found in PATH.
  echo Please install Node.js and npm first.
  pause
  exit /b 1
)

if not exist "node_modules" (
  echo Installing dependencies...
  call npm install
  if errorlevel 1 (
    echo npm install failed.
    pause
    exit /b 1
  )
)

echo Starting Vite dev server...
call npm run dev

if errorlevel 1 (
  echo Dev server exited with an error.
  pause
  exit /b 1
)
