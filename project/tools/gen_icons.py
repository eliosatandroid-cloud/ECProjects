#!/usr/bin/env python3
"""v40: draws the icons as SVG files.
   python3 tools/gen_icons.py          writes art/icons/skills/<skill id>.svg and art/icons/set/<name>.svg
   python3 tools/gen_icons.py --data   also puts them into data/ in place of emoji ("icon": "🔥" -> "art/icons/set/flame.svg")
Then: node tools/build.js.  An icon you have replaced by your own file is left alone when its first line does not hold the words "gen_icons"."""
import glob, json, math, os, re, sys
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), '..')
INK = '#10141f'
ST, ST2, GO, GO2, WD, WD2, RE, RE2, FI, FI2, IC, IC2, VI, VI2, GR, GR2, SN, SN2, BO, BO2, BL, BL2, WH, DK = '#e4eaf2 #9aabc0 #f4c552 #c98a22 #a87544 #704a28 #ec5050 #9e2632 #ff8428 #ffd95a #b4ecff #48a8e6 #b878ff #6a3cc8 #6fdc70 #2c8a44 #bdb3a3 #83796b #f4eddc #c4b89c #64a8ff #2c5cb8 #ffffff #353c50'.split()
f2 = lambda v: ('%.1f' % v).rstrip('0').rstrip('.')
def P(d, c, w=None, o=None, stroke=None, x=''): return f'<path d="{d}" fill="{c}"' + (f' stroke-width="{w}"' if w is not None else '') + (f' stroke="{stroke}"' if stroke else '') + (f' opacity="{o}"' if o else '') + x + '/>'
def L(d, c, w=4, o=None):  # a line with an ink rim
    return f'<path d="{d}" fill="none" stroke="{INK}" stroke-width="{f2(w + 3.6)}"' + (f' opacity="{o}"' if o else '') + f'/><path d="{d}" fill="none" stroke="{c}" stroke-width="{w}"' + (f' opacity="{o}"' if o else '') + '/>'
def T(d, c, w=2.4, o=None): return f'<path d="{d}" fill="none" stroke="{c}" stroke-width="{w}"' + (f' opacity="{o}"' if o else '') + '/>'  # a thin line without
def C(x, y, r, c, **k): return P(f'M{f2(x - r)} {f2(y)}a{f2(r)} {f2(r)} 0 1 0 {f2(2 * r)} 0a{f2(r)} {f2(r)} 0 1 0 {f2(-2 * r)} 0Z', c, **k)
def E(x, y, rx, ry, c, **k): return P(f'M{f2(x - rx)} {f2(y)}a{f2(rx)} {f2(ry)} 0 1 0 {f2(2 * rx)} 0a{f2(rx)} {f2(ry)} 0 1 0 {f2(-2 * rx)} 0Z', c, **k)
def star(x, y, r, q, n, c, a=-90, **k): return P('M' + 'L'.join(f'{f2(x + (r if i % 2 == 0 else q) * math.cos(math.radians(a + i * 180 / n)))} {f2(y + (r if i % 2 == 0 else q) * math.sin(math.radians(a + i * 180 / n)))}' for i in range(2 * n)) + 'Z', c, **k)
def G(s, x=0, y=0, k=1, r=0, o=None, flip=False): return f'<g transform="translate({f2(32 + x)} {f2(32 + y)})' + (f' rotate({r})' if r else '') + (f' scale({"-" if flip else ""}{k}{"," + str(k) if flip else ""})' if k != 1 or flip else '') + f' translate(-32 -32)"' + (f' opacity="{o}"' if o else '') + f'>{s}</g>'

