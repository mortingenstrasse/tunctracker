from pathlib import Path
import json
r=lambda f: Path('src/'+f).read_text()
d=r('model.js')+r('design.js')+r('dsp.js')
ui=r('ui.html').replace('</style>',r('experience.css')+'</style>')+'\nconst DSP='+json.dumps(d)+',PROCESSOR='+json.dumps(r('processor.js'))+';\n'+d+r('experience.js')+r('app.js')+'\n</script></html>'
Path('build/index.html').write_text(ui.replace('<script>','<script src="bank.js"></script><script>'))
Path('Tunc-Tracker.html').write_text(ui.replace('<script>','<script>'+Path('build/bank.js').read_text()))
