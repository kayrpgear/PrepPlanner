import json, re, subprocess, shutil, os, sys
W='/home/claude/work/app/'
out=sys.argv[1]
os.makedirs(out+'/icons',exist_ok=True)
data=json.load(open(W+'default-data.json'))
legacy=json.load(open(W+'legacy.json'))
units=json.load(open(W+'default-data.units.json'))
i18n=open(W+'i18n.js',encoding='utf-8').read()
app=open(W+'app.js',encoding='utf-8').read()
# light styles + generated dark theme + hand-made dark adjustments
subprocess.run([sys.executable, os.path.join(os.path.dirname(os.path.abspath(__file__)), 'tools', 'make_dark.py')], check=True)
dark='\n'.join(open(W+f,encoding='utf-8').read() for f in ['dark.generated.css','dark.css'])
css=open(W+'styles.css',encoding='utf-8').read()+'\n/* dark theme: screen only, printing stays light */\n@media screen{\n'+dark+'}\n'
tpl=open(W+'template.html',encoding='utf-8').read()
qr=open(W+'qr.txt').read()
qrideal=open(W+'qr_ideal.txt').read()
# 1) i18n parity
r=subprocess.run(['node','-e','global.window={};require(process.argv[1]);const d=window.PP_I18N;const a=Object.keys(d.nl),b=Object.keys(d.en);console.log(JSON.stringify({onlyNl:a.filter(k=>!(k in d.en)),onlyEn:b.filter(k=>!(k in d.nl)),n:a.length}))',W+'i18n.js'],capture_output=True,text=True)
par=json.loads(r.stdout); print('i18n keys',par['n'])
assert not par['onlyNl'] and not par['onlyEn'], par
# 2) every literal t('key') must exist
keys=set(json.loads(subprocess.run(['node','-e','global.window={};require(process.argv[1]);console.log(JSON.stringify(Object.keys(window.PP_I18N.nl)))',W+'i18n.js'],capture_output=True,text=True).stdout))
lit=set(re.findall(r"\bt\('([^']+)'",app))
missing=[k for k in lit if k not in keys and not k.endswith('.')]; assert not missing, missing
# 3) syntax check for older Safari: ES2017 only
for name,src in [('app',app),('i18n',i18n)]:
    r=subprocess.run(['node','-e','require("acorn").parse(require("fs").readFileSync(0,"utf8"),{ecmaVersion:2017})'],input=src,capture_output=True,text=True)
    assert r.returncode==0, (name,r.stderr[-500:])
print('ES2017 syntax ok')
js_units='window.PP_UNITS='+json.dumps(units,ensure_ascii=False)+';\n'
def safe(o): return json.dumps(o,ensure_ascii=False,separators=(',',':')).replace('<','\\u003c')
html=tpl.replace('/*@@CSS@@*/',css).replace('@@QRIDEAL@@',qrideal).replace('@@QR@@',qr).replace('@@DATA@@',safe(data)).replace('@@LEGACY@@',safe(legacy))
html=html.replace('/*@@I18N@@*/',(i18n+js_units).replace('</script','<\\/script')).replace('/*@@APP@@*/',app.replace('</script','<\\/script'))
assert '@@' not in html
open(out+'/PrepPlanner.html','w',encoding='utf-8').write(html)
print('PrepPlanner.html',len(html),'bytes')
# website files (optional, for iPad/iPhone via HTTPS)
ver=re.search(r"var VERSION = '([^']+)'",app).group(1)
shutil.copy(W+'web/manifest.webmanifest',out+'/manifest.webmanifest')
# 3.8.1: the website opens on the bare folder URL; index.html is the full app (PrepPlanner.html stays for old links)
shutil.copy(out+'/PrepPlanner.html',out+'/index.html')
open(out+'/sw.js','w').write(open(W+'web/sw.js').read().replace('@@VERSION@@',ver))
for f in ['icon-192.png','icon-512.png']: shutil.copy(W+'web/'+f,out+'/icons/'+f)
print('web files ok, cache version',ver)
# offline download: one HTML in the root, explanation in a subfolder
import zipfile
os.makedirs(out+'/download',exist_ok=True)
zp=out+'/download/PrepPlanner-offline.zip'
with zipfile.ZipFile(zp,'w',zipfile.ZIP_DEFLATED) as z:
    z.write(out+'/PrepPlanner.html','PrepPlanner-offline/PrepPlanner.html')
    z.write(W+'offline/LEESMIJ.txt','PrepPlanner-offline/Uitleg - Info/LEESMIJ.txt')
print('offline zip', os.path.getsize(zp))
