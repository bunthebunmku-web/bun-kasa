# Güncelleme dosyası: python3 paket.py SURUM "not" "not" [--veri islemler.json]
import sys,json,base64,glob,os
a=sys.argv[1:];veri=[]
if '--veri' in a: i=a.index('--veri');veri=json.load(open(a[i+1]));a=a[:i]
R='/home/claude/s/kasa/program/';json.dump({'surum':a[0]},open(R+'surum.json','w'))
F=['sunucu.js','surum.json']+['ekran/'+os.path.basename(f) for f in glob.glob(R+'ekran/*')]
o=f'/mnt/user-data/outputs/BuN-Kasa-Guncelleme-{a[0].split(".")[1]}_{a[0].split(".")[0]}.json'
json.dump({'tur':'bun-kasa-guncelleme','surum':a[0],'notlar':a[1:],'dosyalar':{f:base64.b64encode(open(R+f,'rb').read()).decode() for f in F},'veri':veri},open(o,'w'),ensure_ascii=False);print(o)
