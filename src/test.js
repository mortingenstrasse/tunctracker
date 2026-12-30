const fs=require('fs'),P=demo(),S={}
for(let h of P.inst)if(h.src)S[h.src]=decode(BANK[h.src])
const E=new Engine(P,S)
fs.writeFileSync('build/Fault-Line.json',JSON.stringify(P))
E.play(0,true)
const fd=fs.openSync('build/demo.raw','w'),L=new Float32Array(1024),R=new Float32Array(1024),b=new Float32Array(2048)
let tail=96,max=0,n=0
while((!E.done||tail-->0)&&E.tick<48000*145){
E.render(L,R)
for(let i=0;i<L.length;i++){b[2*i]=L[i];b[2*i+1]=R[i];max=Math.max(max,Math.abs(L[i]),Math.abs(R[i]));if(!Number.isFinite(max))throw Error(E.tick)}
fs.writeSync(fd,b);n++
}
console.log(E.tick/48000,max,E.meters,E.done)
fs.closeSync(fd)
