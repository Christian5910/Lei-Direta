"""Portable regression for CP06 Windows launcher fixes; no network or installs."""
import json
import shutil
import subprocess
import sys
import tempfile
import unittest
from pathlib import Path
from unittest.mock import patch

ROOT=Path(__file__).resolve().parents[2]
sys.path.insert(0,str(ROOT/'tools/windows'))
import check_tailwind_lock as lock
import validation_bootstrap as boot

class HotfixTests(unittest.TestCase):
    def test_real_lockfile_empty_key_and_both_architectures(self):
        data=json.loads((ROOT/'package-lock.json').read_text())
        self.assertIn('',data['packages'])
        for asset in lock.WINDOWS_ASSETS.values():
            self.assertRegex(lock.expected_digest(ROOT,asset),r'^[a-f0-9]{64}$')
    def test_reject_wrong_pin_and_digest(self):
        with tempfile.TemporaryDirectory() as d:
            root=Path(d);(root/'tools').mkdir()
            for n in ('package.json','package-lock.json','tools/tailwind-release.json'):
                shutil.copyfile(ROOT/n,root/n)
            asset=lock.WINDOWS_ASSETS['AMD64'];p=root/'package-lock.json'
            data=json.loads(p.read_text());data['packages']['']['devDependencies']['tailwindcss']='4.1.10';p.write_text(json.dumps(data))
            with self.assertRaises(ValueError):lock.expected_digest(root,asset)
            shutil.copyfile(ROOT/'package-lock.json',p)
            p=root/'tools/tailwind-release.json';data=json.loads(p.read_text());data['assets'][asset]='bad';p.write_text(json.dumps(data))
            with self.assertRaises(ValueError):lock.expected_digest(root,asset)
    def test_decline_no_install(self):
        with patch.object(boot,'ready',return_value=False),patch('builtins.input',return_value='N'),patch.object(boot.subprocess,'run') as run:
            self.assertEqual(boot.main([]),2);run.assert_not_called()
    def test_use_existing_no_install(self):
        with patch.object(boot,'ready',side_effect=[False,True]),patch('builtins.input') as prompt,patch.object(boot.subprocess,'run',return_value=subprocess.CompletedProcess([],0)) as run:
            self.assertEqual(boot.main(['--quick']),0);prompt.assert_not_called();run.assert_called_once()
            self.assertEqual(run.call_args.args[0][-1],'--quick')
    def test_authorized_local_install_and_forward_options(self):
        with tempfile.TemporaryDirectory() as d,patch.object(boot,'VENV',Path(d)/'local'),patch.object(boot,'ready',side_effect=[False,False,True]),patch('builtins.input',return_value='S'),patch.object(boot.subprocess,'run',return_value=subprocess.CompletedProcess([],0)) as run:
            self.assertEqual(boot.main(['--quick','--channel','msedge']),0)
            cmds=[x.args[0] for x in run.call_args_list]
            self.assertEqual(cmds[0][1:3],['-m','venv']);self.assertIn('playwright==1.57.0',cmds[1]);self.assertEqual(cmds[2][-3:],['--quick','--channel','msedge'])
    def test_reuse_local(self):
        with patch.object(boot,'ready',return_value=True),patch('builtins.input') as prompt,patch.object(boot.subprocess,'run',return_value=subprocess.CompletedProcess([],0)) as run:
            self.assertEqual(boot.main([]),0);prompt.assert_not_called();run.assert_called_once();self.assertIn('validation-venv',run.call_args.args[0][0])
    def test_install_failure_no_validation(self):
        with tempfile.TemporaryDirectory() as d,patch.object(boot,'VENV',Path(d)/'local'),patch.object(boot,'ready',return_value=False),patch('builtins.input',return_value='S'),patch.object(boot.subprocess,'run',side_effect=subprocess.CalledProcessError(1,['venv'])) as run:
            self.assertEqual(boot.main([]),2);run.assert_called_once()
    def test_launcher_contract(self):
        ps=(ROOT/'CONFIGURAR-TAILWIND.ps1').read_text();cmd=(ROOT/'VALIDAR-INTERFACE-WINDOWS.cmd').read_text()
        self.assertNotIn('| ConvertFrom-Json',ps);self.assertIn('check_tailwind_lock.py',ps);self.assertIn('tools/build_transaction.py',ps)
        self.assertIn('validation_bootstrap.py',cmd);self.assertNotIn('import playwright',cmd)
        self.assertNotIn('-ExecutionPolicy', (ROOT/'CONFIGURAR-E-ABRIR.cmd').read_text())

if __name__=='__main__':unittest.main(verbosity=2)
