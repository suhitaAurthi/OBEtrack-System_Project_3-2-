@echo off
rem start-server.bat - starts the OBEtrack Laravel API on Windows.
rem Double-click it, or run it from the backend folder.
rem  - finds PHP (PATH, or XAMPP in D:\xampp or C:\xampp)
rem  - checks vendor\ and .env exist and that MySQL answers
rem  - picks the first port Windows lets PHP use (some PCs reserve 8000-8010)
rem  - prints the line to put in the app's .env, then starts the server
setlocal EnableDelayedExpansion
cd /d "%~dp0"

set "PHP=php"
where php >nul 2>nul
if errorlevel 1 (
  if exist "D:\xampp\php\php.exe" (set "PHP=D:\xampp\php\php.exe") else if exist "C:\xampp\php\php.exe" (set "PHP=C:\xampp\php\php.exe") else (
    echo PHP was not found. Install XAMPP or add php.exe to PATH.
    goto :end
  )
)

if not exist "vendor\autoload.php" (
  echo vendor\ is missing. Run: composer install
  goto :end
)
if not exist ".env" (
  echo .env is missing. Run: copy .env.example .env  and then  "%PHP%" artisan key:generate
  goto :end
)

echo Checking the database ...
"%PHP%" artisan migrate:status >nul 2>nul
if errorlevel 1 (
  echo.
  echo Laravel can't use the database. Check that:
  echo   1. MySQL is started in the XAMPP Control Panel
  echo   2. a database called obetrack exists ^(phpMyAdmin - New^)
  echo   3. DB_USERNAME / DB_PASSWORD in backend\.env are right
  echo   4. the tables exist: "%PHP%" artisan migrate --seed
  echo.
  "%PHP%" artisan migrate:status
  goto :end
)

set "PORT="
for %%P in (9000 8080 5000 3000 8888 7000 9090) do (
  if not defined PORT (
    "%PHP%" -r "$s=@stream_socket_server('tcp://0.0.0.0:%%P');if($s){fclose($s);exit(0);}exit(1);"
    if not errorlevel 1 set "PORT=%%P"
  )
)
if not defined PORT (
  echo Windows refused every port tried. Allow php.exe in your antivirus/firewall,
  echo or run "net stop winnat" then "net start winnat" in an Administrator terminal.
  goto :end
)

set "IP="
for /f "usebackq delims=" %%I in (`powershell -NoProfile -Command "(Get-NetIPConfiguration | Where-Object { $_.IPv4DefaultGateway -ne $null -and $_.NetAdapter.Status -eq 'Up' } | Select-Object -First 1).IPv4Address.IPAddress"`) do set "IP=%%I"
if not defined IP set "IP=localhost"

echo.
echo ============================================================
echo  OBEtrack API on port %PORT%
echo  Test in the browser:   http://localhost:%PORT%/api/me
echo     (an error page here is normal; the app gets JSON)
echo.
echo  App on this PC only - put this line in the project .env file:
echo     EXPO_PUBLIC_API_URL=http://localhost:%PORT%
echo  App on your phone too (same Wi-Fi) - use this line instead:
echo     EXPO_PUBLIC_API_URL=http://%IP%:%PORT%
echo  then start the app with:  npx expo start -c
echo  Keep this window open. Ctrl+C stops the server.
echo ============================================================
echo.
"%PHP%" artisan serve --host 0.0.0.0 --port %PORT%

:end
echo.
pause
