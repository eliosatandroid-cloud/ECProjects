"""Writes the two v24 loops (original pieces) as MIDI files into data/music:   python3 tools/gen_music_v24.py
canopy_loop.mid  Whispering Canopy: the woods, D dorian, 4/4.   echoes_loop.mid  Echoes Below: the caverns, C minor with a dark D flat."""
import os, struct
DIV = 480
OUT = os.path.join(os.path.dirname(__file__), '..', 'data', 'music')

def vlq(n):
    o = [n & 0x7f]; n >>= 7
    while n: o.insert(0, (n & 0x7f) | 0x80); n >>= 7
    return bytes(o)

class Song:
    def __init__(self, bpm, beats): self.bpm, self.beats, self.tr = bpm, beats, []
    def track(self, name, ch, prog): t = {'name': name, 'ch': ch, 'prog': prog, 'n': []}; self.tr.append(t); return t['n']
    def write(self, file):
        out = b'MThd' + struct.pack('>IHHH', 6, 1, len(self.tr), DIV)
        for k, t in enumerate(self.tr):
            ev = []
            last = {}
            for b, d, n, v in sorted(t['n']):
                a, z = round(b * DIV), round((b + d) * DIV) - 6
                assert 0 <= a and z <= self.beats * DIV + 1, (file, t['name'], b, d, n)
                assert last.get(n, -1) <= a, ('same note overlaps', t['name'], b, n); last[n] = z
                ev += [(z, 0, bytes([0x80 | t['ch'], n, 0])), (a, 1, bytes([0x90 | t['ch'], n, max(1, min(127, round(v)))]))]
            ev.append((self.beats * DIV, 2, bytes([0xB0 | t['ch'], 7, 100])))  # marks the full length, so the loop is exact
            ev.sort(key=lambda e: (e[0], e[1]))
            d = b'\x00\xff\x03' + vlq(len(t['name'])) + t['name'].encode()
            if k == 0: d += b'\x00\xff\x51\x03' + round(60e6 / self.bpm).to_bytes(3, 'big')
            d += b'\x00' + bytes([0xC0 | t['ch'], t['prog']]); at = 0
            for tick, _, m in ev: d += vlq(tick - at) + m; at = tick
            d += b'\x00\xff\x2f\x00'
            out += b'MTrk' + struct.pack('>I', len(d)) + d
        open(os.path.join(OUT, file), 'wb').write(out)

N = {n: i for i, n in enumerate(['C', 'Db', 'D', 'Eb', 'E', 'F', 'Gb', 'G', 'Ab', 'A', 'Bb', 'B'])}
N['C#'] = 1
def P(s): return N[s[:-1]] + 12 * (int(s[-1]) + 1)
def line(track, bar, text, vel, tr=0, beats=4):
    """'D5:1.5 E5:.5 -:1' from a bar on (- is a rest)."""
    b = bar * beats
    for w in text.split():
        n, d = w.split(':'); d = float(d)
        if n != '-': track.append((b, d, P(n) + tr, vel * (1.06 if b % beats == 0 else 0.96)))
        b += d
    return b
CH = {'Dm': (38, 62, 65, 69), 'G': (43, 62, 67, 71), 'C': (36, 60, 64, 67), 'F': (41, 60, 65, 69), 'Am': (45, 60, 64, 69), 'Bb': (46, 62, 65, 70), 'A': (45, 61, 64, 69),
      'Cm': (36, 60, 63, 67), 'Db': (37, 61, 65, 68), 'Ab': (44, 60, 63, 68), 'Fm': (41, 60, 65, 68), 'Gx': (43, 62, 65, 71), 'Eb': (39, 58, 63, 67)}

