"""Start local UI validation; optional, explicitly authorized local dependency setup."""
import importlib.metadata
import subprocess
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
PIN = '1.57.0'
VENV = ROOT / '.tools' / 'validation-venv'
VALIDATOR = ROOT / 'tests/current/validate_interface.py'
PROBE = ("import importlib.metadata, sys; from playwright.sync_api import sync_playwright; "
         "sys.exit(0 if importlib.metadata.version('playwright') == sys.argv[1] else 1)")


def ready(python):
    try:
        return subprocess.run([str(python), '-c', PROBE, PIN], stdout=subprocess.DEVNULL,
                              stderr=subprocess.DEVNULL).returncode == 0
    except OSError:
        return False


def main(args):
    local = VENV / ('Scripts/python.exe' if sys.platform == 'win32' else 'bin/python')
    if ready(local):
        chosen = local
    elif ready(sys.executable):
        chosen = sys.executable
    else:
        print(f'Para gerar evidencias, e necessario Playwright Python {PIN}.')
        print('O site continua funcionando sem ele. Nenhum navegador sera baixado.')
        print(f'A instalacao opcional usa um ambiente Python isolado em {VENV}.')
        print('Sera necessario acesso a internet para baixar Playwright e suas dependencias do PyPI.')
        try:
            consent = input('Autoriza a instalacao local agora? [S/N, padrao N]: ').strip().lower()
        except (EOFError, KeyboardInterrupt):
            consent = ''
        if consent not in ('s', 'sim'):
            print('Instalacao nao autorizada. Validacao nao executada. Use ABRIR.cmd para navegar.')
            return 2
        try:
            if not local.is_file():
                subprocess.run([sys.executable, '-m', 'venv', str(VENV)], check=True)
            subprocess.run([str(local), '-m', 'pip', '--disable-pip-version-check', 'install', f'playwright=={PIN}'], check=True)
        except (OSError, subprocess.CalledProcessError) as e:
            print(f'Falha ao preparar ambiente local: {e}. Verifique as mensagens acima.')
            return 2
        if not ready(local):
            print('Playwright nao passou na verificacao de importacao e versao. Validacao nao executada.')
            return 2
        chosen = local
    print(f'Playwright {PIN} verificado. Iniciando a validacao com navegador instalado.', flush=True)
    try:
        return subprocess.run([str(chosen), str(VALIDATOR), *args], cwd=ROOT).returncode
    except OSError as e:
        print(f'Falha ao iniciar o validador: {e}')
        return 2


if __name__ == '__main__':
    sys.exit(main(sys.argv[1:]))
