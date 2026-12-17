@echo off
setlocal
cd /d "%~dp0"
powershell.exe -NoLogo -NoProfile -File "%~dp0CONFIGURAR-TAILWIND.ps1"
if errorlevel 1 goto fail
call tools\windows\python.cmd tools\check_prebuilt.py
if errorlevel 1 goto fail
echo Build local pronto. Inclua dist e backend no Git; nunca inclua .env.
echo Nenhum arquivo foi enviado e nenhum deploy foi executado.
pause
exit /b 0
:fail
echo Falha na preparacao. Nao publique este build.
pause
exit /b 1
