@echo off
echo ================================
echo   FiverrRank - Starting servers
echo ================================

echo.
echo [1/2] Starting Flask backend...
start "FiverrRank Backend" cmd /k "cd backend && python server.py"

timeout /t 3

echo [2/2] Starting React frontend...
start "FiverrRank Frontend" cmd /k "cd frontend && npm run dev"

timeout /t 3

echo.
echo Both servers starting...
echo Backend : http://localhost:5000
echo Frontend: http://localhost:3000
echo.
echo Opening browser...
start http://localhost:3000
