@echo off
setlocal
py -3 -c "import sys; sys.exit(0 if sys.version_info >= (3,10) else 1)" >nul 2>nul
if not errorlevel 1 goto launcher
python -c "import sys; sys.exit(0 if sys.version_info >= (3,10) else 1)" >nul 2>nul
if not errorlevel 1 goto python
 echo Python 3.10 ou superior nao encontrado. Instale pelo site python.org se desejar.
exit /b 2
:launcher
py -3 %*
exit /b %ERRORLEVEL%
:python
python %*
exit /b %ERRORLEVEL%
