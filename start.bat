@echo off
title AGRISM - Smart Agriculture Platform
echo ============================================
echo   AGRISM - Smart Agriculture Platform
echo ============================================
echo.

REM Check prerequisites
where node >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Node.js is not installed or not in PATH.
    pause
    exit /b 1
)

where python >nul 2>&1
if %errorlevel% neq 0 (
    echo [ERROR] Python is not installed or not in PATH.
    pause
    exit /b 1
)

echo [INFO] All prerequisites found.
echo.

REM Start Docker containers (PostgreSQL + pgAdmin)
echo [INFO] Starting Docker containers (PostgreSQL + pgAdmin)...
docker compose up -d 2>nul
if %errorlevel% neq 0 (
    echo [WARN] Docker compose failed. Make sure Docker Desktop is running.
) else (
    echo [INFO] Waiting for PostgreSQL to be ready...
    :waitdb
    docker exec agrism-db pg_isready -U postgres >nul 2>&1
    if %errorlevel% neq 0 (
        timeout /t 2 /nobreak >nul
        goto waitdb
    )
    echo [INFO] PostgreSQL is ready.
)
echo.

REM Install backend dependencies if needed
if not exist "backend\node_modules" (
    echo [INFO] Installing backend dependencies...
    cd backend
    call npm install
    cd ..
    echo.
)

REM Generate Prisma client and apply migrations
echo [INFO] Generating Prisma client...
cd backend
call npx prisma generate
echo.

echo [INFO] Applying database migrations...
call npx prisma migrate deploy
echo.
cd ..
echo.

REM Install frontend dependencies if needed
if not exist "frontend\node_modules" (
    echo [INFO] Installing frontend dependencies...
    cd frontend
    call npm install
    cd ..
    echo.
)

echo [INFO] Starting all services...
echo.

<<<<<<< HEAD
REM Start AI - Disease Prediction (port 5000)
start "AGRISM AI - Disease" cmd /c "cd /d %~dp0ai-services && echo [AI-Disease] Starting on port 5000... && python app.py"

REM Start AI - VGG16 Model (port 5002)
start "AGRISM AI - VGG16" cmd /c "cd /d %~dp0ai-services && echo [AI-VGG16] Starting on port 5002... && python app_vgg.py"

REM Give AI services a moment to boot
=======
REM Start AI - Unified Service (port 5000) — remplace Disease Prediction + Risk Assessment
start "AGRISM AI - Unified Service" cmd /c "cd /d %~dp0ai-services && echo [AI-Unified] Starting on port 5000... && python unified_app.py"

REM Give AI service a moment to boot
>>>>>>> backup-local
timeout /t 5 /nobreak >nul

REM Start Backend (port 3000) — simulation drone intégrée
start "AGRISM Backend" cmd /c "cd /d %~dp0backend && echo [Backend] Starting on port 3000... && node server.js"

REM Start Frontend (port 5173)
start "AGRISM Frontend" cmd /c "cd /d %~dp0frontend && echo [Frontend] Starting on port 5173... && npm run dev"

echo.
echo ============================================
echo   All services are starting up!
echo.
<<<<<<< HEAD
echo   AI Disease (CNN)     : http://localhost:5000 (38 classes)
echo   AI Disease (VGG16)   : http://localhost:5002 (6 classes)
=======
echo   AI Unified Service   : http://localhost:5000 (prédiction + risques)
>>>>>>> backup-local
echo   Backend API          : http://localhost:3000
echo   Frontend             : http://localhost:5173
echo   pgAdmin              : http://localhost:5050 (admin@agrism.com / admin)
echo ============================================
echo.
echo Close this window to stop the launcher.
pause
