@echo off
cd /d "%~dp0"
set DEMO_HOST=127.0.0.1
call npm run demo -- --open
