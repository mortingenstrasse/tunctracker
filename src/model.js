// Tunc Tracker — original synth engines, MIT. User samples excluded.
const engines=['SAMPLE','WAVE','FM','VA','MODAL','GRAIN'],rates=[4,2,1,.75,.5,1/3,.25,1/6,.125,.0625],labels=['1/1','1/2','1/4','1/8.','1/8','1/8T','1/16','1/16T','1/32','1/64']
const clamp=(x,a=0,b=1)=>Math.min(b,Math.max(a,x)),frac=x=>x-Math.floor(x),tau=2*Math.PI
const cmds={VEL:[0,127],MOVE:[-48,48],RATE:[0,9],DEPTH:[0,100],CUT:[0,100],RES:[0,95],DRIVE:[0,100],REVERB:[0,100],DELAY:[0,100],PAN:[-100,100],VOL:[0,150],GATE:[1,128],ROLL:[1,16],CHANCE:[0,100],EVERY:[1,16],PITCH:[-24,24],SLIDE:[-24,24],VIB:[0,100],WAVE:[0,100],RATIO:[1,16],FM:[0,100],SUB:[0,100],DETUNE:[0,100],FOLD:[0,100],CRUSH:[0,15],START:[0,99],END:[1,100],SLICE:[0,15],REV:[0,1],LOOP:[0,2],SIZE:[8,400],DENS:[1,16],SPRAY:[0,100],SPEED:[-200,300],ATT:[0,2000],DEC:[1,3000],SUS:[0,100],REL:[5,4000],SHAPE:[0,3],PHASE:[0,100],RATE2:[0,9],DEPTH2:[0,100],DUCK:[0,100],SEND:[0,90],TIME:[0,9],TABLE:[0,1],BPM:[45,250],SWING:[0,60],NOISE:[0,100],GLIDE:[0,500],ENV:[-100,100],FILTER:[0,2],WIDTH:[0,180],FINE:[-100,100],ROOT:[12,108],GAIN:[0,200],FREQ:[0,200],SYNC:[0,1],FADE:[0,50]}
const def={VEL:110,RATE:4,DEPTH:0,CUT:95,RES:8,DRIVE:0,REVERB:0,DELAY:0,PAN:0,VOL:100,PITCH:0,SLIDE:0,VIB:0,WAVE:35,RATIO:2,FM:35,SUB:0,DETUNE:12,FOLD:0,CRUSH:0,START:0,END:100,REV:0,LOOP:0,SIZE:95,DENS:5,SPRAY:10,SPEED:100,ATT:1,DEC:320,SUS:75,REL:100,SHAPE:0,PHASE:0,RATE2:2,DEPTH2:0,DUCK:0,TABLE:0,NOISE:0,GLIDE:0,ENV:0,FILTER:0,WIDTH:100,FINE:0,ROOT:60,GAIN:100,FREQ:0,SYNC:1,FADE:0}
const mapped=['RATE','DEPTH','CUT','DRIVE','WAVE','FM','REVERB','DELAY']
for(let i=1;i<=8;i++)cmds['M'+i]=[0,100]
Object.assign(cmds,{JUMP:[0,255],BREAK:[0,127],STUT:[0,4],BACK:[0,1],TAPE:[0,1],FREEZE:[0,1],MORPH:[0,100],RANDOM:[0,100],BEND:[-12,12]})
function patch(name='INIT',type=3,extra={}){return {name,type,src:'',map:[...mapped],...def,tab:[],div:1,steps:16,dest:'CUT',dest2:'WAVE',...extra}}
const presets=[
patch('CLASSIC WOBBLE',1,{CUT:24,DEPTH:64,RATE:3,DRIVE:32,SUB:32}),
patch('DEEP SUB',1,{WAVE:0,CUT:55,SUS:100,ATT:4,REL:48}),
patch('TALKING BASS',2,{FM:68,RATIO:3,RES:55,CUT:32,DEPTH:43,DRIVE:36}),
patch('METALLIC GROWL',2,{RATIO:7,FM:58,DEPTH2:48,dest2:'FM',DRIVE:48,CUT:55}),
patch('RIDDIM',1,{WAVE:78,FOLD:28,RATE:4,CUT:28,RES:48,DEPTH:56}),
patch('SCREECH',2,{RATIO:9,FM:48,DRIVE:35,VIB:12}),
patch('DIRTY REESE',3,{DETUNE:42,DRIVE:48,CUT:48,DEPTH:38,RATE:0}),
patch('NEURO',1,{DEPTH2:65,WAVE:24,FOLD:45,DRIVE:35,CUT:60}),
patch('TEAROUT',2,{RATIO:4,FM:76,FOLD:28,CRUSH:7,CUT:58}),
patch('FM MONSTER',2,{RATIO:2,FM:48,CUT:29,DEPTH:54,DEPTH2:34,dest2:'FM',DRIVE:28}),
patch('LIQUID',4,{REVERB:38,DELAY:24,REL:500}),
patch('DARK PAD',3,{ATT:420,REL:920,CUT:34,DETUNE:32,REVERB:58,DEPTH:18,RATE:0}),
patch('INDUSTRIAL',3,{CUT:55,DRIVE:80,CRUSH:9,ENV:32,SUS:15}),
patch('ICE',5,{SPEED:18,SPRAY:32,REVERB:56,REL:540})]
function pattern(len=64){return {len,c:{}}}
function project(){
let inst=Array.from({length:128},(_,j)=>patch('INIT '+(j+1)))
let mix=Array.from({length:16},(_,j)=>({name:'TR'+(j+1),vol:70,pan:0,low:0,mid:0,high:0,mute:false,solo:false,key:0,duck:0,rv:0,dl:0,bus:0,drive:0,cut:100}))
return {name:'UNTITLED',bpm:140,swing:0,inst,mix,patterns:[pattern()],song:[[0,1]],master:{gain:85,low:0,mid:0,high:0,threshold:35,ratio:3,attack:4,release:150,sat:6,width:100,limit:92,feedback:36,time:3,room:65,mode:0,bus0:100,bus1:100,bus2:100,bus3:100,comp:1,clip:1,side:1,multi:0,subT:50,midT:40,topT:30,eq:1}}
}
function demo(){
let p=project();p.name='FAULT LINE';let I=p.inst
function sm(i,id,name,x={}){let src=Object.keys(BANK).find(k=>k.includes('/'+id+'_'));if(!src)throw Error(id);I[i]=patch(name,0,{src,ATT:0,SUS:100,...x})}
sm(0,16,'KICK');sm(1,118,'SNARE',{REVERB:21});sm(2,208,'HAT');I[3]={...presets[1]};I[4]={...presets[0],SUB:0};I[5]={...presets[9]};I[6]={...presets[11]};I[7]={...presets[10]};sm(8,224,'OPEN');sm(9,248,'CRASH',{REVERB:24});sm(10,111,'CLAP',{FINE:32,REVERB:32});I[11]={...presets[6]};I[12]={...presets[3]};I[13]={...presets[7]};I[14]={...presets[5],NOISE:85,CUT:28,ATT:320,REVERB:65};I[15]={...presets[13],src:I[9].src}
let volumes=[100,84,27,82,56,42,35,42,20,24,42,36,38,41,12,18]
p.mix.forEach((m,t)=>Object.assign(m,{name:I[t].name.split(' ')[0].slice(0,5),vol:volumes[t],key:[3,4,5,6,11,12,13].includes(t)?1:0,duck:72,bus:[0,1,2,8,9,10].includes(t)?1:[3,4,5,11,12,13].includes(t)?2:3,pan:([2,7,8,10,15].includes(t)?[0,0,25,0,0,0,0,-22,-35,0,13,0,0,0,0,38][t]:0)}))
p.patterns=[]
for(let k=0;k<12;k++){
let a=pattern();p.patterns.push(a)
const put=(r,t,n,f={},i=t)=>{if(r>=0&&r<64)a.c[r*16+t]={n,i,f:Object.entries(f).slice(0,4)}}
const drop=[3,4,5,8,9,10].includes(k),build=k===2||k===7,soft=k===0||k===6||k===11
for(let b=0;b<4;b++){
let r=b*16,root=[29,29,25,27][b]+(k===9&&b===3?3:0),end=b===3
if(!soft||k===6&&b<2){
for(let d of (drop?(b%2?[0,3,11,14]:[0,6,10]):[0,10]))put(r+d,0,60,{VEL:d?104:127})
put(r+8,1,60,{VEL:124});put(r+8,10,60,{MOVE:4,VEL:85})
for(let d=0;d<16;d+=2)put(r+d,2,60,{VEL:d%4?86:49,MOVE:d%4?4:0,ROLL:d===14&&b%2?3:1})
put(r+6,8,60);put(r+14,8,60,{VEL:64})
}
if(!drop||b===0){
put(r,6,root+24,{GATE:15});put(r,15,root+31,{GATE:12,START:b*9})
for(let d of [0,3,7,10,14])put(r+d,7,root+36+[0,7,12,15,7][[0,3,7,10,14].indexOf(d)]+(k===6?12:0),{GATE:2,VEL:70+(d*7)%36})
}
if(drop){
let alt=k>=8,idx=[4,5,13,12,4,11][(k+b)%6]
for(let [d,len,shift] of (b%2?[[0,3,0],[3,4,12],[9,2,7],[11,4,0]]:[[0,8,0],[10,3,0],[13,3,3]])){
put(r+d,3,root+shift%12,{GATE:len,VEL:117})
put(r+d,4,root+12+shift,{GATE:len,RATE:[1,4,6,5][(k+b+d)%4],DEPTH:56,CUT:23+(d%4)*6},d===10?5:idx)
}
if(!(b%2)){put(r+4,4,null,{RATE:alt?8:6,DRIVE:55});put(r+6,4,null,{DEPTH:0,CUT:54})}
if(end||k===9)put(r+8,12,root+36,{GATE:3,DELAY:42,SLIDE:-12})
if(k===8||k===10)put(r+6,13,root+19,{GATE:2,DELAY:30,M1:60,M2:55});if(k===4||k===10)put(r+12,5,root+19,{GATE:3,DELAY:35,RATIO:4})
}else if(!soft||k===6)put(r,11,root+12,{GATE:build?12:15,CUT:28+b*7})
if(build){for(let d=0;d<16;d+=b<2?4:b===2?2:1)put(r+d,1,60+b,{VEL:50+b*16+d,ROLL:b===3&&d>11?2:1});put(r,14,48+b*3,{GATE:15,CUT:30+b*15,SLIDE:12})}
if(b===0&&k!==0)put(0,9,60)
if(end&&[2,5,7,10].includes(k)){for(let j=60;j<64;j++)for(let t=0;t<16;t++)delete a.c[j*16+t];put(60,1,60,{DELAY:55,ROLL:3});put(62,7,77,{GATE:1})}
}
}
p.song=[0,1,2,3,4,3,5,6,1,7,8,9,8,10,4,5,6,11].map(i=>[i,1])
return p
}
