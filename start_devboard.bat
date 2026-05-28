@echo off
TITLE 📊 DevBoard Real-Time Suite Launcher
COLOR 0B
CLS

echo ======================================================
echo          📊 DEVBOARD REAL-TIME COLLAB SUITE
echo ======================================================
echo.
echo [0/4] Clearing Zombie Processes on Port 5000...
for /f "tokens=5" %%a in ('netstat -aon ^| findstr :5000 ^| findstr LISTENING') do (
    taskkill /f /pid %%a 2>nul
)
echo ✅ Port 5000 cleared and ready.
echo.

echo [1/4] Checking System Prerequisites...
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo.
    echo ❌ ERROR: Node.js is not found on your system PATH.
    echo Please download and install Node.js from: https://nodejs.org/
    echo Once installed, restart your command prompt and run this script again.
    echo.
    pause
    exit /b
)
echo ✅ Node.js is installed on your system.
echo.

echo [2/4] Checking Dependencies...
if not exist "node_modules\" (
    echo 📂 Installing dev dependencies across root, backend, and frontend...
    echo ⏳ This may take a moment. Please wait...
    call npm run install-all
    echo ✅ Dependencies installed successfully.
) else (
    echo ✅ Dependencies already installed.
)
echo.

echo [3/4] Running Offline Fallback Database Integrations Suite...
echo ⏳ Launching test_api.js...
echo ------------------------------------------------------
call node test_api.js
echo ------------------------------------------------------
echo.

echo [4/4] Spinning Up DevBoard Hot-Reload Server...
echo 🌐 Open your browser at: http://localhost:3000
echo.
echo 💡 Press Ctrl+C at any time in this window to stop the servers.
echo 🚀 Launching Dev Server (concurrently)...
echo.

:: Open default browser after a brief delay to let servers bind ports
start /b cmd /c "timeout /t 5 >nul && start http://localhost:3000"

:: Start the application
call npm run dev
pause
