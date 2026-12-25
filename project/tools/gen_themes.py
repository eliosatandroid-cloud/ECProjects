"""Interface themes (setting "theme"): writes themes.css.   python3 tools/gen_themes.py   then   node tools/build.js
The original look is style.css alone. There every colour a theme may change reads var(--name, today's value), so a theme
only has to give the name another value; under "original" nothing of this file applies.
A theme: "v" its colours, "tex" a small tile, "frame" a picture cut in nine, "rule" the line under the title bar,
"skull" the crest of a window, "font" the letters of the headings (Latin only: Chinese keeps its own; figures are left out, as the 0 of old letters looks like an 8).
A new one: another entry in T, its name in THEMES (js/ui.js), and its text in data/lang/yue.json."""
import base64, io, os, sys, urllib.parse, numpy as np
from PIL import Image
HERE=os.path.dirname(os.path.abspath(__file__))
font=lambda p:'data:font/woff2;base64,'+base64.b64encode(open(os.path.join(HERE,'fonts',p),'rb').read()).decode()
svg=lambda s:"url(\"data:image/svg+xml,"+urllib.parse.quote(s,safe="=:/ ,.;()-+*'")+"\")"
def tile(kind,rgb,amp,n=128,seed=3):
    R=np.random.default_rng(seed); f=np.fft.fftfreq(n)*n; fx,fy=np.meshgrid(f,f); r=np.hypot(fx,fy); r[0,0]=1
    W={'iron':1/np.hypot(fx*1.0,fy*.14+.01)**1.1*(r>5),'stone':1/r**1.35*(r>1),'leather':np.exp(-((r-17)/8)**2),'rock':1/r**1.0*(r>2)}[kind]
    a=np.real(np.fft.ifft2(np.fft.fft2(R.normal(size=(n,n)))*W)); a=(a-a.mean())/a.std()
    if kind=='rock': a=-np.exp(-np.abs(a)*7)*3.2+1
    a=np.clip(a,-2.2,2.2)/2.2; im=np.zeros((n,n,4),np.uint8); im[...,:3]=np.where(a[...,None]>0,np.array(rgb),0); im[...,3]=(np.abs(a)*amp*np.where(a>0,.6,1.25)*255).clip(0,255)//10*10
    b=io.BytesIO(); Image.fromarray(im).quantize(48,method=2).save(b,'PNG'); return "url(data:image/png;base64,"+base64.b64encode(b.getvalue()).decode()+")"
