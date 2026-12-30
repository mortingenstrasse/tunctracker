import glob,os,struct,wave,json,base64
from pathlib import Path
p=Path.home()/'Downloads/Sample'
names=[]
with open('build/bank.js','w') as f:
 f.write('const BANK={')
 for path in sorted(p.glob('*/*.wav')):
  w=wave.open(str(path))
  key=str(path.relative_to(p))[:-4]
  names.append(key)
  f.write(json.dumps(key)+':['+str(w.getnchannels())+','+str(w.getframerate())+',"'+base64.b64encode(w.readframes(w.getnframes())).decode()+'"],\n')
 f.write('};\n')
assert len(names)==309
