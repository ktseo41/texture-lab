# 사용법: python3 rec.py ../storyboards/2026-09-20.json out.mp4
# 2026-09-20 영상용 옛 도구. 그때의 앱(커밋 b4bbd2c)에서만 맞게 돈다. 지금 앱에는 #preset 선택 상자가 없어 멈춘다.
# 앱 주소: 환경 변수 TEXLAB_URL (기본 http://localhost:5199/)
# 매 프레임마다 화면 상태를 정해 한 장씩 찍고(1080x1920), ffmpeg로 30fps 영상으로 묶는다.
# storyboard.json = {"steps":[...], "ending":{"tags":[...], "each":0.5, "last":2.0}}
# step 종류:
#  ["hold", 초]
#  ["preset", 이름, 멈춤초]            맨 위로 올라가 프리셋 선택 칸을 탭해 바꿈
#  ["drag", 키, [값1, 값2...], 구간당초] 해당 줄로 스크롤해 슬라이더를 현재값→값1→값2… 순서로 끎
#  ["set", 키, 값]                     체크박스/선택상자/색 칸을 탭해서 값 변경 (색은 "#rrggbb")
#  ["type", 글자]                      텍스트 내용 칸에 한 글자씩 입력 (textOn 은 따로 set)
#  ["zoom", 초]                        미리보기를 탭해 100% 로 키웠다가 되돌림
#  ["export"]                          맨 위로 올라가 PNG 저장 버튼 탭
#  ["snap", 태그]                      지금 캔버스를 끝부분 슬라이드용 그림으로 저장 (화면엔 안 보임)
import base64, sys, glob, os, json, shutil, subprocess
URL = os.environ.get('TEXLAB_URL', 'http://localhost:5199/')
from playwright.sync_api import sync_playwright
from PIL import Image, ImageDraw, ImageFont
sb=json.load(open(sys.argv[1])); out=sys.argv[2]
work=out+'.work'; shutil.rmtree(work,ignore_errors=True); os.makedirs(work+'/f'); os.makedirs(work+'/s')
FPS=30; VW,VH=405,720; DSF=1080/405
ease=lambda t: t*t*(3-2*t)
HELPERS = """
async () => {
  const m = await import('/src/ui/controls.js');
  const rows = {};
  for (const [gid, defs] of Object.entries(m.UI)) {
    const els = [...document.getElementById(gid).querySelectorAll(':scope > .row')];
    defs.forEach((d,i) => rows[d.k] = els[i]);
  }
  const ring = document.createElement('div');
  ring.style.cssText='position:fixed;z-index:99999;width:34px;height:34px;margin:-17px 0 0 -17px;border-radius:50%;background:rgba(255,255,255,.55);border:2px solid rgba(0,0,0,.55);pointer-events:none;opacity:0;left:0;top:0';
  document.body.appendChild(ring);
  window.__ring=(x,y,o,s=1)=>{ring.style.left=x+'px';ring.style.top=y+'px';ring.style.opacity=o;ring.style.transform=`scale(${s})`;};
  window.__inp=k=>rows[k].querySelector('input,textarea,select');
  window.__set=(k,v)=>{const i=__inp(k); if(i.type==='checkbox'){i.checked=v;} else i.value=v; i.dispatchEvent(new Event('input',{bubbles:true})); i.dispatchEvent(new Event('change',{bubbles:true}));};
  window.__thumb=k=>{const i=__inp(k),r=i.getBoundingClientRect();const f=(i.value-i.min)/(i.max-i.min);return [r.left+8+f*(r.width-16), r.top+r.height/2];};
  window.__center=el=>{const r=el.getBoundingClientRect();return [r.left+r.width/2,r.top+r.height/2];};
  window.__scrollTo=k=>{const p=document.getElementById('panel'),r=rows[k].getBoundingClientRect(),pr=p.getBoundingClientRect();return p.scrollTop+r.top-pr.top-pr.height*0.35;};
  window.__preset=v=>{const s=document.getElementById('preset');s.value=v;s.dispatchEvent(new Event('change',{bubbles:true}))};
}
"""
with sync_playwright() as pw:
    b=pw.chromium.launch()
    ctx=b.new_context(viewport={'width':VW,'height':VH},device_scale_factor=DSF,is_mobile=True,has_touch=True,locale='ko-KR')
    pg=ctx.new_page(); pg.goto(URL); pg.wait_for_timeout(2500); pg.evaluate(HELPERS)
    n=[0]
    def settle():
        pg.evaluate("()=>new Promise(r=>requestAnimationFrame(()=>setTimeout(r,0)))")
        pg.wait_for_function("!document.getElementById('busy').classList.contains('on')")
    def frame(k=1):
        settle(); p=f'{work}/f/{n[0]:05d}.png'; pg.screenshot(path=p); n[0]+=1
        for _ in range(k-1): os.link(p,f'{work}/f/{n[0]:05d}.png'); n[0]+=1
    def hold(sec): frame(max(1,round(sec*FPS)))
    def ring(x,y,o,s=1): pg.evaluate("([x,y,o,s])=>__ring(x,y,o,s)",[x,y,o,s])
    def scroll_to(target,sec=0.45):
        a=pg.evaluate("()=>document.getElementById('panel').scrollTop")
        z=pg.evaluate("k=>__scrollTo(k)",target) if isinstance(target,str) else target
        z=max(0,min(z,pg.evaluate("()=>{const p=document.getElementById('panel');return p.scrollHeight-p.clientHeight}")))
        if abs(z-a)<2: return
        N=round(sec*FPS)
        for i in range(1,N+1):
            pg.evaluate("v=>{document.getElementById('panel').scrollTop=v}",a+(z-a)*ease(i/N)); frame()
    def tap(x,y,action=None):
        for s in (1.3,1.0): ring(x,y,1,s); frame(2)
        if action: action()
        ring(x,y,.6,.9); frame(2); ring(x,y,0)
    def drag(k,targets,sec):
        scroll_to(k)
        x,y=pg.evaluate("k=>__thumb(k)",k); ring(x,y,1,1.2); frame(3)
        for to in targets:
            v0=float(pg.evaluate("k=>__inp(k).value",k)); N=max(2,round(sec*FPS))
            for i in range(1,N+1):
                pg.evaluate("([k,v])=>{const i=__inp(k);const s=+i.step||1;__set(k,Math.round(v/s)*s)}",[k,v0+(to-v0)*ease(i/N)])
                x,y=pg.evaluate("k=>__thumb(k)",k); ring(x,y,1,1.2); frame()
            frame(4)
        ring(x,y,0); frame(3)
    toggle_js="([x,y])=>document.getElementById('view').dispatchEvent(new MouseEvent('click',{clientX:x,clientY:y,bubbles:true}))"
    pg.evaluate("()=>{__set('width',400);__set('height',800)}")
    first=[s for s in sb['steps'] if s[0]=='preset'][0][1] if sb.get('start') is None else sb['start']
    pg.evaluate("v=>__preset(v)",first); settle(); pg.wait_for_timeout(300)
    for st in sb['steps']:
        op=st[0]
        if op=='hold': hold(st[1])
        elif op=='preset':
            scroll_to(0.0,0.5); x,y=pg.evaluate("()=>__center(document.getElementById('preset'))")
            tap(x,y,lambda: pg.evaluate("v=>__preset(v)",st[1])); hold(st[2])
        elif op=='drag': drag(st[1],st[2],st[3])
        elif op=='set':
            scroll_to(st[1]); x,y=pg.evaluate("k=>__center(__inp(k))",st[1])
            tap(x,y,lambda: pg.evaluate("([k,v])=>__set(k,v)",[st[1],st[2]])); hold(0.45)
        elif op=='type':
            scroll_to('text'); x,y=pg.evaluate("()=>__center(__inp('text'))"); tap(x,y)
            pg.evaluate("()=>__set('text','')"); frame(4)
            for i in range(1,len(st[1])+1): pg.evaluate("v=>__set('text',v)",st[1][:i]); frame(5)
            hold(0.4)
        elif op=='zoom':
            x,y=pg.evaluate("()=>__center(document.getElementById('view'))")
            tap(x,y,lambda: pg.evaluate(toggle_js,[x,y])); hold(st[1]); tap(x,y,lambda: pg.evaluate(toggle_js,[x,y])); hold(0.4)
        elif op=='export':
            scroll_to(0.0,0.5); x,y=pg.evaluate("()=>__center(document.getElementById('export'))"); tap(x,y); hold(0.5)
        elif op=='snap':
            settle(); d=pg.evaluate("()=>document.getElementById('view').toDataURL('image/png')")
            open(f'{work}/s/{st[1]}.png','wb').write(base64.b64decode(d.split(',')[1]))
        elif op=='seed':   # ["seed", [시드...], 멈춤초] 맨 위로 올라가 SEED 버튼을 실제로 누름 (나올 무늬는 미리 골라 둔 것)
            scroll_to(0.0,0.5); x,y=pg.evaluate("()=>__center(document.getElementById('rndSeed'))")
            for sd in st[1]:
                tap(x,y,lambda: pg.evaluate("sd=>{const r=Math.random;Math.random=()=>(sd-0.5)/99999;document.getElementById('rndSeed').click();Math.random=r}",sd)); pg.wait_for_timeout(350); hold(st[2])
        elif op=='cut':    # ["cut", 키, 값, 멈춤초] 움직이는 과정 없이 바뀐 결과 화면만 툭 끊어서 보여줌
            z=pg.evaluate("k=>__scrollTo(k)",st[1]); pg.evaluate("v=>{document.getElementById('panel').scrollTop=Math.max(0,v)}",z)
            pg.evaluate("([k,v])=>__set(k,v)",[st[1],st[2]]); pg.wait_for_timeout(350)
            x,y=pg.evaluate("k=>{const i=__inp(k);return i.type==='range'?__thumb(k):__center(i)}",st[1]); ring(x,y,1,1.2); hold(st[3]); ring(x,y,0)
        elif op=='card':   # ["card", 태그, 프리셋, {덮어쓸 값}] 화면에 안 보이게 그림만 만들어 저장
            pg.evaluate("v=>__preset(v)",st[2])
            if '_anchor' in st[3]:   # 글자 덩어리의 왼쪽 위 모서리를 완성 문구 기준으로 고정
                o=dict(st[3]); full=o.pop('_anchor')
                pos=pg.evaluate("""([t,full,size])=>{const c=document.createElement('canvas').getContext('2d');const px=size/100*800;
                  c.font=`800 ${px}px "Pretendard Variable", Pretendard, sans-serif`; if('letterSpacing' in c) c.letterSpacing=`${px*-0.03}px`;
                  const mw=s=>Math.max(...s.split('\\n').map(l=>c.measureText(l).width));
                  const x=(200-mw(full)/2+mw(t)/2)/400*100; const n=t.split('\\n').length, N=full.split('\\n').length;
                  const y=50-(N-1)*size*0.98/2+(n-1)*size*0.98/2; return [Math.round(x*2)/2,Math.round(y*2)/2];}""",[o['text'],full,o['textSize']])
                o['textX'],o['textY']=pos; st=[st[0],st[1],st[2],o]
            pg.evaluate("o=>{for(const [k,v] of Object.entries(o)) __set(k,v)}",st[3]); settle(); pg.wait_for_timeout(250); settle()
            d=pg.evaluate("()=>document.getElementById('view').toDataURL('image/png')")
            open(f'{work}/s/{st[1]}.png','wb').write(base64.b64decode(d.split(',')[1]))
        else: raise SystemExit('unknown step '+op)
    app_sec=n[0]/FPS; b.close()
