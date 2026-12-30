"""Small offline assembler for the Android WebView host. No external SDK required."""
from struct import pack,unpack_from
from pathlib import Path
from hashlib import sha1,sha256
import zlib,zipfile,os,io,datetime
u=lambda n:pack('<I',n&0xffffffff)
w=lambda n:pack('<H',n&65535)
def leb(n):return bytes([n]) if n<128 else bytes([(n&127)|128])+leb(n>>7)
def pad(b):return b+b'\0'*(-len(b)%4)
def manifest():
 uri='http://schemas.android.com/apk/res/android'
 attr={'name':0x01010003,'label':0x01010001,'versionCode':0x0101021b,'versionName':0x0101021c,'minSdkVersion':0x0101020c,'targetSdkVersion':0x01010270,'exported':0x01010010,'allowBackup':0x01010280,'theme':0x01010000,'hardwareAccelerated':0x010102d3,'configChanges':0x0101001f}
 ss=sorted(attr,key=attr.get)
 def idx(s):
  if s==None:return u(-1)
  if s not in ss:ss.append(s)
  return u(ss.index(s))
 def node(t,d):return w(t)+w(16)+u(len(d)+16)+u(1)+u(-1)+d
 ns=idx('android')+idx(uri)
 def el(tag,attrs={},kids=b''):
  name=idx(None)+idx(tag);a=b''
  for k,v in sorted(attrs.items(),key=lambda x:attr.get(x[0],0)):
   if type(v)==str:kind,val=3,idx(v)
   elif type(v)==bool:kind,val=18,u(-1 if v else 0)
   else:kind,val=(1 if k=='theme' else 16),u(v)
   a+=idx(None if k=='package' else uri)+idx(k)+(val if kind==3 else u(-1))+w(8)+bytes([0,kind])+val
  return node(0x102,name+w(20)*2+w(len(attrs))+b'\0'*6+a)+kids+node(0x103,name)
 launch=el('intent-filter',{},el('action',{'name':'android.intent.action.MAIN'})+el('category',{'name':'android.intent.category.LAUNCHER'}))
 act=el('activity',{'name':'app.tunc.Main','exported':True,'configChanges':0x4a0},launch)
 app=el('application',{'label':'Tunc Tracker','theme':0x01030006,'allowBackup':False,'hardwareAccelerated':True},act)
 body=node(0x100,ns)+el('manifest',{'package':'app.tunc','versionCode':1,'versionName':'0.1'},el('uses-sdk',{'minSdkVersion':29,'targetSdkVersion':34})+el('uses-permission',{'name':'android.permission.RECORD_AUDIO'})+el('uses-permission',{'name':'android.permission.MODIFY_AUDIO_SETTINGS'})+app)+node(0x101,ns)
 data=off=b''
 for s in ss:off+=u(len(data));data+=w(len(s))+s.encode('utf-16le')+w(0)
 data=pad(data)
 pool=w(1)+w(28)+u(28+len(off)+len(data))+u(len(ss))+u(0)*2+u(28+len(off))+u(0)+off+data
 ids=w(0x180)+w(8)+u(8+4*len(attr))+b''.join(u(attr[s]) for s in ss[:len(attr)])
 return w(3)+w(8)+u(8+len(pool+ids+body))+pool+ids+body
A='Lapp/tunc/Main;';C='Lapp/tunc/Chrome;';J='Lapp/tunc/Save;';O='Ljava/lang/Object;';S='Ljava/lang/String;';V='V';I='I';Z='Z'
ACT='Landroid/app/Activity;';CON='Landroid/content/Context;';IT='Landroid/content/Intent;';WV='Landroid/webkit/WebView;';WC='Landroid/webkit/WebChromeClient;';WS='Landroid/webkit/WebSettings;';PR='Landroid/webkit/PermissionRequest;';F='Landroid/webkit/WebChromeClient$FileChooserParams;';CB='Landroid/webkit/ValueCallback;';OS='Ljava/io/OutputStream;';URI='Landroid/net/Uri;';RES='Landroid/content/ContentResolver;';CV='Landroid/content/ContentValues;';JS='Landroid/webkit/JavascriptInterface;';WVC='Landroid/webkit/WebViewClient;'
classes={A:ACT,C:WC,J:O}
fields=set();methods=set();defs={};strings=set();types={JS};ann=set()
def method(cls,name,ret,*args):
 m=(cls,name,(ret,args));methods.add(m);return m
