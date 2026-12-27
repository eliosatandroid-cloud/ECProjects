"""Writes the two loops of Act 2 (original pieces, v74) as MIDI files into data/music:   python3 tools/gen_music_act2.py
blacksea_loop.mid  Black Water: Crossing the Black Sea, E minor, a heavy 6/8 rowing song.
landing_loop.mid   Three Fallen Crowns: The Landing, A minor, 4/4 at 108, a march that will not give up."""
import importlib.util, os
spec = importlib.util.spec_from_file_location('m24', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gen_music_v24.py')); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
Song, P, line = m.Song, m.P, m.line

def tidy(*tracks):  # two strokes on one drum at the same moment: the louder one; a note ends before the same one begins again
    for t in tracks:
        by = {}
        for q in sorted(t): by.setdefault(q[2], []).append(list(q))
        t.clear()
        for L in by.values():
            K = []
            for q in L:
                if K and q[0] - K[-1][0] < .02: K[-1][3] = max(K[-1][3], q[3]); continue
                if K: K[-1][1] = min(K[-1][1], q[0] - K[-1][0] - .02)
                K.append(q)
            t += [tuple(q) for q in K]

def blacksea():
    CH = {'Em': (40, 59, 64, 67), 'C': (36, 60, 64, 67), 'D': (38, 57, 62, 66), 'Am': (45, 60, 64, 69), 'B': (35, 59, 63, 66), 'G': (43, 59, 62, 67), 'F': (41, 60, 65, 69)}
    A = ['Em', 'Em', 'D', 'Em', 'C', 'D', 'Em', 'B']; prog = ['Em'] * 4 + A + A + ['G', 'D', 'Am', 'Em', 'C', 'G', 'F', 'B'] + ['Em', 'C', 'Am', 'B', 'Em', 'C', 'F', 'B'] + A + ['Em'] * 4
    S = Song(208, len(prog) * 6)  # 208 eighths a minute
    horn, sq, low, pull, bass, choir, bell, dr = (S.track('Horns', 0, 60), S.track('Squeezebox', 1, 65), S.track('Low brass', 2, 58), S.track('Low strings', 3, 45), S.track('Bass', 4, 32), S.track('Voices', 5, 91), S.track('Bell', 6, 11), S.track('Percussion', 9, 0))
    T = 'E4:3 B4:2 A4:1  G4:2 Gb4:1 E4:3  Gb4:2 G4:1 A4:2 Gb4:1  E4:4 -:2  E4:2 G4:1 C5:3  B4:2 A4:1 Gb4:3  G4:2 Gb4:1 E4:2 D4:1  Eb4:4 -:2'
    line(sq, 4, T, 78, beats=6)
    line(horn, 12, T, 86, beats=6); line(sq, 12, '-:6  -:3 B4:2 E5:1  D5:3 A4:3  -:3 G5:2 Gb5:1  E5:3 C5:3  Gb5:3 D5:3  B4:3 E5:3  Gb5:2 E5:1 Eb5:3', 58, beats=6)
    line(horn, 20, 'D5:3 B4:2 D5:1  A4:4 D5:2  C5:2 B4:1 A4:3  B4:2 G4:1 E4:3  G4:2 A4:1 C5:3  D5:2 B4:1 G4:3  A4:2 C5:1 F5:3  Eb5:3 B4:3', 90, beats=6)
    line(sq, 20, 'B4:6  Gb4:6  E4:6  G4:6  E4:6  D4:6  F4:6  Gb4:6', 48, beats=6)
    line(sq, 28, 'E5:2 G5:1 B5:3  G5:2 E5:1 C5:3  E5:2 C5:1 A4:3  Eb5:3 Gb5:3  E5:2 B4:1 G4:3  C5:2 E5:1 G5:3  F5:2 C5:1 A4:3  B4:4 -:2', 74, beats=6); line(horn, 28, 'E4:6  E4:6  C4:6  B3:6  E4:6  G4:6  F4:6  Gb4:6', 60, beats=6)
    line(horn, 36, T, 88, beats=6); line(sq, 36, T, 60, beats=6)
    for i, c in enumerate(prog):
        r, x, y, z = CH[c]; b = i * 6; big = 20 <= i < 36; edge = i < 4 or i >= 44
        for k, (d, v) in enumerate(((0, 80), (7 if c != 'B' else 4, 48), (12, 56), (0, 68), (7 if c != 'B' else 4, 46), (12, 54))): pull.append((b + k, .8, r + 12 + d - (12 if r > 42 else 0), v - (8 if edge else 0)))
        bass.append((b, 2.6, r, 86)); bass.append((b + 3, 1.7, r, 64)); bass.append((b + 5, .8, r + (2 if c != 'B' else 1), 50))
        for n in (x, y, z): choir.append((b, 5.95, n - (12 if n > 64 else 0), 46 if big else 38))
        if i >= 12: 
            for n in (r + 12, r + 19 if c != 'B' else r + 16): low.append((b, 2.7, n, 58 if big else 46))
        if i % 4 == 0: bell.append((b, 5, 64, 40)); bell.append((b, 5, 52, 34))
        # the oars: a deep stroke, a creak, and the water after it
        dr += [(b, .2, 36, 94), (b, .2, 41, 84), (b + 3, .2, 41, 66), (b + 3, .2, 45, 40), (b + 5, .1, 43, 40)]
        for k, v in enumerate((0, 8, 14, 20, 13, 7)): dr.append((b + k, .1, 38, v)) if v else None
        if i >= 12: dr += [(b + 3, .1, 38, 58 if big else 42), (b + 2, .1, 42, 20), (b + 5, .1, 42, 24)]
        if i % 8 == 3 and i > 4:
            for k in range(6): dr.append((b + 3 + k * .5, .1, 43 if k < 3 else 41, 46 + k * 7))
    tidy(horn, sq, low, pull, bass, choir, bell, dr); S.write('blacksea_loop.mid')

def landing():
    CH = {'Am': (45, 60, 64, 69), 'F': (41, 60, 65, 69), 'G': (43, 59, 62, 67), 'C': (36, 60, 64, 67), 'Dm': (38, 62, 65, 69), 'E': (40, 59, 64, 68), 'Em': (40, 59, 64, 67), 'Bb': (34, 62, 65, 70)}
    V = ['Am', 'F', 'G', 'Am', 'Dm', 'Am', 'F', 'E']; B = ['C', 'G', 'Am', 'F', 'C', 'G', 'Bb', 'E']; prog = ['Am'] * 4 + V + V + B + ['Dm', 'Am', 'F', 'C', 'Dm', 'Am', 'Bb', 'E'] + V + ['Am', 'Am', 'F', 'E']
    S = Song(108, len(prog) * 4)
    horn, trp, low, ost, bass, choir, fl, dr = (S.track('Horns', 0, 60), S.track('Trumpets', 1, 56), S.track('Low brass', 2, 58), S.track('Marching strings', 3, 45), S.track('Bass', 4, 33), S.track('Voices', 5, 91), S.track('Flute', 6, 73), S.track('Percussion', 9, 0))
    T = 'A4:1.5 B4:.5 C5:1 A4:1  F4:1 A4:1 C5:1.5 B4:.5  B4:1 G4:1 D4:1 G4:1  A4:3 -:1  D5:1.5 C5:.5 A4:1 F4:1  E4:1 A4:1 C5:2  A4:1 C5:1 F5:1 E5:1  E5:1 B4:1 Ab4:1 -:1'
    line(fl, 4, T, 70); line(horn, 12, T, 90)
    line(trp, 12, '-:4  -:2 F5:1 E5:1  D5:2 -:2  -:2 C5:.5 D5:.5 E5:1  F5:2 D5:2  -:2 E5:.5 D5:.5 C5:1  C5:2 A4:2  B4:2 E5:1 -:1', 66)
    line(trp, 20, 'G5:1.5 E5:.5 C5:1 E5:1  D5:1.5 B4:.5 G4:1 D5:1  C5:1 E5:1 A5:1.5 G5:.5  F5:2 C5:2  E5:1.5 G5:.5 C6:1 G5:1  B5:1 G5:1 D5:2  D5:1 F5:1 Bb5:1 A5:1  Ab5:2 E5:1 -:1', 88)
    line(horn, 20, 'E4:2 G4:2  D4:2 B3:2  C4:2 E4:2  F4:2 A4:2  G4:2 E4:2  G4:2 D4:2  F4:2 D4:2  E4:2 Ab4:1 -:1', 70)
    line(horn, 28, 'F4:1 A4:1 D5:2  C5:1 B4:.5 A4:.5 E4:2  F4:1 A4:1 C5:1 F5:1  E5:2 G4:2  F4:1 A4:1 D5:1 F5:1  E5:1 C5:1 A4:2  Bb4:1 D5:1 F5:1 D5:1  E5:3 -:1', 86); line(fl, 28, '-:2 A5:1 F5:1  -:2 E5:1 C5:1  -:2 A5:1 C6:1  G5:2 E5:2  -:2 D6:1 A5:1  -:2 C6:1 A5:1  Bb5:2 F5:2  Ab5:3 -:1', 54)
    line(horn, 36, T, 92); line(trp, 36, T, 60); line(horn, 44, 'A4:.5 -:.5 A4:.5 A4:.5 E5:2  A4:.5 -:.5 A4:.5 B4:.5 C5:2  F5:1 E5:1 C5:1 A4:1  B4:3 -:1', 78)
    for i, c in enumerate(prog):
        r, x, y, z = CH[c]; b = i * 4; big = 20 <= i < 36 or 36 <= i < 44; calm = i < 12; f = 7
        for k, (d, v) in enumerate(((0, 74), (12, 46), (f, 56), (12, 44), (0, 64), (12, 46), (f, 56), (12, 50))): ost.append((b + k * .5, .4, r + d + (12 if r < 40 else 0), v - (12 if calm else 0)))
        for t, d in ((0, 1.4), (1.5, .45), (2, 1.4), (3.5, .45)): bass.append((b + t, d, r if r < 44 else r - 12, 84 if t in (0, 2) else 60))
        for n in (x, y, z): choir.append((b, 3.95, n, 46 if big else 38))
        if not calm:
            for n in (r + 12, r + 19): low.append((b, 1.8, n, 56)); low.append((b + 2, 1.8, n, 50))
        for t, n, v in ((0, 36, 92), (0, 41, 78), (1.5, 43, 50), (2, 36, 80), (3, 41, 58)): dr.append((b + t, .2, n, v - (16 if calm else 0)))
        if i >= 4:
            for t, v in ((1, 56), (1.5, 26), (1.75, 30), (3, 60), (3.5, 30)): dr.append((b + t, .1, 38, v - (18 if calm else 0)))
        if not calm:
            for k in range(8): dr.append((b + k * .5, .1, 42, 26 if k % 2 else 16))
        if i % 8 == 3:
            for k in range(8): dr.append((b + 2 + k * .25, .1, 38 if k % 3 else 43, 34 + k * 6))
    tidy(horn, trp, low, ost, bass, choir, fl, dr); S.write('landing_loop.mid')

blacksea(); landing()
