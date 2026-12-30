const $=s=>document.getElementById(s),esc=s=>String(s).replace(/[&<>"']/g,x=>'&#'+x.charCodeAt(0)+';'),num=(n,k=2)=>String(n).padStart(k,'0'),seq=(n,fn)=>Array.from({length:n},(_,i)=>fn(i)).join(''),B=(s,act,c='')=>'<button class="'+c+'" onclick="'+esc(act)+'">'+esc(s)+'</button>',bar=(s,id='')=>'<div class="bar" id="'+id+'">'+s+'</div>',head=s=>'<h3>'+esc(s)+'</h3>',sel=(arr,v,act)=>'<select onchange="'+esc(act)+'">'+arr.map((x,i)=>'<option value="'+i+'" '+(v===i?'selected':'')+'>'+esc(x)+'</option>').join('')+'</select>',msg=s=>$('msg').textContent=s
const notes='C C# D D# E F F# G G# A A# B'.split(' '),noteName=n=>n===-1?'OFF':n==null?'···':notes[n%12]+(Math.floor(n/12)-1)
let P=demo(),pi=0,row=0,tr=0,ins=0,page=0,fx=true,skip=1,mode=0,rec=false,playing=false,song=false,area=null,clip=null,historyU=[],historyR=[],ctx,node,ready,loaded={},pcm={},imports={},pending={},metro=false,count=0,pos,oct=3,root=5,scale=1,keyboard=0,velocity=110,hold=false,chord=false,big=false,live={},loop=true,folder='KICK',activeFile='',mic,stream,recording=0,chunks=[],lastTime=0,tabStep=0,bank=0,params=[],metroCount=0,dirty=false
const pat=()=>P.patterns[pi],H=()=>P.inst[ins],M=()=>P.mix[tr],cell=()=>pat().c[row*16+tr],empty=()=>({i:ins,n:null,f:[]}),edit=()=>pat().c[row*16+tr]??=empty(),post=m=>node?.port.postMessage(m)
function ensure(k){
if(!k||loaded[k])return
if(!pcm[k]&&BANK[k])pcm[k]=decode(BANK[k])
if(pcm[k]&&node){post({bank:{[k]:pcm[k]}});loaded[k]=1}
}
function sync(refresh,reset=false){P.inst.forEach(h=>ensure(h.src));if(refresh!=null&&!reset)post({patch:P.inst[refresh],index:refresh})
else post({p:P,reset});dirty=true;clearTimeout(sync.id);sync.id=setTimeout(()=>save('AUTOSAVE',true),1500)}
function snap(){historyU.push(JSON.stringify(P));if(historyU.length>40)historyU.shift();historyR=[]}
function undo(back){let a=back?historyU:historyR,b=back?historyR:historyU;if(!a.length)return;b.push(JSON.stringify(P));P=JSON.parse(a.pop());pi=Math.min(pi,P.patterns.length-1);row=Math.min(row,pat().len-1);stop();sync(null,true);draw()}
async function audioStart(){
if(ctx)ctx.resume()
if(ready)return ready
ready=(async()=>{
ctx=new AudioContext({latencyHint:'interactive'})
await ctx.resume()
let url=URL.createObjectURL(new Blob([DSP+'\n'+PROCESSOR],{type:'application/javascript'}))
await ctx.audioWorklet.addModule(url);URL.revokeObjectURL(url)
node=new AudioWorkletNode(ctx,'tunc',{numberOfInputs:1,numberOfOutputs:1,outputChannelCount:[2]});node.connect(ctx.destination)
node.port.onmessage=({data:d})=>{
if(d.chunk){chunks.push(d.chunk);inputChunk(d.chunk);if(chunks.length>ctx.sampleRate*120/2048&&recording)capture(recording);return}
if(d.wait&&d.playing)msg('COUNT IN · '+Math.ceil(d.count/4));if(d.playing&&d.last&&!d.wait){
pos=d.last;lastTime=d.at
if(d.count>0)msg('COUNT '+d.count)
else {if(song&&pi!==pos[0]&&page===0&&!area){pi=pos[0];row=Math.min(row,pat().len-1);$('pattern').firstChild.children[4].textContent='P'+num(pi+1);$('pattern').firstChild.children[5].selectedIndex=[16,32,64,128].indexOf(pat().len);grid()}
if(page===0&&$('grid')&&pi===pos[0]){
let el=$('r'+pos[1]);if(el&&!el.classList.contains('now')){document.querySelector('.now')?.classList.remove('now');el.classList.add('now');if(mode&&rec||follow)reveal(pos[1])}}
if($('clock'))$('clock').textContent='P'+num(pos[0]+1)+' / '+num(pos[1]+1,3)}
}
if(d.done&&playing&&!d.playing){if(loop){playing=false;start()}else stop()}
for(let i=0;i<16;i++)if($('m'+i))$('m'+i).value=d.meters[i]
if($('gr'))$('gr').value=1-d.gr;if($('rms'))$('rms').textContent='RMS '+(10*Math.log10(Math.max(1e-9,d.rms))).toFixed(1)+' DBFS'
}
P.inst.forEach(h=>ensure(h.src));post({p:P,reset:true});node.onprocessorerror=()=>{msg('AUDIO ERROR · SAVE AND REOPEN');playing=false;chromeUI()}
msg(ctx.sampleRate+' HZ · AUDIOWORKLET · BASE '+(1000*ctx.baseLatency).toFixed(1)+' MS')
})().catch(e=>{msg('AUDIO '+e.message);ready=null;throw e})
return ready
}
document.addEventListener('pointerdown',()=>audioStart().catch(()=>{}),{once:true})
async function start(){await audioStart();playing=true;pos=null;post({play:[pi,song,0,0,rec?count:0],metro,once:!loop});chromeUI()}
function stop(){for(let z of Object.values(live))clearInterval(z.timer);playing=false;post({stop:true});live={};pos=null;document.querySelector('.now')?.classList.remove('now');chromeUI()}
function sheet(title,s){$('sheet').innerHTML=bar('<b>'+esc(title)+'</b>'+B('CLOSE','closeSheet()'))+s;$('sheet').scrollTop=0}
function closeSheet(){$('sheet').innerHTML=''}
function go(i){if(i!==page)$('main').scrollTop=0;if(page===7&&!latch){perf={};post({perf})}page=i;closeSheet();draw()}
function chromeUI(){
$('top').innerHTML='<b>TUNC TRACKER</b>'+B(P.bpm+' BPM','tempo()')+'<b id="clock">P'+num(pi+1)+' / '+num(row+1,3)+'</b>'+B(recording?'END REC':'MIC','micPage()',recording?'lit':'')+B('FILE','filesUI()')
$('nav').innerHTML=['PATT','FX','SYNTH','SMP','MIX','MSTR','SONG','PERF'].map((s,i)=>B(s,'go('+i+')',i===page?'on':'')).join('')
$('foot').innerHTML=B('UNDO','undo(true)')+B('REDO','undo(false)')+B('REC','rec=!rec;chromeUI()',rec?'lit':'')+B('STOP','stop()')+B(playing?'RESTART':'PLAY','start()',playing?'on':'')+B(song?'SONG':'PATT','song=!song;chromeUI()')+B('LOOP','loop=!loop;chromeUI()',loop?'on':'')
}
function draw(){params=[];chromeUI();$('main').innerHTML='';[patternUI,fxUI,synthUI,sampleUI,mixer,master,arrange,perform,inputUI][page]()}
function tempo(){sheet('TRANSPORT',param(P,'bpm',45,250)+param(P,'swing',0,60)+bar(B('FOLLOW','follow=!follow;tempo()',follow?'on':'')+B('CLICK '+(metro?'ON':'OFF'),'metro=!metro;tempo()')+B('COUNT '+count,'count=(count+16)%48;tempo()')+B('SYNC BPM','chromeUI();closeSheet()')))}
function param(o,k,min,max,title=k,fn=null){
let id=params.push({o,k,fn,title})-1,v=o[k],show=display(title,v)
return '<label class="param">'+esc(title)+'<input type="range" min="'+min+'" max="'+max+'" value="'+v+'" onpointerdown="snap()" oninput="slide('+id+',this)"><output>'+show+'</output></label>'
}
function display(k,v){if(k==='LOOP')return ['OFF','LOOP','PING PONG'][v];if(k==='FILTER')return ['LP','HP','BP'][v];if(k==='SHAPE')return ['TRI','SAW','SQUARE','SINE'][v];return ['RATE','RATE2','TIME','time'].includes(k)?labels[v]:v}
function slide(id,e){let {o,k,fn}=params[id];o[k]=+e.value;if(k==='START')o[k]=Math.min(o.END-1,o[k]);if(k==='END')o[k]=Math.max(o.START+1,o[k]);if(o===P)chromeUI();e.nextSibling.textContent=display(params[id].title,o[k]);if(fn)fn(o[k]);if(o===M()||o===P.master){post(o===M()?{mixer:o,index:tr}:{master:o});clearTimeout(sync.id);sync.id=setTimeout(()=>save('AUTOSAVE',true),1500)}else sync(o===H()?ins:null);if(page===3)waveform()}
function patternUI(){
$('main').innerHTML='<div id="pattern">'+bar(B(fx?'FX ON':'FX OFF','fx=!fx;draw()',fx?'on':'')+B('‹','moveBank(-1)')+B('TR '+num(tr+1),'tracks()')+B('›','moveBank(1)')+B('P'+num(pi+1),'patternsUI()')+sel([16,32,64,128],[16,32,64,128].indexOf(pat().len),'lenChange(16<<this.value)')+B('I'+num(ins+1),'instruments()'))+'<div id="grid"></div><div id="info" onclick="go(1)"></div>'+bar(B(mode?'LIVE':'STEP','mode=1-mode;draw()',mode?'on':'')+sel([0,1,2,4,8,16].map(x=>'+'+x),[0,1,2,4,8,16].indexOf(skip),'skip=[0,1,2,4,8,16][this.value]')+B('AREA','area=area?null:[row,tr];draw()',area?'on':'')+B('EDIT','tools()')+B('OFF','write(-1)')+B('DEL','mutate("DEL")')+B('KEYS','keyOptions()'),'edit')+keyHTML()+'</div>'
grid();bindKeys();reveal(row)
}
function lenChange(n){snap();pat().len=n;row=Math.min(row,n-1);sync();draw()}
function moveBank(d){let n=page===4?4:fx?4:8;tr=(tr+d*n+16)%16;ins=cell()?.i??tr;draw()}
function tracks(){
sheet('16 TRACKS / OVERVIEW',seq(16,i=>bar(B(num(i+1)+' '+P.mix[i].name,'tr='+i+';ins=cell()?.i??tr;go(page)',tr===i?'on':'')+'<div style="display:flex;gap:1px;flex:3;align-items:center">'+seq(32,j=>'<i style="flex:1;height:13px;background:'+(pat().c[(Math.floor(row/32)*32+j)*16+i]?.n!=null?'var(--a)':'var(--mid)')+'"></i>')+'</div>')))
}
function instruments(){sheet('INSTRUMENT','<div class="list">'+P.inst.map((h,i)=>B(num(i+1)+' '+h.name,'choose('+i+')',ins===i?'on':'')).join('')+'</div>')}
function choose(i){ins=i;if(page===0&&cell()){snap();cell().i=i;sync()}go(page)}
function patternsUI(){sheet('PATTERN',bar(B('NEW','addPattern(false)')+B('CLONE','addPattern(true)'))+'<div class="tiles">'+P.patterns.map((a,i)=>B('P'+num(i+1),'pi='+i+';row=0;area=null;go(0)',pi===i?'on':'')).join('')+'</div>')}
function addPattern(copy){if(P.patterns.length>=256)return;snap();P.patterns.push(copy?JSON.parse(JSON.stringify(pat())):pattern(pat().len));pi=P.patterns.length-1;row=0;sync();go(0)}
function bounds(){let [r,t]=area||[row,tr];return [Math.min(r,row),Math.max(r,row),Math.min(t,tr),Math.max(t,tr)]}
function grid(){
let el=$('grid');if(!el)return
let n=fx?4:8,first=Math.floor(tr/n)*n,[r1,r2,t1,t2]=bounds()
el.style.setProperty('--n',n)
el.innerHTML='<div class="row head"><em>#</em>'+seq(n,j=>'<div onclick="selectCell('+row+','+(first+j)+',-1)" class="'+(first+j===tr?'on':'')+'">'+num(first+j+1)+' '+esc(P.mix[first+j].name.slice(0,5))+'</div>')+'</div>'+seq(pat().len,r=>'<div class="row" id="r'+r+'"><em>'+num(r+1,3)+'</em>'+seq(n,j=>{
let t=j+first,c=pat().c[r*16+t],vs=[noteName(c?.n),c?.n!=null&&c.n>=0?num(c.i+1):'··']
if(fx)for(let k=0;k<4;k++){let f=c?.f[k];vs.push(f?f[0][0]+(f[1]<0?'-'+Math.abs(f[1]).toString(16):num(f[1].toString(16))):'···')}
return '<div class="cell '+(r>=r1&&r<=r2&&t>=t1&&t<=t2?'sel':'')+'" onclick="selectCell('+r+','+t+',+event.target.dataset.k)">'+vs.map((v,k)=>'<span data-k="'+k+'" class="'+(v.startsWith('·')?'blank':'')+'">'+v+'</span>').join('')+'</div>'})+'</div>')
$('info').textContent=num(row+1,3)+' · '+H().name+' / '+(cell()?.f||[]).map(f=>f?f[0]+' '+display(...f):'—').join('  ')
}
function reveal(r){let el=$('r'+r),g=$('grid');if(!el||!g)return;let y=el.getBoundingClientRect().top-g.getBoundingClientRect().top;if(y<28||y+20>g.clientHeight)g.scrollTop+=y-g.clientHeight*.4}
function selectCell(r,t,k){if(playing&&!rec)follow=false;let same=row===r&&tr===t;row=r;tr=t;ins=cell()?.i??(same?ins:t);chromeUI();grid();$('pattern').firstChild.children[2].textContent='TR '+num(t+1);$('pattern').firstChild.lastChild.textContent='I'+num(ins+1);if(same&&!area&&k>=2)fxChoose(k-2);else if(same&&k===1)instruments()}
function write(n,i=ins){
snap();let r=row,a=pat(),move=0
if(mode&&playing&&pos){a=P.patterns[pos[0]];r=pos[1];move=Math.round((ctx.currentTime-(pos[4]??lastTime))*P.bpm/15*100)
if(move>50&&r+1<a.len){r++;move-=100}
move=clamp(move,-48,48)}
let c=a.c[r*16+tr]??=empty();c.n=n;c.i=i
if(mode&&playing&&pos&&n>=0){c.f=c.f.filter(f=>f&&!['MOVE','VEL','GATE'].includes(f[0]));if(move&&c.f.length<4)c.f.push(['MOVE',move])}
if(!mode)row=(row+skip)%a.len
sync();grid();reveal(row);chromeUI();return c
}
function tools(){sheet('BLOCK EDIT','<div class="tiles" style="grid-template-columns:repeat(4,1fr)">'+['COPY','PASTE','DUP','DEL','FILL','QUANT','HUMAN','RAMP','+1','-1','+12','-12','ALL','CLEAR FX','DONE'].map(k=>B(k,"mutate('"+k+"')")).join('')+'</div>')}
function mutate(k){
let [r1,r2,t1,t2]=bounds(),a=pat().c,base=a[r1*16+t1],end=a[r2*16+t1];snap()
if(k==='ALL'){area=[0,0];row=pat().len-1;tr=15}
if(k==='COPY'||k==='DUP'){clip=[];for(let r=r1;r<=r2;r++)for(let t=t1;t<=t2;t++)clip.push([r-r1,t-t1,a[r*16+t]||null]);clip=JSON.parse(JSON.stringify(clip))}
if((k==='PASTE'||k==='DUP')&&clip)for(let [r,t,c] of clip){r+=k==='DUP'?r2+1:row;t+=k==='DUP'?t1:tr;if(r<pat().len&&t<16){if(c)a[r*16+t]=JSON.parse(JSON.stringify(c));else delete a[r*16+t]}}
for(let r=r1;r<=r2;r++)for(let t=t1;t<=t2;t++){
let j=r*16+t,c=a[j]
if(k==='DEL')delete a[j]
if(k==='FILL'&&(r-r1)%Math.max(1,skip)===0)a[j]=JSON.parse(JSON.stringify(base||{i:ins,n:60,f:[]}))
if(k==='RAMP'&&base?.f[0]&&end?.f[0]&&r2>r1){let [cmd,u]=base.f[0],v=end.f[0][1];(a[j]??=empty()).f[0]=[cmd,clamp(Math.round(u+(v-u)*(r-r1)/(r2-r1)),...cmds[cmd])]}
if(!c)continue
if(k==='CLEAR FX')c.f=[]
if(k==='QUANT'||k==='HUMAN')c.f=c.f.filter(f=>f&&f[0]!=='MOVE')
if(k==='HUMAN'&&c.f.length<4)c.f.push(['MOVE',Math.round(Math.random()*16-8)])
if(Number(k)&&c.n>=0&&c.n!=null)c.n=clamp(c.n+Number(k),0,127)
}
if(k!=='ALL')area=null;sync();go(0)
}
let arp=0,repeat=0,follow=true
const scales=[[0,1,2,3,4,5,6,7,8,9,10,11],[0,2,3,5,7,8,10],[0,2,4,5,7,9,11],[0,3,5,7,10],[0,1,3,5,7,8,10]]
function keyOptions(){sheet('KEYBOARD',bar(sel(notes,root,'root=+this.value;draw()')+sel(['CHROM','MINOR','MAJOR','PENTA','PHRYG'],scale,'scale=+this.value;draw()'))+bar(B('HOLD','hold=!hold;stop();keyOptions()',hold?'on':'')+B('CHORD','chord=!chord;keyOptions()',chord?'on':'')+B('ARP','arp=1-arp;keyOptions()',arp?'on':'')+B('REPEAT','repeat=1-repeat;keyOptions()',repeat?'on':''))+bar(B('VEL −','velocity=Math.max(5,velocity-5);keyOptions()')+'<b>'+velocity+'</b>'+B('VEL +','velocity=Math.min(127,velocity+5);keyOptions()')+B(big?'SMALL':'48 PADS','big=!big;go(0)')))}
function keyHTML(){
let drum=keyboard===2,piano=keyboard===1,N=drum?16:piano?12:big?48:18,steps=scales[scale]
return bar(B('OCT −','oct=Math.max(0,oct-1);draw()')+'<b>'+notes[root]+oct+'</b>'+B('OCT +','oct=Math.min(6,oct+1);draw()')+sel(['PADS','PIANO','DRUM'],keyboard,'keyboard=+this.value;draw()')+B(big?'BACK':'SCALE','big?(big=false,draw()):keyOptions()'),'keytools')+'<div id="keys" class="'+(piano?'piano':big?'big':'')+'" style="'+(drum?'grid-template-columns:repeat(4,1fr)':'')+'">'+seq(N,i=>{
let j=piano||drum?i:N-6-6*Math.floor(i/6)+i%6,n=clamp((oct+1)*12+(piano?i:root+steps[j%steps.length]+12*Math.floor(j/steps.length)),0,127),sharp=notes[i%12].includes('#'),x=[0,.68,1,1.68,2,3,3.68,4,4.68,5,5.68,6][i]
return '<button data-note="'+(drum?60:n)+'" data-ins="'+(drum?i:-1)+'" class="'+(piano&&sharp?'sharp':!piano&&n%12===root?'root':'')+'" style="'+(piano?'width:'+(sharp?9:14)+'%;left:'+(x*100/7)+'%':'')+'">'+(drum?esc(P.inst[i].name.slice(0,7)):noteName(n))+'</button>'})+'</div>'
}
function bindKeys(){
let g=$('grid')
if(g&&page===0){
let x=0,y=0,stamp=0
g.onpointerdown=e=>{x=e.clientX;y=e.clientY;stamp=performance.now()}
g.onpointerup=e=>{
if(Math.abs(e.clientX-x)>55&&Math.abs(e.clientY-y)<32){moveBank(e.clientX<x?1:-1);return}
let el=e.target.closest('.cell')
if(el&&performance.now()-stamp>450){let t=Array.from(el.parentNode.children).indexOf(el)-1,r=+el.parentNode.id.slice(1);area=[r,Math.floor(tr/(fx?4:8))*(fx?4:8)+t];row=r;tr=area[1];draw()}
}
}

if(big&&page===0)for(let id of ['grid','info','edit'])$(id).style.display='none'
for(let e of $('keys').children){
e.onpointerdown=async ev=>{
ev.preventDefault();e.setPointerCapture(ev.pointerId);e.classList.add('lit')
let n=+e.dataset.note,i=+e.dataset.ins<0?ins:+e.dataset.ins,id=ev.pointerId
let z=live[id]={slots:[],start:performance.now(),e,i,n}
await audioStart();if(!live[id])return
let ns=chord||arp?[n,n+(scale===2?4:3),n+7]:[n],j=0
for(let x of arp?[n]:ns){
let s=16;while(s<32&&Object.values(live).some(y=>y.slots.includes(s)))s++
if(s===32)break
z.slots.push(s);post({on:[tr,i,x,{VEL:velocity},s]})
}
if(arp||repeat)z.timer=setInterval(()=>post({on:[tr,i,ns[++j%ns.length],{VEL:velocity},z.slots[0]]}),15000/P.bpm)
if(rec&&(!mode||playing&&pos)){z.cell=write(n,i);if(z.cell.f.length<4&&!z.cell.f.some(f=>f?.[0]==='VEL'))z.cell.f.push(['VEL',velocity]);sync()}
}
e.onpointermove=ev=>{let z=live[ev.pointerId];if(!z||!z.slots.length)return;let box=e.getBoundingClientRect(),bend=clamp((ev.clientX-box.left)/box.width-.5,-1,1);if(Math.abs(bend)>.5||z.bent){z.bent=true;for(let slot of z.slots)post({on:[tr,z.i,null,{PITCH:H().PITCH+bend*2},slot]})}}
e.onpointerup=e.onpointercancel=ev=>{
let z=live[ev.pointerId];e.classList.remove('lit');if(!z)return
clearInterval(z.timer)
if(!hold&&(P.inst[z.i].type!==0||P.inst[z.i].LOOP))z.slots.forEach(off=>post({off}))
if(z.cell&&mode&&z.cell.f.length<4){z.cell.f.push(['GATE',clamp(Math.round((performance.now()-z.start)*P.bpm/15000),1,128)]);sync();grid()}
delete live[ev.pointerId]
}
}}
function fxUI(){
$('main').innerHTML=head('TR '+num(tr+1)+' / STEP '+num(row+1,3)+' / '+noteName(cell()?.n))+bar(B('PREV','row=Math.max(0,row-1);draw()')+B('NEXT','row=Math.min(pat().len-1,row+1);draw()')+B('BACK','go(0)'))+seq(4,j=>{
let f=cell()?.f[j]
return bar(B('FX '+(j+1)+'   '+(f?f[0]:'—'),'fxChoose('+j+')','c')+B('CLEAR','snap();if(cell())cell().f['+j+']=null;sync();draw()'))+(f?param(f,1,...cmds[f[0]],f[0],v=>{if(['RATE','TIME','RATE2'].includes(f[0]))msg(labels[v])}):'')})+head('KEYBOARD')+keyHTML()
bindKeys()
}
function fxChoose(j){sheet('FX '+(j+1),'<div class="tiles" style="grid-template-columns:repeat(5,1fr)">'+Object.keys(cmds).map(k=>B(k,"setFX("+j+",'"+k+"')")).join('')+'</div>')}
function setFX(j,k){snap();let [a,b]=cmds[k];edit().f[j]=[k,H()[k]??Math.round((a+b)/2)];sync();go(1)}
let section=0
const groups=[['WAVE','FM','RATIO','DETUNE','SUB','NOISE','PITCH','FINE','GLIDE','VIB'],['CUT','RES','FILTER','ENV','DRIVE','FOLD','CRUSH','WIDTH','GAIN'],['ATT','DEC','SUS','REL'],['RATE','DEPTH','PHASE','SHAPE','RATE2','DEPTH2','SYNC','FREQ'],['START','END','SIZE','DENS','SPRAY','SPEED','ROOT','FADE','LOOP','REV'],['REVERB','DELAY','PAN','DUCK','VOL']]
function instrumentBar(){return bar(B('I'+num(ins+1),'instruments()')+B(H().name,'presetUI()','a')+sel(engines,H().type,'snap();H().type=+this.value;sync();draw()')+B('RENAME','renameInst()'))}
function renameInst(){let x=prompt('NAME',H().name);if(x){snap();H().name=x.slice(0,22);sync();draw()}}
function presetUI(){sheet('PRESETS','<div class="list">'+presets.map((h,i)=>B(h.name,'loadPreset('+i+')')).join('')+'</div>')}
function loadPreset(j){snap();P.inst[ins]={...presets[j],tab:[],map:[...mapped],src:presets[j].type===5?H().src:''};sync();go(2)}
function synthUI(){
let h=H(),dests=['CUT','PITCH','WAVE','FM','DRIVE']
$('main').innerHTML=instrumentBar()+bar(['OSC','FILTER','ENV','LFO','SOURCE','SEND','TABLE','MAC'].map((x,i)=>B(x,'section='+i+';draw()',section===i?'on':'')).join(''))+(section===7?macroUI():section===6?tableUI():(section===3?bar(sel(dests,dests.indexOf(h.dest),'H().dest=this.selectedOptions[0].text;sync(ins)')+sel(dests,dests.indexOf(h.dest2),'H().dest2=this.selectedOptions[0].text;sync(ins)')):'')+(section===4?bar(B(h.src||'LOAD SOURCE','go(3)')):'')+groups[section].map(k=>param(h,k,...cmds[k])).join(''))+keyHTML();bindKeys()
}
function macroUI(){
let h=H(),choices=Object.keys(def);h.map??=[...mapped]
return seq(8,j=>{let k=h.map[j];return bar('<b>MACRO '+(j+1)+'</b>'+sel(choices,choices.indexOf(k),'snap();H().map['+j+']=this.selectedOptions[0].textContent;sync();draw()'))+param(h,k,...cmds[k])})
}
function tableUI(){let h=H();tabStep%=h.steps;let o=h.tab[tabStep]??={}
return bar(B('TABLE '+(h.TABLE?'ON':'OFF'),'H().TABLE=1-H().TABLE;sync();draw()')+B(h.steps+' STEPS','H().steps=48-H().steps;sync();draw()')+sel(['× 0.25','× 0.5','× 1','× 2','× 4'],[.25,.5,1,2,4].indexOf(h.div),'H().div=[.25,.5,1,2,4][this.value];sync()'))+'<div class="tiles" style="grid-template-columns:repeat(8,1fr)">'+seq(h.steps,i=>B(num(i+1),'tabStep='+i+';draw()',tabStep===i?'on':Object.keys(h.tab[i]||{}).length?'b':''))+'</div>'+bar(B('ADD FX','tableAdd()')+B('CLEAR','H().tab[tabStep]={};sync();draw()'))+Object.keys(o).map(k=>param(o,k,...cmds[k])).join('')}
function tableAdd(){sheet('TABLE FX','<div class="tiles">'+Object.keys(def).map(k=>B(k,"snap();H().tab[tabStep]."+k+"=H()."+k+";sync();go(2)")).join('')+'</div>')}
function mixer(){
let m=M(),n=4,j=Math.floor(tr/n)*n
$('main').innerHTML=bar(B('‹','moveBank(-1)')+B('CHANNEL '+num(tr+1),'tracks()')+B('›','moveBank(1)'))+bar(seq(n,i=>B(P.mix[j+i].name,'tr='+(j+i)+';draw()',tr===i+j?'on':'')))+bar(seq(n,i=>'<meter id="m'+(i+j)+'" max="1"></meter>'))+bar(seq(n,i=>B('MUTE','P.mix['+(j+i)+'].mute=!P.mix['+(j+i)+'].mute;sync();draw()',P.mix[i+j].mute?'lit':'')))+bar(seq(n,i=>B('SOLO','P.mix['+(j+i)+'].solo=!P.mix['+(j+i)+'].solo;sync();draw()',P.mix[i+j].solo?'on':'')))+bar(sel(['MAIN','DRUM','BASS','MUSIC'],m.bus,'M().bus=+this.value;sync()')+sel(['NO SIDECHAIN',...P.mix.map((v,i)=>'KEY '+(i+1)+' '+v.name)],m.key,'M().key=+this.value;sync()'))+[['vol',0,150],['pan',-100,100],['duck',0,100],['low',-12,12],['mid',-12,12],['high',-12,12],['cut',0,100],['drive',0,100],['rv',0,100,'REVERB'],['dl',0,100,'DELAY']].map(a=>param(m,...a)).join('')
}
function master(){
let m=P.master
$('main').innerHTML=head('MASTER / GAIN REDUCTION')+'<div id="rms" class="a"></div>'+'<meter id="gr" max="1" style="width:100%"></meter>'+bar(['eq','comp','multi','clip','side'].map(k=>B(k,'P.master.'+k+'=1-P.master.'+k+';sync();draw()',m[k]?'on':'')).join('')+B(m.mode?'TRIGGER':'AUDIO','P.master.mode=1-P.master.mode;sync();draw()'))+[['gain',0,180],['low',-12,12],['mid',-12,12],['high',-12,12],['threshold',1,100],['ratio',1,20],['subT',1,100,'LOW THR'],['midT',1,100,'MID THR'],['topT',1,100,'HIGH THR'],['attack',1,100],['release',10,1200],['sat',0,100],['width',0,180],['limit',10,100],['feedback',0,90],['time',0,9],['room',0,98],['bus0',0,150,'MAIN'],['bus1',0,150,'DRUM'],['bus2',0,150,'BASS'],['bus3',0,150,'MUSIC']].map(a=>param(m,...a)).join('')
}
function arrange(){
$('main').innerHTML=bar(B('LINK P'+num(pi+1),'songEdit(-1,0)')+B('CLONE','songEdit(-1,1)')+B('PLAY SONG','song=true;start()'))+P.song.map(([p,r],i)=>bar(B(num(i+1)+' / P'+num(p+1),'pi='+p+';row=0;go(0)',p===pi?'on':'')+sel(P.patterns.map((a,j)=>'P'+num(j+1)+' · '+a.len),p,'P.song['+i+'][0]=+this.value;sync();draw()')+sel(Array.from({length:16},(_,j)=>'×'+(j+1)),r-1,'P.song['+i+'][1]=+this.value+1;sync()')+B('UP','songEdit('+i+',2)')+B('DEL','songEdit('+i+',3)'))).join('')
}
function songEdit(i,k){snap();if(k===1){if(P.patterns.length===256)return;P.patterns.push(JSON.parse(JSON.stringify(pat())));pi=P.patterns.length-1}if(i===-1)P.song.push([pi,1]);else if(k===2&&i>0)P.song.splice(i-1,0,P.song.splice(i,1)[0]);else if(k===3&&P.song.length>1)P.song.splice(i,1);sync();draw()}
let latch=false,perf={}
function perform(){
let actions=[['LOW PASS','CUT',27],['BRIGHT','CUT',95],['DIRT','DRIVE',94],['CLEAN','DRIVE',0],['HALF','PITCH',-12],['UP','PITCH',12],['FIFTH','PITCH',7],['LOW','PITCH',-5],['1/2','RATE',1],['1/8','RATE',4],['1/16','RATE',6],['1/32','RATE',8],['SPACE','REVERB',98],['DUB','DELAY',95],['DRY','REVERB',0],['NO ECHO','DELAY',0],['REPEAT','STUT',2],['STUTTER','STUT',4],['REVERSE','BACK',1],['TAPE STOP','TAPE',1],['FREEZE','FREEZE',1],['MID CUT','CUT',48],['RATE 1/4','RATE',2],['1/8T','RATE',5]]
$('main').innerHTML=head('PERFORMANCE')+bar(B('LATCH','latch=!latch;perform()',latch?'on':'')+B('RESET','perf={};post({perf});perform()'))+'<div class="tiles" id="perform" style="grid-template-columns:repeat(4,1fr)">'+actions.map(([x,k,v])=>'<button class="'+(perf[k]===v?'on':'')+'">'+x+'</button>').join('')+'</div>'+keyHTML();bindKeys()
Array.from($('perform').children).forEach((e,j)=>{let [,k,v]=actions[j];e.onpointerdown=ev=>{e.setPointerCapture(ev.pointerId);perf[k]=v;post({perf});e.classList.add('on');if(rec&&pos){let c=P.patterns[pos[0]].c[pos[1]*16+tr]??=empty();if(c.f.length<4){c.f.push([k,v]);sync()}}};e.onpointerup=e.onpointercancel=()=>{if(!latch){delete perf[k];post({perf});e.classList.remove('on')
if(rec&&pos&&['STUT','BACK','TAPE','FREEZE'].includes(k)){let p=P.patterns[pos[0]],c=p.c[((pos[1]+1)%p.len)*16+tr]??=empty();if(c.f.length<4){c.f.push([k,0]);sync()}}}else perform()}})
}
function useFile(k,type=0){
snap();let h=H();h.src=k;h.name=k.split('/').pop().slice(0,18);h.type=type;h.START=0;h.END=100;h.ROOT=60;h.ATT=type?4:0;h.SUS=100;activeFile=k;ensure(k);sync();draw()
}
function sampleUI(){
let h=H(),list=Object.keys(BANK).concat(Object.keys(imports)),folders=[...new Set(list.map(s=>s.split('/')[0]))]
if(h.src)ensure(h.src)
$('main').innerHTML=instrumentBar()+head(h.src||'CHOOSE A SAMPLE OR RECORD')+'<canvas id="wave" width="780" height="260"></canvas>'+bar(B('AUDITION','preview()')+B('SAMPLE','typeSet(0)',h.type===0?'on':'')+B('WAVE','typeSet(1)',h.type===1?'on':'')+B('GRAIN','typeSet(5)',h.type===5?'on':'')+B('DESIGN','section=4;go(2)'))+designBox()+bar(B(recording?'END':'MIC','micPage()',recording?'lit':'')+B('RESAMPLE','micKind=2;micPage()')+B('IMPORT','pick(false)')+B('AUTO SLICE','autoSlice()')+B('SAVE WAV','exportSample()'))+['START','END','ROOT','FINE','FADE','LOOP','SPEED'].map(k=>param(h,k,...cmds[k])).join('')+bar(['TRIM','NORM','REVERSE','FADE','STRETCH','SLICE'].map(k=>B(k,"processSample('"+k+"')")).join(''))+bar(sel(folders,folders.indexOf(folder),'folder=this.selectedOptions[0].textContent;sampleUI()')+B('LOAD','if(activeFile)useFile(activeFile)'))+'<div class="list" id="browser"></div>'
for(let k of list.filter(k=>k.startsWith(folder+'/'))){let e=document.createElement('button');e.textContent=k.split('/').pop();if(h.src===k)e.className='on';e.onclick=()=>{activeFile=k;for(let b of $('browser').children)b.classList.remove('lit');e.classList.add('lit');preview(k)};$('browser').appendChild(e)}
waveform();let w=$('wave')
w.onpointerdown=e=>{snap();w.setPointerCapture(e.pointerId);w.x=e.offsetX/w.clientWidth*100}
w.onpointermove=e=>{if(w.hasPointerCapture(e.pointerId)){let v=clamp(e.offsetX/w.clientWidth*100,0,100);h.START=Math.min(99,Math.floor(Math.min(v,w.x)));h.END=Math.max(h.START+1,Math.ceil(Math.max(v,w.x)));waveform()}}
w.onpointerup=()=>{sync();draw()}
}
function typeSet(t){snap();H().type=t;sync();draw();preview()}
async function preview(k){
await audioStart()
if(k){
ensure(k);let v=pcm[k];if(!v)return
if(preview.source)preview.source.stop()
let b=ctx.createBuffer(v.ch,v.a.length/v.ch,v.hz)
for(let j=0;j<v.ch;j++){let a=b.getChannelData(j);for(let i=0;i<a.length;i++)a[i]=v.a[i*v.ch+j]}
let source=preview.source=ctx.createBufferSource();source.buffer=b;source.connect(ctx.destination);source.start();return
}
post({on:[tr,ins,H().type===1?48:60,{},31]});clearTimeout(preview.timer);preview.timer=setTimeout(()=>post({off:31}),H().type===0?8000:1800)
}
function waveform(){
let w=$('wave');if(!w)return;drawTable();let g=w.getContext('2d'),s=pcm[H().src]
g.clearRect(0,0,780,260);if(!s)return
g.fillStyle='#20433e';g.fillRect(H().START*7.8,0,7.8*(H().END-H().START),260);g.fillStyle='#74e2c1'
for(let i=0;i<780;i++){let x=0,j=Math.floor(i*s.a.length/780),e=(i+1)*s.a.length/780;for(;j<e;j+=Math.max(1,Math.floor(s.a.length/200000)))x=Math.max(x,Math.abs(s.a[j]));g.fillRect(i,130-125*x,1,1+250*x)}
let h=H(),span=(h.END-h.START)*7.8,frame=Math.min(span,780*(h.frame||1024)*s.ch/s.a.length),x=h.START*7.8+h.WAVE*.01*(span-frame)
g.fillStyle='#ffb36b45';g.fillRect(x,0,Math.max(3,frame),260);g.fillStyle='#ffb36b';g.fillRect(x,0,3,260)
}
function newSound(name,a,ch,hz){let k='USER/'+Date.now()+' '+name.replace(/[^a-zA-Z0-9_. -]/g,'').slice(-26);pcm[k]=imports[k]={a,ch,hz};folder='USER';return k}
function processSample(k){
let h=H(),s=pcm[h.src];if(!s)return msg('SELECT A SOURCE')
let ch=s.ch,L=s.a.length/ch,a=s.a.slice(Math.floor(L*h.START*.01)*ch,Math.floor(L*h.END*.01)*ch)
if(a.length<32)return msg('SELECTION TOO SHORT')
if(k==='SLICE'){sheet('16 SLICES','<div class="tiles">'+seq(16,i=>B(num(i+1),'H().START='+(6.25*i)+';H().END='+(6.25*i+6.25)+';sync();go(3);preview()')).join('')+'</div>');return}
if(k==='REVERSE'){for(let i=0;i<a.length/2;i+=ch)for(let c=0;c<ch;c++){let j=a.length-ch-i+c;[a[j],a[i+c]]=[a[i+c],a[j]]}}
if(k==='NORM'){let peak=.0001;for(let x of a)peak=Math.max(peak,Math.abs(x));for(let i=0;i<a.length;i++)a[i]*=.98/peak}
if(k==='FADE')for(let i=0;i<a.length;i++)a[i]*=clamp(Math.min(i,a.length-i)/(a.length*Math.max(.02,h.FADE*.01)))
if(k==='STRETCH'){
let speed=clamp(Math.abs(h.SPEED)/100,.25,3),out=new Float32Array(Math.floor(a.length/ch/speed)*ch),N=1024
for(let i=-N/2;i<out.length/ch;i+=N/2){let u=Math.round(i*speed);for(let j=0;j<N;j++)if(i+j>=0&&u+j>=0&&u+j<a.length/ch)for(let c=0;c<ch;c++)out[(i+j)*ch+c]+=a[(u+j)*ch+c]*(.5-.5*Math.cos(tau*j/N))}
a=out}
useFile(newSound(k,a,ch,s.hz),h.type);H().FADE=H().REV=0;sync();draw()
}
async function recordAudio(kind){
try{
await audioStart()
if(recording){
let old=recording;recording=0;post({rec:0});mic?.disconnect();stream?.getTracks().forEach(t=>t.stop());stream=mic=null
await new Promise(r=>setTimeout(r,120))
let n=chunks.reduce((s,a)=>s+a.length,0);if(n<64){msg('NO INPUT');chromeUI();return}
let a=new Float32Array(n),j=0;for(let v of chunks){a.set(v,j);j+=v.length}
chunks=[];let slot=P.inst.findIndex((h,i)=>h.name.startsWith('INIT ')&&!h.src&&!P.patterns.some(p=>Object.values(p.c).some(c=>c.i===i)))
if(slot<0){if(!confirm('REPLACE SELECTED INSTRUMENT?'))return}else ins=slot
useFile(newSound(old===1?'MIC':'RESAMPLE',a,1,ctx.sampleRate),takeType);go(3);msg((n/ctx.sampleRate).toFixed(2)+' S · I'+num(ins+1)+(recordMax>=.99?' · CLIP':recordMax<.001?' · LOW SIGNAL':''));return
}
if(kind===1){
stream=await navigator.mediaDevices.getUserMedia({audio:{channelCount:1,echoCancellation:false,noiseSuppression:false,autoGainControl:false}})
mic=ctx.createMediaStreamSource(stream);mic.connect(node)}
recording=kind;chunks=[];post({rec:kind});chromeUI();msg(kind===1?'MIC · END REC TO FINISH':'RESAMPLING OUTPUT · END REC TO FINISH')
}catch(e){stream?.getTracks().forEach(t=>t.stop());msg('REC · '+e.message);alert('Recording: '+e.message)}
}
function pick(projectFile){let f=$('files');f.value='';f.accept=projectFile?'*/*':'audio/*';f.multiple=!projectFile;f.onchange=async()=>{
try{await audioStart();let key
for(let file of f.files){if(projectFile){await unpack(await file.arrayBuffer());return}
let b=await ctx.decodeAudioData(await file.arrayBuffer()),ch=Math.min(b.numberOfChannels,2),a=new Float32Array(b.length*ch)
for(let j=0;j<ch;j++){let x=b.getChannelData(j);for(let i=0;i<b.length;i++)a[i*ch+j]=x[i]}
key=newSound(file.name,a,ch,b.sampleRate)}
if(key){useFile(key);go(3)}
}catch(e){alert(e.message)}};f.click()}
function dbTx(mode,fn){return new Promise((resolve,reject)=>{
let req=indexedDB.open('tunc-tracker',1);req.onupgradeneeded=()=>req.result.createObjectStore('songs')
req.onerror=()=>reject(req.error)
req.onsuccess=()=>{let db=req.result,t=db.transaction('songs',mode),r=fn(t.objectStore('songs'));t.oncomplete=()=>{resolve(r.result);db.close()};t.onabort=()=>reject(t.error)}
})}
function assets(){let o={};for(let h of P.inst)if(imports[h.src])o[h.src]=imports[h.src];return o}
async function save(name,auto=false){
try{if(!auto){let x=prompt('PROJECT NAME',P.name);if(!x)return;P.name=name=x.slice(0,48)}
await dbTx('readwrite',s=>s.put({P,imports:assets()},name));if(!auto){msg('SAVED '+name);closeSheet()}}
catch(e){msg('SAVE FAILED · EXPORT PROJECT');if(!auto)alert(e.message)}}
async function loadSongs(){try{let keys=await dbTx('readonly',s=>s.getAllKeys());sheet('PROJECTS','<div id="projects" class="list"></div>');for(let k of keys){let b=document.createElement('button');b.textContent=k;b.onclick=async()=>setProject(await dbTx('readonly',s=>s.get(k)));$('projects').appendChild(b)}}catch(e){alert(e.message)}}
function setProject(data){
if(data.P?.patterns?.length>256||!data.P?.patterns?.every(p=>[16,32,64,128].includes(p.len))||!data.P?.song?.every(([i,r])=>data.P.patterns[i]&&Number.isInteger(r)&&r>0&&r<=16))throw Error('INVALID PROJECT')
for(let a of data.P.patterns)for(let c of Object.values(a.c)){
if(!data.P.inst[c.i]||!Array.isArray(c.f)||c.f.length>4||!c.f.every(f=>!f||Array.isArray(f)&&Object.hasOwn(cmds,f[0])&&Number.isFinite(f[1])&&f[1]>=cmds[f[0]][0]&&f[1]<=cmds[f[0]][1]))throw Error('INVALID STEP')
}
if(!data.P?.inst||data.P.inst.length!==128||!data.P.patterns?.length||data.P.mix.length!==16||!data.P.song.length)throw Error('INVALID PROJECT')
stop();P=data.P;imports=data.imports||{};pcm={...imports};loaded={};pi=row=tr=ins=0;area=null;historyU=[];historyR=[];song=true;sync(null,true);go(0);msg(P.name)}
function fresh(){let p=project();p.inst.splice(0,16,...demo().inst.slice(0,16));setProject({P:p});song=false;draw()}
function filesUI(){sheet(P.name,bar(B('NEW','if(confirm("NEW PROJECT?"))fresh()')+B('SAVE','save()')+B('OPEN','loadSongs()')+B('DEMO','if(confirm("OPEN FAULT LINE?"))setProject({P:demo()})'))+bar(B('PACK','packSong()')+B('IMPORT','pick(true)')+B('WAV','bounce(-1)')+B('STEM '+num(tr+1),'bounce(tr)')+B('MIDI','midi()'))+head('QUICK START')+'<p>PLAY ile dinle. PATT / SONG ile çalma alanını seç. REC açıkken STEP nota yazar, LIVE çalarken kaydeder. Aynı hücredeki FX alanına tekrar dokun. AREA ile iki köşe seç, EDIT ile düzenle. MIC ekranında SAMPLE, WAVETABLE veya GRANULAR seç. START RECORDING ile kayda başla, STOP & EDIT ile bitir. Turuncu eğri seçili dalgadır. Sağa sola sürükle. SMP ekranında dalgayı sürükleyerek bölge seç. Bir dosyayı dinle, LOAD ile yükle. PACK proje yedeği alır. OPEN ile AUTOSAVE kaydına ulaşabilirsin.</p>')}
function packSong(){
let chunks=[],files=[]
for(let [k,{ch,hz,a}] of Object.entries(assets())){files.push([k,ch,hz,a.length]);chunks.push(a)}
let meta=new TextEncoder().encode(JSON.stringify({P,files}))
download(new Blob([new Uint32Array([meta.length]),meta,...chunks]),P.name+'.tunc')}
function unpack(b){
let n=new DataView(b).getUint32(0,true),m=JSON.parse(new TextDecoder().decode(b.slice(4,4+n))),o={},i=n+4
for(let [k,ch,hz,len] of m.files){o[k]={ch,hz,a:new Float32Array(b.slice(i,i+len*4))};i+=len*4}
setProject({P:m.P,imports:o})
}
async function download(blob,name){
name=name.replace(/[^a-zA-Z0-9_. -]/g,'_')
if(window.Tunc){
try{Tunc.begin(name);for(let i=0;i<blob.size;i+=49152){let b=new Uint8Array(await blob.slice(i,i+49152).arrayBuffer()),s='';for(let j=0;j<b.length;j+=4096)s+=String.fromCharCode(...b.subarray(j,j+4096));Tunc.write(btoa(s))}Tunc.end();msg('DOWNLOADS / '+name)}catch(e){alert(e.message)}
}else{let a=document.createElement('a');a.href=URL.createObjectURL(blob);a.download=name;a.click();setTimeout(()=>URL.revokeObjectURL(a.href),60000)}
}
function wav(parts,n,ch,hz){
let h=new DataView(new ArrayBuffer(44)),put=(i,s)=>[...s].forEach((x,j)=>h.setUint8(i+j,x.charCodeAt(0)))
put(0,'RIFF');put(8,'WAVEfmt ');put(36,'data')
for(let [i,v] of [[4,36+n*2],[16,16],[24,hz],[28,hz*2*ch],[40,n*2]])h.setUint32(i,v,true)
for(let [i,v] of [[20,1],[22,ch],[32,ch*2],[34,16]])h.setUint16(i,v,true)
return new Blob([h,...parts],{type:'audio/wav'})
}
function autoSlice(){
let h=H(),s=pcm[h.src];if(!s)return
let n=s.a.length/s.ch,w=Math.max(1,Math.round(s.hz*.012)),cuts=[0],avg=0
for(let i=0;i<n&&cuts.length<16;i+=w){
let peak=0;for(let j=i;j<Math.min(i+w,n);j++)peak=Math.max(peak,Math.abs(s.a[j*s.ch]))
if(peak>Math.max(.075,avg*2.4)&&i-cuts[cuts.length-1]>s.hz*.055)cuts.push(i)
avg=avg*.67+peak*.33
}
cuts.push(n);sheet('TRANSIENTS / SELECT SLICE','<div class="tiles">'+seq(cuts.length-1,j=>B(num(j+1),'snap();H().START='+(100*cuts[j]/n)+';H().END='+(100*cuts[j+1]/n)+';sync();go(3);preview()')).join('')+'</div>')
}
function exportSample(){let s=pcm[H().src];if(s)download(wav([Int16Array.from(s.a,x=>clamp(x,-1,1)*32767)],s.a.length,s.ch,s.hz),H().name+'.wav')}
async function bounce(t){
closeSheet();stop();msg('RENDERING…')
let samples={};for(let h of P.inst)if(h.src){ensure(h.src);samples[h.src]=pcm[h.src]}
let worker=new Worker(URL.createObjectURL(new Blob([DSP+'\n('+renderWorker.toString()+')()'],{type:'application/javascript'})))
worker.onmessage=({data:d})=>{if(d.progress){msg('RENDER '+d.progress+' S');return}
worker.terminate();if(d.error)return alert(d.error)
download(wav(d.parts,d.n,2,48000),P.name+(t>=0?' TR'+(t+1):'')+'.wav');msg('RENDER DONE')}
worker.onerror=e=>msg('RENDER '+e.message);worker.postMessage({P,samples,t})
}
function renderWorker(){
onmessage=({data:{P,samples,t}})=>{
let E=new Engine(P,samples),parts=[],tail=96,n=0,L=new Float32Array(1024),R=new Float32Array(1024)
E.stem=t;E.play(0,true)
while(!E.done||tail-->0){
if(n>48000*2*600)return postMessage({error:'10 MIN RENDER LIMIT'})
E.render(L,R);let a=new Int16Array(2048);for(let i=0;i<L.length;i++){a[2*i]=Math.round(L[i]*32767);a[2*i+1]=Math.round(R[i]*32767)}parts.push(a);n+=2048
if(parts.length%128===0)postMessage({progress:Math.round(n/96000)})}
postMessage({parts,n},parts.map(p=>p.buffer))}
}
function midi(){
let out=[],d=Math.round(60000000/P.bpm),a=[0,255,81,3,d>>16,d>>8&255,d&255],events=[],r=0
for(let [i,n] of P.song)for(let j=0;j<n;j++){let p=P.patterns[i];for(let [k,c] of Object.entries(p.c))if(c.n!=null&&c.n>=0&&k<p.len*16){let t=k%16,f=Object.fromEntries(c.f.filter(Boolean)),start=Math.max(0,(r+Math.floor(k/16))*120+Math.round((f.MOVE||0)*1.2));events.push([start,144+t,c.n,f.VEL??110],[start+120*(f.GATE||1)-1,128+t,c.n,0])}r+=p.len}
let prev=0;for(let [time,...e] of events.sort((x,y)=>x[0]-y[0])){let n=time-prev,buf=[n&127];while(n>>=7)buf.unshift((n&127)|128);a.push(...buf,...e);prev=time}
a.push(0,255,47,0);out=[77,84,104,100,0,0,0,6,0,0,0,1,1,224,77,84,114,107,0,a.length>>16,a.length>>8&255,a.length&255,...a];download(new Blob([new Uint8Array(out)]),P.name+'.mid')
}
song=true;draw()
document.addEventListener('visibilitychange',()=>{if(document.hidden){if(recording)capture(recording);stop()}})