def fld(c,n,t):
 f=(c,n,t);fields.add(f);return f
pending=fld(A,'permission',PR)
activity=fld(C,'activity',A);callback=fld(A,'callback',CB);context=fld(J,'activity',A);out=fld(J,'out',OS)
def define(c,n,r,*a,js=False):
 global code
 m=method(c,n,r,*a);code=[];defs[m]=code
 if js:ann.add(m)
def emit(*x):code.append(lambda:list(x))
def call(k,c,n,r,args,regs,dest=None):
 m=method(c,n,r,*args);op={'v':0x6e,'s':0x71,'d':0x70,'i':0x72,'super':0x6f}[k]
 assert len(regs)<=4
 code.append(lambda:[op+len(regs)*4096,mi(m),sum(v<<(4*j) for j,v in enumerate(regs))])
 if dest!=None:emit((0x0a if r in [I,Z] else 0x0c)+dest*256)
def new(v,c):
 types.add(c);code.append(lambda:[0x22+256*v,ti(c)])
def string(v,s):
 strings.add(s);code.append(lambda:[0x1a+v*256,si(s)])
def const(v,n):emit(0x13+v*256,n)
def field(op,v,b,f):code.append(lambda:[op+v*256+b*4096,fi(f)])
def get(v,b,f):field(0x54,v,b,f)
def put(v,b,f):field(0x5b,v,b,f)
def init(c,*r):call('d',c,'<init>',V,[],list(r))
for cls,sup in classes.items():
 define(cls,'<init>',V);init(sup,9);emit(14)
# Register file always has 10 slots, arguments occupy last slots.
define(A,'onCreate',V,'Landroid/os/Bundle;')
call('super',ACT,'onCreate',V,['Landroid/os/Bundle;'],[8,9])
new(0,WV);call('d',WV,'<init>',V,[CON],[0,8])
call('v',WV,'getSettings',WS,[],[0],1)
const(2,1)
for n in ['setJavaScriptEnabled','setDomStorageEnabled']:call('v',WS,n,V,[Z],[1,2])
const(2,0)
for n in ['setAllowFileAccess','setAllowContentAccess','setAllowFileAccessFromFileURLs','setAllowUniversalAccessFromFileURLs']:call('v',WS,n,V,[Z],[1,2])
new(3,C);init(C,3);put(8,3,activity);call('v',WV,'setWebChromeClient',V,[WC],[0,3])
new(3,WVC);init(WVC,3);call('v',WV,'setWebViewClient',V,[WVC],[0,3])
new(3,J);init(J,3);put(8,3,context);string(4,'Tunc')
call('v',WV,'addJavascriptInterface',V,[O,S],[0,3,4])
call('v',ACT,'setContentView',V,['Landroid/view/View;'],[8,0])
string(1,'file:///android_asset/index.html');call('v',WV,'loadUrl',V,[S],[0,1]);emit(14)
define(C,'onPermissionRequest',V,PR)
get(0,8,activity);string(1,'android.permission.RECORD_AUDIO')
call('v',CON,'checkSelfPermission',I,[S],[0,1],2)
emit(0x238,16) # if-eqz v2, granted
const(2,1);types.add('['+S);code.append(lambda:[0x2323,ti('['+S)])
const(4,0);emit(0x14d,0x403)
put(9,0,pending);call('v',ACT,'requestPermissions',V,['['+S,I],[0,3,2]);emit(14)
call('v',PR,'getResources','['+S,[],[9],1);call('v',PR,'grant',V,['['+S],[9,1]);emit(14)
define(A,'onRequestPermissionsResult',V,I,'['+S,'[I')
get(0,6,pending);emit(0x38,25)
const(1,0);put(1,6,pending);string(1,'android.permission.RECORD_AUDIO')
call('v',CON,'checkSelfPermission',I,[S],[6,1],2)
emit(0x238,6);call('v',PR,'deny',V,[],[0]);emit(14)
call('v',PR,'getResources','['+S,[],[0],1);call('v',PR,'grant',V,['['+S],[0,1]);emit(14)
define(C,'onShowFileChooser',Z,WV,CB,F)
get(0,6,activity);put(8,0,callback);call('v',F,'createIntent',IT,[],[9],1);const(2,2);call('v',ACT,'startActivityForResult',V,[IT,I],[0,1,2]);const(0,1);emit(15)
define(A,'onActivityResult',V,I,I,IT)
get(0,6,callback);emit(0x38,13);call('s',F,'parseResult','['+URI,[I,IT],[8,9],1);call('i',CB,'onReceiveValue',V,[O],[0,1]);const(1,0);put(1,6,callback);emit(14)
define(J,'begin',V,S,js=True)
get(0,8,context);call('v',CON,'getContentResolver',RES,[],[0],0)
new(1,CV);init(CV,1);string(2,'_display_name');call('v',CV,'put',V,[S,S],[1,2,9])
string(2,'mime_type');string(3,'application/octet-stream');call('v',CV,'put',V,[S,S],[1,2,3])
string(2,'content://media/external_primary/downloads');call('s',URI,'parse',URI,[S],[2],2)
call('v',RES,'insert',URI,[URI,CV],[0,2,1],2);call('v',RES,'openOutputStream',OS,[URI],[0,2],3);put(3,8,out);emit(14)
define(J,'write',V,S,js=True);get(0,8,out);const(1,0);call('s','Landroid/util/Base64;','decode','[B',[S,I],[9,1],2);call('v',OS,'write',V,['[B'],[0,2]);emit(14)
define(J,'end',V,js=True);get(0,9,out);call('v',OS,'close',V,[],[0]);emit(14)
def short(p):return ''.join('L' if len(t)>1 else t for t in (p[0],*p[1]))
protos=set()
for c,n,p in methods:
 types.update([c,p[0],*p[1]]);strings.update([n,short(p)]);protos.add(p)
