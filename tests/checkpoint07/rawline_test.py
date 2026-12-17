"""Offline tests for ZIP installer. Synthetic WOFF2 headers, not real font render tests."""
import sys,tempfile,json,unittest,urllib.error
from io import BytesIO
from pathlib import Path
from zipfile import ZipFile, ZIP_DEFLATED
from unittest.mock import patch
sys.path.insert(0,str(Path(__file__).resolve().parents[2]/'tools/windows'))
import install_rawline as raw

class TestRawline(unittest.TestCase):
 def root(self,d):
  r=Path(d);(r/'assets').mkdir();return r
 def archive(self,missing=None,invalid=None,comment=b'a'*40,extra=None):
  stream=BytesIO()
  with ZipFile(stream,'w',ZIP_DEFLATED) as z:
   z.comment=comment
   for name,path in raw.FILES.items():
    if name==missing:continue
    if name.endswith('.woff2'):
     data=bytearray(1504);data[:4]=b'wOF2';data[8:12]=len(data).to_bytes(4,'big');data[12:14]=(1).to_bytes(2,'big');data=bytes(data)
    elif name=='OFL-Rawline.txt':data=b'SIL OPEN FONT LICENSE Version 1.1'
    else:data=b'Copyright test fixture'
    z.writestr('Raleway_Fixed_Numerals-master/'+path,b'bad' if name==invalid else data)
   if extra:z.writestr(extra,b'bad')
  return stream.getvalue()
 def test_install_and_cache(self):
  with tempfile.TemporaryDirectory() as d:
   r=self.root(d);data=self.archive()
   with patch.object(raw,'get',return_value=data) as get:raw.install(r);get.assert_called_once_with(raw.URL)
   self.assertNotIn('api.github.com',raw.URL)
   self.assertIn('rawline-700.woff2',(r/'assets/rawline.css').read_text())
   meta=json.loads((r/'assets/fonts/rawline-lock.json').read_text());self.assertEqual(meta['archive_sha256'],raw.digest(data));self.assertEqual(meta['commit'],'a'*40)
   with patch.object(raw,'get',side_effect=AssertionError('network')):raw.install(r)
   (r/'assets/fonts/rawline-400.woff2').write_bytes(b'bad')
   with self.assertRaises(ValueError):raw.install(r)
 def test_manual_archive_and_missing_comment(self):
  with tempfile.TemporaryDirectory() as d:
   r=self.root(d);p=r/raw.MANUAL;p.parent.mkdir(parents=True);p.write_bytes(self.archive(comment=b''))
   with patch.object(raw,'get',side_effect=AssertionError('network')):raw.install(r);raw.install(r)
   meta=json.loads((r/'assets/fonts/rawline-lock.json').read_text());self.assertIsNone(meta['commit']);self.assertIn(meta['archive_sha256'],(r/'assets/rawline.css').read_text())
 def test_http_403_does_not_change_previous_css(self):
  with tempfile.TemporaryDirectory() as d:
   r=self.root(d);p=r/'assets/rawline.css';p.write_text('previous')
   with patch.object(raw,'get',side_effect=urllib.error.HTTPError(raw.URL,403,'rate limit exceeded',{},None)):
    with self.assertRaisesRegex(RuntimeError,'rawline-source.zip'):raw.install(r)
   self.assertEqual(p.read_text(),'previous');self.assertFalse((r/'assets/fonts').exists())
 def test_missing_or_invalid_files(self):
  for data in (self.archive(missing='rawline-500.woff2'),self.archive(invalid='OFL-Rawline.txt'),self.archive(invalid='rawline-800.woff2')):
   with self.subTest(data=len(data)),tempfile.TemporaryDirectory() as d:
    r=self.root(d);p=r/'assets/rawline.css';p.write_text('previous')
    with patch.object(raw,'get',return_value=data):
     with self.assertRaises(ValueError):raw.install(r)
    self.assertEqual(p.read_text(),'previous');self.assertFalse((r/'assets/fonts').exists())
 def test_legacy_lock(self):
  with tempfile.TemporaryDirectory() as d:
   r=self.root(d);fonts=r/'assets/fonts';fonts.mkdir();files,_=raw.read_archive(self.archive())
   for n,b in files.items():(fonts/n).write_bytes(b)
   (fonts/'rawline-lock.json').write_text(json.dumps({'repository':raw.REPO,'commit':'b'*40,'sha256':{n:raw.digest(b) for n,b in files.items()}}))
   with patch.object(raw,'get',side_effect=AssertionError('network')):raw.install(r)
 def test_invalid_binary(self):
  with self.assertRaises(ValueError):raw.check('rawline-400.woff2',b'bad')
 def test_unrelated_tree_rejected(self):
  with self.assertRaises(ValueError):raw.read_archive(self.archive(extra='other/evil'))
 def test_unexpected_files_not_extracted(self):
  with tempfile.TemporaryDirectory() as d:
   r=self.root(d)
   with patch.object(raw,'get',return_value=self.archive(extra='Raleway_Fixed_Numerals-master/../../unwanted')):raw.install(r)
   self.assertFalse((r/'unwanted').exists());self.assertEqual(set(p.name for p in (r/'assets/fonts').iterdir()),set(raw.FILES)|{'rawline-lock.json'})
if __name__=='__main__':unittest.main(verbosity=2)