# ---------------------------------------------------------------- the set (64 x 64, drawn round the middle)
S = {}
flame = lambda a=FI, b=FI2, c='#fff3c0': P('M33 5C36 16 50 22 50 40C50 51 42 59 32 59S14 51 14 40C14 31 19 27 21 19C25 22 26 26 26 29C31 24 34 15 33 5Z', a) + P('M33 28C35 34 42 37 42 45C42 51 38 55 32 55S22 51 22 45C22 40 25 38 26 34C28 36 29 38 29 39C32 36 33 32 33 28Z', b, 0) + P('M32 42C33 45 36 46 36 49.500A4 4 0 0 1 28 49.500C28 47 31 46 32 42Z', c, 0)
bolt = lambda a='#ffe14a', b='#fff8c4': P('M38 4L14 36H29L24 60L50 26H35Z', a) + P('M35 12L21 33H28Z', b, 0)
flake = lambda c=IC: L(''.join(f'M32 32L{f2(32 + 25 * math.cos(q))} {f2(32 + 25 * math.sin(q))}M{f2(32 + 15 * math.cos(q))} {f2(32 + 15 * math.sin(q))}L{f2(32 + 22 * math.cos(q + .42))} {f2(32 + 22 * math.sin(q + .42))}M{f2(32 + 15 * math.cos(q))} {f2(32 + 15 * math.sin(q))}L{f2(32 + 22 * math.cos(q - .42))} {f2(32 + 22 * math.sin(q - .42))}' for q in [math.radians(30 + 60 * i) for i in range(6)]), c, 4)
flask = lambda a='#7dea55', b='#c8ffa4': P('M25 6H39V11H37V23L52 48C55 54 51 59 45 59H19C13 59 9 54 12 48L27 23V11H25Z', '#dcebf2') + P('M21 37H43L49 48C51 53 49 56 45 56H19C15 56 13 53 15 48Z', a, 0) + C(27, 47, 3.6, b, w=0) + C(37, 43, 2.4, b, w=0) + C(36, 51, 2, b, w=0)
drop = lambda a, b: P('M32 5C40 19 50 28 50 41A18 18 0 0 1 14 41C14 28 24 19 32 5Z', a) + P('M23 40C23 47 27 51 32 52', 'none', 4, stroke=b)
sword = P('M32 2L38 10V41H26V10Z', ST) + P('M32 4V41H26V10Z', ST2, 0, .55) + P('M17 41H47V47H17Z', GO) + P('M28.500 47H35.500V57H28.500Z', WD) + C(32, 58.500, 4, GO)
arrow = L('M12 52L46 18', WD, 3.600) + P('M40 8L57 7L56 24L50 19L45 14Z', ST) + P('M8 48L16 45L19 48L16 56L10 60L11 53L4 54Z', RE)
axe = P('M28 8H35V60H28Z', WD) + P('M35 9C46 6 55 14 56 25C57 36 48 43 35 38Z', ST) + P('M50 13C54 17 55.500 22 55 29C54 35 50 38 46 39.500C51 31 52 22 50 13Z', WH, 0) + P('M28 14L18 17V31L28 33Z', ST2)
hammer = lambda a=ST, b=ST2: P('M28.500 22H35.500V61H28.500Z', WD) + P('M12 6H50L54 11V23L50 28H12L9 23V11Z', a) + P('M12 6H20V28H12L9 23V11Z', b, 0) + P('M28 6H36V28H28Z', GO, 1.6)
shield = lambda a=BL, b=BL2: P('M32 4C40 10 48 12 56 12C57 34 50 52 32 61C14 52 7 34 8 12C16 12 24 10 32 4Z', ST) + P('M32 12C38 16 43 17.500 49 18C49 34 44 47 32 53.500Z', a, 0) + P('M32 12C26 16 21 17.500 15 18C15 34 20 47 32 53.500Z', b, 0) + P('M29 20H35V28H43V34H35V46H29V34H21V28H29Z', GO, 0)
skull = lambda a=BO, b=BO2: P('M32 5C47 5 57 15 57 28C57 36 53 41 47 44V52C47 56 44 59 40 59H24C20 59 17 56 17 52V44C11 41 7 36 7 28C7 15 17 5 32 5Z', a) + P('M46 10C53 15 55 22 54 30C53 36 50 40 45 42V52C45 55 43 57 40 57H36C44 48 49 28 46 10Z', b, 0) + E(22, 29, 7, 7.5, INK, w=0) + E(42, 29, 7, 7.5, INK, w=0) + P('M32 37L36 44H28Z', INK, 0) + T('M27 51V58M32 51V58M37 51V58', INK, 2.4)
bone = P('M14 8C19 8 21 12 21 16L48 43C52 43 56 45 56 50C56 54 53 55 51 55C51 58 48 60 45 59C41 58 40 54 41 50L14 23C9 24 5 21 5 17C5 13 8 12 10 12C10 9 12 8 14 8Z', BO)
heart = lambda a=RE, b='#ffa0a0': P('M32 57C14 43 6 34 6 22C6 13 13 7 20 7C26 7 30 10 32 15C34 10 38 7 44 7C51 7 58 13 58 22C58 34 50 43 32 57Z', a) + P('M14 23C14 17 17 14 21 14', 'none', 4.5, stroke=b)
eye = lambda c='#58b8f0': P('M3 32C12 18 21 12 32 12S52 18 61 32C52 46 43 52 32 52S12 46 3 32Z', WH) + C(32, 32, 13, c) + C(32, 32, 6, INK, w=0) + C(37, 27, 3, WH, w=0)
clock = C(32, 35, 24, ST) + P('M27 4H37V11H27Z', GO) + C(32, 35, 17.5, '#f7f3e6', w=1.6) + L('M32 35V23M32 35L41 39', RE2, 2.6) + P('M50 12L56 18L52 21L47 16Z', GO)
glass = P('M14 5H50V11H46C46 22 38 27 36 32C38 37 46 42 46 53H50V59H14V53H18C18 42 26 37 28 32C26 27 18 22 18 11H14Z', '#d8ecf5') + P('M22 17H42C40 23 35 26 33 31V41C38 43 42 48 42 53H22C22 48 26 43 31 41V31C29 26 24 23 22 17Z', GO, 0) + P('M14 5H50V11H14ZM14 53H50V59H14Z', WD)
burst = lambda a='#ff9a34', b=FI2: star(32, 32, 29, 15, 9, a) + star(32, 32, 19, 10, 9, b, a=-70, w=0) + C(32, 32, 6, '#fffbe6', w=0)
target = C(32, 32, 26, RE) + C(32, 32, 18.5, WH, w=0) + C(32, 32, 11.5, RE, w=0) + C(32, 32, 4.5, WH, w=0) + L('M32 1V12M32 52V63M1 32H12M52 32H63', ST, 3)
crown = P('M7 19L20 32L32 10L44 32L57 19L52 50H12Z', GO) + P('M12 50H52V57H12Z', GO2) + C(7, 17, 4.5, RE) + C(32, 9, 5, BL) + C(57, 17, 4.5, RE) + E(32, 43, 5, 5.5, RE, w=1.8)
swirl = lambda c=VI, b='#e6ccff': L('M32 32C34 29 39 31 38 36C37 42 28 43 24 37C19 28 27 18 38 20C51 22 54 38 46 47C36 58 16 54 11 38C7 24 16 10 31 8', c, 6) + T('M32 32C34 29 39 31 38 36C37 42 28 43 24 37C19 28 27 18 38 20', b, 2)
gem = lambda a=BL, b='#a8d0ff', c=BL2: P('M17 9H47L60 26L32 58L4 26Z', a) + P('M17 9L4 26H20ZM47 9L44 26H60Z', c, 0) + P('M17 9H47L44 26H20Z', b, 0) + P('M20 26H44L32 58Z', a, 0) + T('M4 26H60M20 26L32 57L44 26L32 9L20 26', INK, 1.4)
orb = lambda a=VI, b='#ecd6ff', c=VI2: C(32, 28, 23, a) + P('M12 38C20 46 44 46 52 38C48 48 40 51 32 51S16 48 12 38Z', c, 0) + E(24, 20, 7, 5, b, w=0) + P('M17 50H47L51 60H13Z', GO)
note = lambda a=GO, b='#fff0b4': P('M24 10L52 5V42A8 7 0 1 1 46 35.500V16L30 19V49A8 7 0 1 1 24 42.500Z', a) + P('M26 12L50 7.500V12L26 16.500Z', b, 0)
paw = lambda c='#c98a54': E(32, 43, 15, 13, c) + E(11, 29, 6, 8, c) + E(24, 15, 6.5, 9, c) + E(41, 15, 6.5, 9, c) + E(53, 29, 6, 8, c)
wolf = lambda a='#a8b4c6', b='#e8eef6', y='#ffd24a': P('M8 4L23 16H41L56 4L58 29L47 46L32 61L17 46L6 29Z', a) + P('M32 28L43 40L32 58L21 40Z', b, 0) + P('M13 12L20 18L12 24ZM51 12L44 18L52 24Z', DK, 0) + P('M17 28L27 32L21 35ZM47 28L37 32L43 35Z', y, 1.4) + P('M27 50H37L32 57Z', INK, 0)
bear = P('M12 8A9 9 0 0 1 22 13H42A9 9 0 0 1 58 18C58 22 56 25 54 27C56 45 46 58 32 58S8 45 10 27C8 25 6 22 6 18A9 9 0 0 1 12 8Z', '#9a6840') + E(32, 43, 12, 10, '#d8b088', w=0) + E(32, 38, 5, 3.6, INK, w=0) + C(22, 29, 3.6, '#ffd24a', w=1.5) + C(42, 29, 3.6, '#ffd24a', w=1.5) + P('M25 47H39L36 54H28Z', INK, 0) + P('M27 47L29 51L31 47ZM33 47L35 51L37 47Z', WH, 0)
lion = star(32, 33, 30, 22, 11, '#b8682a') + C(32, 34, 19, '#f0b84e') + E(32, 43, 9, 7, '#ffe6b0', w=0) + P('M28 37H36L32 42Z', INK, 0) + C(24, 30, 3, INK, w=0) + C(40, 30, 3, INK, w=0) + T('M32 42V46M27 48C29 50 31 49 32 46C33 49 35 50 37 48', INK, 2)
snake = lambda a='#6cc850', b='#c8f09a': L('M50 57H20C8 57 8 42 20 42H40C51 42 51 28 40 28H30', a, 8) + P('M34 34C22 38 10 32 9 22C9 12 22 6 34 12C40 15 42 28 34 34Z', a) + C(21, 18, 3.6, FI2, w=1.4) + T('M9 25L2 28M9 25L3 32', RE, 2.4) + T('M26 57H46M24 42H38', b, 2)
gear = lambda a=ST2, b=ST: P('M27 3H37L39 11L45 14L52 9L59 17L54 24L56 30L63 32V38L55 41L52 47L56 54L48 60L41 55L36 57L33 63H26L24 56L18 53L11 57L4 49L9 42L7 36L1 33V26L9 23L12 17L8 10L16 4L23 9Z', a) + C(32, 33, 13, b) + C(32, 33, 6, DK)
wrench = P('M44 5C52 5 57 10 58 17L49 21L43 15L47 6ZM44 5C37 5 32 11 33 19L7 45C4 48 4 53 7 56S15 59 18 56L44 30C52 31 58 26 58 17L49 25L39 24L38 14Z', ST) + C(13, 51, 3, DK, w=0)
star5 = lambda a=GO, b='#fff0b4': star(32, 34, 29, 12.5, 5, a) + P('M32 12L36 26L28 26Z', b, 0)
spark = lambda a='#dcc4ff', b=WH: P('M32 2C34 22 42 30 62 32C42 34 34 42 32 62C30 42 22 34 2 32C22 30 30 22 32 2Z', a) + P('M32 16C33 27 37 31 48 32C37 33 33 37 32 48C31 37 27 33 16 32C27 31 31 27 32 16Z', b, 0)
rock = lambda a=SN, b=SN2: P('M12 47L6 34L17 15L33 8L49 15L59 34L52 50L34 57Z', a) + P('M33 8L49 15L59 34L52 50L34 57L40 34Z', b, 0) + T('M17 15L27 29L6 34M27 29L40 34L34 57M27 29L33 8', INK, 1.6)
leaf = lambda a=GR, b='#d0f8b0': P('M56 7C60 34 44 56 15 51C10 24 28 6 56 7Z', a) + T('M7 60C18 42 30 30 45 18M24 41V28M31 34L45 36', b, 3)
wind = lambda c='#d4ecf8': L('M5 24H38C48 24 48 9 38 9C33 9 30 12 30 16M5 35H51C62 35 62 51 51 51C46 51 43 48 43 44M5 46H29C36 46 36 58 28 58', c, 4.4)
wave = lambda c=GO, b=None: L('M4 24C12 12 20 12 28 24S44 36 52 24L60 14M4 44C12 32 20 32 28 44S44 56 52 44L60 34', c, 5)
higharc = L('M8 56C10 22 24 10 36 9', GO, 4.2) + P('M31 5L42 3L52 9L53 20L44 27L33 23L28 14Z', '#b9a184') + P('M42 3L52 9L53 20L44 27L41 14Z', '#8d7860', 0) + P('M47 31V44H40L51 58L62 44H55V31Z', '#e8553c') + P('M3 57H20', GO)
mount = P('M3 55L23 15L33 32L41 21L61 55Z', SN2) + P('M23 15L33 32L28 55H3Z', SN, 0) + P('M23 15L30 27L24 30L20 26L16 29Z', WH, 0) + P('M41 21L47 31L42 34L38 30L35 30Z', WH, 0)
tower = P('M13 8H21V14H28V8H36V14H43V8H51V25L46 29V58H18V29L13 25Z', SN) + P('M36 14H43V8H51V25L46 29V58H36Z', SN2, 0) + P('M27 58V44A5 5 0 0 1 37 44V58Z', DK) + P('M29 31H35V38H29Z', '#ffd98a', 1.6)
bricks = P('M5 14H59V54H5Z', '#c8734e') + P('M5 14H24V26H5ZM40 27H59V40H40ZM13 41H33V54H13Z', '#e2946a', 0) + T('M5 27H59M5 40.500H59M24 14V27M43 14V27M14 27V40M34 27V40M52 27V40M24 40V54M43 40V54', INK, 2.4)
tomb = P('M14 58V24C14 12 22 5 32 5S50 12 50 24V58Z', SN) + P('M38 6C46 9 50 16 50 24V58H42V22C42 15 41 10 38 6Z', SN2, 0) + P('M29 17H35V24H42V30H35V43H29V30H22V24H29Z', DK, 0) + P('M6 58C12 50 20 53 26 55C34 50 48 50 58 58Z', GR2)
boot = P('M20 5H42V33C46 37 58 38 59 48V54H18V44C22 34 21 20 20 5Z', WD) + P('M18 51H59V57H18Z', WD2) + P('M19 5H43V13H19Z', '#d8a870') + T('M30 20H41M30 27H41', '#e8c898', 2.4)
person = lambda x, y, k, c: G(C(32, 18, 11, c) + P('M11 58C11 41 20 33 32 33S53 41 53 58Z', c), x, y, k)
people = person(-15, -3, .72, '#8fa6c8') + person(15, -3, .72, '#8fa6c8') + person(0, 5, .86, GO)
hand = P('M20 58L9 38C7 33 13 30 16 34L20 39V14C20 9 27 9 27 14V29V8C27 3 34 3 34 8V29V11C34 6 41 6 41 11V31V18C41 13 48 13 48 18V42C48 52 43 58 36 58Z', '#f0c49a') + T('M27 29V34M34 29V34M41 31V35', INK, 1.8)
fist = P('M14 27C14 20 22 20 22 25C22 18 31 18 31 24C31 18 40 18 40 24C40 19 49 20 49 27V41C49 52 42 58 32 58S14 51 14 41Z', '#f0c49a') + P('M10 36C10 30 16 29 20 32L34 36C39 38 37 45 31 44L22 42', '#f0c49a') + T('M22 25V32M31 24V33M40 24V34', INK, 2) + T('M12 14L8 7M32 11V3M52 14L56 7', GO, 4)
impact = star(32, 32, 30, 11, 4, RE) + star(32, 32, 22, 9, 4, '#ffb04a', a=-45) + C(32, 32, 6, WH, w=0)
rangeI = L('M8 32H56M17 22L7 32L17 42M47 22L57 32L47 42', '#8fd0ff', 5) + T('M24 25V39M32 22V42M40 25V39', WH, 2.6)
area = C(32, 32, 27, '#58b8f0', o=.35) + C(32, 32, 27, 'none', w=4, stroke='#8fd8ff') + C(32, 32, 16, 'none', w=4, stroke='#c4ecff') + C(32, 32, 6, WH)
fork = L('M32 60V38C32 26 14 28 14 12M32 38C32 26 50 28 50 12', GO, 5) + P('M14 3L22 15H6ZM50 3L58 15H42Z', GO)
arrows3 = G(arrow, 0, -4, .8, -45) + G(arrow, -8, 10, .8, -75) + G(arrow, 8, 10, .8, -15)
arrows3 = G(arrow, -13, 3, .74, -28) + G(arrow, 13, 3, .74, 28 - 90 + 0) if False else ''.join(G(arrow, x, y, .72, r) for x, y, r in ((-4, -13, 0), (0, 0, 0), (13, 4, 0))) 
pin = P('M20 6H44V12L40 15V28L48 36V41H16V36L24 28V15L20 12Z', RE) + P('M20 6H28V28L20 36V41H16V36L24 28V15L20 12Z', '#ff9a90', 0) + P('M30 41H34V54L32 61L30 54Z', ST)
bdrop = drop(RE, '#ffa4a4')
anchor = L('M32 18V56M20 27H44M10 40C12 52 22 57 32 57S52 52 54 40', ST2, 5.5) + C(32, 11, 6, 'none', w=5, stroke=ST2) + P('M10 32L17 44L4 45ZM54 32L60 45L47 44Z', ST2)
crate = P('M7 18L32 7L57 18V47L32 58L7 47Z', WD) + P('M7 18L32 7L57 18L32 29Z', '#d8a870', 0) + P('M32 29L57 18V47L32 58Z', WD2, 0) + T('M7 18L32 29L57 18M32 29V58', INK, 2.2) + P('M18 12.500L43 24V33L48 30.500V21.500L23 10.500Z', GO, 1.6)
logs = C(18, 44, 12, WD) + C(45, 44, 12, WD) + C(32, 21, 12, WD) + ''.join(C(x, y, 7, '#e2b880', w=0) + C(x, y, 3, WD2, w=0) for x, y in ((18, 44), (45, 44), (32, 21)))
coin = C(38, 38, 20, GO2) + C(27, 27, 21, GO) + C(27, 27, 14, '#ffe08a', w=1.6) + P('M24 18H30V36H24Z', GO2, 0)
plus = lambda a=GR, b='#d4ffd0': P('M23 6H41V23H58V41H41V58H23V41H6V23H23Z', a) + P('M26 10H36V13H29V26H10V29H9V26H26Z', b, 0)
trend = P('M5 56V44L22 28L33 38L50 19', 'none', 5, stroke=INK) + L('M6 48L22 32L33 42L50 23', GR, 5) + P('M58 10L57 31L38 14Z', GR)
fast = P('M5 11L28 32L5 53V41L14 32L5 23ZM30 11L58 32L30 53V41L41 32L30 23Z', '#7fd0ff')
horn = P('M6 24L16 22L52 7C58 20 58 44 52 57L16 42L6 40Z', GO) + P('M52 7C58 20 58 44 52 57C46 44 46 20 52 7Z', GO2) + P('M17 42L22 57H30L27 46Z', WD) + T('M10 26V38', '#fff0b4', 3)
bell = P('M32 7C45 7 48 18 48 29C48 38 52 42 56 46V50H8V46C12 42 16 38 16 29C16 18 19 7 32 7Z', GO) + P('M22 29C22 19 25 14 30 13', 'none', 3.6, stroke='#fff0b4') + C(32, 55, 5.5, GO2)
book = P('M32 14C24 8 13 7 5 9V51C14 49 24 50 32 56C40 50 50 49 59 51V9C51 7 40 8 32 14Z', '#8a4a9a') + P('M32 17C25 12 16 11 9 12V46C17 45 25 46 32 50C39 46 47 45 55 46V12C48 11 39 12 32 17Z', '#f8f0dc', 1.4) + T('M32 17V50M15 20C20 20 24 21 27 23M15 28C20 28 24 29 27 31M49 20C44 20 40 21 37 23M49 28C44 28 40 29 37 31', '#a89878', 2)
scroll = P('M14 9H50C46 13 46 17 47 21V47C47 53 43 57 38 57H12C17 53 17 49 17 45V18C17 14 17 12 14 9Z', '#f3e4bf') + P('M12 57C7 57 6 51 9 48H34C31 52 34 57 38 57Z', '#d8c08c') + T('M23 20H41M23 28H41M23 36H36', WD, 2.6)
cloudI = lambda c='#c8d4e4', b='#96a6bc': P('M17 43C7 43 4 28 15 25C15 13 31 9 37 18C48 13 59 22 55 32C61 38 56 44 50 43Z', c) + P('M17 43C10 43 7 37 8 32C14 39 44 38 56 33C58 39 55 43 50 43Z', b, 0)
rain = lambda c='#8fc8ff': G(cloudI(), 0, -7, 1) + L('M18 44L13 57M31 44L26 57M44 44L39 57', c, 3.4)
hail = G(cloudI(), 0, -8, 1) + C(17, 48, 5, IC) + C(32, 55, 5, IC) + C(46, 47, 5, IC)
tornado = L('M8 12H56M13 23H50M20 34H46M26 45H42M31 56H38', '#c4d4e6', 6)
volcano = P('M4 58L22 26H42L60 58Z', SN2) + P('M22 26H42L46 34L41 40L37 34L33 48L28 35L23 41L18 34Z', FI) + P('M25 22C21 10 29 14 28 5C35 9 33 13 38 10C42 15 40 20 39 22Z', FI) + P('M29 21C28 15 32 15 32 11C36 15 36 18 35 21Z', FI2, 0)
urn = P('M20 5H44V12L40 15C50 21 55 31 51 42C48 52 42 58 40 59H24C22 58 16 52 13 42C9 31 14 21 24 15L20 12Z', '#c87848') + P('M11 31H53L52 39H12Z', '#5aa2d8', 0) + T('M13 35L19 32L25 38L31 32L37 38L43 32L51 37', WH, 2)
magnet = P('M8 7H24V34A8 8 0 0 0 40 34V7H56V34A24 24 0 0 1 8 34Z', RE) + P('M8 7H24V19H8ZM40 7H56V19H40Z', ST)
trident = L('M32 60V20', GO, 5) + P('M32 3L39 16H35V30H45V17L41 18L49 6L57 18L52 17V37H12V17L7 18L15 6L23 18L19 17V30H29V16H25Z', GO)
hat = P('M4 51C14 44 20 44 24 40L30 14L44 4L41 18L46 41C50 44 54 46 60 51C44 60 20 60 4 51Z', VI2) + P('M24 38C32 42 40 42 45 38L46 44C38 48 30 48 22 44Z', GO, 1.6) + star(35, 27, 6, 2.6, 5, GO, w=1.4)
brain = P('M31 10C25 4 16 8 16 15C8 16 6 26 11 30C5 36 8 46 16 47C18 56 28 57 31 51ZM33 10C39 4 48 8 48 15C56 16 58 26 53 30C59 36 56 46 48 47C46 56 36 57 33 51Z', '#f2a0b4') + T('M16 15C18 20 23 20 25 17M11 30C17 28 20 32 19 37M48 15C46 20 41 20 39 17M53 30C47 28 44 32 45 37', RE2, 2.4)
web = C(32, 32, 27, '#e6ddf4', o=.2) + T('M32 4V60M4 32H60M12 12L52 52M52 12L12 52', WH, 3) + T('M32 14L45 19L50 32L45 45L32 50L19 45L14 32L19 19ZM32 23L38 26L41 32L38 38L32 41L26 38L23 32L26 26Z', '#e6ddf4', 2.6)
candle = P('M23 27H41V54H23Z', '#f6ecd0') + P('M35 27H41V54H35Z', '#d8c8a0', 0) + P('M12 52H52V59H12Z', GO2) + G(flame(), 0, -17, .42)
dizzy = C(32, 38, 20, '#ffd86a') + T('M23 32L30 38M30 32L23 38M35 32L42 38M42 32L35 38', INK, 3) + T('M25 48C28 44 31 50 34 47S39 45 41 48', INK, 2.6) + ''.join(star(x, y, 7, 3, 5, WH, w=1.6) for x, y in ((12, 15), (32, 8), (53, 16)))
bubbles = lambda a='#8ff060': C(25, 40, 17, a, o=.92) + C(47, 23, 11, a) + C(20, 13, 7, a) + C(50, 50, 7, a) + T('M15 36C16 31 19 28 23 27M41 21C42 18 44 17 46 16', WH, 3)
rage = P('M10 6L22 17H42L54 6L57 32C57 47 46 59 32 59S7 47 7 32Z', '#d83a3a') + P('M15 27L28 33L20 38ZM49 27L36 33L44 38Z', FI2, 1.4) + P('M20 45H44L40 53H24Z', INK, 0) + P('M23 45L26 50L29 45ZM35 45L38 50L41 45Z', WH, 0)
bull = P('M4 8C8 20 14 22 20 21H44C50 22 56 20 60 8C64 24 56 32 48 32L43 50C41 57 23 57 21 50L16 32C8 32 0 24 4 8Z', '#8a5a3c') + P('M4 8C8 20 14 22 18 22L16 31C6 31 1 22 4 8ZM60 8C56 20 50 22 46 22L48 31C58 31 63 22 60 8Z', BO) + E(32, 48, 9, 6.5, '#e0b090', w=0) + C(25, 34, 2.8, INK, w=0) + C(39, 34, 2.8, INK, w=0) + C(28.500, 48, 2, INK, w=0) + C(35.500, 48, 2, INK, w=0)
bomb = C(28, 39, 21, '#3c4458') + P('M36 14L46 20L41 27L32 22Z', ST2) + L('M42 17C44 8 52 8 54 13', WD, 2.8) + star(55, 14, 9, 4, 6, FI2, w=1.6) + E(20, 32, 5, 4, '#8a96b0', w=0)
drum = P('M8 20V46C8 53 18 58 32 58S56 53 56 46V20Z', RE) + E(32, 20, 24, 9, '#f6ecd0') + T('M10 30L20 54L32 32L44 54L54 30', GO, 2.8) + L('M22 16L6 3M42 16L58 3', WD, 3)
ghost = P('M10 57V29C10 14 20 5 32 5S54 14 54 29V57L46 50L39 58L32 50L25 58L18 50Z', '#dce8f8') + E(24, 27, 4, 6, INK, w=0) + E(40, 27, 4, 6, INK, w=0) + E(32, 40, 4, 5, INK, w=0)
planet = C(32, 32, 18, VI) + P('M20 45C32 46 46 38 49 26C53 40 36 56 20 45Z', VI2, 0) + L('M12 46C0 54 14 58 36 42S64 8 50 16', '#ffd98a', 3.4) + C(9, 12, 2.6, WH, w=0) + C(56, 50, 2, WH, w=0) + C(19, 6, 1.8, WH, w=0)
meteor = P('M59 3C46 6 36 11 28 19L44 36C52 28 57 16 59 3Z', FI) + P('M55 8C46 12 40 16 34 23L41 30C48 23 52 16 55 8Z', FI2, 0) + G(rock('#a88a70', '#6e5644'), -11, 11, .66)
fountain = P('M10 43H54L48 59H16Z', SN) + P('M10 43H54L52 49H12Z', '#64b8f0') + L('M32 41V18M32 18C24 8 14 14 14 32M32 18C40 8 50 14 50 32', '#9adcff', 4)
melt = P('M10 9H54V28C54 36 47 36 47 44C47 51 40 51 40 44C40 37 34 38 34 46V54C34 60 26 60 26 54V41C26 35 20 36 20 42C20 47 13 47 13 41C13 35 10 34 10 28Z', '#8fe05a') + P('M15 14H34V19H20V28H15Z', '#d8ffb0', 0)
thorn = P('M6 40C16 30 24 48 34 36S52 30 59 22L60 30C52 40 44 40 37 46S16 44 8 48Z', GR2) + P('M14 37L11 20L23 38ZM31 38L34 20L41 35ZM48 31L55 12L57 27ZM22 45L20 60L31 47ZM42 43L50 57L52 38Z', '#8ad060')
hook = L('M44 12V38C44 54 18 54 18 38V32', ST, 5.5) + P('M18 20L28 36H10Z', ST) + C(44, 10, 6, 'none', w=4.5, stroke=ST2)
mirror = E(32, 25, 19, 22, GO) + E(32, 25, 13.5, 16.5, '#c8ecff', w=1.4) + P('M27 47H37L35 61H29Z', GO2) + T('M25 28L35 14M31 33L39 21', WH, 3)
key = C(20, 20, 14, GO) + C(20, 20, 6, DK) + P('M28 33L33 28L58 53L53 58L48 53L45 56L40 51L43 48Z', GO)
shroom = P('M5 33C5 17 17 7 32 7S59 17 59 33C48 38 16 38 5 33Z', RE) + P('M24 36H40C39 44 43 50 45 57H19C21 50 25 44 24 36Z', BO) + C(20, 23, 4.6, WH, w=0) + C(37, 17, 5.4, WH, w=0) + C(48, 28, 3.6, WH, w=0)
frog = P('M10 20A8 8 0 0 1 25 15H39A8 8 0 0 1 54 20C60 26 60 40 54 47C46 57 18 57 10 47C4 40 4 26 10 20Z', '#6cc850') + C(17, 18, 5.500, WH) + C(47, 18, 5.500, WH) + C(17, 18, 2.6, INK, w=0) + C(47, 18, 2.6, INK, w=0) + T('M14 38C24 47 40 47 50 38', INK, 3)
sun = star(32, 32, 30, 20, 12, FI) + C(32, 32, 15, FI2) + E(27, 27, 4, 3, WH, w=0)
bird = P('M3 21C16 14 24 20 31 30C38 14 50 8 62 7C60 20 54 28 47 33C49 41 44 48 38 48L42 58L31 51L21 58L24 47C14 45 9 34 3 21Z', '#c88a4a') + P('M31 30C38 14 50 8 62 7C58 18 48 26 38 31Z', '#f0c880', 0) + P('M31 40L36 45L30 46Z', GO, 1.4)
medal = P('M16 3H29L36 26H25ZM48 3H35L28 26H39Z', RE) + C(32, 41, 19, GO) + star(32, 41, 12, 5, 5, '#fff0b4', w=1.4)
mug = P('M9 20H43V54C43 57 40 59 37 59H15C12 59 9 57 9 54Z', GO) + P('M43 27H51C57 27 57 47 49 47H43', 'none', 5, stroke=WD) + P('M7 22C3 13 13 9 17 13C20 5 32 6 34 12C42 8 48 16 44 22C38 28 32 20 27 25S13 28 7 22Z', '#fffaf0') + T('M18 32V50M27 32V50M35 32V50', GO2, 3)
infinity = L('M32 32C25 18 6 18 6 32S25 46 32 32C39 18 58 18 58 32S39 46 32 32Z', '#a8d0ff', 6)
cycle = L('M52 26C48 14 34 8 22 14C16 17 13 21 11 26M12 38C16 50 30 56 42 50C48 47 51 43 53 38', '#8fe08a', 5.500) + P('M60 14V32L44 27ZM4 50V32L20 37Z', '#8fe08a')
icicle = P('M7 6H57L54 18L48 14L44 38L37 16L32 58L26 16L20 34L15 14L10 20Z', IC) + P('M32 14L34 14L32 52Z', WH, 0)
bucket = P('M9 20H55L49 58H15Z', ST2) + E(32, 20, 23, 7, '#cfc4b2') + P('M12 17C14 2 50 2 52 17', 'none', 3.6, stroke=DK)
zzz = L('M8 32H26L8 54H28M34 8H50L34 28H52', '#b8d4ff', 5)
crystal = lambda a=IC, b=IC2: P('M32 3L44 20V44L32 61L20 44V20Z', a) + P('M32 3L44 20V44L32 61Z', b, 0) + P('M11 27L19 38V52L12 58L5 50V38ZM53 27L59 38V50L52 58L45 52V38Z', a) + T('M32 5V59', WH, 1.4)
frozen = C(32, 32, 28, IC2) + G(flake(WH), 0, 0, .84)
golem = P('M19 4H45L50 16V30H14V16Z', SN) + P('M8 32H56L60 50L52 60H12L4 50Z', SN2) + P('M20 17H29V23H20ZM35 17H44V23H35Z', FI2, 1.4) + P('M24 27H40', 'none', 3, stroke=INK) + T('M22 34V48L30 52M44 34L40 44', INK, 2)
drain = P('M32 58C16 58 8 46 12 33C16 24 22 22 22 12C34 14 36 26 32 34C42 30 42 22 40 16C52 24 56 40 50 49C46 55 40 58 32 58Z', '#a07a5a') + T('M24 48C28 42 36 44 40 38', '#e0c09a', 3)
wilt = L('M30 60C32 44 34 34 26 24C22 18 16 18 12 24', GR2, 4) + P('M12 20C2 22 2 38 9 43C15 40 20 32 18 24Z', '#c0506a') + P('M31 44C42 38 50 42 54 50C44 54 36 52 31 44Z', '#8aa050')
sprout = P('M29 60V38H35V60Z', GR2) + P('M32 40C14 40 6 28 6 14C22 13 32 22 32 40Z', GR) + P('M32 34C32 18 44 8 58 8C59 24 48 35 32 34Z', '#8fe070')
battery = P('M12 14H52V58H12Z', ST2) + P('M24 6H40V14H24Z', ST) + P('M17 19H47V53H17Z', DK, 0) + G(bolt(), 0, 4, .52)
plug = L('M32 60V46', DK, 5) + P('M16 24H48V34C48 43 41 48 32 48S16 43 16 34Z', '#e8b04a') + P('M21 6H27V24H21ZM37 6H43V24H37Z', ST)
tox = lambda c='#9aea4c': C(32, 32, 28, '#26331e') + C(32, 32, 4.6, c, w=0) + ''.join(P('M27 23A10.5 10.5 0 0 0 21.500 32H7.500A24.5 24.5 0 0 1 20 11Z', c, 0, x=f' transform="rotate({r} 32 32)"') for r in (30, 150, 270))
chain = ''.join(G(P('M20 12H44A12 12 0 0 1 44 36H20A12 12 0 0 1 20 12ZM21 19A5 5 0 0 0 21 29H43A5 5 0 0 0 43 19Z', ST, x=' fill-rule="evenodd"'), x, y, .62, 45) for x, y in ((-13, -5), (3, 11)))
twin = C(20, 38, 15, VI) + C(44, 25, 15, BL) + E(15, 33, 4, 3, WH, w=0) + E(39, 20, 4, 3, WH, w=0)
broken = heart() + P('M34 14L26 26L36 32L28 42L32 57', 'none', 4.5, stroke=INK)
doll = P('M32 5A12 12 0 0 1 40 26L58 28V38L43 40L48 59H37L32 48L27 59H16L21 40L6 38V28L24 26A12 12 0 0 1 32 5Z', '#d8b46a') + T('M26 13L30 18M30 13L26 18M35 13L39 18M39 13L35 18', INK, 2.2) + T('M27 23H37', INK, 2) + P('M19 34H45V38H19Z', RE, 1.4)
needle = G(doll, 0, 3, .88) + L('M58 4L36 34', ST, 2.6) + C(58, 5, 4.5, RE)
column = P('M8 5H56V13H8ZM12 13H52V19H12Z', '#ece6d6') + P('M15 19H24V50H15ZM28 19H36V50H28ZM40 19H49V50H40Z', '#d8d0bc') + P('M6 50H58V59H6Z', '#ece6d6')
house = P('M4 31L32 6L60 31H53V58H11V31Z', '#d8a870') + P('M2 33L32 5L62 33L58 37L32 14L6 37Z', RE) + P('M26 58V41H38V58Z', WD2) + P('M15 40H22V47H15ZM42 40H49V47H42Z', '#ffe08a', 1.4)
pack = P('M14 24C14 12 20 8 32 8S50 12 50 24V54C50 58 47 60 43 60H21C17 60 14 58 14 54Z', WD) + P('M19 36H45V52H19Z', '#c89058') + P('M28 32H36V42H28Z', GO, 1.6) + P('M24 8C24 2 40 2 40 8', 'none', 4, stroke=WD2)
helmet = P('M7 40C7 21 17 9 32 9S57 21 57 40V48H7Z', RE) + P('M27 12H37V24H48V34H37V44H27V34H16V24H27Z', WH, 0) + P('M4 46H60V54H4Z', RE2)
batI = P('M32 22L37 14L40 24C48 14 57 14 63 18C57 24 58 32 56 38C50 34 46 36 44 42C38 38 34 44 32 52C30 44 26 38 20 42C18 36 14 34 8 38C6 32 7 24 1 18C7 14 16 14 24 24L27 14Z', '#6a5a80') + C(28.500, 28, 2, FI2, w=0) + C(35.500, 28, 2, FI2, w=0)
ant = E(32, 47, 11, 13, '#8a3a2a') + E(32, 28, 7, 8, '#a84a34') + E(32, 14, 9, 8, '#8a3a2a') + T('M25 26L10 18M25 30L8 32M26 33L12 46M39 26L54 18M39 30L56 32M38 33L52 46M28 7L22 1M36 7L42 1', INK, 3.2) + C(28, 13, 2, WH, w=0) + C(36, 13, 2, WH, w=0)
clover = ''.join(P('M32 32C20 30 16 20 22 14C27 9 32 14 32 18C32 14 37 9 42 14C48 20 44 30 32 32Z', GR, x=f' transform="rotate({r} 32 32)"') for r in (0, 90, 180, 270)) + L('M32 34C34 46 38 54 46 60', GR2, 3)
meditate = C(32, 13, 9, '#f0c49a') + P('M21 26C24 22 40 22 43 26L48 42H58C60 50 50 58 32 58S4 50 6 42H16Z', VI) + T('M16 42L28 46M48 42L36 46M21 28L19 40M43 28L45 40', INK, 2) + T('M12 12C8 18 8 24 11 29M52 12C56 18 56 24 53 29', '#ecd6ff', 3)
pulse = heart('#58d880', '#c8ffd8') + L('M8 30H20L25 20L32 42L38 26L42 30H56', WH, 3)
shake = P('M18 18H46V46H18Z', '#c8a878') + T('M23 30L30 26L34 36L42 31', INK, 2.6) + L('M10 16C5 26 5 38 10 48M54 16C59 26 59 38 54 48', GO, 4)
shatter = gem(IC, '#e8fbff', IC2) + P('M34 8L27 24L37 33L30 45L33 58', 'none', 3.4, stroke=INK)
sword2 = G(sword, 0, 0, .96, 45) + G(sword, 0, 0, .96, -45)
dagger = G(P('M32 3L38 14L35 40H29L26 14Z', ST) + P('M32 3V40H29L26 14Z', ST2, 0, .6) + P('M20 39H44V45H20Z', GO) + P('M28.500 45H35.500V58H28.500Z', RE2) + C(32, 59, 3.6, GO), 0, 0, 1, 40)
bow = P('M16 4C44 8 56 24 60 48L54 50C49 30 38 18 14 10Z', WD) + T('M15 7L57 49', '#f4eddc', 2.2) + G(arrow, -6, 6, .86, 0)
bow = L('M12 8C36 8 56 28 56 52', WD, 5) + T('M12 8L56 52', '#f4eddc', 2.2) + G(arrow, -4, 4, .92)
gold = P('M20 17L14 6H50L44 17C56 26 60 40 54 52C50 59 14 59 10 52C4 40 8 26 20 17Z', '#c89a5a') + P('M18 16H46V22H18Z', RE2, 1.8) + P('M29 28H35V31C40 32 41 36 39 38L34 36C31 35 29 38 33 39C40 40 42 43 40 47C39 49 37 50 35 50V53H29V50C25 49 24 46 24 44L29 43C30 46 34 46 34 44C30 43 24 42 25 36C26 33 28 32 29 31Z', GO, 1.4)
pick = P('M29 20H35V61H29Z', WD) + P('M4 27C12 9 52 9 60 27C48 21 40 20 32 20S16 21 4 27Z', ST) + P('M26 10H38V24H26Z', ST2)
lens = L('M8 56L24 40', WD, 6) + C(38, 26, 20, GO) + C(38, 26, 14, '#c8ecff', w=1.6) + T('M30 24C31 19 34 17 38 17', WH, 3.6)
scope = P('M4 40L34 22L42 36L12 54Z', GO2) + P('M34 20L52 8L62 26L43 38Z', GO) + P('M52 8C58 10 63 19 62 26L57 29C56 21 53 15 47 11Z', '#b8e4ff') + L('M26 47L20 60M31 44L38 60', WD, 3)
S = dict(flame=flame(), bolt=bolt(), flake=flake(), flask=flask(), sword=sword, swords=sword2, dagger=dagger, arrow=arrow, arrows=arrows3, bow=bow, axe=axe, hammer=hammer(), pick=pick, shield=shield(), shield_gold=shield('#f0b84e', '#b8781c'), skull=skull(), bone=bone, heart=heart(), heart_green=heart('#5fd878', '#d0ffd0'), broken=broken, pulse=pulse, eye=eye(), lens=lens, scope=scope,
    clock=clock, hourglass=glass, burst=burst(), impact=impact, target=target, crown=crown, swirl=swirl(), stun=dizzy, gem=gem('#e070d8', '#ffc4f8', '#8a3a9a'), mana=gem(), orb=orb(), note=note(), notes=G(note(), -9, 5, .8) + G(note('#8fd0ff', '#dff2ff'), 12, -7, .62), paw=paw(), wolf=wolf(), bear=bear, lion=lion, snake=snake(), bull=bull, bird=bird, frog=frog, bat=batI, ant=ant,
    gear=gear(), wrench=wrench, star=star5(), spark=spark(), rock=rock(), leaf=leaf(), sprout=sprout, clover=clover, wilt=wilt, thorn=thorn, wind=wind(), wave=wave(), water=wave('#6cb8f4'), quake=shake, mountain=mount, higharc=higharc, tower=tower, bricks=bricks, tomb=tomb, boot=boot, people=people, hand=hand, fist=fist, range=rangeI, area=area, fork=fork, pin=pin, blood=bdrop, drop=drop('#58b0f0', '#c8e8ff'), venom_drop=drop('#7ddc3c', '#e0ffb8'), anchor=anchor, crate=crate, logs=logs, coin=coin, gold=gold,
    plus=plus(), trend=trend, fast=fast, horn=horn, bell=bell, book=book, scroll=scroll, cloud=cloudI(), rain=rain(), hail=hail, storm=G(cloudI('#8a96b4', '#5c6684'), 0, -9, 1) + G(bolt(), 0, 13, .6), tornado=tornado, volcano=volcano, urn=urn, magnet=magnet, trident=trident, hat=hat, brain=brain, web=web, candle=candle, bubbles=bubbles(), rage=rage, bomb=bomb, drum=drum, ghost=ghost, planet=planet, meteor=meteor, fountain=fountain, melt=melt, hook=hook, mirror=mirror, key=key, shroom=shroom, sun=sun, medal=medal, mug=mug, infinity=infinity, cycle=cycle, icicle=icicle, bucket=bucket, sleep=zzz, ice=crystal(), frozen=frozen, golem=golem, battery=battery, plug=plug, toxic=tox(), chain=chain, twin=twin, doll=doll, needle=needle, column=column, house=house, backpack=pack, medic=helmet, meditate=meditate, shatter=shatter, lock=P('M18 28V20C18 2 46 2 46 20V28H38V20C38 12 26 12 26 20V28Z', ST2) + P('M11 27H53V58H11Z', GO) + C(32, 39, 5, DK, w=0) + P('M29 40H35L37 51H27Z', DK, 0))

