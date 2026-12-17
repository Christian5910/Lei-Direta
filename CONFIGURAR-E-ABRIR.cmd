@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoLogo -NoProfile -File "%~dp0CONFIGURAR-TAILWIND.ps1" -Abrir %*
set "RESULT=%ERRORLEVEL%"
if not "%RESULT%"=="0" echo Falha. Verifique a mensagem acima. Nenhuma politica do Windows foi alterada.
pause
exit /b %RESULT%