for c,n,t in fields:types.update([c,t]);strings.add(n)
strings=sorted(strings|types);si=strings.index
types=sorted(types);ti=types.index
protos=sorted(protos);pri=protos.index
fields=sorted(fields,key=lambda f:(f[0],f[1],f[2]));fi=fields.index
methods=sorted(methods);mi=methods.index
cc=sorted(classes)
items=[];pos=112
for j,(arr,size) in enumerate([(strings,4),(types,4),(protos,12),(fields,8),(methods,8),(cc,32)]):
 items.append((j+1,len(arr),pos));pos+=len(arr)*size
base=pos;data=bytearray()
def at():return base+len(data)
def align():data.extend(bytes(-at()%4))
def mark(k,n):items.append((k,n,at()))
def offsets(seq,fn):
 d={}
 for x in seq:d[x]=at();data.extend(fn(x))
 return d
mark(0x2002,len(strings));so=offsets(strings,lambda s:leb(len(s))+s.encode()+b'\0')
tl=sorted(set(p[1] for p in protos if p[1]));align();mark(0x1001,len(tl));to=offsets(tl,lambda a:pad(u(len(a))+b''.join(w(ti(t)) for t in a)))
mark(0x2004,1);annotation=at();data+=b'\1'+leb(ti(JS))+b'\0'
align();mark(0x1003,1);aset=at();data+=u(1)+u(annotation)
mark(0x2006,1);adir=at();data+=u(0)*2+u(len(ann))+u(0)+b''.join(u(mi(m))+u(aset) for m in sorted(ann))
mark(0x2001,len(defs))
def encode(m):
 words=sum((fn() for fn in defs[m]),[])
 return pad(w(10)+w(1+len(m[2][1]))+w(4)+w(0)+u(0)+u(len(words))+b''.join(map(w,words)))
co=offsets(sorted(defs),encode)
def cldata(c):
 f=[fi(x) for x in fields if x[0]==c]
 dm=[m for m in sorted(defs) if m[0]==c and m[1]=='<init>'];vm=[m for m in sorted(defs) if m[0]==c and m not in dm]
 d=leb(0)+leb(len(f))+leb(len(dm))+leb(len(vm));last=0
 for j in f:d+=leb(j-last)+leb(1);last=j
 for group in (dm,vm):
  last=0
  for m in group:d+=leb(mi(m)-last)+leb(65537 if group==dm else 1)+leb(co[m]);last=mi(m)
 return d
