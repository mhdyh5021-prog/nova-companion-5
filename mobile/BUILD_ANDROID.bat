@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoProfile -ExecutionPolicy Bypass -File "%~dp0tools\build_android.ps1"
if errorlevel 1 (
  echo.
  echo Nova Android build failed. Read the error above and BUILD_ANDROID_REPORT.txt.
  pause
  exit /b 1
)
echo.
echo Nova Android debug APK build completed.
echo Output folder: %~dp0NOVA_ANDROID_OUTPUT
pause
