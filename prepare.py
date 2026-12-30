import json,struct,base64,re,zipfile,sys
from pathlib import Path
dst=Path('out/assets')
dst.mkdir(exist_ok=True,parents=True)
src=zipfile.ZipFile(sys.argv[1]).read('assets/bank.js').decode()
files=json.loads(re.sub(r',\s*}', '}',src[src.index('{'):src.rindex('}')+1]))
assert len(files)==309
with (dst/'bank').open('wb') as f:
 for name,(channels,rate,s) in files.items():
  b=base64.b64decode(s);f.write(struct.pack('>iii',len(b),channels,rate)+b)
(dst/'names').write_text('\n'.join(files))