mark(0x2000,len(cc));clo=offsets(cc,cldata)
align();mapoff=at();mark(0x1000,1)
data+=u(len(items)+1)+u(0)+u(1)+u(0)+b''.join(u(t)+u(n)+u(off) for t,n,off in items)
header=u(at())+u(112)+u(0x12345678)+u(0)*2+u(mapoff)+b''.join(u(n)+u(off) for t,n,off in items[:6])+u(len(data))+u(base)
ids=b''.join(u(so[s]) for s in strings)+b''.join(u(si(t)) for t in types)+b''.join(u(si(short(p)))+u(ti(p[0]))+u(to.get(p[1],0)) for p in protos)+b''.join(w(ti(c))+w(ti(t))+u(si(n)) for c,n,t in fields)+b''.join(w(ti(c))+w(pri(p))+u(si(n)) for c,n,p in methods)+b''.join(u(ti(c))+u(1)+u(ti(classes[c]))+u(0)+u(-1)+u(adir if c==J else 0)+u(clo[c])+u(0) for c in cc)
assert len(header+ids)+32==base
dex=header+ids+data;dex=sha1(dex).digest()+dex;dex=b'dex\n035\0'+u(zlib.adler32(dex))+dex
Path('build/classes.dex').write_bytes(dex)
Path('build/AndroidManifest.xml').write_bytes(manifest())
# Sign with APK Signature Scheme v2 using the platform cryptography library.
from cryptography.hazmat.primitives.asymmetric import rsa,padding
from cryptography.hazmat.primitives import hashes,serialization
from cryptography import x509
from cryptography.x509.oid import NameOID
store=Path('../TuncTracker-Signing')
store.mkdir(mode=0o700,exist_ok=True)
kp=store/'release.pem';cp=store/'certificate.der'
if not kp.exists():
 key=rsa.generate_private_key(public_exponent=65537,key_size=3072)
 with open(os.open(kp,os.O_CREAT|os.O_EXCL|os.O_WRONLY,0o600),'wb') as f:f.write(key.private_bytes(serialization.Encoding.PEM,serialization.PrivateFormat.PKCS8,serialization.NoEncryption()))
 name=x509.Name([x509.NameAttribute(NameOID.COMMON_NAME,'Tunc Tracker')])
 cert=x509.CertificateBuilder().subject_name(name).issuer_name(name).public_key(key.public_key()).serial_number(x509.random_serial_number()).not_valid_before(datetime.datetime(2020,1,1)).not_valid_after(datetime.datetime(2070,1,1)).sign(key,hashes.SHA256())
 cp.write_bytes(cert.public_bytes(serialization.Encoding.DER))
key=serialization.load_pem_private_key(kp.read_bytes(),None);cert=cp.read_bytes()
pub=key.public_key().public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)
def lp(d):return u(len(d))+d
def q(n):return pack('<Q',n)
def digest(parts):
 chunks=[part[i:i+1048576] for part in parts for i in range(0,len(part),1048576)]
 return sha256(b'\x5a'+u(len(chunks))+b''.join(sha256(b'\xa5'+lp(x)).digest() for x in chunks)).digest()
buf=io.BytesIO()
with zipfile.ZipFile(buf,'w',zipfile.ZIP_DEFLATED,compresslevel=6) as z:
 for f in ['AndroidManifest.xml','classes.dex','index.html','bank.js']:z.write('build/'+f,('assets/' if f.endswith(('.html','.js')) else '')+f)
d=buf.getvalue();e=d[-22:];start=unpack_from('<I',e,16)[0];first,cd=d[:start],d[start:-22]
alg=u(0x0103)
signed=lp(lp(alg+lp(digest([first,cd,e]))))+lp(lp(cert))+lp(b'')
sig=key.sign(signed,padding.PKCS1v15(),hashes.SHA256())
sigdata=lp(lp(lp(signed)+lp(lp(alg+lp(sig)))+lp(pub)))
pair=q(4+len(sigdata))+u(0x7109871a)+sigdata
length=q(len(pair)+24);block=length+pair+length+b'APK Sig Block 42'
apk=first+block+cd+e[:16]+u(start+len(block))+e[20:]
Path('Tunc-Tracker.apk').write_bytes(apk)
with zipfile.ZipFile('Tunc-Tracker.apk') as z:assert not z.testzip()
x509.load_der_x509_certificate(cert).public_key().verify(sig,signed,padding.PKCS1v15(),hashes.SHA256())
print('APK',len(apk))