# ---------------------------------------------------------------- what stands for which emoji
MAP = {}
for n, e in dict(flame='🔥 ♨ ❤‍🔥 😈', bolt='⚡ 🌩 🔆', flake='❄ ❅', flask='🧪 ⚗ 🍶', swords='⚔ ✶', dagger='🗡', arrow='➳ ➶ ➹', arrows='⇶', bow='🏹', axe='🪓', hammer='🔨 👷', pick='⛏', shield='🛡', shield_gold='🔰', skull='☠ 💀 👹', bone='🦴', heart='❤', heart_green='💚', broken='💔', pulse='💓', eye='👁', scope='🔭', clock='⏱', hourglass='⏳ ⌛', burst='💥 🎇', impact='💢', target='🎯', crown='👑', swirl='🌀', stun='💫 😵', gem='💎', mana='🔷', orb='🔮', note='♪ 🎵', notes='♫ ♬ 🎶', paw='🐾', wolf='🐺', bear='🐻', lion='🦁 🦍', snake='🐍', bull='🐂 🐘', bird='🐦 🦅', frog='🐸', bat='🦇', ant='🐜', gear='⚙ 🏭', wrench='🔧 🛠 🔩', star='🌟', spark='✦ ✨ ✴', rock='🪨', leaf='🌿 🍃', sprout='🌸', clover='🍀', wilt='🥀', thorn='🌵', wind='🌬 💨 »', wave='〰', water='🌊', quake='📳', mountain='🏔 ⛰', higharc='🪃', tower='🏰 🗼', bricks='🧱', tomb='⚰ ⚱', boot='👟 🏃 🦵', people='👥 🙋 🤝', hand='👐 🫳', fist='💪 😤', range='📏 📐', area='⭕ ◎ ⛶ ⚪', fork='⑂ ↯', pin='📌', blood='🩸', drop='💧 💦', venom_drop='🖤', anchor='⚓', crate='📦', logs='🪵', coin='🪙', gold='💰', plus='✚ ➕', trend='📈', fast='⏩ ≫', horn='📢 📯 🎺', bell='🔔', book='📖', scroll='📜', cloud='☁ 🌫', rain='☔ 🌧', hail='🌨', storm='⛈', tornado='🌪', volcano='🌋', urn='🏺 🛢', magnet='🧲', trident='🔱', hat='🧙', brain='🧠', web='🧶', candle='🕯', bubbles='🫧', rage='😤', bomb='💣', drum='🥁', ghost='👻', planet='🌌 🌍', meteor='☄ 🌠', fountain='⛲', melt='🫠', hook='🪝', mirror='🪞', key='🔑', shroom='🍄', sun='☀', medal='🎖', mug='🍺', infinity='♾', cycle='🔄 🔁 ♻', icicle='🔻', bucket='🪣', sleep='💤', ice='🧊 ⚫', frozen='🥶', golem='🗿 🗽', battery='🔋', plug='🔌', toxic='☣ 🦠', chain='🔗 ⛓', twin='⚇', doll='🎎', needle='🪡', column='🏛 ⛪ ⛩', house='🏠', backpack='🎒', medic='⛑', meditate='🧘 😇').items():
    for q in e.split(): MAP[q] = n

