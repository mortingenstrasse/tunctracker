const fs=require('fs'),vm=require('vm'),assert=require('assert')
const read=f=>fs.readFileSync(f,'utf8')
const elements={},events=[]
function element(){return {children:[],style:{setProperty(){}},appendChild(c){this.children.push(c)},getContext(){return {clearRect(){},fillRect(){},beginPath(){},lineTo(){},stroke(){},moveTo(){}}},getBoundingClientRect(){return {top:0}},classList:{add(){},remove(){}}}}
global.document={addEventListener(){},getElementById(id){return elements[id]??=element()},createElement:element,querySelector(){return null}}
global.window=global;global.AudioWorkletProcessor=class{constructor(){this.port={postMessage(m){events.push(m)}}}}
global.sampleRate=48000;global.currentTime=0;global.registerProcessor=(k,C)=>global.Worklet=C
global.assert=assert;global.events=events
vm.runInThisContext(['build/bank.js','src/model.js','src/design.js','src/dsp.js','src/processor.js','src/experience.js','src/app.js'].map(read).join('\n')+`
for(let k of Object.keys(BANK)){let s=decode(BANK[k]);assert(s.a.length>0&&s.hz>0)}
for(let i=0;i<9;i++){go(i);assert($('main').innerHTML.length>30);console.log(i,$('main').innerHTML.length)}
go(0)
for(let x of [true,false]){fx=x;grid();assert.equal($('grid').innerHTML.match(/class="cell/g).length,(x?4:8)*64)}
let wt=tableFor(decode(BANK[P.inst[0].src]),P.inst[0])
for(let i=0;i<wt.frames;i++){let ph=i/Math.max(1,wt.frames-1);assert(Math.abs(readWave(wt,0,ph)-readWave(wt,255/256,ph))<1e-5)}
console.log('Wavetable frames',wt.frames)
let w=new Worklet(),send=data=>w.port.onmessage({data})
let s=decode(BANK[P.inst[0].src])
send({bank:{test:s},p:P,reset:true})
for(let k=0;k<6;k++){
let h=P.inst[0]=patch('T',k,{src:'test'})
send({p:P,reset:true});send({on:[0,0,60,{},16]})
let l=new Float32Array(128),r=new Float32Array(128),peak=0
for(let j=0;j<180;j++){w.process([],[[l,r]]);peak=Math.max(peak,...l)}
assert(peak>0&&peak<1,'type '+k);console.log(engines[k],peak)
send({off:16})
}
send({rec:1})
let a=new Float32Array(128).fill(.25)
for(let i=0;i<17;i++)w.process([[a]],[[new Float32Array(128),new Float32Array(128)]])
send({rec:0});w.process([],[[new Float32Array(128),new Float32Array(128)]])
assert.equal(events.filter(e=>e.chunk).reduce((n,e)=>n+e.chunk.length,0),2176)
assert(events.filter(e=>e.chunk).every(e=>e.chunk.every(x=>x===.25)))
for(let n of [16,32,64,128]){
let p=project();p.patterns[0].len=n;p.bpm=150;p.patterns[0].c[0]={n:52,i:0,f:[['RATE',1],['VEL',90],['DEPTH',60],['DRIVE',20]]};p.patterns[0].c[16]={n:null,i:0,f:[['RATE',6],['MOVE',-25]]}
let e=new Engine(p,{});e.play(0,true);let b=new Float32Array(128)
while(e.tick<3700)e.render(b,b)
assert.equal(e.v[0].h.RATE,6);assert.equal(e.v[0].h.VEL,90)
while(!e.done&&e.tick<650000)e.render(b,b)
assert(e.done&&Math.abs(e.tick-n*4800)<=128)
}
setProject({P:demo()});fresh();assert.equal(P.patterns.length,1);ins=3;row=1;write(48);assert.equal(pat().c[16].n,48);undo(true);assert(!pat().c[16]);undo(false);assert.equal(pat().c[16].n,48);clearTimeout(sync.id)
for(let j=0;j<8;j++){section=j;go(2)}
let data;download=blob=>{data=blob};packSong();assert(data.size>1000);data.arrayBuffer().then(b=>{unpack(b);assert.equal(pat().c[16].n,48);clearTimeout(sync.id);console.log('Project roundtrip OK')})
console.log('OK')
`)
