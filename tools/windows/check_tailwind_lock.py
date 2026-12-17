"""Read npm lockfiles without PowerShell's empty-property-name limitation."""
import argparse
import json
import re
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parents[2]
VERSION = '3.4.19'
WINDOWS_ASSETS = {'AMD64': 'tailwindcss-windows-x64.exe', 'ARM64': 'tailwindcss-windows-arm64.exe'}


def expected_digest(root, asset):
    if asset not in WINDOWS_ASSETS.values():
        raise ValueError('Executavel Windows nao previsto.')
    def read(name):
        return json.loads((root / name).read_text(encoding='utf-8-sig'))
    package = read('package.json')
    lock = read('package-lock.json')
    release = read('tools/tailwind-release.json')
    versions = (package['devDependencies']['tailwindcss'],
                lock['packages']['']['devDependencies']['tailwindcss'],
                lock['packages']['node_modules/tailwindcss']['version'],
                release['version'])
    if any(v != VERSION for v in versions):
        raise ValueError('Versoes fixadas do Tailwind divergentes: ' + repr(versions))
    digest = release['assets'][asset]
    if not isinstance(digest, str) or not re.fullmatch(r'[a-f0-9]{64}', digest):
        raise ValueError('SHA-256 esperado ausente ou invalido.')
    return digest


if __name__ == '__main__':
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('asset', choices=list(WINDOWS_ASSETS.values()))
    args = parser.parse_args()
    try:
        print(expected_digest(ROOT, args.asset))
    except (OSError, ValueError, KeyError, TypeError) as e:
        print('ERRO na verificacao do manifesto:', e, file=sys.stderr)
        sys.exit(1)