def canopy():
    prog = ['Dm', 'G', 'Dm', 'C', 'F', 'C', 'G', 'Dm'] + ['Dm', 'G', 'Dm', 'C', 'F', 'Am', 'G', 'Dm'] + ['F', 'C', 'Dm', 'Am', 'Bb', 'F', 'C', 'A'] + ['Dm', 'G', 'Dm', 'C', 'F', 'C', 'A', 'Dm']
    S = Song(92, len(prog) * 4)
    fl, ob, harp, pad, bass, bird, dr = (S.track('Flute', 0, 73), S.track('Clarinet', 1, 71), S.track('Harp', 2, 24), S.track('Leaves pad', 3, 89), S.track('Bass', 4, 32), S.track('Birds', 5, 74), S.track('Percussion', 9, 0))
    A = 'D5:1.5 E5:.5 F5:1 A5:1  G5:1.5 D5:.5 B4:2  F5:1 E5:.5 D5:.5 A4:2  C5:1 D5:.5 E5:.5 G4:2  A4:1 C5:1 F5:1.5 G5:.5  E5:1 D5:.5 C5:.5 G5:2  D5:1 B4:1 D5:1 G5:1  F5:.5 E5:.5 D5:3'
    line(fl, 0, A, 84)
    # second time: the clarinet has the tune an octave lower, the flute answers
    line(ob, 8, 'D5:1.5 E5:.5 F5:1 A5:1  G5:1.5 D5:.5 B4:2  F5:1 E5:.5 D5:.5 A4:2  C5:1 D5:.5 E5:.5 G4:2  A4:1 C5:1 F5:1.5 E5:.5  E5:1 C5:.5 D5:.5 E5:2  D5:1 B4:1 G4:1 B4:1  A4:1 D5:3', 78, -12)
    line(fl, 8, '-:4  -:2 G5:.5 A5:.5 B5:1  A5:2 -:2  -:2 E5:.5 G5:.5 C6:1  A5:2 -:2  -:2 A5:.5 G5:.5 E5:1  D5:2 G5:1 F5:.5 E5:.5  F5:1 A5:3', 70)
    # the clearing: broader, lifts to B flat and hangs on A before the tune comes home
    line(fl, 16, 'C5:2 A4:1 C5:1  E5:2 D5:1 C5:1  D5:1 F5:1 A5:2  G5:1 E5:1 C5:2  D5:1.5 F5:.5 Bb5:2  A5:1 F5:1 C5:2  E5:1 G5:1 E5:1 D5:1  C#5:3 -:1', 84)
    line(ob, 16, 'F4:4  G4:4  F4:2 A4:2  E4:4  F4:2 D4:2  C4:2 F4:2  G4:4  E4:2 A4:2', 58)
    line(fl, 24, 'D5:1.5 E5:.5 F5:1 A5:1  G5:1.5 D5:.5 B4:2  F5:1 E5:.5 D5:.5 A4:2  C5:1 D5:.5 E5:.5 G4:2  A4:1 C5:1 F5:1.5 G5:.5  E5:1 D5:.5 C5:.5 G5:2  C#5:1 E5:1 A5:1 G5:1  F5:.5 E5:.5 D5:3', 86)
    line(ob, 24, 'A4:4  G4:2 D4:2  A4:4  G4:2 E4:2  F4:4  E4:4  A4:2 C#4:2  D4:4', 54)
    for i, c in enumerate(prog):
        r, x, y, z = CH[c]; b = i * 4
        up = [r + 12, x, y, z, x + 12, z, y, x] if i % 2 == 0 else [r + 12, y, z, x + 12, z, y, x, y]
        for k, n in enumerate(up): harp.append((b + k * .5, .48, n, (62 if k == 0 else 48 if k % 2 == 0 else 42) + (6 if 16 <= i < 24 else 0)))
        for n in (x, y, z): pad.append((b, 3.95, n - (12 if n > 66 else 0), 40 if i < 8 else 46))
        bass.append((b, 2.4, r, 78)); bass.append((b + 2.5, 1.4, r + (7 if c not in ('G', 'Am', 'A', 'Bb') else -5), 62))
        if i >= 8: # light steps: tom, woodblock, a rustle
            dr.append((b, .25, 45, 46 if i % 2 == 0 else 34)); dr.append((b + 1.5, .1, 76, 26)); dr.append((b + 3, .1, 77, 32))
            if i % 4 == 3: dr.append((b + 3.5, .1, 76, 24))
            for k in range(8): dr.append((b + k * .5, .1, 42, 15 if k % 2 else 9))
        else: dr.append((b + 3, .1, 77, 22))
    for b, ns in ((14.5, 'A6 C7 A6'), (30.25, 'E6 G6 E6 G6'), (46.5, 'C7 A6 C7'), (62.5, 'G6 E6 G6'), (79, 'A6 C7 A6 C7'), (94.25, 'E6 A6 E6'), (110.5, 'C7 A6 C7'), (125, 'A6 E6')):
        for k, n in enumerate(ns.split()): bird.append((b + k * .17, .13, P(n), 30 - k * 3))
    S.write('canopy_loop.mid')

