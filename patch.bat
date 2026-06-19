@echo off
cd /d "%~dp0"
if not exist node_modules (
  echo در حال نصب وابستگی‌ها...
  call npm install
)
node patcher\patch.js %*
echo.
pause
