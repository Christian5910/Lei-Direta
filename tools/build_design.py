"""Vendor a small locally hosted Bootstrap Icons sprite from the pinned package."""
from pathlib import Path
import xml.etree.ElementTree as E
import shutil
from PIL import Image
ROOT=Path(__file__).resolve().parents[1]
ICONS=ROOT/'node_modules'/'bootstrap-icons'
N='http://www.w3.org/2000/svg'
E.register_namespace('',N)
t=lambda n:f'{{{N}}}{n}'
data={'search':'search','up':'arrow-up','sun':'sun','moon':'moon-stars','contrast':'circle-half',
 'grid':'grid','book':'journal-text','shield':'shield-check','globe':'globe','list':'list-ul',
 'bookmark':'bookmark','download':'download','external':'box-arrow-up-right','chevron':'chevron-right',
 'arrow':'arrow-up-right','sliders':'sliders','calculator':'calculator','clock':'clock','note':'pencil-square',
 'link':'link-45deg','print':'printer'}
sprite=E.Element(t('svg'))
for id,file in data.items():
 doc=E.parse(ICONS/'icons'/f'{file}.svg').getroot()
 sym=E.SubElement(sprite,t('symbol'),id=id,viewBox=doc.attrib['viewBox'])
 for child in doc:
  assert child.tag in (t('path'),t('circle'),t('rect')),child.tag
  sym.append(child)
(ROOT/'assets'/'icons.svg').write_bytes(E.tostring(sprite,encoding='utf-8'))
shutil.copyfile(ICONS/'LICENSE',ROOT/'assets'/'LICENSE-bootstrap-icons.txt')
# Identity icons are generated once from the supplied artwork and preserved as source assets.
# Do not replace them when refreshing the Bootstrap Icons sprite.
for file,size in [('pwa-192.png',192),('pwa-512.png',512),('pwa-maskable-512.png',512),('apple-touch-icon.png',180)]:
    assert Image.open(ROOT/'assets'/file).size==(size,size),file
print(f'{len(data)} Bootstrap Icons; identidade CP07 preservada')
