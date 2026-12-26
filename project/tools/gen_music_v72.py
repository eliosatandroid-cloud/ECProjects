"""Writes the two v72 loops (original pieces) as MIDI files into data/music:   python3 tools/gen_music_v72.py
battlefield_loop.mid  War Drums: the City Ruins and the Black Citadel, D minor, 4/4 at 126, driving.
seaside_loop.mid      Tide and Lantern: the Saltwind Shore, G major, a slow 6/8 lilt."""
import importlib.util, os, sys, io, contextlib
spec = importlib.util.spec_from_file_location('m24', os.path.join(os.path.dirname(os.path.abspath(__file__)), 'gen_music_v24.py')); m = importlib.util.module_from_spec(spec); spec.loader.exec_module(m)
Song, P, line = m.Song, m.P, m.line

def battlefield():
    # chord: bass, three upper notes
    CH = {'Dm': (38, 62, 65, 69), 'Bb': (34, 62, 65, 70), 'C': (36, 60, 64, 67), 'Gm': (43, 62, 67, 70), 'A': (33, 61, 64, 69), 'F': (41, 60, 65, 69), 'Eb': (39, 63, 67, 70)}
    prog = ['Dm'] * 4 + ['Dm', 'Bb', 'C', 'Dm', 'Dm', 'Bb', 'Gm', 'A'] + ['Dm', 'Bb', 'C', 'Dm', 'Dm', 'Bb', 'Gm', 'A'] + ['F', 'C', 'Gm', 'Dm', 'Bb', 'F', 'Eb', 'A'] + ['Dm', 'C', 'Bb', 'A', 'Dm', 'C', 'Eb', 'A'] + ['Dm', 'Dm', 'Bb', 'A']
    S = Song(126, len(prog) * 4)
    horn, trp, low, ost, bass, choir, dr = (S.track('Horns', 0, 60), S.track('Trumpets', 1, 56), S.track('Low brass', 2, 58), S.track('Marching strings', 3, 45), S.track('Bass', 4, 33), S.track('Voices', 5, 91), S.track('Percussion', 9, 0))
    A = 'D4:1.5 A4:.5 A4:1 G4:.5 F4:.5  F4:1.5 D4:.5 Bb3:2  C4:1 E4:1 G4:1.5 E4:.5  F4:1 E4:.5 F4:.5 D4:2  D4:1.5 A4:.5 A4:1 C5:.5 A4:.5  Bb4:1.5 A4:.5 F4:2  G4:1 Bb4:1 A4:1 G4:1  A4:3 -:1'
    line(horn, 4, A, 92)
    line(horn, 12, A, 88); line(trp, 12, '-:4  -:2 D5:.5 F5:.5 Bb5:1  G5:2 -:2  -:2 A4:.5 D5:.5 F5:1  -:4  -:2 F5:.5 D5:.5 F5:1  Bb5:1 G5:1 D5:2  C#5:1 E5:1 A5:1 -:1', 74)
    # the charge: wide and bright, then back into the dark
    line(trp, 20, 'C5:2 F5:1 A5:1  G5:2 E5:1 C5:1  D5:1.5 G5:.5 Bb5:2  A5:3 F5:1  F5:1.5 D5:.5 Bb4:1 D5:1  F5:2 C5:2  Eb5:1 G5:1 Bb5:1 G5:1  A5:3 -:1', 88)
    line(horn, 20, 'F4:2 A4:2  E4:2 G4:2  G4:2 D4:2  F4:2 A4:2  D4:2 F4:2  A4:2 F4:2  G4:2 Eb4:2  E4:2 C#4:1 -:1', 72)
    line(horn, 28, 'D5:.5 -:.5 D5:.5 C5:.5 A4:2  C5:.5 -:.5 C5:.5 Bb4:.5 G4:2  Bb4:.5 -:.5 Bb4:.5 A4:.5 F4:2  A4:1 G4:.5 F4:.5 E4:2  D5:.5 -:.5 D5:.5 E5:.5 F5:2  E5:.5 -:.5 C5:.5 D5:.5 E5:2  Eb5:1 D5:1 Bb4:1 G4:1  A4:3.5 -:.5', 90)
    line(trp, 28, '-:2 F5:.5 E5:.5 D5:1  -:2 E5:.5 D5:.5 C5:1  -:2 D5:.5 C5:.5 Bb4:1  -:2 C#5:.5 D5:.5 E5:1  -:2 A5:.5 G5:.5 F5:1  -:2 G5:.5 F5:.5 E5:1  G5:2 Bb5:2  A5:3.5 -:.5', 76)
    line(horn, 36, '-:4  A4:.5 -:.5 A4:.5 A4:.5 D5:2  -:4  A4:.5 -:.5 A4:.5 A4:.5 E4:2', 78)
    for i, c in enumerate(prog):
        r, x, y, z = CH[c]; b = i * 4; big = 20 <= i < 36; quiet = i < 4 or i >= 36
        for k, (d, v) in enumerate(((0, 78), (0, 50), (12, 62), (0, 48), (0, 70), (12, 52), (7 if c != 'A' else 4, 60), (0, 50))): ost.append((b + k * .5, .42, r + 12 + d, v - (10 if quiet else 0)))
        for t, d in ((0, 1.4), (1.5, .45), (2, .9), (3, .45), (3.5, .45)): bass.append((b + t, d, r, 88 if t in (0, 2) else 66))
        if i >= 4:
            for n in (r + 12, r + 19 if c != 'A' else r + 16): low.append((b, 1.3, n, 62)); low.append((b + 2, 1.3, n, 54))
        if big or i % 8 in (2, 3) or quiet:
            for n in (x, y, z): choir.append((b, 3.95, n, 44 if big else 36))
        # drums: deep toms and a kick march, a snare that tightens
        for t, n, v in ((0, 36, 96), (0, 41, 92), (.75, 41, 52), (1.5, 43, 72), (2, 36, 84), (2.5, 41, 66), (3, 45, 74), (3.5, 43, 62)): dr.append((b + t, .2, n, v - (14 if quiet else 0)))
        if i >= 4:
            for t, v in ((1, 74), (3, 80)): dr.append((b + t, .2, 38, v))
            for k in range(8): dr.append((b + k * .5, .1, 42, 30 if k % 2 else 20))
        if i % 4 == 3:
            for k in range(8): dr.append((b + 2 + k * .25, .1, 38 if k != 4 or i < 4 else 40, 34 + k * 7))
        if big and i % 2: dr.append((b + 1.75, .1, 37, 40)); dr.append((b + 2.25, .1, 37, 34))
    S.write('battlefield_loop.mid')