def frame(defs,corner,edge):
    c=''.join(f'<g transform="{t}">{corner}</g>' for t in('','translate(90 0) scale(-1 1)','translate(0 90) scale(1 -1)','translate(90 90) scale(-1 -1)'))
    e=''.join(f'<g transform="rotate({a} 45 45)">{edge}</g>' for a in(0,90,180,270))
    return svg(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 90 90" width="90" height="90"><defs>{defs}</defs>{e}{c}</svg>')
def rule(c1,c2,mid): return svg(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 600 12" width="600" height="12" preserveAspectRatio="none"><path d="M0 7h600" stroke="{c1}" stroke-width="1.6"/><path d="M0 9h600" stroke="{c2}" stroke-width="1"/>{mid}</svg>')
def crest(body,w=64,h=48): return svg(f'<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 {w} {h}" width="{w}" height="{h}">{body}</svg>')
skull=lambda b,d,x=0,y=0,k=1:f'<g transform="translate({x} {y}) scale({k})"><path d="M32 4c-9 0-14 6-14 14 0 5 2 8 5 10l1 7h16l1-7c3-2 5-5 5-10 0-8-5-14-14-14z" fill="{b}" stroke="{d}" stroke-width="1.5"/><path d="M25 17l6 3-1 4-6-1zM39 17l-6 3 1 4 6-1zM32 24l-2 5h4z" fill="{d}"/><path d="M28 31v5M32 31v5M36 31v5" stroke="{d}" stroke-width="1.5"/></g>'
T={}
# Cold Steel: blue-grey blades, red only where you act
T['steel']=dict(name='Cold Steel',font='pirata',fs=1.22,ls='.03em',r='2px',glow='181, 42, 32',tint='160, 176, 205',dim='rgba(20, 22, 30, 0.3), rgba(9, 10, 14, 0.88)',
 v={
    'bg': '#14161a', 'panel': 'rgba(33, 36, 42, 0.95)', 'panel2': 'rgba(50, 55, 64, 0.95)', 'line': 'rgba(190, 204, 226, 0.16)',
    'text': '#e9e7e4', 'muted': '#a2a6ae', 'gold': '#dcb868', 'gold2': '#a98842',
    'gold3': '#666a72', 'title': '#eee8df', 'text2': '#c9ccd2', 'pan': '32, 35, 41',
    'pan3': '50, 55, 64', 'deep': '15, 17, 20', 'goldrgb': '214, 190, 130', 'cell': '#30353d',
    'edge': '#626b79', 'has': '#47292a', 'b1': '#525a67', 'b2': '#292e36',
    'p1': '#b8241f', 'p2': '#620d10', 'ptext': '#ffe9cb', 'pedge': '#ea6a55', 'mark': '#ff6a52',
    'hp1': '#8e1414', 'hp2': '#e0392c', 'g1': 'rgba(92, 102, 118, 0.5)', 'g2': 'rgba(37, 41, 49, 0.82)',
    'tgold': 'var(--gold)', 'tgold2': 'var(--gold2)'},
 tex=tile('iron',(214,226,245),.10),
 frame=frame('<linearGradient id="m" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#eef2f7"/><stop offset=".4" stop-color="#9aa5b4"/><stop offset="1" stop-color="#4a525f"/></linearGradient>',
  '<path d="M0 0L30 2.500 13 7.500 9.500 9.500 7.500 13 2.500 30z" fill="url(#m)" stroke="#0c0e12" stroke-width="1.2" stroke-linejoin="round"/><path d="M1.500 1.500L11 10.500" stroke="#0c0e12" stroke-width=".8"/><path d="M10 10l6 6-1.500-6.500z" fill="#8d97a6" stroke="#0c0e12" stroke-width=".9"/><circle cx="8" cy="8" r="2.300" fill="#c02a24" stroke="#0c0e12" stroke-width=".9"/>',
  '<path d="M29 3.500h32" stroke="#0c0e12" stroke-width="3.600"/><path d="M29 3.300h32" stroke="#7d8797" stroke-width="1.700"/><path d="M29 7h32" stroke="#3a414c" stroke-width="1"/>'),
 rule=rule('#8791a1','#262b33','<path d="M300 1.500l26 5.500-26 4-26-4z" fill="#a9b3c1" stroke="#0c0e12"/><path d="M296 6.500l4-3.500 4 3.500-4 3z" fill="#c02a24"/>'),
 skull=crest('<path d="M10 6l30 28-3 4L6 10zM54 6L24 34l3 4 31-28z" fill="#aab4c2" stroke="#101318" stroke-width="1.2"/><path d="M16 38l10-9M48 38l-10-9" stroke="#6d7684" stroke-width="3"/><circle cx="14" cy="40" r="3" fill="#c02a24"/><circle cx="50" cy="40" r="3" fill="#c02a24"/>'+skull('#d9d6cf','#16191e',12,6,.62)),map=dict(paper='#c6baa0',sea='#7a8fa0',tint='#c3c3cc',tint2='#4a5160'))
FONT={'pirata':'pirata-one.woff2'}
BIG='.set-row, .class-card, .save-card, .node-info, .inv-info, .trade-info, .merc-card, .mission-card, .modal-box, .panel, .coop-card, .lv-box, .patch, .lobby-side, .tree-view, .branch-col, .merc-body, .bagbox'
FRAME='.class-card, .save-card, .node-info, .inv-info, .trade-info, .merc-card, .mission-card, .modal-box, .panel, .coop-card, .lv-box, .patch, .lobby-side, .tree-view, .branch-col'
SMALL='.wave-box, .cav, .hero-bar, .btn.big, .side, .tower-opt, .up-row, .vprompt'
pre=lambda t,sel:', '.join(f'[data-theme={t}] {x.strip()}' for x in sel.split(','))
out=['/* interface themes, written by tools/gen_themes.py. Letters: Pirata One, SIL Open Font License (tools/fonts) */']
for k,p in FONT.items(): out.append(f'@font-face {{ font-family: "htm-{k}"; src: url({font(p)}) format("woff2"); font-display: swap; unicode-range: U+20-2F, U+3A-7E, U+A0-17F, U+2018-201D; }}')
# the emblems: signs such as the house or the coin in any text (tools/gen_icons_steel.py)
import re; sys.path.insert(0,HERE); from gen_icons_steel import EMO
SIGNS=', '.join(f'U+{c:X}' for c in sorted(EMO))+', U+FE0F'
out.append(f'@font-face {{ font-family: "htm-emblems"; src: url({font("steel-emblems.woff2")}) format("woff2"); font-display: swap; unicode-range: {SIGNS}; }}')
UIS=re.findall(r'--ui: ([^;]+);',open(os.path.join(HERE,'..','style.css'),encoding='utf-8').read())
for t,q in T.items():
    P=lambda sel:pre(t,sel); fs=q['fs']
    out.append(f'/* ---- {q["name"]} */\n[data-theme={t}] {{ color-scheme: dark; '+' '.join(f'--{k}: {v};' for k,v in q['v'].items())+f' --ui: "htm-emblems", {UIS[0]}; --display: "htm-{q["font"]}", "htm-emblems", Georgia, "Noto Serif TC", serif; --frame: {q["frame"]}; --tex: {q["tex"]}; --glow: {q["glow"]}; --tint: {q["tint"]}; }}')
    out.append(f'''{P(BIG)} {{ background-color: var(--panel); background-image: linear-gradient(180deg, rgba(var(--tint), 0.10), rgba(0, 0, 0, 0) 38%, rgba(0, 0, 0, 0.22)), var(--tex); background-repeat: no-repeat, repeat; border-radius: {q["r"]}; }}
{P('.bagbox')} {{ background: none; }}
{P(FRAME)} {{ border: 1px solid transparent; border-image: var(--frame) 30 / 27px / 0px stretch; box-shadow: 0 4px 18px rgba(0, 0, 0, 0.45), inset 0 0 34px 6px rgba(0, 0, 0, 0.42); }}
{P(SMALL)} {{ border: 1px solid transparent; border-image: var(--frame) 30 / 17px / 2px stretch; border-radius: {q["r"]}; }}
{P('.class-card.sel, .save-card.cur, .merc-card.mine, .tower-opt.sel, .side.on')} {{ box-shadow: 0 0 0 1px var(--pedge), 0 0 16px rgba(var(--glow), 0.6), inset 0 0 22px rgba(var(--glow), 0.28); }}
{P('.tower-opt.sel, .bg-cell.sel')} {{ outline: 3px solid var(--mark); outline-offset: -2px; background-color: rgba(var(--glow), 0.2); box-shadow: 0 0 14px 1px rgba(var(--glow), 0.8), inset 0 0 26px rgba(var(--glow), 0.42); }}
{P('.tower-opt.sel .tn')} {{ color: #fff; text-shadow: 0 0 8px rgba(var(--glow), 0.9); }}
{P('.bg-cell')} {{ background-color: rgba(10, 13, 18, 0.55); }} {P('.bg-top')} {{ border-bottom-color: var(--edge); }}
{P('.btn, .tab, .slot, .trade-item, .node, .gi, .tower-opt, .bg-cell, .corner, .pause, .set-row, .lv-card, .bi-item, .squares, .vs-btn, .vs-track, .vs-thumb, .preview-box, .minimap, .minimap-tab, .merc-tab, .pull-tab, .res .r, .wallet .gem, .set-tabs')} {{ border-radius: {q["r"]}; }}
{P('.btn')} {{ background: linear-gradient(var(--b1), var(--b2)); border-color: var(--edge); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14), inset 0 -3px 6px rgba(0, 0, 0, 0.35), 0 2px 0 rgba(0, 0, 0, 0.5); text-shadow: 0 1px 1px rgba(0, 0, 0, 0.8); }}
{P('.btn.primary, .up-row .btn.gold, .row2 .btn.gold')} {{ background: radial-gradient(ellipse at 50% 0%, rgba(255, 255, 255, 0.16), rgba(255, 255, 255, 0) 60%), linear-gradient(var(--p1), var(--p2)); color: var(--ptext); border-color: var(--pedge); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.25), inset 0 -3px 7px rgba(0, 0, 0, 0.4), 0 0 12px rgba(var(--glow), 0.45); }}
{P('.btn.primary.coop')} {{ background: linear-gradient(var(--b1), var(--b2)); color: var(--title); box-shadow: inset 0 1px 0 rgba(255, 255, 255, 0.14); }}
{P('.btn.big')} {{ font-family: var(--display); font-size: {19*fs:.1f}px; letter-spacing: {q["ls"]}; }}
{P('.btn.warn')} {{ background: linear-gradient(var(--p1), var(--p2)); color: var(--ptext); border-color: var(--pedge); }}
{P('.pot.hp .fill')} {{ background: linear-gradient(180deg, #d8372f, #5c0a10); }} {P('.pot.mana .fill')} {{ background: linear-gradient(180deg, #4f7fd0, #1a2a72); }}
{P('.node-info, .inv-info, .trade-info, .mission-card, .patch, .save-card, .merc-card, .class-card, .coop-card, .panel')} {{ padding: 14px 15px; }}
{P('.btn.danger')} {{ background: linear-gradient(#8a2a22, #4c1410); }}
{P('.tab.active')} {{ background: linear-gradient(rgba(var(--glow), 0.42), rgba(var(--glow), 0.12)); color: var(--title); border-color: var(--pedge); }}
{P('.topbar')} {{ background: {q["rule"]} left bottom / 100% 13px no-repeat; padding-bottom: 15px; }}
{P('.topbar h2')} {{ font-size: {25*fs:.1f}px; letter-spacing: {q["ls"]}; font-weight: 400; text-shadow: 0 0 14px rgba(var(--glow), 0.65), 0 2px 3px #000; }}
{P('.node-info h3, .mission-card h3, .panel h3, .modal-box h2, .class-card h3, .save-card h3, .trade-col h3, .coop-card h3, .trade-info h3, .inv-info h3, .patch .ver, .lv-head b, .wz-gem h3')} {{ font-family: var(--display); font-weight: 400; font-size: {19*fs:.1f}px; letter-spacing: {q["ls"]}; line-height: 1.1; }}
{P('.modal-box h2')} {{ font-size: {27*fs:.1f}px; }} {P('.wave-line b')} {{ font-weight: 400; font-size: {17*fs:.1f}px; }} {P('.toast')} {{ font-size: {26*fs:.1f}px; text-shadow: 0 0 18px rgba(var(--glow), 0.9), 0 3px 8px #000, 0 0 2px #000; }}
{P('.modal-box')} {{ background-image: {q["skull"]}, linear-gradient(180deg, rgba(var(--glow), 0.14), rgba(0, 0, 0, 0) 45%, rgba(0, 0, 0, 0.25)), var(--tex); background-repeat: no-repeat, no-repeat, repeat; background-position: 50% 10px, 0 0, 0 0; background-size: 54px 40px, auto, auto; padding-top: 52px; }}
[data-theme={t}] .cjk {{ --ui: "htm-emblems", {UIS[1]}; }}
{P('.ic-img.tile, .node > .ic-img.tile')} {{ border-radius: {q["r"]}; }}
{P('.pot .ic-img')} {{ filter: grayscale(1) brightness(1.7) drop-shadow(0 1px 2px #000); }}
{P('.pot.bag .ic-img, .pot.aura .ic-img')} {{ filter: none; }}
{P('.lv-foot')} {{ padding: 0 6px; }}
{P('.build-title small, .tagline')} {{ font-family: var(--ui); font-style: normal; }}
{P('select, textarea, input[type=text], input[type=password], input[type=number]')} {{ border-radius: {q["r"]}; }}
{P('.logo')} {{ font-weight: 400; color: var(--title); letter-spacing: .04em; font-size: clamp(30px, {5*fs:.1f}vw, {58*fs:.0f}px); text-shadow: 0 2px 0 #000, 0 0 22px rgba(var(--glow), 0.85); }} {P('.logo span')} {{ letter-spacing: .16em; margin-left: 0; color: var(--gold); text-shadow: 0 2px 0 #000, 0 0 12px rgba(var(--glow), 0.7); }}
{P('.slot, .trade-item, .bi-ic')} {{ background: radial-gradient(ellipse at 50% 35%, rgba(255, 255, 255, 0.05), rgba(0, 0, 0, 0) 70%), rgba(var(--deep), 0.72); border: 1px solid var(--edge); box-shadow: inset 0 0 12px rgba(0, 0, 0, 0.65), inset 0 1px 0 rgba(255, 255, 255, 0.07); }}
{P('.slot.filled')} {{ background: radial-gradient(ellipse at 50% 40%, rgba(var(--glow), 0.26), rgba(0, 0, 0, 0) 75%), rgba(var(--deep), 0.8); border-color: var(--gold3); }} {P('.slot.can-drop')} {{ border-color: var(--pedge); box-shadow: 0 0 12px rgba(var(--glow), 0.8), inset 0 0 12px rgba(var(--glow), 0.4); }}
[data-theme={t}] .trade-item[style*="#c8d0dc"]:not(.sel) {{ border-color: var(--edge) !important; }}
{P('.trade-item.secret')} {{ background: radial-gradient(circle at 50% 42%, rgba(var(--glow), 0.55), rgba(var(--deep), 0.9) 72%); border-color: var(--pedge); }}
{P('.node')} {{ background: linear-gradient(160deg, var(--cell), rgb(var(--deep))); border-color: var(--edge); box-shadow: 0 3px 8px rgba(0, 0, 0, 0.6), inset 0 0 8px rgba(0, 0, 0, 0.6); }} {P('.node.has, .node.max')} {{ background: linear-gradient(160deg, var(--has), rgb(var(--deep))); border-color: var(--gold2); box-shadow: 0 0 12px rgba(var(--glow), 0.5); }} {P('.node.can')} {{ border-color: var(--pedge); }}
{P('.act, .corner, .pause, .minimap-tab')} {{ background: radial-gradient(circle at 50% 30%, rgba(var(--pan3), 0.92), rgba(var(--deep), 0.9)); border-color: var(--edge); box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.55), inset 0 0 0 1px rgba(255, 255, 255, 0.12); }} {P('.act.ready, .act.dash')} {{ border-color: var(--gold2); box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.55), 0 0 12px rgba(var(--glow), 0.45); }}
{P('.side')} {{ background-color: rgba(var(--pan), 0.9); background-image: var(--tex); }} {P('.wave-box, .cav, .hero-bar')} {{ background-color: rgba(var(--pan), 0.88); background-image: var(--tex); }}
{P('.lvl, .lv-pill')} {{ background: linear-gradient(var(--p1), var(--p2)); color: var(--ptext); }} {P('.vs-thumb')} {{ background: linear-gradient(var(--p1), var(--p2)); }}
{P('.pot, .pot.full, .pot.ready')} {{ border-color: var(--gold3); box-shadow: 0 0 0 2px rgba(0, 0, 0, 0.6), 0 0 0 3px var(--edge), inset 0 0 10px rgba(0, 0, 0, 0.6); }} {P('.cav-bar i')} {{ background: linear-gradient(90deg, var(--hp1), var(--gold)); }}
{P('.world-map')} {{ background: rgb(var(--deep)); }} {P('.world-map')}::after {{ content: ""; position: absolute; inset: 0; pointer-events: none; border: 1px solid transparent; border-image: var(--frame) 30 / 27px / 0px stretch; box-shadow: inset 0 0 60px 14px rgba(var(--deep), 0.8); }} {P('.world-map')}::before {{ content: ""; position: absolute; inset: 0; pointer-events: none; z-index: 1; mix-blend-mode: multiply; background: radial-gradient(ellipse at 50% 45%, {q["map"]["tint"]}, {q["map"]["tint2"]}); }} {P('.world-map')}::after {{ z-index: 1; }} {P('.wm-zoom')} {{ z-index: 2; }}
{P('.wmap .paper')} {{ fill: {q["map"]["paper"]}; }} {P('.wmap .sea')} {{ fill: {q["map"]["sea"]}; }}
{P('.squares')} {{ box-shadow: 0 0 0 1px var(--edge), inset 0 0 30px rgba(0, 0, 0, 0.5); }}
{', '.join(f'[data-theme={t}]:not([lang=en]) {x}' for x in ('.topbar h2','.node-info h3','.mission-card h3','.panel h3','.modal-box h2','.class-card h3','.save-card h3','.trade-col h3','.coop-card h3','.trade-info h3','.inv-info h3','.patch .ver','.lv-head b','.wz-gem h3','.wave-line b','.logo','.toast','.btn.big'))} {{ font-weight: 700; }}
[data-theme={t}] #dim {{ background: radial-gradient(ellipse at center, {q["dim"]}); }}''')
# phones: smaller frames and headings
short=[]
for t,q in T.items():
    short.append(f'''{pre(t,FRAME)} {{ border-image-width: 23px; }} {pre(t,SMALL)} {{ border-image-width: 14px; }} {pre(t,'.topbar h2')} {{ font-size: {20*q["fs"]:.1f}px; }} {pre(t,'.btn.big')} {{ font-size: {16*q["fs"]:.1f}px; }} {pre(t,'.topbar')} {{ background-size: 100% 10px; padding-bottom: 12px; }} {pre(t,'.modal-box')} {{ padding: 36px 20px 13px; gap: 3px; background-size: 40px 30px, auto, auto; background-position: 50% 7px, 0 0, 0 0; }} {pre(t,'.modal-box h2')} {{ font-size: {21*q["fs"]:.1f}px; line-height: 1.05; }} {pre(t,'.modal-box .row2, .modal-box p')} {{ line-height: 1.25; }} {pre(t,'.lv-box')} {{ padding: 10px 14px 9px; }} {pre(t,'.modal-box .btn.big')} {{ padding: 5px 16px; }}''')
out.append('@media (max-height: 520px) {\n'+'\n'.join(short)+'\n}')
open(os.path.join(HERE,'..','themes.css'),'w').write('\n'.join(out)+'\n')
print({k:len(v['tex']) for k,v in T.items()},sum(map(len,out)))