def echoes():
    prog = ['Cm', 'Cm', 'Db', 'Cm', 'Ab', 'Fm', 'Db', 'Gx'] + ['Cm', 'Cm', 'Ab', 'Eb', 'Fm', 'Cm', 'Db', 'Gx'] + ['Ab', 'Fm', 'Db', 'Cm', 'Ab', 'Fm', 'Gx', 'Cm']
    S = Song(72, len(prog) * 4)
    bell, cel, pad, low, choir, dr = (S.track('Dripping bells', 0, 11), S.track('Cello', 1, 42), S.track('Dark pad', 2, 89), S.track('Low drone', 3, 39), S.track('Far voices', 4, 91), S.track('Percussion', 9, 0))
    def drip(bar, text, vel=66):  # every note comes back twice from the far wall, quieter
        b = bar * 4
        for w in text.split():
            n, d = w.split(':'); d = float(d)
            if n != '-':
                for k, f in ((0, 1), (.75, .42), (1.5, .2)):
                    if b + k + .4 <= S.beats and not any(q[2] == P(n) and abs(q[0] - b - k) < .42 for q in bell): bell.append((b + k, .4, P(n), vel * f))
            b += d
    drip(0, 'G5:2 C6:2  Eb6:3 D6:1  -:1 Db6:2 Ab5:1  C6:4  -:1 Eb6:1 C6:2  Ab5:2 C6:2  F5:1 Ab5:1 Db6:2  B5:4')
    drip(8, '-:2 G6:2  -:3 Eb6:1  -:2 Ab6:2  -:1 G6:3  -:2 F6:2  -:3 C6:1  -:1 Ab6:3  -:2 D6:1 B5:1', 52)
    drip(16, 'C6:1 Eb6:1 Ab6:2  -:1 F6:1 C6:2  Db6:1 F6:1 Ab6:2  G6:1 Eb6:1 C6:2  -:2 Eb6:2  -:1 C6:3  -:2 F6:1 D6:1  C6:4', 58)
    # the cello wakes in the second part and leads the third
    line(cel, 8, 'C4:3 D4:1  Eb4:2 D4:1 C4:1  Ab3:3 C4:1  Bb3:3 G3:1  Ab3:2 C4:1 F4:1  Eb4:3 C4:1  Db4:2 F4:1 Db4:1  D4:2 B3:2', 74)
    line(cel, 16, 'C4:1 Eb4:1 Ab4:2  F4:1.5 G4:.5 C4:2  F4:2 Ab4:1 F4:1  Eb4:1 D4:1 C4:2  Eb4:2 C4:1 Ab3:1  C4:2 F4:1 Eb4:1  D4:2 F4:1 D4:1  C4:4', 80)
    for i, c in enumerate(prog):
        r, x, y, z = CH[c]; b = i * 4
        low.append((b, 3.9, r, 80)); 
        for n in (x, y, z): pad.append((b, 3.95, n - 12, 52 if i < 8 else 46))
        if i >= 16 or i % 4 == 3: choir.append((b, 3.9, y, 36)); choir.append((b, 3.9, z, 32))
        dr.append((b, .25, 41, 58 if i % 2 == 0 else 40)); dr.append((b + .5, .25, 41, 34))  # a slow heartbeat
        if i >= 8 and i % 2: dr.append((b + 2.5, .25, 43, 30))
        for k, v in ((0, 34), (.5, 15), (1, 7)): dr.append((b + (1.75 if i % 3 == 0 else 2.75 if i % 3 == 1 else 2.25) + k, .1, 75, v))  # a drop of water and its echo
        if i >= 16: dr.append((b + 2, .1, 37, 22)); 
    S.write('echoes_loop.mid')

canopy(); echoes()