def seaside():
    # 6/8: a bar is six eighths; one beat here is an eighth
    CH = {'G': (43, 59, 62, 67), 'C': (36, 60, 64, 67), 'D': (38, 57, 62, 66), 'Em': (40, 59, 64, 67), 'Am': (45, 60, 64, 69), 'Bm': (47, 59, 62, 66), 'D7': (38, 60, 62, 66)}
    prog = ['G', 'C', 'G', 'D', 'Em', 'C', 'D7', 'G'] * 2 + ['C', 'G', 'Am', 'Em', 'C', 'G', 'Am', 'D7'] + ['Em', 'Bm', 'C', 'G', 'Am', 'G', 'D7', 'D7'] + ['G', 'C', 'G', 'D', 'Em', 'C', 'D7', 'G']
    S = Song(168, len(prog) * 6)  # 168 eighths a minute: 56 slow beats
    fl, acc, harp, pad, bass, bell, dr = (S.track('Flute', 0, 73), S.track('Squeezebox', 1, 65), S.track('Harp', 2, 24), S.track('Sea pad', 3, 89), S.track('Bass', 4, 32), S.track('Glints', 5, 11), S.track('Percussion', 9, 0))
    A = 'D5:3 B4:2 D5:1  E5:3 G5:3  D5:2 B4:1 G4:3  A4:4 -:2  G5:3 F#5:2 E5:1  E5:2 D5:1 C5:3  A4:2 B4:1 C5:2 A4:1  G4:5 -:1'.replace('F#', 'Gb')
    line(fl, 0, A, 80, beats=6)
    line(acc, 8, A, 66, beats=6); line(fl, 8, '-:6  -:3 C6:2 B5:1  B5:3 -:3  -:3 Gb5:2 A5:1  B5:5 -:1  -:3 G5:2 E5:1  Gb5:3 -:3  D5:2 G5:1 B5:3', 62, beats=6)
    line(fl, 16, 'G5:3 E5:2 G5:1  D5:3 B4:3  C5:2 D5:1 E5:3  B4:5 -:1  E5:3 G5:2 C6:1  B5:3 G5:3  A5:2 G5:1 E5:3  D5:5 -:1', 84, beats=6)
    line(acc, 16, 'E4:6  D4:6  C4:3 E4:3  E4:6  G4:6  D4:6  E4:3 C4:3  D4:5 -:1', 50, beats=6)
    line(acc, 24, 'E4:3 G4:2 B4:1  D5:3 B4:3  C5:2 B4:1 G4:3  B4:5 -:1  C5:3 A4:2 C5:1  B4:3 D5:3  A4:2 B4:1 C5:2 A4:1  Gb4:5 -:1', 68, beats=6)
    line(fl, 24, '-:6  -:3 Gb5:2 D5:1  E5:5 -:1  -:3 D5:2 G5:1  E5:5 -:1  -:3 B5:2 G5:1  Gb5:3 A5:3  D5:5 -:1', 58, beats=6)
    line(fl, 32, A, 82, beats=6); line(acc, 32, 'B4:6  C5:6  B4:6  A4:6  G4:6  G4:6  Gb4:6  G4:5 -:1', 44, beats=6)
    for i, c in enumerate(prog):
        r, x, y, z = CH[c]; b = i * 6
        for k, n in enumerate((r + 12, x, y, z, y, x) if i % 2 == 0 else (r + 12, y, z, x + 12, z, y)): harp.append((b + k, .95, n, 60 if k == 0 else 50 if k == 3 else 40))
        for n in (x, y, z): pad.append((b, 5.95, n - (12 if n > 64 else 0), 40 if i % 8 < 4 else 46))
        bass.append((b, 2.8, r, 74)); bass.append((b + 3, 2.8, r + (7 if r < 45 else -5), 56))
        if i % 4 == 3: 
            for k, n in enumerate((z + 12, x + 24, z + 24 if z < 68 else y + 24)): bell.append((b + 3 + k * .75, .7, n, 34 - k * 5))
        # the waves: soft noise that swells and runs out, and a light tap on the slow beats
        if i % 2 == 0:
            for k, v in enumerate((6, 10, 15, 20, 15, 11, 8, 5)): dr.append((b + k * .5, .1, 38, v))
        if i >= 8: dr.append((b, .1, 45, 30)); dr.append((b + 3, .1, 76, 14)); dr.append((b + 5, .1, 42, 14)); dr.append((b + 2, .1, 42, 11))
    S.write('seaside_loop.mid')

battlefield(); seaside()
