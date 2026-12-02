@echo off
chcp 65001 >nul
cd /d "%~dp0\.."
echo ========================================
echo          PIYASACI - WINDOWS
echo ========================================
where node >nul 2>nul
if errorlevel 1 (
  echo Node.js bulunamadi.
  echo Once https://nodejs.org adresinden Node.js LTS kurun.
  echo Kurulumdan sonra bu dosyayi yeniden acin.
  pause
  exit /b 1
)
start "Piyasaci" cmd /c "node server.js"
timeout /t 2 /nobreak >nul
start "" http://localhost:4173
echo Piyasaci tarayicida acildi.
echo Sunucuyu kapatmak icin acilan Piyasaci komut penceresini kapatin.
