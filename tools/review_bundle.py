"""Generate the isolated 2I walkthrough from the same UI modules as Desktop."""
import json
import re


def review_bundle(ui, desktop, scripts, write, target):
    def module(name):
        return (ui/'modules'/name).read_text(encoding='utf-8')

    for name in ['review19.css','surface19.css']:
        write(target/name, (ui/'styles'/name).read_text(encoding='utf-8'))
    body=desktop.split('<body class="desktop">',1)[1].split('</body>')[0]
    body=re.sub(r'<script src="[^"]+"></script>', '', body)
    parts=[]
    def change(text, old, new):
        if text.count(old)!=1:
            raise ValueError('Review binding no longer unique: '+old)
        return text.replace(old,new)

    for name,source in scripts:
        if name=='batch-studio.js':
            source=change(source,'window.batchStudio=', 'const batchStudio=window.batchStudio=')
        if name in ('connection-center.js','rehearsal.js'):
            continue
        if name=='acceptance.js':
            source=module('acceptance-review.js')+'\n'+module('acceptance.js').replace('return {mount(host,key,openDemo)','return {launch,mount(host,key,openDemo)')
        if name=='workbench.js':
            source=module(name).replace('guide(N);','// Review toolbar is provided by the shell.')
            source=change(source,"b('2I.101–200',()=>window.openReview19(),'pri'), b('2I 走查', index","b('情境目錄',parent.openList")
            source=change(source,'function scene(n) {',module('scenarios19.js')+'\nfunction scene(n) {')
            source=change(source,'n > 100) return','n > 200) return')
            source=change(source,'N = n;\n      if (n === 3)', 'N = n;\n      if(n>100)return extra(n);\n      if (n === 3)')
            source=change(source,'window.odmsWorkbench = {',module('show19.js')+'\nwindow.odmsWorkbench = {')
        # This bundle is wrapped in createSurface and uses only its in-memory fixture.
        if name in ('connection.js','native-bridge.js'):
            source=change(source,"location.origin==='https://odms.local'","location.origin==='review.invalid'")
        parts.append('// '+name+'\n'+source)
    content=module('review-host.js').replace("/* SHELL */''",json.dumps(module('review19.html'),ensure_ascii=False))
    content=content.replace("/* BODY */''",json.dumps(body,ensure_ascii=False))
    content=content.replace('/* CONTROLLER */',module('controller19.js'))
    content=content.replace('/* MODULES */','\n;\n'.join(parts))
    write(target/'review19.js',content)
