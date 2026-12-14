# 2026-09 옛 앱(커밋 b4bbd2c) 전용. 앱 주소는 TEXLAB_URL (기본 http://localhost:5199/)
# 사용법: python3 still.py out.png preset '{"cell":19,"shape":"line"}'   → 400x800 캔버스 결과만 저장 (미리 보기용)
import sys, json, base64, os
URL = os.environ.get('TEXLAB_URL', 'http://localhost:5199/')
from playwright.sync_api import sync_playwright
out,preset,ov=sys.argv[1],sys.argv[2],json.loads(sys.argv[3] if len(sys.argv)>3 else '{}')
with sync_playwright() as pw:
    b=pw.chromium.launch(); pg=b.new_page(viewport={'width':405,'height':720}); pg.goto(URL + '?debug=1'); pg.wait_for_timeout(2000)
    d=pg.evaluate("""async ([preset,ov])=>{
      const m=await import('/src/ui/controls.js'); const rows={};
      for(const [g,defs] of Object.entries(m.UI)){const els=[...document.getElementById(g).querySelectorAll(':scope > .row')];defs.forEach((d,i)=>rows[d.k]=els[i]);}
      const set=(k,v)=>{const i=rows[k].querySelector('input,textarea,select'); if(i.type==='checkbox')i.checked=v; else i.value=v; i.dispatchEvent(new Event('input',{bubbles:true}));};
      const s=document.getElementById('preset'); s.value=preset; s.dispatchEvent(new Event('change',{bubbles:true}));
      set('width',400); set('height',800); for(const [k,v] of Object.entries(ov)) set(k,v);
      await new Promise(r=>setTimeout(r,1200));
      return document.getElementById('view').toDataURL('image/png');}""",[preset,ov])
    open(out,'wb').write(base64.b64decode(d.split(',')[1])); b.close()
