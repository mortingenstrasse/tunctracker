function decode([ch,hz,s]){
const b=atob(s),a=new Float32Array(b.length/2)
for(let i=0;i<a.length;i++)a[i]=((b.charCodeAt(i*2)|b.charCodeAt(2*i+1)<<8)<<16)/2147483648
return {ch,hz,a}
}
function tap(s,x,c,lo,hi){
if(!s||x<lo||x>=hi)return 0
let j=x|0,i=j*s.ch+(c%s.ch),v=s.a[i]
return v+(s.a[j+1>=hi?lo*s.ch+c%s.ch:i+s.ch]-v)*(x-j)
}
function blep(t,d){if(t<d){t/=d;return t+t-t*t-1}if(t>1-d){t=(t-1)/d;return t*t+t+t+1}return 0}
const sine=x=>Math.sin(tau*x),sat=x=>x/(1+Math.abs(x))
function lfo(x,k){x=frac(x);return k===1?x:k===2?+(x<.5):k===3?.5+.5*sine(x):1-Math.abs(2*x-1)}
function voice(){return {active:false,g:0,p:0,q:0,z:0,l:0,l2:0,lp:0,rp:0,bl:0,br:0,age:0,rel:false,offset:0,gr:[],next:0,timer:0,rand:1,auto:{},hz:0}}
function release(v,sr){if(v&&v.active&&!v.rel){v.rel=true;v.dr=v.g/(v.h.REL*.001*sr+1)}}
function eq(x,a,j,m){a[j]+=.017*(x-a[j]);a[j+1]+=.35*(x-a[j+1]);return x+.065*(a[j]*m.low+(a[j+1]-a[j])*m.mid+(x-a[j+1])*m.high)}
function expand(h,fx){
for(let j=0;j<8;j++){
let value=fx['M'+(j+1)]
if(value!=null){let k=(h.map||mapped)[j],[a,b]=cmds[k];h[k]=Math.round(a+(b-a)*value*.01)}
}
}
class Engine{
constructor(P,S,sr=48000){
this.P=P;this.S=S;this.sr=sr;this.v=Array.from({length:32},voice);this.track=Array.from({length:17},()=>new Float64Array(12))
this.buf=[1.6,1.6,.0411,.0537,.0713,.0899].map(n=>new Float32Array(Math.floor(n*sr)))
this.env=new Float32Array(16);this.meters=new Float32Array(16);this.tick=0;this.pos=0;this.todo=[];this.run=false;this.bpm=P.bpm;this.swing=P.swing;this.pi=this.row=this.si=this.rep=this.cycle=0;this.stem=-1;this.gr=1;this.perf={};this.rand=123;this.extra={};this.tape=[new Float32Array(sr*2),new Float32Array(sr*2)];this.mb=new Float64Array(7);this.mb.fill(1,4);this.metersRms=0
}
random(){this.rand=(Math.imul(this.rand,1664525)+1013904223)>>>0;return this.rand/4294967296}
play(pi,song,row=0,si=0,count=0){
this.stop();this.extra={};this.time=this.feedback=null;this.last=null;this.finish=false;this.run=true;this.song=song;this.si=si;this.rep=this.cycle=0;this.pi=song?this.P.song[si][0]:pi;this.row=row;this.done=false;this.bpm=this.P.bpm;this.swing=this.P.swing;this.next=this.tick+count*this.step();this.startAt=this.next;this.initial=true;this.count=count;this.clickAt=this.tick
}
step(){return this.sr*15/this.bpm}
stop(){this.run=false;this.todo=[];this.v.forEach(v=>release(v,this.sr));this.count=0;this.click=0}
note(t,i,n,fx={},slot=t){
let v=this.v[slot]
if(n===-1){release(v,this.sr);return}
if(n!=null){
let old=v.active?v.hz:0
if(slot<16&&v.active){let tail=this.v[t+16];if(!tail.live){this.v[t+16]=v;v.h.REL=12;release(v,this.sr)}}
v=this.v[slot]=voice();v.i=i;v.t=t;v.live=slot>=16;v.active=true;v.h={...this.P.inst[i]};v.s=this.S[v.h.src];v.n=n;v.hz=old;v.dir=1;v.end=Infinity
}else if(!v.active)return
Object.assign(v.h,fx);expand(v.h,fx)
if(fx.RANDOM!=null)v.h.CUT=this.random()*fx.RANDOM
if(fx.MORPH!=null){v.h.WAVE=fx.MORPH;v.h.FM=fx.MORPH;v.h.DRIVE=fx.MORPH*.6}
if(fx.BEND!=null)v.h.PITCH=fx.BEND
if(fx.SLICE!=null){v.h.START=fx.SLICE*6.25;v.h.END=v.h.START+6.25}
if(fx.GATE)v.end=this.tick+this.step()*fx.GATE
if(fx.PHASE!=null||n!=null)v.l=v.h.PHASE/100
if(v.s){
if(v.h.type===1)v.table=tableFor(v.s,v.h)
let len=v.s.a.length/v.s.ch;v.lo=Math.floor(len*v.h.START*.01);v.hi=Math.min(len,Math.max(v.lo+1,Math.floor(len*v.h.END*.01)))
if(n!=null||fx.START!=null||fx.SLICE!=null){v.dir=v.h.REV?-1:1;v.offset=v.dir===1?v.lo:v.hi-1}
if(fx.REV!=null)v.dir=fx.REV?-1:1
}
v.timer=0
}
schedule(r,pi,at,early){
const a=this.P.patterns[pi];if(!a)return
for(let t=0;t<16;t++){
let c=a.c[r*16+t];if(!c)continue
let f=Object.fromEntries((c.f||[]).filter(Boolean)),d=(f.MOVE||0)/100
if(early!==null&&(d<0)!==early)continue
if(f.CHANCE!=null&&this.random()*100>=f.CHANCE||f.EVERY&&this.cycle%f.EVERY)continue
let roll=f.ROLL||1
for(let k=0;k<roll;k++)this.todo.push({at:at+this.step()*(d+k/roll),t,c,f})
}
this.todo.sort((a,b)=>b.at-a.at)
}
advance(){
if(!this.P.patterns[this.pi]){this.stop();return}
if(this.initial){this.schedule(this.row,this.pi,this.next,null);this.initial=false}
else this.schedule(this.row,this.pi,this.next,false)
this.last=[this.pi,this.row,this.si,this.tick,this.tick/this.sr];if(this.metro&&this.row%4===0)this.click=900
this.next+=this.step()*(1+(this.row%2?-1:1)*this.swing/100)
if(++this.row>=this.P.patterns[this.pi].len){
this.row=0;this.cycle++;if(!this.song&&this.once)this.finish=true
if(this.song&&++this.rep>=(this.P.song[this.si]?.[1]||1)){
this.rep=0;if(++this.si>=this.P.song.length){this.si=0;this.finish=true}
this.pi=this.P.song[this.si][0]
}}
if(!this.finish)this.schedule(this.row,this.pi,this.next,true)
}
control(v){
let h=v.h,dt=32/this.sr
if(h.TABLE&&h.tab.length){let j=Math.floor(v.age/(this.step()*h.div))%h.steps;if(j!==v.j){Object.assign(h,h.tab[j]);if(h.tab[j])expand(h,h.tab[j]);v.j=j}}
let rate=this.bpm/60
v.l+=dt*(h.SYNC?rate/rates[this.perf.RATE??h.RATE]:h.FREQ*.1);v.l2+=dt*rate/rates[h.RATE2]
let m=lfo(v.l,h.SHAPE)*h.DEPTH,m2=lfo(v.l2,3)*h.DEPTH2
let mod=k=>h[k]+(h.dest===k?m:0)+(h.dest2===k?m2:0)
let nn=v.n+mod('PITCH')+h.FINE/100+h.SLIDE*clamp(v.age/this.step())+sine(v.age/this.sr*5)*h.VIB*.03+(this.perf.PITCH||0)
let freq=440*2**((nn-69)/12)
v.hz=v.hz&&h.GLIDE?v.hz+(freq-v.hz)*Math.min(1,dt*1000/h.GLIDE):freq
v.inc=clamp(v.hz/this.sr,.00001,.44);v.rat=v.s?v.s.hz/this.sr*2**((nn-h.ROOT)/12):1
v.wave=clamp(mod('WAVE')*.01);v.fm=mod('FM')*.085;v.amp=h.VEL/127*h.VOL*.01*h.GAIN*.01
let cut=clamp((this.perf.CUT??mod('CUT'))+h.ENV*Math.exp(-v.age/(this.sr*.001*h.DEC)),0,100)
v.co=2*Math.sin(Math.PI*Math.min(.15,35*2**(cut*.09)/this.sr));v.res=1.35-h.RES*.011
v.atk=1/Math.max(1,h.ATT*this.sr*.001);v.dec=(1-h.SUS*.01)/(h.DEC*this.sr*.001)
v.drive=1+(this.perf.DRIVE??mod('DRIVE'))*.06;v.timer=31
}
sample(v){
if(this.tick>=v.end)release(v,this.sr)
if(v.timer--<=0)this.control(v)
let h=v.h,s=v.s,l=0,r=0,d=v.inc,p=v.p
if(v.rel){v.g-=v.dr;if(v.g<=0){v.active=false;v.live=false;return}}
else if(!v.peak){v.g=Math.min(1,v.g+v.atk);v.peak=v.g>=1}
else v.g=Math.max(h.SUS*.01,v.g-v.dec)
let x=2*p-1-blep(p,d)
if(h.type===0&&s){
let at=v.offset
l=tap(s,at,0,v.lo,v.hi);r=tap(s,at,1,v.lo,v.hi)
let edge=Math.min(at-v.lo,v.hi-at),fade=clamp(edge/Math.max(1,(v.hi-v.lo)*h.FADE*.01))
if(h.FADE){l*=fade;r*=fade}
v.offset+=v.dir*v.rat
if(v.offset>=v.hi||v.offset<v.lo){if(!h.LOOP){v.active=false;v.live=false;return}
if(h.LOOP===2)v.dir*=-1;v.offset=v.dir>0?v.lo:v.hi-1}
}else if(h.type===5&&s){
let len=v.hi-v.lo,N=h.SIZE*this.sr*.001
if(v.age>=v.next){
let g=v.gr.find(a=>a.t>=1)
if(!g&&v.gr.length<16){g={};v.gr.push(g)}
if(g){g.t=0;g.at=v.offset+(this.random()-.5)*h.SPRAY*.01*len;g.pan=this.random()*.65+.175;g.dx=1/N}
v.next=v.age+N/h.DENS}
for(let g of v.gr)if(g.t<1){
let at=v.lo+frac((g.at-v.lo)/len)*len,w=(1-Math.cos(tau*g.t))/Math.sqrt(h.DENS)
l+=tap(s,at,0,v.lo,v.hi)*w*g.pan;r+=tap(s,at,1,v.lo,v.hi)*w*(1-g.pan);g.t+=g.dx;g.at+=v.rat*v.dir}
v.offset=v.lo+frac((v.offset-v.lo+v.dir*h.SPEED*.01*s.hz/this.sr)/len)*len
}else{
if(h.type===1&&s){
l=readWave(v.table,p,v.wave)
}else if(h.type===1)l=sine(p)*(1-v.wave)+x*v.wave+(sine(3*p)*.35+sine(5*p)*.2)*v.wave
else if(h.type===2)l=sine(p+Math.sin(tau*p*h.RATIO)*v.fm/tau)
else if(h.type===3){let e=d*(1+h.DETUNE*.00065);l=.55*x+.45*(2*v.q-1-blep(v.q,e));v.q=frac(v.q+e)}
else if(h.type===4){let a=v.age/this.sr;l=(sine(p)+.52*sine(a*v.hz*2.71)*Math.exp(-a*5)+.3*sine(a*v.hz*5.33)*Math.exp(-a*9))*Math.exp(-a*2.5)}
else {v.active=false;v.live=false;return}
l=.55*(l+h.SUB*.01*sine(v.z));r=l
}
if(h.NOISE){let noise=(this.random()-.5)*h.NOISE*.01;l+=noise;r+=noise}
v.p=frac(p+d);v.z=frac(v.z+d*.5);v.age++
v.lp+=v.co*v.bl;v.rp+=v.co*v.br
let hl=l-v.lp-v.res*v.bl,hr=r-v.rp-v.res*v.br
v.bl+=v.co*hl;v.br+=v.co*hr
l=h.FILTER===1?hl:h.FILTER===2?v.bl:v.lp;r=h.FILTER===1?hr:h.FILTER===2?v.br:v.rp
if(h.FOLD){l=Math.sin(l*(1+h.FOLD*.1));r=Math.sin(r*(1+h.FOLD*.1))}
if(v.drive>1){l=sat(l*v.drive);r=sat(r*v.drive)}
if(h.CRUSH){let b=2**(16-h.CRUSH);l=Math.round(l*b)/b;r=Math.round(r*b)/b}
let m=(r+l)*.5,w=(r-l)*h.WIDTH*.005,g=v.g*v.amp
v.L=(m-w)*g;v.R=(m+w)*g
}
render(L,R){
let P=this.P,M=P.master,solo=P.mix.some(m=>m.solo),B=this.buf,sr=this.sr
for(let a=0;a<L.length;a++,this.tick++){
if(this.run){
if(this.count&&this.tick>=this.clickAt){this.click=1000;this.clickAt+=4*this.step();this.count-=4}
if(this.tick>=this.next){if(this.finish){this.finish=false;this.stop();this.done=true}else this.advance()}
while(this.todo.length&&this.todo[this.todo.length-1].at<=this.tick){
let {t,c,f}=this.todo.pop();this.note(t,c.i,c.n,f)
if(f.BPM)this.bpm=f.BPM;if(f.SWING!=null)this.swing=f.SWING
if(f.TIME!=null)this.time=f.TIME;if(f.SEND!=null)this.feedback=f.SEND
for(let key of ['STUT','BACK','TAPE','FREEZE'])if(f[key]!=null)this.extra[key]=f[key]
if(f.JUMP!=null&&this.P.patterns[f.JUMP]){this.pi=f.JUMP;this.row=0;this.finish=false}
if(f.BREAK!=null){this.row=Math.min(this.P.patterns[this.pi].len-1,f.BREAK)}
if(c.n>0)this.track[t][9]=1
}}
let l=0,r=0,dl=0,dr=0,rv=0
for(let j=0;j<16;j++)this.track[j][4]=this.track[j][5]=0
for(let j=0;j<32;j++){let v=this.v[j];if(!v.active)continue
this.sample(v);if(!v.active)continue
let q=this.track[v.t],h=v.h;q[4]+=v.L*(1-Math.max(0,h.PAN*.01));q[5]+=v.R*(1+Math.min(0,h.PAN*.01));q[6]=h.REVERB;q[7]=h.DELAY;q[8]=h.DUCK}
for(let t=0;t<16;t++){
let q=this.track[t],m=P.mix[t],x=q[4],y=q[5]
q[9]*=.9993
let level=M.mode?q[9]:Math.max(Math.abs(x),Math.abs(y))
this.env[t]+=(level-this.env[t])/(1+sr*.001*(level>this.env[t]?M.attack:M.release))
if(m.mute||solo&&!m.solo||this.stem>=0&&this.stem!==t||!(x||y))continue
let g=.0001*m.vol*M['bus'+m.bus]
if(m.key&&M.side)g*=1-clamp(this.env[m.key-1]*3)*.01*(q[8]||m.duck)
if(m.cut<100){let c=.003+.95*(m.cut*.01)**3;q[10]+=c*(x-q[10]);q[11]+=c*(y-q[11]);x=q[10];y=q[11]}
x=eq(x,q,0,m);y=eq(y,q,2,m)
if(m.drive){x=sat(x*(1+m.drive*.1));y=sat(y*(1+m.drive*.1))}
x*=g*(1-Math.max(0,m.pan*.01));y*=g*(1+Math.min(0,m.pan*.01))
this.meters[t]=Math.max(this.meters[t],Math.abs(x),Math.abs(y))
l+=x;r+=y;let send=(this.perf.DELAY??(q[7]+m.dl))*.01;dl+=x*send;dr+=y*send;rv+=(x+y)*.005*(this.perf.REVERB??(q[6]+m.rv))}
let n=B[0].length,pos=this.tick%n,read=(pos+n-Math.min(n-1,Math.round(sr*60/this.bpm*rates[this.time??M.time])))%n
let u=B[0][read],w=B[1][read],fb=(this.feedback??M.feedback)*.01
if(this.perf.FREEZE??this.extra.FREEZE){B[0][pos]=w;B[1][pos]=u}else{B[0][pos]=dl+w*fb;B[1][pos]=dr+u*fb}l+=u*.56;r+=w*.56
for(let j=2;j<6;j++){let buf=B[j],i=this.tick%buf.length,y=buf[i];buf[i]=rv+y*M.room*.0096;if(j&1)l+=y*.24;else r+=y*.24}
let q=this.track[16];if(M.eq!==0){l=eq(l,q,0,M);r=eq(r,q,2,M)}
let st=this.perf.STUT??this.extra.STUT,rev=this.perf.BACK??this.extra.BACK,tape=this.perf.TAPE??this.extra.TAPE
let size=sr*2,tp=this.tick%size
if(st||rev||tape){
if(this.freezeAt==null)this.freezeAt=this.tick
let dt=this.tick-this.freezeAt,len=Math.floor(this.step()*4/(2**(st||0))),b=tape?Math.round(sr*.7*(1-Math.exp(-dt/(sr*.7)))):dt%len
let ix=((this.freezeAt-(rev?1+b:len-b))%size+size)%size
let amp=tape?clamp(1-dt/sr):1;l=this.tape[0][ix]*amp;r=this.tape[1][ix]*amp
}else{this.freezeAt=null;this.tape[0][tp]=l;this.tape[1][tp]=r}
if(M.multi){
let a=this.mb;a[0]+=.018*(l-a[0]);a[1]+=.018*(r-a[1]);a[2]+=.32*(l-a[2]);a[3]+=.32*(r-a[3])
let l0=a[0],r0=a[1],l1=a[2]-l0,r1=a[3]-r0,l2=l-a[2],r2=r-a[3]
for(let i=0;i<3;i++){let level=i===0?Math.max(Math.abs(l0),Math.abs(r0)):i===1?Math.max(Math.abs(l1),Math.abs(r1)):Math.max(Math.abs(l2),Math.abs(r2))
let target=Math.min(1,((i===0?M.subT:i===1?M.midT:M.topT)*.01/Math.max(.00001,level))**(1-1/M.ratio))
a[4+i]+=(target-a[4+i])/(1+.001*sr*(target<a[4+i]?M.attack:M.release))}
l=l0*a[4]+l1*a[5]+l2*a[6];r=r0*a[4]+r1*a[5]+r2*a[6]
}
let mid=(l+r)*.5,side=(l-r)*M.width*.005;l=mid+side;r=mid-side
let peak=Math.max(Math.abs(l),Math.abs(r),.00001),target=M.comp?Math.min(1,(M.threshold*.01/peak)**(1-1/M.ratio)):1
this.gr+=(target-this.gr)/(1+sr*.001*(target<this.gr?M.attack:M.release))
let g=this.gr*M.gain*.01*(1+M.sat*.03);l*=g;r*=g
if(this.click>0){let click=.21*sine(this.click*.026)*this.click/1000;--this.click;l+=click;r+=click}
if(M.clip){l=Math.tanh(l);r=Math.tanh(r)}
let limit=M.limit*.01
L[a]=clamp(l,-limit,limit);R[a]=clamp(r,-limit,limit);this.metersRms+=((L[a]*L[a]+R[a]*R[a])*.5-this.metersRms)*.0001
}}
}
