Write-Host "=========================================" -ForegroundColor Green
Write-Host "   Smart SQL Generator - Starter Script  " -ForegroundColor Green
Write-Host "=========================================" -ForegroundColor Green

# Get root path
$root = Get-Location

# ---------------- GET LOCAL IP ----------------
$localIp = Get-NetIPAddress -AddressFamily IPv4 |
    Where-Object {
        $_.IPAddress -notlike "127.*" -and
        $_.IPAddress -notlike "169.254.*" -and
        $_.PrefixOrigin -ne "WellKnown"
    } |
    Sort-Object InterfaceIndex |
    Select-Object -First 1 -ExpandProperty IPAddress

if ([string]::IsNullOrWhiteSpace($localIp)) {
    $localIp = "127.0.0.1"
}

# ---------------- FILE PATH ----------------
$filePath = "$root\NL_SQL_MAIN\app\core\constants.py"

# ---------------- HARDCODED VALUES ----------------
$newServer = "DESKTOP-JDENHU6"
$newDatabase = "proddb_11-01-2026_3"

# ---------------- VALIDATION ----------------
if ([string]::IsNullOrWhiteSpace($newServer) -or [string]::IsNullOrWhiteSpace($newDatabase)) {
    Write-Host "ERROR: Server or Database cannot be empty. Exiting..." -ForegroundColor Red
    exit
}

# ---------------- UPDATE FILE ----------------
Write-Host ""
Write-Host "Updating configuration file..." -ForegroundColor Yellow

if (!(Test-Path $filePath)) {
    Write-Host "ERROR: constants.py not found at: $filePath" -ForegroundColor Red
    exit
}

$content = Get-Content $filePath -Raw

$content = $content -replace 'SERVER\s*=\s*".*?"', "SERVER = `"$newServer`""
$content = $content -replace 'DATABASE\s*=\s*".*?"', "DATABASE = `"$newDatabase`""

Set-Content -Path $filePath -Value $content

Write-Host "SERVER updated to: $newServer" -ForegroundColor Green
Write-Host "DATABASE updated to: $newDatabase" -ForegroundColor Green

Start-Sleep -Seconds 1

# ---------------- START SERVICES ----------------
Write-Host ""
Write-Host "Starting all services..." -ForegroundColor Cyan
Write-Host "LAN access URL: http://$localIp`:8080" -ForegroundColor Green

# ---------------- UI (React) ----------------
Start-Process powershell -ArgumentList "-NoExit", "-Command", "& {
cd '$root\ai-sql-ui'

Write-Host '==== React UI Setup Started ====' -ForegroundColor Cyan

Write-Host 'Running: npm install'
npm i

