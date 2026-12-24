"""Additional source invariants paired with the routed UI checks. No status inferred from source alone."""
from pathlib import Path
import json

UI = Path(__file__).resolve().parents[2]/'src/ODMS.WebUI'
RULES = {
    'modules/database-explorer.js': {
        10:['close.disabled=entry.pin','tabs.splice(to','closed.shift()'],
        18:['r[0].toUpperCase()===name.toUpperCase()','選擇定義'],
        19:["$('kind').value='原始碼'","$('searchbar').requestSubmit()"],
        20:['historyMove(-1)','historyMove(1)','entry.offset,entry.line'],
        22:['ER 關聯圖',"openItem(t,'relationships')"],
        24:['file.size>1024*1024','overlay===active','compare(content,file.name)'],
        28:['ctx.addAi(t.owner,[t.row],range)','AI 片段'],
        167:['setPointerCapture','odms.outline.width','Math.min(460,Math.max(240'],
        170:['送至批次處理','ctx.routine(t.owner,t.name'],
        171:["name.split('.').at(-1)",'renderOutline()']},
    'database-explorer.html':{
        11:['resize:horizontal','position:sticky'],153:['.tools,#find,.row{overflow:auto','.tools button,.row button{flex:none;white-space:nowrap}'],
        166:['#outline .symbol{','white-space:nowrap','text-overflow:ellipsis']},
    'modules/development.js':{
        35:['function paste','function file','function ingest'],37:['function selectRange','選取範圍'],
        40:['首列預覽','function generate'],48:['function remember','sheets','layout,sizes'],
        49:['格式化','copyText(g.sql)','downloadText'],50:['g.plain','純文字範本'],
        64:['function fromBatch','function ingest'],76:['c.dbType||c.type','function header'],
        77:['sizes=defaults[g.method].slice()','modeLayout()'],78:['devNotice','feedback.textContent'],
        80:["g.method?'':token(j)",'未映射'],81:["c.pk?' · PK'",' · 必填'],
        85:['g.sel.filter(Boolean).length','function stats'],90:['draggable=true','th.ondrop'],
        95:['e.shiftKey&&anchor','function fill'],96:['只看已映射','g.only','function visible'],
        98:["'odms.dev.layout.v2.'+g.method",'localStorage.getItem'],
        101:[r'\d{1,9}','c.precision??9'],108:['reviewDates','僅處理已選資料列','checkpoint()'],
        112:["all?'完整驗證':'首列預覽'",'checked']},
    'modules/connection.js':{
        4:['routineMember','dbApply'],59:['odmsHasDrafts','確定繼續'],
        119:['desktopConnectionBusy','正在處理唯讀請求'],122:['setNotice','liveStatus.textContent'],
        124:[r'replace(/^\d+\s*/','已批准的資料查詢']},
    'styles/navigation.css':{
        62:['var(--accent)','var(--line)'],72:['.devGrid thead tr th{position:sticky','white-space:nowrap'],
        114:['#dbDialog.lightConnection','width:min(660px,95vw)'],
        120:['#dbDialog>.panel-head,.connectionFoot{flex:none','flex-direction:column'],
        121:['.connectionBody{overflow:auto','position:static'],146:['button','border-radius:'],
        148:['font-size:14px','font-weight:']},
    'modules/review.js':{133:['結構差異','只看差異'],134:['left','right','rvBody']},
    'modules/navigation.js':{145:["classList.toggle('primary',n===2)","classList.toggle('primary',n===3)"]},
    'modules/clipboard.js':{164:['if(quoted)continue','new Blob([text]).size>LIMIT.file'],
                            165:['e.defaultPrevented','input,textarea,select,[contenteditable]']},
    'modules/batch-studio.js':{
        27:['origin','targetEnv'],55:['結果分析','analyze'],147:['showErrors','msg('],
        186:['sameEnv','執行環境仍未驗證'],191:['bsSide','stepNo===3'],
        198:['exportRows(false)','exportRows(true)','copyText(text)']},
    'modules/native-bridge.js':{200:["const nativeCommands=new Set(['profiles','test','diagnostics','search','arguments','read','objects','columns','catalog','structure']);",'!nativeCommands.has(command)','COMMAND_NOT_ALLOWED']}
}


def verify():
    seen=set()
    for path,items in RULES.items():
        source=(UI/path).read_text(encoding='utf-8')
        for n,terms in items.items():
            if n in seen or not all(t in source for t in terms):
                raise AssertionError(f'D{n:02} contract changed in {path}')
            seen.add(n)
    rows=json.loads(Path(__file__).with_name('catalog.json').read_text(encoding='utf-8'))
    assert seen=={int(r['id'][1:]) for r in rows if r.get('supplement')} and len(seen)==57
    print('PASS 57 supplemental source contracts')


if __name__=='__main__':
    verify()
