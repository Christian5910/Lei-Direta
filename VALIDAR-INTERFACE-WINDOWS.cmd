@echo off
setlocal
cd /d "%~dp0"
call tools\windows\python.cmd tools\windows\validation_bootstrap.py %*
set "RESULT=%ERRORLEVEL%"
if "%RESULT%"=="0" echo Validacao concluida. Confira validacao-local.
if not "%RESULT%"=="0" echo Validacao incompleta ou com falhas. Confira as mensagens acima e, se gerada, a pasta validacao-local.
pause
exit /b %RESULT%
