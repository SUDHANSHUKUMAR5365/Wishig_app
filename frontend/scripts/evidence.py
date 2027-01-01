"""Build a local review gallery from integration runs. No servers or remote URLs."""
import json, shutil, hashlib
from pathlib import Path
from zipfile import ZipFile
from PIL import Image, ImageChops, ImageStat

root=Path(__file__).resolve().parents[2]
out=root/'output/phase34'
with ZipFile(out/'Browser.zip') as z:
    for name in z.namelist():
        assert z.read(name)==(out/'extracted/verified'/name).read_bytes(), name
shutil.copytree(root/'frontend/public/guides',out/'guides',dirs_exist_ok=True)
shutil.copytree(root/'docs/reviews/polish/after',out/'previous',dirs_exist_ok=True)
hashes={}
for file in [*sorted((out/'archives').glob('*.zip')),out/'Browser.zip',out/'Owner.zip']:
    with ZipFile(file) as z:
        assert not z.testzip()
        data=json.loads(z.read('manifest.json'))
        assert len(set(z.namelist()))==len(z.namelist())
        assert not set(data['files'])-set(z.namelist())
        assert not {'lock_pin','lock_hint','user_id','token','download_policy','_id'}&data['event'].keys()
        assert 'https://' not in json.dumps(data['event'])
        hashes[file.name]=hashlib.sha256(file.read_bytes()).hexdigest()
assert hashes['Browser.zip']==hashes['polaroid.zip']==hashes['Owner.zip']
(out/'archives.json').write_text(json.dumps(hashes,indent=2))
html=['''<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Celebration QR · Review</title><style>
body{margin:40px auto;padding:0 5vw;max-width:1060px;background:#10131a;color:#fffbef;font:16px/1.6 system-ui}h1,h2{font:normal clamp(32px,5vw,54px) Georgia;color:#f4d99b;margin-top:1.3em}a{color:#f4d99b}section{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:20px;margin:24px 0}figure{margin:0}img,video{display:block;width:100%;max-height:78vh;object-fit:contain;border-radius:15px;background:#06090c}figcaption{padding:10px 0}article{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(220px,100%),1fr));gap:16px}</style>
<h1>Celebration QR</h1><p>Synthetic review · January 2027</p>
<a href="Browser.zip">Save the tested ZIP</a> · <a href="extracted/verified/index.html">Open extracted celebration</a> · <a href="cake.mp4">Cake transition</a> · <a href="controls.json">Controls</a> · <a href="alignment.json">Geometry</a> · <a href="archives.json">Checksums</a>
<h2>Guides</h2><section>''']
for name,title in [('what','WHAT · Recipient journey'),('how','HOW · Creator tutorial')]:
    html.append(f'<figure><video controls playsinline preload="none" poster="guides/{name}.jpg" src="guides/{name}.mp4"><track default kind="captions" label="English" srclang="en" src="guides/{name}.vtt"></video><figcaption>{title} · <a href="guides/{name}.vtt">Captions</a></figcaption></figure>')
def fig(path,label):
    assert (out/path).is_file(),path
    return f'<figure><a href="{path}"><img loading="lazy" src="{path}" alt="{label}"></a><figcaption>{label}</figcaption></figure>'
html.append('</section><h2>Album covers</h2><article>')
for path in sorted((out/'covers').glob('*.jpg')):
    html.append(fig('covers/'+path.name,path.stem.title()))
html.append('</article><h2>Online and offline</h2><p>Local web build with simulated services on the left. Extracted files with networking disabled on the right. Animation frames, video clocks and the final actions can differ.</p>')
diffs={}
for path in sorted((out/'offline').glob('*.jpg')):
    web=out/'online'/path.name
    a,b=Image.open(web).convert('RGB'),Image.open(path).convert('RGB')
    diffs[path.name]=round(sum(ImageStat.Stat(ImageChops.difference(a,b)).mean)/3,2)
    html.append('<h3>'+path.stem.title()+'</h3><section>'+fig('online/'+path.name,'Online')+fig('offline/'+path.name,'Offline')+'</section>')
(out/'pixel-differences.json').write_text(json.dumps(diffs,indent=2))
print(diffs)
html.append('<h2>Before and after</h2><p>Prior polish review compared with the current benchmark. Scene timing can differ.</p>')
for name in ['landing','cake','photos']:
    html.append('<section>'+fig('previous/'+name+'.jpg','Before · '+name)+fig('bench9/'+name+'.jpg','After · '+name)+'</section>')
for folder,title in [('games','More games'),('alignment','Guide layout'),('edge','Long names and legacy events'),('layout','Additional screen checks'),('download','Download safeguards')]:
    html.append('<h2>'+title+'</h2><article>')
    for path in sorted((out/folder).glob('*.jpg')):
        html.append(fig(folder+'/'+path.name,path.stem.title()))
    html.append('</article>')
(out/'index.html').write_text(''.join(html)+'</html>',encoding='utf8')