# ---------------------------------------------------------------- the skills: a tile in the colour of the element with its own picture
BG = dict(physical=('#5a6b84', '#232b3c'), fire=('#d2481e', '#4a1218'), cold=('#2f86c8', '#122a56'), lightning=('#4a5cc8', '#1c1a50'), poison=('#4a9a34', '#12321e'), arcane=('#7a3fd0', '#2a1254'), seismic=('#a8743c', '#3c2416'), song=('#c08a24', '#4a2610'), wild=('#8a5a34', '#2c1a14'), move=('#2f8f8a', '#0f2c3a'))
rays = lambda c, n=10, r=0, o=.28, a=14, b=44: ''.join(P(f'M{f2(32 + a * math.cos(q - .05))} {f2(32 + a * math.sin(q - .05))}L{f2(32 + b * math.cos(q - .13))} {f2(32 + b * math.sin(q - .13))}L{f2(32 + b * math.cos(q + .13))} {f2(32 + b * math.sin(q + .13))}Z', c, 0, o) for q in [math.radians(r) + i * math.tau / n for i in range(n)])
arc = lambda x, y, r, a, b, c, w=4, o=None: T(f'M{f2(x + r * math.cos(math.radians(a)))} {f2(y + r * math.sin(math.radians(a)))}A{r} {r} 0 {int(abs(b - a) > 180)} 1 {f2(x + r * math.cos(math.radians(b)))} {f2(y + r * math.sin(math.radians(b)))}', c, w, o)
def slashM(c, w=9, o=1, r=0, k=1): return G(P('M6 50C14 22 34 8 60 6C40 16 24 30 14 54Z', c, 0, o) + P('M12 46C20 26 36 14 54 9C38 19 25 32 16 49Z', WH, 0, .85), 0, 0, k, r)
def claws(c, r=0, k=1, n=3): return G(''.join(P(f'M{f2(15 + i * 17)} {4 + i * 3}C{f2(26 + i * 17)} {20 + i * 2} {f2(23 + i * 16)} 44 {f2(5 + i * 16)} {61 - i}C{f2(13 + i * 16)} 44 {f2(14 + i * 17)} 26 {f2(7 + i * 17)} {13 + i * 3}Z', c, 2.2) for i in range(n)), 1, 0, k, r)
streak = lambda c, o=.8: T('M4 50L20 34M4 36L14 26M18 60L32 46', c, 3.4, o)
K = {}
def sk(id, el, *parts): K[id] = (el, ''.join(parts))
ph, WHs = '#dfe8f4', '#ffffff'
sk('slash', 'physical', slashM(ph, k=.95), G(sword, 6, 4, .8, 48)); sk('double_strike', 'physical', slashM(ph, k=.9, r=0), G(slashM('#a8c0dc'), 0, 0, .9, 90), G(sword2, 0, 0, .7)); sk('twin_slash', 'physical', G(slashM('#f0a0b8'), -4, -4, .8), G(slashM('#a8c0ff'), 6, 6, .8, 180), G(dagger, -8, 6, .62, 0), G(dagger, 9, -6, .62, 180))
sk('cleave', 'physical', arc(32, 34, 25, 160, 350, ph, 7, .8), arc(32, 34, 19, 170, 330, ph, 3, .5), G(axe, 2, 4, .82, 28)); sk('wide_swing', 'physical', arc(32, 32, 26, -60, 230, ph, 6, .85), arc(32, 32, 19, -30, 200, ph, 3, .5), P('M48 3L58 14L42 16Z', ph, 0), G(axe, 0, 2, .66, 40)); sk('spinning_strike', 'physical', arc(32, 32, 27, -80, 80, ph, 6, .9), arc(32, 32, 27, 100, 260, ph, 6, .9), arc(32, 32, 20, -50, 60, ph, 3, .5), arc(32, 32, 20, 130, 240, ph, 3, .5), G(sword, 0, 0, .74, 45))
sk('blade_flurry', 'physical', rays(WHs, 8, 10), *[G(dagger, 17 * math.cos(math.radians(a)), 17 * math.sin(math.radians(a)), .52, a + 50) for a in (0, 72, 144, 216, 288)], C(32, 32, 5, WHs, w=0)); sk('dive_strike', 'physical', streak(ph), G(P('M4 60L28 24L40 36Z', ph, 0, .5), 0, 0), G(sword, 5, -5, .86, 45)); sk('shield_swing', 'physical', arc(34, 32, 27, 120, 240, ph, 6, .8), arc(34, 32, 20, 130, 230, ph, 3, .5), G(shield(RE, RE2), 5, 1, .74, 14), G(burst(), 21, -17, .34)); sk('shield_charge', 'move', T('M3 18H18M3 32H14M3 46H18', ph, 4, .85), G(shield(), 6, 0, .84, 0))
sk('hammer_blow', 'physical', G(burst('#ffb85a', '#fff0c0'), -12, 15, .5), G(hammer(), 6, -4, .8, -38)); sk('slam', 'seismic', P('M2 48L16 44L22 50L34 43L42 51L52 44L62 49V64H2Z', '#6a4426'), T('M32 46L26 56L30 64M32 46L44 54L42 63M32 46L14 53', '#ffd070', 3), arc(32, 46, 22, 190, 350, '#ffe0a0', 4, .8), G(hammer(), 0, -7, .74, 180))
sk('forge_blow', 'fire', rays(FI2, 9), G(flame(), -14, 12, .5), G(hammer('#ffb050', '#ff6a20'), 5, -2, .8, -30)); sk('arc_hammer', 'lightning', G(bolt(), -17, 9, .56, 20), G(bolt(), 20, 12, .42, -24), G(hammer('#cfe0ff', '#7f98e0'), 2, -4, .78, -12)); sk('earthsplitter', 'seismic', P('M2 46H26L32 62L38 46H62V64H2Z', '#6a4426'), P('M26 46L32 64L38 46L34 40H30Z', FI, 1.5), P('M29 46L32 56L35 46Z', FI2, 0), G(hammer(), 0, -12, .66, 180)); sk('tremor_blow', 'seismic', arc(32, 50, 12, 180, 360, '#ffe0a0', 4), arc(32, 50, 20, 180, 360, '#ffe0a0', 3.4, .75), arc(32, 50, 28, 180, 360, '#ffe0a0', 3, .5), P('M2 50H62V64H2Z', '#6a4426'), G(hammer(SN, SN2), 0, -7, .66, 180))
sk('torch_swing', 'fire', arc(30, 36, 26, 180, 330, FI2, 6, .6), G(P('M27 26H37L35 61H29Z', WD) + P('M24 22H40V30H24Z', DK), 0, 3, .84, 24), G(flame(), 10, -13, .66, 12)); sk('ground_slam', 'seismic', S['burst'])
sk('claw_swipe', 'wild', claws('#fff0d8', 8, .92)); sk('tearing_claws', 'physical', claws('#ff6a6a', 8, .88), G(bdrop, 15, 17, .4), G(bdrop, -17, 18, .28)); sk('ember_claws', 'fire', claws(FI2, 8, .92), G(flame(), 14, 14, .46)); sk('frost_claws', 'cold', claws('#d8f6ff', 8, .92), G(flake(WH), 15, 15, .42)); sk('poison_claws', 'poison', claws('#b8ff7a', 8, .92), G(drop('#7ddc3c', '#e0ffb8'), 15, 16, .4)); sk('storm_claws', 'lightning', claws('#fff2a0', 8, .92), G(bolt(), 15, 13, .5)); sk('rending_roar', 'wild', arc(32, 32, 27, -70, 100, '#ffd8a0', 5, .8), arc(32, 32, 27, 110, 280, '#ffd8a0', 5, .8), claws('#fff0d8', -10, .56), )
sk('storm_blades', 'lightning', G(sword2, 0, 2, .84), G(bolt(), 0, -4, .62)); sk('thunder_slash', 'lightning', slashM('#fff2a0', k=.95), G(bolt(), 7, 7, .76, 12)); sk('venom_blades', 'poison', G(sword2, 0, -2, .84), G(drop('#9af04c', '#e8ffc0'), 0, 13, .46))
AR = lambda head, tail=RE: L('M9 55L44 20', WD, 4) + P('M39 7L58 6L57 25L51 20L44 13Z', head) + P('M5 51L14 47L18 51L15 60L8 63L9 56L1 57Z', tail)
sk('arrow_shot', 'physical', streak(ph), G(AR(ST), 2, 0, .92)); sk('fire_arrow', 'fire', G(flame(), 11, -10, .8, 40), G(AR(FI2, '#7a2a1a'), -1, 3, .84)); sk('frost_arrow', 'cold', G(flake(WH), 14, -12, .62), G(AR(IC, IC2), -3, 4, .84)); sk('venom_arrow', 'poison', G(drop('#9af04c', '#e8ffc0'), 17, 15, .42), G(drop('#9af04c', '#e8ffc0'), -13, -14, .3), G(AR('#a8f060', GR2), 0, 1, .88)); sk('multishot', 'physical', *[G(AR(ST), x, y, .66, r) for x, y, r in ((-12, -10, -32), (0, 0, 0), (12, 11, 32))]); sk('arrow_rain', 'physical', *[G(AR(ST), x, y, .56, 118) for x, y in ((-15, -13), (4, -16), (-4, 5), (17, 0), (-17, 14))], E(32, 57, 24, 4, '#0c1220', w=0, o=.5))
sk('fire_bolt', 'fire', T('M6 58L24 40M4 44L16 32M20 60L30 50', FI2, 4, .7), G(flame(), 7, -7, .66, 45)); sk('fireball', 'fire', rays(FI2, 12, 5, .4, 20), P('M4 60C10 40 14 26 30 14L50 34C38 50 22 54 4 60Z', '#ff7a1e', 0, .75), C(39, 25, 17, FI), C(40, 24, 11.5, FI2, w=0), C(41, 23, 6, '#fffbe0', w=0)); sk('magic_bolt', 'arcane', T('M4 60L26 38M4 46L16 34M18 60L30 48', '#e0c4ff', 4, .7), G(spark(), 7, -7, .8)); sk('arcane_ball', 'arcane', rays('#e0c4ff', 12, 0, .3, 20), C(32, 32, 18, VI), C(32, 32, 12, '#dcb8ff', w=0), C(32, 32, 6, WH, w=0), G(L('M4 40C10 56 54 44 60 24', '#f0dcff', 3), 0, 0, 1)); sk('frost_shard', 'cold', T('M4 60L22 42M4 46L14 36M18 60L28 50', '#d8f6ff', 4, .7), G(P('M56 4L50 32L20 48L14 44L32 14Z', IC) + P('M56 4L50 32L20 48Z', IC2, 0) + T('M56 4L18 46', WH, 1.6), 0, 0, 1))
sk('frost_nova', 'cold', C(32, 32, 26, 'none', w=4, stroke='#d8f6ff'), *[P('M32 2L36 14L32 18L28 14Z', IC, x=f' transform="rotate({a} 32 32)"') for a in range(0, 360, 60)], G(flake(WH), 0, 0, .56)); sk('merc_hail', 'cold', G(hail, 0, 2, .92)); sk('hex_bolt', 'poison', T('M4 58L20 42M6 44L14 36', '#c8ff8a', 4, .7), G(skull('#c8f09a', '#7ab84a'), 5, -3, .74, 10)); sk('venom_bolt', 'poison', G(snake(), 0, 0, .88), G(drop('#9af04c', '#e8ffc0'), -18, 16, .34)); sk('plague_cloud', 'poison', G(cloudI('#a8e06a', '#5a9a34'), 0, -5, .96), G(skull('#e8ffd0', '#a8c890'), 0, 4, .42), C(16, 54, 3, '#a8e06a', w=0), C(34, 57, 2.4, '#a8e06a', w=0), C(49, 53, 3, '#a8e06a', w=0)); sk('hex_of_rot', 'poison', G(needle, 0, 0, .9)); sk('merc_rolling_rock', 'seismic', T('M3 24H14M2 36H11M4 48H15', '#ffe0a0', 4, .8), G(rock(), 6, 1, .8, 18))
sk('echo_note', 'arcane', arc(20, 44, 24, -60, 20, '#e0c4ff', 3.4, .6), arc(20, 44, 34, -60, 20, '#e0c4ff', 3, .4), G(note('#d8b0ff', WH), -3, 3, .84)); sk('frost_hymn', 'cold', G(flake(WH), 15, -13, .5), G(note(IC, WH), -4, 4, .84)); sk('thunder_chord', 'lightning', G(bolt(), 17, -10, .54, 12), G(note('#fff2a0', WH), -6, 5, .82)); sk('venom_chord', 'poison', G(drop('#7ddc3c', '#e0ffb8'), 18, -14, .36), G(note('#b8f07a', '#f0ffd8'), -5, 4, .84)); sk('toxic_note', 'poison', G(cloudI('#8ac850', '#4a8a2c'), 0, 13, .9), G(note('#d8ff9a', WH), 0, -7, .7))
sk('song_valor', 'song', rays('#ffe9a0', 12, 0, .35), G(note('#ffd95a', WH), -9, 4, .72), G(sword, 14, -1, .6, 20)); sk('aura_might', 'song', C(32, 32, 26, 'none', w=3.4, stroke='#ffb0a0', o=.7), G(fist, 5, 4, .66), G(note('#ffb0a0', WH), -15, -11, .4)); sk('aura_haste', 'song', C(32, 32, 26, 'none', w=3.4, stroke='#a8f0d8', o=.7), G(fast, 3, 5, .66), G(note('#a8f0d8', WH), -13, -14, .4)); sk('aura_flames', 'fire', C(32, 32, 26, 'none', w=3.4, stroke=FI2, o=.7), G(flame(), 5, 3, .72), G(note(FI2, WH), -15, -12, .4)); sk('aura_frost', 'cold', C(32, 32, 26, 'none', w=3.4, stroke=IC, o=.7), G(flake(WH), 5, 4, .7), G(note(IC, WH), -16, -13, .4)); sk('aura_storms', 'lightning', C(32, 32, 26, 'none', w=3.4, stroke='#fff2a0', o=.7), G(bolt(), 6, 3, .74), G(note('#fff2a0', WH), -15, -12, .4)); sk('aura_rest', 'song', C(32, 32, 26, 'none', w=3.4, stroke='#b8ffb8', o=.7), G(heart('#5fd878', '#d0ffd0'), 4, 5, .62), G(note('#c8ffc8', WH), -15, -13, .4)); sk('aura_anthem', 'song', rays('#ffe9a0', 14, 0, .4), G(horn, 0, 3, .78, -14), G(star5(), 16, -18, .36))
sk('blast', 'song', arc(16, 34, 24, -50, 50, '#ffe9a0', 4, .8), arc(16, 34, 33, -45, 45, '#ffe9a0', 4, .55), arc(16, 34, 42, -38, 38, '#ffe9a0', 3.4, .35), G(horn, -10, 2, .66)); sk('beast_calling', 'wild', G(wolf('#b8966e', '#f4e4c8'), 0, 0, .82), arc(32, 26, 30, 200, 250, '#ffe0a0', 4, .8), arc(32, 26, 30, 290, 340, '#ffe0a0', 4, .8)); sk('beast_rage', 'wild', G(lion, 0, 0, .92)); sk('primal_rage', 'wild', G(bear, 0, 0, .9))
sk('dash', 'move', T('M4 20H22M2 32H16M4 44H22', ph, 4, .8), G(fast, 8, 0, .8)); sk('escape', 'move', T('M3 22H18M2 34H12M3 46H16', ph, 4, .8), G(boot, 6, -1, .8), G(wind(), -8, 18, .4)); sk('spin_dance', 'move', arc(32, 32, 27, -90, 60, '#ff9ac0', 5, .9), arc(32, 32, 27, 90, 240, '#9ad0ff', 5, .9), G(dagger, -7, 0, .6, 0), G(dagger, 7, 0, .6, 180)); sk('earth_wall', 'seismic', P('M2 56L6 24L16 16L24 28V56ZM22 58L24 14L34 6L42 18V58ZM40 56L42 26L52 18L61 30V56Z', SN), P('M16 16L24 28V56H16ZM34 6L42 18V58H34ZM52 18L61 30V56H52Z', SN2, 0), P('M0 54H64V64H0Z', '#5a3a20', 0)); sk('effigy', 'poison', G(doll, 0, 0, .86), T('M8 14C4 20 4 26 8 32M56 14C60 20 60 26 56 32', '#c8ff8a', 3, .8)); sk('quick_fix', 'move', G(wrench, -4, -4, .74), G(bomb, 14, 14, .5)); sk('tower_overdrive', 'song', rays('#ffe9a0', 12, 0, .35), G(tower, -3, 0, .74), G(gear('#f0b84e', '#ffe08a'), 15, 14, .46), G(bolt(), 17, -15, .4))
sk('summon_golem', 'seismic', G(golem, 0, 0, .9)); sk('summon_skeleton', 'arcane', G(skull(), 0, 4, .72), G(sword, -17, 0, .56, -28), G(sword, 17, 0, .56, 28)); sk('summon_skeleton_archer', 'arcane', G(bow, 6, -5, .84, 45), G(skull(), -5, 9, .58)); sk('summon_wisp', 'arcane', rays('#c8f0ff', 10, 0, .3), P('M32 8C46 8 52 20 50 31C48 44 38 46 34 60C28 48 16 44 14 31C12 20 18 8 32 8Z', '#a8e4ff'), C(32, 27, 11, WH, w=0), C(28, 26, 2.4, INK, w=0), C(37, 26, 2.4, INK, w=0)); sk('summon_wolves', 'arcane', G(wolf('#7fa6e0', '#d8e8ff', WH), -10, -7, .58), G(wolf('#a8c8ff', WH, WH), 8, 7, .72))

