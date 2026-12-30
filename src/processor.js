class Player extends AudioWorkletProcessor{
constructor(){super();this.mono=new Float32Array(128);this.samples={};this.frames=0;this.port.onmessage=e=>{
let m=e.data,E=this.e
if(m.bank)Object.assign(this.samples,m.bank)
if(m.p){
if(!E||m.reset)E=this.e=new Engine(m.p,this.samples,sampleRate)
if(E.P.bpm!==m.p.bpm)E.bpm=m.p.bpm
if(E.P.swing!==m.p.swing)E.swing=m.p.swing
E.P=m.p
if(m.refresh!=null)for(let v of E.v)if(v.active&&v.i===m.refresh){Object.assign(v.h,m.p.inst[v.i]);v.timer=0}
}
if(!E)return
if(m.patch){E.P.inst[m.index]=m.patch
for(let v of E.v)if(v.active&&v.i===m.index){

Object.assign(v.h,m.patch);if(v.s){if(v.h.type===1)v.table=tableFor(v.s,v.h);let n=v.s.a.length/v.s.ch;v.lo=Math.floor(n*v.h.START*.01);v.hi=Math.max(v.lo+1,Math.floor(n*v.h.END*.01));if(v.offset<v.lo||v.offset>=v.hi)v.offset=v.lo}
v.timer=0}}
if(m.mixer)E.P.mix[m.index]=m.mixer
if(m.master)E.P.master=m.master
if(m.play){E.once=m.once;E.finish=false;E.metro=m.metro;E.play(...m.play)}
if(m.stop){E.stop();E.finish=false}
if(m.on)E.note(...m.on)
if(m.off!=null)release(E.v[m.off],sampleRate)
if(m.perf)E.perf=m.perf
if(m.rec!=null)this.rec=m.rec
}}
process(input,out){
let [L,R]=out[0],E=this.e;if(!E)return true
E.render(L,R)
if(this.rec){let X=this.rec===2?L:input[0]?.[0];if(this.rec===2)for(let j=0;j<L.length;j++)this.mono[j]=(L[j]+R[j])*.5;if(this.rec===2)X=this.mono;if(X){if(!this.chunk)this.chunk=new Float32Array(2048),this.offset=0;this.chunk.set(X,this.offset);this.offset+=X.length;if(this.offset===2048){this.port.postMessage({chunk:this.chunk},[this.chunk.buffer]);this.chunk=null}}}
else if(this.chunk){this.port.postMessage({chunk:this.chunk.slice(0,this.offset)});this.chunk=null}
if((this.frames+=L.length)>=sampleRate/35){this.frames=0;if(E.last)E.last[4]=currentTime+(E.last[3]-E.tick+L.length)/sampleRate;this.port.postMessage({rms:E.metersRms,last:E.last,wait:E.tick<E.startAt,playing:E.run,meters:E.meters,done:E.done,gr:E.gr,count:Math.max(0,(E.startAt-E.tick)/E.step()),at:currentTime});E.meters.fill(0);E.done=false}
return true
}}
registerProcessor('tunc',Player)
