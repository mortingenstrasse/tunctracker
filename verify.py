from pathlib import Path
from struct import unpack_from,pack
from hashlib import sha256,sha1
from cryptography import x509
from cryptography.hazmat.primitives import hashes,serialization
from cryptography.hazmat.primitives.asymmetric import padding
import zipfile,zlib
def i(b,o):return unpack_from('<I',b,o)[0]
def q(b,o):return unpack_from('<Q',b,o)[0]
def w(b,o):return unpack_from('<H',b,o)[0]
def item(b):
 n=i(b,0);assert n<=len(b)-4
 return b[4:4+n],b[4+n:]
def only(b):
 x,y=item(b);assert not y;return x
d=Path('Tunc-Tracker.apk').read_bytes()
e=d[-22:];end=i(e,16);start=end-q(d,end-24)-8
assert d[end-16:end]==b'APK Sig Block 42' and q(d,start)==end-start-8 and i(d,start+16)==0x7109871a
signer=only(only(d[start+20:end-24]))
data,rest=item(signer);sigs,pub=item(rest);dg,rest=item(data);certs,more=item(rest)
assert not only(more)
cert=x509.load_der_x509_certificate(only(certs))
pk=cert.public_key()
assert pk.public_bytes(serialization.Encoding.DER,serialization.PublicFormat.SubjectPublicKeyInfo)==only(pub)
assert i(only(sigs),0)==i(only(dg),0)==0x103
pk.verify(only(only(sigs)[4:]),data,padding.PKCS1v15(),hashes.SHA256())
ds=[]
for piece in (d[:start],d[end:-22],e[:16]+pack('<I',start)+e[20:]):
 for j in range(0,len(piece),2**20):
  c=piece[j:j+2**20];ds.append(sha256(pack('<BI',165,len(c))+c).digest())
assert sha256(pack('<BI',90,len(ds))+b''.join(ds)).digest()==only(only(dg)[4:])
print('V2 certificate, signature and APK section digest match')
with zipfile.ZipFile('Tunc-Tracker.apk') as z:
 assert z.testzip()==None
 for f in z.namelist():assert z.read(f)==Path('build',Path(f).name).read_bytes()
 dex=z.read('classes.dex');ax=z.read('AndroidManifest.xml')
assert len(ax)==i(ax,4)
a=8
while a<len(ax):
 assert w(ax,a) in (1,384,256,257,258,259);a+=i(ax,a+4)
assert a==len(ax)
assert len(dex)==i(dex,32) and sha1(dex[32:]).digest()==dex[12:32] and zlib.adler32(dex[12:])==i(dex,8)
m=i(dex,52);last=-1
for j in range(i(dex,m)):
 t,qty,off=unpack_from('<III',dex,m+4+12*j)
 assert off>last and qty;last=off
 if t!=0x2001:continue
 for k in range(qty):
  size=i(dex,off+12);p=off+16;idx=0;targets=[];positions=[]
  while idx<size:
   positions.append(idx);op=dex[p+idx*2]
   if op==0x38:targets.append(idx+w(dex,p+idx*2+2))
   idx+=3 if op in (0x6e,0x6f,0x70,0x71,0x72) else 1 if op in (10,12,14,15) else 2
  assert idx==size and all(y in positions for y in targets),(k,positions,targets)
  off=(p+size*2+3)&~3
print('AXML, DEX checksums, branch boundaries and packaged assets checked')