HEAD = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 64 64"><!-- gen_icons -->'
def tidy(s): return re.sub(r'(\d)\.(\d*?)0+(?=[^\d])', lambda m: m[1] + ('.' + m[2] if m[2] else ''), s)
wrap = lambda s: f'<g stroke="{INK}" stroke-width="2.6" stroke-linejoin="round" stroke-linecap="round">{s}</g>'
# v49: the Nun and the holy skills
BG['holy'] = ('#e0b04a', '#5c3a1a')
def crossI(a='#f6f2ea', b='#c9c2d6', gem='#5aa8ff', g=GO):  # the heavy cross: white stone, gold at the ends, a blue stone in the middle
    return P('M27 5H37V18H52V28H37V60H27V28H12V18H27Z', a) + P('M33 5H37V18H52V28H37V60H33Z', b, 0, .6) + ''.join(P(d, g, 2) for d in ('M25 2H39V9H25Z', 'M9 16H17V30H9Z', 'M47 16H55V30H47Z', 'M25.500 52H38.500L36 62H28Z')) + P('M32 15L39 23L32 31L25 23Z', gem, 2.200) + P('M32 18L35.500 23H28.500Z', WH, 0, .7)
smallCross = lambda c=WH: P('M28 12H36V26H50V34H36V54H28V34H14V26H28Z', c, 0)
plus = lambda c='#8dffa8': P('M26 10H38V26H54V38H38V54H26V38H10V26H26Z', c)
LI = '#fff3c4'
sk('holy_smite', 'holy', slashM(LI, k=.95), G(crossI(), 5, 3, .8, 42)); sk('radiant_smite', 'arcane', rays('#e8d0ff', 12, 0, .42, 16), G(crossI('#f8f0ff', '#cdb2ff', '#c890ff'), 0, 0, .84, 20)); sk('censer_swing', 'fire', arc(32, 34, 27, 170, 330, FI2, 6, .7), G(flame(), -13, 13, .56, -14), G(crossI('#fff0d8', '#f0b878', '#ff9a3c'), 5, 0, .8, 36))
sk('bell_toll', 'seismic', arc(32, 34, 27, 200, 340, '#ffe0a0', 4, .8), arc(32, 34, 27, 20, 160, '#ffe0a0', 4, .4), P('M32 8C36 8 38 11 38 14C47 17 49 26 50 38L56 48H8L14 38C15 26 17 17 26 14C26 11 28 8 32 8Z', GO), P('M40 17C46 22 47 30 47 40L51 46H42Z', GO2, 0, .8), C(32, 52, 5, GO2), G(smallCross('#8a5a1a'), 0, 1, .4))
sk('bare_hands', 'physical', streak(ph, .5), G(S['hand'], 4, 0, .86)); sk('sanctuary', 'holy', rays(LI, 14, 0, .5, 14), E(32, 53, 27, 8, 'none', w=3, stroke=LI), E(32, 53, 17, 5, 'none', w=2.6, stroke='#e0c8ff'), G(crossI(), 0, -4, .86)); sk('healing_light', 'holy', rays('#eaffd0', 12, 8, .5, 14), C(32, 32, 25, 'none', w=3.4, stroke='#c8ffb0', o=.8), G(plus(), 0, 0, .64))
sk('purify', 'cold', C(32, 32, 26, 'none', w=3.4, stroke='#e0f6ff', o=.8), rays('#e0f6ff', 12, 0, .35, 16), G(drop('#dff6ff', WH), 0, 1, .72), G(smallCross('#58a8e0'), 0, 7, .42), G(star(32, 32, 20, 6, 4, WH), 18, -17, .36), G(star(32, 32, 20, 6, 4, WH), -18, -12, .28))
sk('white_fire', 'fire', *[G(flame('#ffe9b8', '#ffffff', FI2), 24 * math.cos(math.radians(q)), 9 + 13 * math.sin(math.radians(q)), .4) for q in (200, 340, 160, 20)], G(crossI(), 0, -6, .84), *[G(flame('#ffe9b8', '#ffffff', FI2), 24 * math.cos(math.radians(q)), 11 + 13 * math.sin(math.radians(q)), .46) for q in (130, 90, 50)])

