"""Optional laboratory assets. Nothing executes from these archives during preparation."""
import argparse
import hashlib
import json
import shutil
import tarfile
import tempfile
from pathlib import Path
from urllib.parse import urlsplit
from urllib.request import Request, urlopen

HERE = Path(__file__).resolve().parent
LOCK = json.loads((HERE / 'model-lock.json').read_text(encoding='utf-8'))
TARBALL = 'huggingface-transformers-3.8.1.tgz'
TARGET = 'model_qint8_avx512_vnni.onnx'

def sha(path, method='sha256'):
    with path.open('rb') as file:
        return hashlib.file_digest(file, method).hexdigest()

def fetch(url, path, expected, method='sha256', size=None):
    path.parent.mkdir(parents=True, exist_ok=True)
    temporary = path.with_suffix(path.suffix + '.part')
    try:
        with urlopen(Request(url, headers={'User-Agent':'Lei-Direta-neural-local/2.3'}), timeout=120) as res:
            if urlsplit(res.geturl()).scheme != 'https':
                raise ValueError('A resposta final não foi HTTPS')
            with temporary.open('wb') as out:
                total = 0
                while data := res.read(1 << 20):
                    total += len(data)
                    if total > (size or 200_000_000):
                        raise ValueError('Tamanho máximo do arquivo excedido')
                    out.write(data)
        if (size is not None and temporary.stat().st_size != size) or sha(temporary, method) != expected:
            raise ValueError('O arquivo não corresponde à versão fixada')
        temporary.replace(path)
    finally:
        temporary.unlink(missing_ok=True)
    return path

def extract(tar, member, dest):
    info = tar.getmember(member)
    if not info.isfile():
        raise RuntimeError('Entrada de pacote inválida')
    with dest.open('wb') as out, tar.extractfile(info) as src:
        shutil.copyfileobj(src, out)

def prepare(runtime, model_input=None, npm_tar=None):
    runtime.mkdir(parents=True, exist_ok=True)
    with tempfile.TemporaryDirectory(dir=runtime) as staging:
        cache = Path(staging)
        for file, (size, expected) in LOCK['files'].items():
            output = runtime / 'model' / ('onnx/model_quantized.onnx' if file == TARGET else file)
            if output.exists() and output.stat().st_size == size and sha(output) == expected:
                continue
            if model_input:
                src = model_input / file
                if src.stat().st_size != size or sha(src) != expected:
                    raise ValueError('Arquivo local de modelo sem integridade: ' + file)
                output.parent.mkdir(parents=True, exist_ok=True)
                shutil.copy2(src, output)
            else:
                url = f"https://huggingface.co/{LOCK['model']}/resolve/{LOCK['revision']}/onnx/{file}"
                fetch(url, output, expected, size=size)
            print('OK ' + file, flush=True)
        expected = LOCK['runtime']['packageSha512']
        package = npm_tar or fetch(
            'https://registry.npmjs.org/@huggingface/transformers/-/transformers-3.8.1.tgz',
            cache / TARBALL, expected, 'sha512')
        if sha(package, 'sha512') != expected:
            raise ValueError('Pacote runtime local sem integridade')
        (runtime / 'vendor').mkdir(exist_ok=True)
        with tarfile.open(package) as tar:
            for f in LOCK['runtime']['browserFiles']:
                extract(tar, 'package/dist/' + f, runtime / 'vendor' / f)
            extract(tar, 'package/LICENSE', runtime / 'vendor' / 'LICENSE-transformers.txt')
    expected = {'model/' + ('onnx/model_quantized.onnx' if name == TARGET else name) for name in LOCK['files']}
    expected.update('vendor/' + name for name in (*LOCK['runtime']['browserFiles'],'LICENSE-transformers.txt'))
    assets = {f:[(runtime / f).stat().st_size, sha(runtime / f)] for f in sorted(expected)}
    manifest = {'assetBytes': sum(size for size, _ in assets.values()), 'assets': assets,
                'revision': LOCK['revision'], 'runtimeVersion': LOCK['runtime']['version']}
    (runtime / 'manifest.json').write_text(json.dumps(manifest, indent=2) + '\n', encoding='utf-8')
    return manifest

if __name__ == '__main__':
    p = argparse.ArgumentParser(description=__doc__)
    p.add_argument('--runtime', type=Path, required=True)
    p.add_argument('--model-input', type=Path)
    p.add_argument('--npm-tar', type=Path)
    p.add_argument('--confirm-download', action='store_true',
                   help='autoriza os downloads públicos fixados, aproximadamente 151 MiB em disco após extração')
    a = p.parse_args()
    if not a.confirm_download and not (a.model_input and a.npm_tar):
        p.error('Use --confirm-download ou forneça o modelo e o pacote npm já baixados.')
    print(json.dumps(prepare(a.runtime, a.model_input, a.npm_tar), indent=2))