if (`$LASTEXITCODE -ne 0) {
    Write-Host 'npm install FAILED' -ForegroundColor Red
} else {
    Write-Host 'npm install SUCCESS' -ForegroundColor Green
}

Write-Host 'Running: npm run dev'
npm run dev -- --host 0.0.0.0

Write-Host '==== React UI Running ====' -ForegroundColor Cyan
}"
Start-Sleep -Milliseconds 500

# ---------------- AI MODULE ----------------
Start-Process powershell -ArgumentList "-NoExit", "-Command", "& {
cd '$root\NL_SQL_MAIN'

Write-Host '==== AI Module Started ====' -ForegroundColor Yellow

Write-Host 'Running: uvicorn app.main:app'
py -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8001

Write-Host '==== AI Module Running ====' -ForegroundColor Yellow
}"

Start-Sleep -Milliseconds 500

# ---------------- DJANGO BACKEND ----------------
Start-Process powershell -ArgumentList "-NoExit", "-Command", "& {
cd '$root\sqlgenerator'

Write-Host '==== Django Setup Started ====' -ForegroundColor Magenta

Write-Host 'Running: makemigrations'
py manage.py makemigrations

Write-Host 'Running: migrate'
py manage.py migrate

Write-Host 'Running: runserver'
py manage.py runserver 0.0.0.0:8000

Write-Host '==== Django Running ====' -ForegroundColor Magenta
}"

Write-Host ""
Write-Host "All services started successfully!" -ForegroundColor Green
Write-Host "Check opened terminals for logs." -ForegroundColor Green
# Write-Host "Share this URL on your network: http://$localIp`:8080" -ForegroundColor Green




















































# Write-Host "=========================================" -ForegroundColor Green
# Write-Host "   Smart SQL Generator - Starter Script  " -ForegroundColor Green
# Write-Host "=========================================" -ForegroundColor Green

# # Get root path
# $root = Get-Location
# $localIp = Get-NetIPAddress -AddressFamily IPv4 |
#     Where-Object {
#         $_.IPAddress -notlike "127.*" -and
#         $_.IPAddress -notlike "169.254.*" -and
#         $_.PrefixOrigin -ne "WellKnown"
#     } |
#     Sort-Object InterfaceIndex |
#     Select-Object -First 1 -ExpandProperty IPAddress

# if ([string]::IsNullOrWhiteSpace($localIp)) {
#     $localIp = "127.0.0.1"
# }

# # File path
# $filePath = "$root\NL_SQL_MAIN\app\core\constants.py"

# # ---------------- USER INPUT ----------------
# Write-Host ""
# # $newServer = Read-Host "Enter SQL Server Name"
# # $newDatabase = Read-Host "Enter Database Name"
# $newServer = "DESKTOP-JDENHU6"
# $newDatabase = "proddb_11-01-2026_3"

# # ---------------- VALIDATION ----------------
# if ([string]::IsNullOrWhiteSpace($newServer) -or [string]::IsNullOrWhiteSpace($newDatabase)) {
#     Write-Host "ERROR: Server or Database cannot be empty. Exiting..." -ForegroundColor Red
#     exit
# }

# # ---------------- UPDATE FILE ---------------- 
# Write-Host ""
# Write-Host "Updating configuration file..." -ForegroundColor Yellow

# if (!(Test-Path $filePath)) {
#     Write-Host "ERROR: constants.py not found at: $filePath" -ForegroundColor Red
#     exit
# }

# # Read file
# $content = Get-Content $filePath -Raw

# # Replace values
# $content = $content -replace 'SERVER\s*=\s*".*?"', "SERVER = `"$newServer`""
# $content = $content -replace 'DATABASE\s*=\s*".*?"', "DATABASE = `"$newDatabase`""

# # Save file
# Set-Content -Path $filePath -Value $content

# Write-Host "SERVER updated to: $newServer" -ForegroundColor Green
# Write-Host "DATABASE updated to: $newDatabase" -ForegroundColor Green

# Start-Sleep -Seconds 1

# # ---------------- START SERVICES ----------------
# Write-Host ""
# Write-Host "Starting all services..." -ForegroundColor Cyan
# Write-Host "LAN access URL: http://$localIp`:8080" -ForegroundColor Green

# # ---------------- UI (React) ----------------
# Write-Host "Starting React UI..." -ForegroundColor Cyan
# Start-Process powershell -ArgumentList "-NoExit", "-Command", "
# cd '$root\ai-sql-ui';
# npm i;
# npm run dev -- --host 0.0.0.0;
# "

# Start-Sleep -Milliseconds 500

# # ---------------- AI Module ----------------
# Write-Host "Starting AI Module (FastAPI)..." -ForegroundColor Yellow
# Start-Process powershell -ArgumentList "-NoExit", "-Command", "
# cd '$root\NL_SQL_MAIN';
# py -m uvicorn app.main:app --reload --host 0.0.0.0 --port 8001;
# "

# Start-Sleep -Milliseconds 500

# # ---------------- Django Backend ----------------
# Write-Host "Starting Django Backend..." -ForegroundColor Magenta
# Start-Process powershell -ArgumentList "-NoExit", "-Command", "
# cd '$root\sqlgenerator';
# py manage.py makemigrations;
# py manage.py migrate;
# py manage.py runserver 0.0.0.0:8000;
# "

# Write-Host ""
# Write-Host "All services started successfully!" -ForegroundColor Green
# Write-Host "Check opened terminals for logs." -ForegroundColor Green
# Write-Host "Share this URL on your network: http://$localIp`:8080" -ForegroundColor Green

























































# Write-Host "Starting Smart SQL Generator Project..." -ForegroundColor Green

# # Get root path
# $root = Get-Location

# # ---------------- UI (React) ----------------
# Start-Process powershell -ArgumentList "-NoExit", "-Command", "
# cd '$root\ai-sql-ui';
# Write-Host 'Starting React UI...' -ForegroundColor Cyan;
# npm i;
# npm run dev;
# "

# # ---------------- AI Module (FastAPI) ----------------
# Start-Process powershell -ArgumentList "-NoExit", "-Command", "
# cd '$root\NL_SQL_MAIN';
# Write-Host 'Starting AI Module...' -ForegroundColor Yellow;
# py -m uvicorn app.main:app --reload --port 8001;
# "

# # ---------------- Django Backend ----------------
# Start-Process powershell -ArgumentList "-NoExit", "-Command", "
# cd '$root\sqlgenerator';
# Write-Host 'Starting Django Backend...' -ForegroundColor Magenta;
# py manage.py makemigrations;
# py manage.py migrate;
# py manage.py runserver;
# "

# Write-Host "All services are starting in separate terminals..." -ForegroundColor Green
