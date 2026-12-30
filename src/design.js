// A single wavetable builder is used for the editor, the audio thread and export.
function buildTable(source,lo,hi,size=1024){
const length=Math.max(1,hi-lo),N=Math.min(length,size),frames=Math.min(128,Math.max(1,Math.floor(length/N))),width=256
let data=new Float32Array(frames*width),avg=0,peak=0
for(let j=0;j<frames;j++){
let start=lo+(frames===1?0:Math.floor((length-N)*j/(frames-1)))
let sum=0
for(let k=0;k<width;k++){
let pos=start+k*N/width,y=0,sub=Math.max(1,Math.floor(N/width))
for(let z=0;z<sub;z++)y+=tap(source,pos+z,0,start,start+N)
y/=sub
data[j*width+k]=y;sum+=y
}
let mean=sum/width,edge=data[j*width+width-1]-data[j*width]
for(let k=0;k<width;k++){
let u=k/(width-1)
let x=data[j*width+k]-mean-edge*(u-.5)
data[j*width+k]=x;peak=Math.max(peak,Math.abs(x))
}}
let gain=Math.min(10,.94/Math.max(.0001,peak))
for(let k=0;k<data.length;k++)data[k]*=gain
return {frames,width,data}
}
function readWave(table,phase,position){
let {width,frames,data}=table,idx=position*(frames-1),i=Math.floor(idx),j=Math.min(i+1,frames-1),x=phase*width,k=x|0,z=(k+1)%width
let a=data[i*width+k]+(data[i*width+z]-data[i*width+k])*(x-k),b=data[j*width+k]+(data[j*width+z]-data[j*width+k])*(x-k)
return a+(b-a)*(idx-i)
}
function tableFor(s,h){
let n=s.a.length/s.ch,lo=Math.min(n-1,Math.floor(n*h.START*.01)),hi=Math.max(lo+1,Math.floor(n*h.END*.01)),size=h.frame||1024
if(!s.table||s.lo!==lo||s.hi!==hi||s.size!==size){
s.lo=lo;s.hi=hi;s.size=size;s.table=buildTable(s,lo,hi,size)
}
return s.table
}
