const fs=require('fs'),vm=require('vm')
let doc=fs.readFileSync('build/index.html','utf8')
const body=doc.split('<script>')[1].split('</script>')[0]
new vm.Script(body)
const js=fs.readFileSync('src/check.cjs','utf8').split('vm.runInThisContext(')[0]
let test=js.replace("const fs=require('fs'),vm=require('vm'),assert=require('assert')","const assert=require('assert')").replace('function element(){return {','function element(){return {clientWidth:360,setPointerCapture(){},hasPointerCapture(){return true},querySelector(){return {nextSibling:{}}},')
let actions=`
ctx={sampleRate:48000};go(8);recording=1;takeType=1
for(let j=0;j<24;j++){let a=Float32Array.from({length:2048},(_,i)=>.51*Math.sin((i+j*2048)*Math.PI/128));chunks.push(a);inputChunk(a)}
assert.equal(recordFrames,49152)
assert.equal($('duration').textContent,'00:01.02')
audioStart=async()=>{}
capture(1).then(()=>{
assert.equal(page,3)
assert.equal(H().type,1)
assert.equal(pcm[H().src].a.length,49152)
$('table').onpointermove({pointerId:0,offsetX:270})
assert.equal(H().WAVE,75)
let table=tableFor(pcm[H().src],H())
assert.equal(table.frames,48)
assert.equal($('frameInfo').textContent,'FRAME 036 / 048')
console.log('Simulated mic > 1.024 s > WAVE > scrub 75% > frame 36 of 48')
clearTimeout(sync.id)
})
`
eval(test+';vm.runInThisContext(fs.readFileSync("build/bank.js","utf8")+body+"\\n"+actions)')