# v58: the Monk and the unarmed skills
fistF = lambda c='#f0c49a', d='#c8906a': P('M8 24L30 20V44L8 42Z', '#3a3034') + P('M8 27H27V31H8ZM8 36H27V40H8Z', RE, 1) + P('M27 17C34 11 46 11 53 15C60 19 60 27 58 33C58 43 52 51 42 51C34 51 28 47 27 42Z', c) + T('M44 13C49 17 50 22 48 26H58M48 26C50 31 49 35 46 38H57', INK, 2.2) + P('M29 38C36 32 45 33 46 38C46 43 38 45 31 45Z', c) + P('M30 44C36 50 46 50 52 44C50 50 44 52 38 51Z', d, 0, .8)  # a fist seen from the side
legI = lambda a='#4a3c40', b='#6a565a': P('M4 34C10 20 22 16 31 22L42 30L36 42L24 38C18 46 10 52 4 50Z', a) + P('M36 27L48 32L43 43L33 39Z', b) + T('M37 30L42 41M42 30L39 41', RE, 2.4) + P('M45 31C51 27 55 20 57 12C61 11 63 15 62 20C62 32 56 43 45 46L42 42Z', '#f0c49a') + P('M58 11C62 9 64 14 63 20C63 33 57 45 46 48L44 45C54 40 59 28 58 11Z', WD, 1.6)
swayMan = lambda c='#dffff0', o=1: C(17, 17, 7.5, c) + P('M21 25C28 27 33 33 35 40L48 45L55 59H46L41 50L30 48L27 60H18L22 42C20 36 17 32 15 28Z', c) + P('M22 28L8 38L4 36L6 42L10 43L25 35ZM27 30L40 25L43 21L45 27L42 30L30 36Z', c)
palms = lambda c='#f0c49a', d='#d8a07a': P('M31 6C34 6 34 10 34 14V40L38 48L30 60H16L14 48L24 34C27 26 28 14 29 9Z', c) + P('M33 6C30 6 30 10 30 14V40L26 48L34 60H48L50 48L40 34C37 26 36 14 35 9Z', d) + P('M12 52L31 48L30 63H13Z', '#3a3034') + P('M52 52L33 48L34 63H51Z', '#3a3034') + T('M14 57H30M34 57H50', RE, 3)
yinyang = lambda a='#f4f8ff', b='#2c3040': C(32, 32, 22, a) + P('M32 10A22 22 0 0 1 32 54A11 11 0 0 1 32 32A11 11 0 0 0 32 10Z', b, 0) + C(32, 21, 3.6, b, w=0) + C(32, 43, 3.6, a, w=0) + C(32, 32, 22, 'none', w=2.6)
sk('flowing_fists', 'physical', arc(28, 34, 27, -80, 40, ph, 5, .75), streak(ph, .6), G(fistF(), 3, 0, .9)); sk('ember_fists', 'fire', G(flame(), -12, -6, .8, -58), G(flame(), -8, 14, .5, -70), G(fistF('#ffb46a', '#e0662a'), 5, 1, .86)); sk('frost_palms', 'cold', G(flake(WH), 0, 0, 1), G(S['hand'], 1, 1, .8)); sk('mountain_fists', 'seismic', G(P('M2 58L18 26L28 38L40 14L62 58Z', SN2) + P('M40 14L48 30L41 27L34 32Z', WH, 0), 0, 1, 1), G(fistF('#e8c090', '#b07c4c'), 2, 9, .72))
sk('qi_burst', 'holy', rays('#fff3b8', 14, 0, .6, 12), C(32, 32, 25, 'none', w=3, stroke='#fff3b8', o=.8), G(palms(), 0, 1, .84)); sk('thunderfist', 'lightning', G(bolt(), 13, -11, .62, 62), G(bolt(), 14, 14, .58, 100), G(bolt(), -20, -14, .4, 10), G(fistF('#fff0b8', '#e0b860'), -7, 1, .86))
sk('soulpalm', 'arcane', arc(32, 36, 27, 200, 340, '#e0c4ff', 4, .8), arc(32, 36, 20, 210, 330, '#e0c4ff', 3, .5), rays('#e0c4ff', 12, 6, .35, 20), G(P('M20 58L9 38C7 33 13 30 16 34L20 39V14C20 9 27 9 27 14V29V8C27 3 34 3 34 8V29V11C34 6 41 6 41 11V31V18C41 13 48 13 48 18V42C48 52 43 58 36 58Z', '#e8d0ff') + T('M27 29V34M34 29V34M41 31V35', '#6a3fb0', 1.8), 3, 3, .84))
sk('crescent_kick', 'physical', arc(24, 34, 33, -72, 62, ph, 8, .85), arc(24, 34, 25, -60, 50, ph, 3, .5), G(legI(), -1, 2, .92), G(star(32, 32, 26, 10, 5, FI2), 22, -20, .3)); sk('taichi_spin', 'physical', arc(32, 32, 29, -70, 70, ph, 5, .9), arc(32, 32, 29, 110, 250, ph, 5, .9), G(yinyang(), 0, 0, .88)); sk('willow_sway', 'move', T('M30 6C46 10 56 20 60 34M34 14C44 18 51 25 54 34', '#c8ffe4', 3.4, .7), G(swayMan(), -2, 0, .94), G(leaf(), 20, -17, .3, 20), G(leaf(), 24, 12, .24, -30))

