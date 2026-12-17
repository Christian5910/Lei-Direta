@echo off
setlocal
cd /d "%~dp0"
call tools\windows\python.cmd tools\diagnose_groq.py
set "RESULT=%ERRORLEVEL%"
pause
exit /b %RESULT%