e=sb['ending']; bg=(233,229,218); font=ImageFont.truetype('/System/Library/Fonts/Menlo.ttc',40,index=1); k=n[0]
for j,tag in enumerate(e['tags']):
    last=j==len(e['tags'])-1
    dur=e['last'] if last else e['each']
    if isinstance(tag,list): tag,dur=tag[0],(e['last'] if last else tag[1])
    im=Image.open(f'{work}/s/{tag}.png').convert('RGB').resize((800,1600),Image.NEAREST)
    c=Image.new('RGB',(1080,1920),bg); d=ImageDraw.Draw(c)
    d.rectangle((154,144,954,1744),fill=(17,17,17)); c.paste(im,(140,130))
    if last:
        t='ktseo41.github.io/texture-lab'; w=d.textlength(t,font=font)
        d.rectangle((540-w/2-24,1782,540+w/2+24,1862),fill=(17,17,17)); d.text((540-w/2,1797),t,font=font,fill=(255,214,0))
    p0=f'{work}/f/{k:05d}.png'; c.save(p0); k+=1
    for _ in range(round(dur*FPS)-1): os.link(p0,f'{work}/f/{k:05d}.png'); k+=1
subprocess.run(['ffmpeg','-y','-loglevel','error','-framerate','30','-i',f'{work}/f/%05d.png','-vf','scale=1080:1920:flags=lanczos,format=yuv420p','-c:v','libx264','-crf','16','-preset','slow','-movflags','+faststart',out],check=True)
print(f'app {app_sec:.1f}s total {k/FPS:.1f}s -> {out}')