def tile(el, s):
    a, b = BG[el]
    return f'{HEAD}<defs><radialGradient id="b" cx=".5" cy=".38" r=".75"><stop stop-color="{a}"/><stop offset="1" stop-color="{b}"/></radialGradient></defs><rect width="64" height="64" fill="url(#b)"/>' + G(wrap(s), 0, 0, .9) + '</svg>\n'
def write(p, s):
    p = os.path.join(ROOT, p)
    if os.path.exists(p) and 'gen_icons' not in open(p, encoding='utf8').read()[:400]: print('kept your own', p); return
    os.makedirs(os.path.dirname(p), exist_ok=True); open(p, 'w', encoding='utf8').write(s)
if __name__ == '__main__':
    for n, s in S.items(): write(f'art/icons/set/{n}.svg', f'{HEAD}{wrap(s)}</svg>\n')
    for n, (el, s) in K.items():
        if os.path.exists(os.path.join(ROOT, f'data/skills/{n}.json')): write(f'art/icons/skills/{n}.svg', tile(el, s))
    print(len(S), 'in the set,', len(K), 'skills')
    if '--data' in sys.argv:
        left = set(); n = 0
        def put(path, fn):
            global n
            t = open(path, encoding='utf8').read(); u = fn(t)
            if u != t: open(path, 'w', encoding='utf8').write(u); n += 1
        def emoji(t): return re.sub(r'("icon"\s*:\s*)"((?:\\.|[^"\\])*)"', lambda m: m[1] + json.dumps(f'art/icons/set/{MAP[q]}.svg') if (q := json.loads(f'"{m[2]}"').replace('\ufe0f', '')) in MAP else (left.add(q) or m[0]) if not q.endswith('.svg') else m[0], t)
        for d in ('towertree', 'merctree', 'towers', 'mercenaries', 'skilltree'):
            for f in glob.glob(os.path.join(ROOT, 'data', d, '*.json')): put(f, emoji)
        put(os.path.join(ROOT, 'data/game.json'), emoji); put(os.path.join(ROOT, 'data/regions/village.json'), emoji)
        for f in glob.glob(os.path.join(ROOT, 'data/skills/*.json')):
            i = os.path.basename(f)[:-5]
            if i in K: put(f, lambda t: re.sub(r'("icon"\s*:\s*)"(?:\\.|[^"\\])*"', lambda m: m[1] + f'"art/icons/skills/{i}.svg"', t, count=1))
            else: print('no picture for skill', i)
        # the first node of a skill's branch, and attack forms, show the skill itself
        for f in glob.glob(os.path.join(ROOT, 'data/skilltree/*.json')):
            j = json.load(open(f, encoding='utf8')); k = j.get('unlockAttack') or (j.get('branch') if j.get('tab') == 'active' and j['id'] in ('act_' + str(j.get('branch')), 'mv_' + str(j.get('branch'))) else None) or j.get('unlockActive') or j.get('unlockAura')
            if k in K: put(f, lambda t: re.sub(r'("icon"\s*:\s*)"(?:\\.|[^"\\])*"', lambda m: m[1] + f'"art/icons/skills/{k}.svg"', t, count=1))
        for f in glob.glob(os.path.join(ROOT, 'data/mercenaries/*.json')):  # what a mercenary does: the skill's picture where there is one
            j = json.load(open(f, encoding='utf8'))
        print(n, 'data files changed; left as they are:', ' '.join(sorted(left)))
