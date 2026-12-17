@echo off
setlocal
cd /d "%~dp0"
call tools\windows\python.cmd server.py --port 8010 --open %*
set "RESULT=%ERRORLEVEL%"
pause
exit /b %RESULT%
