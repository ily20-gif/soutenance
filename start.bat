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

REM ============================================================
REM  1. Install Python dependencies for AI services
REM ============================================================
echo [INFO] Installing Python AI dependencies (if needed)...
pip install -r "%~dp0ai-services\requirements.txt" -q 2>nul
echo.

REM ============================================================
REM  2. Start Docker containers (PostgreSQL + pgAdmin)
REM ============================================================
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

REM ============================================================
REM  3. Install backend dependencies + Prisma
REM ============================================================
if not exist "backend\node_modules" (
    echo [INFO] Installing backend dependencies...
    cd backend
    call npm install
    cd ..
    echo.
)

echo [INFO] Generating Prisma client...
cd backend
call npx prisma generate
echo.

echo [INFO] Applying database migrations...
call npx prisma migrate deploy
echo.
cd ..
echo.

REM ============================================================
REM  4. Install frontend dependencies
REM ============================================================
if not exist "frontend\node_modules" (
    echo [INFO] Installing frontend dependencies...
    cd frontend
    call npm install
    cd ..
    echo.
)

echo [INFO] Starting all services...
echo.

REM ============================================================
REM  5. Start AI services needed for LiveMonitoring
REM ============================================================

REM LiveMonitoring - Drone Simulator Service (port 5102)
REM Fournit flux WebSocket + images drone pour le mode drone
REM Connecté via: http://localhost:5102
start "AGRISM Drone Service" cmd /c "cd /d %~dp0ai-services && title AGRISM Drone Service && echo [Drone] Starting on port 5102... && python drone_app.py"

REM LiveMonitoring - YOLO Detection (port 5101)
REM Détection d'objets pour le mode vidéo de démonstration
REM Utilisé via backend: POST /api/detect-yolo
start "AGRISM YOLO Detection" cmd /c "cd /d %~dp0ai-services && title AGRISM YOLO && echo [YOLO] Starting on port 5101... && python yolo_service.py"

REM LiveMonitoring - Simulation trame drone (port 5100)
REM Analyse vidéo avancée (optionnel)
start "AGRISM Video Analysis" cmd /c "cd /d %~dp0ai-services && title AGRISM Video && echo [Video] Starting on port 5100... && python video_analysis.py"

REM ============================================================
REM  6. Start other AI services (optional)
REM ============================================================

REM Disease Prediction CNN (port 5000) - pour Upload ^& Analyze
start "AGRISM Disease CNN" cmd /c "cd /d %~dp0ai-services && title AGRISM CNN && echo [CNN] Starting on port 5000... && python app.py"

REM VGG16 Model (port 5002) - alternative disease detection
start "AGRISM Disease VGG16" cmd /c "cd /d %~dp0ai-services && title AGRISM VGG16 && echo [VGG16] Starting on port 5002... && python app_vgg.py"

REM Risk Prediction (port 5001) - pour Data Prediction
start "AGRISM Risk Prediction" cmd /c "cd /d %~dp0ai-services && title AGRISM Risk && echo [Risk] Starting on port 5001... && python risk_app.py"

REM Wait for AI services to boot
echo.
echo [INFO] Waiting for AI services to initialize...
timeout /t 6 /nobreak >nul

REM ============================================================
REM  7. Start Backend (port 3000)
REM ============================================================
REM Fournit: /api/trame (fallback drone), /api/detect-yolo (proxy YOLO),
REM          /api/predict, /api/predict-risk, /api/seed, etc.
start "AGRISM Backend" cmd /c "cd /d %~dp0backend && title AGRISM Backend && echo [Backend] Starting on port 3000... && node server.js"

REM Wait for backend
timeout /t 3 /nobreak >nul

REM ============================================================
REM  8. Start Frontend (port 5173)
REM ============================================================
start "AGRISM Frontend" cmd /c "cd /d %~dp0frontend && title AGRISM Frontend && echo [Frontend] Starting on port 5173... && npm run dev"

echo.
echo ============================================
echo   AGRISM - All services are starting up!
echo ============================================
echo.
echo   === SERVICES LIVE MONITORING ===
echo   Drone Simulator     : http://localhost:5102 (WebSocket + images)
echo   YOLO Detection      : http://localhost:5101 (POST /detect)
echo   Video Analysis      : http://localhost:5100 (POST /analyze-video)
echo.
echo   Backend API         : http://localhost:3000
echo     - /api/trame        -> Simulation drone (fallback HTTP)
echo     - /api/detect-yolo   -> Détection YOLO (proxy vers :5101)
echo.
echo   Frontend            : http://localhost:5173
echo     - Mode Drone  : WebSocket :5102 + fallback /api/trame
echo     - Mode Video  : Détection YOLO via backend :3000
echo.
echo   === AUTRES SERVICES ===
echo   Disease CNN         : http://localhost:5000 (38 classes)
echo   Disease VGG16       : http://localhost:5002 (6 classes)
echo   Risk Prediction     : http://localhost:5001 (POST /predict-risk)
echo.
echo   === BASE DE DONNEES ===
echo   PostgreSQL          : localhost:5432
echo   pgAdmin             : http://localhost:5050 (admin@agrism.com / admin)
echo.
echo   === ENTRAINEMENT YOLO ===
echo   1. Annoter : labelImg (ouvre ai-services/dataset_drone/)
echo   2. Augmenter: cd ai-services ^&^& python augment_dataset.py
echo   3. Entrainer: cd ai-services ^&^& python train_yolo.py
echo.
echo ============================================
echo Close this window to stop all services.
echo ============================================
pause
