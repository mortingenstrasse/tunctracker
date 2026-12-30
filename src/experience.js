let micKind=1,takeType=0,captureBusy=false,recordPage=0,peaks=[],lastInput=0,recordFrames=0,recordMax=0,dragWave=false
function micPage(){
if(recording)return capture(recording)
if(page!==8)recordPage=page
go(8)
}
function inputUI(){
$('main').innerHTML=bar(B('‹ BACK','go(recordPage)')+B('MIC IN','if(!recording){micKind=1;inputUI()}',micKind===1?'on':'')+B('RESAMPLE','if(!recording){micKind=2;inputUI()}',micKind===2?'on':''))+
'<section class="take '+(recording?'taking':'')+'"><div class="micBadge"><svg width="42" height="54" viewBox="0 0 42 54" fill="none" stroke="currentColor" stroke-width="2.6" stroke-linecap="round" aria-label="Microphone"><rect x="13" y="3" width="16" height="30" rx="8"/><path d="M5 22v3a16 16 0 0 0 32 0v-3M21 41v9m-9 0h18M14 13h6m-6 6h6"/></svg></div><div class="source">'+(recording?'RECORDING':micKind===1?'MICROPHONE':'INTERNAL AUDIO')+'</div><div id="duration">00:00.00</div></section>'+
'<div class="inputBar"><span>INPUT / MONO</span><span id="peak">−∞ DBFS</span></div><div class="meterbar"><div id="signal"></div></div><canvas width="780" height="224" id="scope"></canvas>'+
head('AFTER RECORDING')+bar([0,1,5].map(t=>B(['SAMPLE','WAVETABLE','','','','GRANULAR'][t],'takeType='+t+';inputUI()',takeType===t?'on':'')).join(''))+
'<button class="takeButton '+(recording?'lit':'')+'" onclick="capture(micKind)">'+(recording?'■   STOP & EDIT':'●   START RECORDING')+'</button>'+
'<div class="inputBar"><span>MAX 02:00</span><span>'+(micKind===1?'DIRECT MONITOR OFF':'MASTER OUTPUT')+'</span></div>'
meterDraw()
}
function inputChunk(a){
let level=0;for(let x of a)level=Math.max(level,Math.abs(x));peaks.push(level);lastInput=level;recordMax=Math.max(recordMax,level);recordFrames+=a.length
if(page===8)meterDraw()
}
function meterDraw(){
let canvas=$('scope');if(!canvas)return
let g=canvas.getContext('2d'),t=recordFrames/(ctx?.sampleRate||48000)
$('duration').textContent=num(Math.floor(t/60))+':'+num(Math.floor(t%60))+'.'+num(Math.floor(t*100)%100)
$('peak').textContent=lastInput>0?(20*Math.log10(lastInput)).toFixed(1)+' DBFS':'−∞ DBFS'
$('peak').style.color=lastInput>.95?'#ff776b':'var(--a)'
$('signal').style.width=100*clamp(1+Math.log10(Math.max(lastInput,.001))/3)+'%'
g.clearRect(0,0,780,224);g.fillStyle='#38444e';g.fillRect(0,111,780,2)
for(let i=0;i<780;i+=78)g.fillRect(i,0,1,224)
let n=Math.max(156,peaks.length)
for(let x=0;x<156;x++){
let v=0;for(let i=Math.floor(x*n/156);i<Math.floor((x+1)*n/156);i++)v=Math.max(v,peaks[i]||0)
g.fillStyle=v>.95?'#ff776b':'#6de5c6';let y=108*Math.sqrt(v)
g.fillRect(x*5,112-y,4,2*y)
}}
async function capture(kind){
if(captureBusy)return
captureBusy=true
try{
if(!recording){peaks=[];recordFrames=lastInput=recordMax=0;micKind=kind}
await recordAudio(kind)
if(page===8)inputUI()
}finally{captureBusy=false}}
function designBox(){
let h=H()
if(!h.src)return ''
return '<section id="design"><div class="inputBar"><span>WAVETABLE / '+(h.type===1?'ACTIVE':'PREVIEW')+'</span><span id="frameInfo"></span></div><canvas id="table" width="780" height="336"></canvas>'+bar(sel([256,512,1024,2048].map(x=>x+' SAMPLES'),[256,512,1024,2048].indexOf(h.frame||1024),'snap();H().frame=256<<this.value;sync(ins);draw()')+B('PLAY WAVE','typeSet(1)')+B('KEYS','section=0;go(2)'))+param(h,'WAVE',0,100,'POSITION')+'</section>'
}
function drawTable(){
let w=$('table'),h=H(),s=pcm[h.src];if(!w||!s)return
let table=tableFor(s,h),g=w.getContext('2d'),n=Math.min(13,table.frames),pos=h.WAVE/100
g.clearRect(0,0,780,336)
g.strokeStyle='#2e3941';g.lineWidth=1
for(let x=0;x<=780;x+=65){g.beginPath();g.moveTo(x,0);g.lineTo(x,336);g.stroke()}
function curve(p,active){
let y=60+p*208,offset=108*(1-p)+12
g.beginPath();for(let i=0;i<=320;i++){let x=i/320,v=readWave(table,x%1,p);g.lineTo(offset+x*646,y-v*(active?52:41))}
g.strokeStyle=active?'#ffb36b':'rgba(106,227,201,'+(.29+.45*p)+')';g.lineWidth=active?4:1.8;g.stroke()
}
for(let j=0;j<n;j++)curve(n>1?j/(n-1):pos,false)
curve(pos,true)
$('frameInfo').textContent='FRAME '+num(1+Math.round(pos*(table.frames-1)),3)+' / '+num(table.frames,3)
const scrub=e=>{
let p=clamp(e.offsetX/w.clientWidth);h.WAVE=Math.round(100*p)
let input=$('design').querySelector('input');input.value=h.WAVE;input.nextSibling.textContent=h.WAVE
sync(ins);waveform()
}
w.onpointerdown=e=>{w.setPointerCapture(e.pointerId);snap();scrub(e);if(h.type===1)preview()}
w.onpointermove=e=>{if(w.hasPointerCapture(e.pointerId))scrub(e)}
}
document.addEventListener('pointerdown',ev=>{
let b=ev.target.closest('button,.cell')
if(!b)return
if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches&&document.body){
let box=b.getBoundingClientRect(),flash=document.createElement('i')
flash.className='touchFlash';Object.assign(flash.style,{left:box.left+'px',top:box.top+'px',height:box.height+'px',width:box.width+'px'})
document.body.appendChild(flash);setTimeout(()=>flash.remove(),155)
}
b.classList.remove('pressed');void b.offsetWidth;b.classList.add('pressed')
setTimeout(()=>b.classList.remove('pressed'),145)
},true)
