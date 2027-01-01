"""A small moving scene for every app that has no screenshot card, drawn in SVG. a = comes and goes, m = moves to and fro,
p = pulses, r = turns, b = a bar of sound, l = a line being written, d = a path being drawn. Motion: apps/apps.css."""


def g(k, n, body, **v):
    return f'<g class="{k}" style="--n:{n}' + ''.join(f';--{a}:{b}' for a, b in v.items()) + f'">{body}</g>'


def R(x, y, w, h, r, f, more=''):
    return f'<rect x="{x}" y="{y}" width="{w}" height="{h}" rx="{r}" fill="{f}" {more}/>'


def C(x, y, r, f, more=''):
    return f'<circle cx="{x}" cy="{y}" r="{r}" fill="{f}" {more}/>'


def P(d, f='none', s='', w=5):
    return f'<path d="{d}" fill="{f}"' + (f' stroke="{s}" stroke-width="{w}" stroke-linecap="round" stroke-linejoin="round"' if s else '') + '/>'


def T(x, y, t, z=16, f='#14121f'):
    return f'<text x="{x}" y="{y}" font-size="{z}" fill="{f}" text-anchor="middle" font-weight="900">{t}</text>'


W, K, Y, M, V, O, L, B = '#fff', '#14121f', '#ffd43f', '#2fe3d5', '#b9a6ff', '#ff8461', '#a8e84c', '#ff9fc2'
play = lambda x, y, s=1, f=K: P(f'M{x - 6 * s} {y - 8 * s}l{14 * s} {8 * s}-{14 * s} {8 * s}z', f)
tile = lambda x, y, c, w=44, h=56: R(x, y, w, h, 11, c) + play(x + w / 2, y + h / 2)
photo = lambda x, y, c: R(x, y, 50, 50, 11, W) + R(x + 4, y + 4, 42, 42, 8, c) + C(x + 34, y + 16, 5, W) + P(f'M{x + 4} {y + 42}l14-17 10 11 7-7 11 13z', K)
tick = lambda x, y, r=17: C(x, y, r, '#12a150', 'stroke="#fff" stroke-width="4"') + P(f'M{x - r * .42} {y}l{r * .3} {r * .33} {r * .55}-{r * .62}', 'none', W, 4)
arrow = lambda x, y, c: P(f'M{x - 13} {y}h26m-10-10 10 10-10 10', 'none', c, 7)
down = lambda x, y, c=W: P(f'M{x} {y - 12}v22m-9-9 9 9 9-9', 'none', c, 5)
turn = lambda a, x, y, s: f'<g transform="rotate({a} {x} {y})">{s}</g>'
phone = R(48, 8, 104, 206, 20, '#0d0d14') + R(54, 14, 92, 194, 15, '#f4f2ff')
GRAB = '<g transform="translate(34 104) scale(1.1)">' + P('M24 66C10 62 8 50 12 42M96 66c14-4 16-16 12-24M44 90v8M76 90v8', 'none', '#e5134a', 9) + P('M60 12c5 0 9 3 12 7l22 36c9 15 0 35-18 35H44C26 90 17 70 26 55l22-36c3-4 7-7 12-7z', '#e5134a') + C(47, 56, 9, W) + C(73, 56, 9, W) + C(48, 55, 4.6, K) + C(74, 55, 4.6, K) + P('M50 71q10 10 20 0', 'none', W, 4) + '</g>'
bars = lambda x, y, c, hs, n=0: ''.join(g('b', n + i, R(x + i * 9, y - h / 2, 5, h, 2.5, c)) for i, h in enumerate(hs))

SCENES = {
    'com.kmtech.vidgrab': (1, '#c2143f', '#3a0a2a', '#ff6a8f', '#2fe3d5',
        g('a', 0, tile(78, 58, M), y='-90px', y2='30px', s2='.3') + g('a', 6, tile(40, 40, Y), y='-90px', r='-20deg', y2='40px', s2='.3') + g('a', 12, tile(118, 44, V), y='-90px', r='20deg', y2='40px', s2='.3') + GRAB),
    'km.tech.alldocs': (0, '#1d4fd8', '#0a1c5c', '#5fb0ff', '#ff6a6a',
        R(38, 24, 124, 166, 16, W) + R(52, 38, 58, 9, 4, '#c9d3ee') + R(52, 54, 38, 9, 4, '#dfe5f5') + R(112, 156, 66, 36, 11, '#e5134a') + T(145, 181, 'PDF', 20, W)
        + g('a', 1, photo(50, 74, M), x='-90px', r='-40deg') + g('a', 3, photo(102, 74, Y), x='90px', r='40deg') + g('a', 5, photo(50, 130, B), x='-90px', y='60px', r='30deg')),
    'com.kmtech.keyloomkeyboard': (0, '#5a22d6', '#1d0a5c', '#b48cff', '#ff7ac0',
        R(6, 92, 188, 112, 20, '#0d0d14') + ''.join(g('p', c + r * 2, R(15 + c * 29, 101 + r * 32, 25, 28, 8, (W, V, Y)[(c + r) % 3 if (c * r) % 4 == 2 else 0]) + T(27.5 + c * 29, 121 + r * 32, ch, 15)) for r, row in enumerate(('QWERTY', 'ابپتجد', 'ASDFGH')) for c, ch in enumerate(row))
        + g('a', 2, R(22, 22, 70, 42, 16, W) + T(57, 50, 'سلام', 21), y='60px', s='.4', y2='-20px') + g('a', 5, R(104, 36, 74, 42, 16, Y) + T(141, 63, 'Hello', 19), y='60px', s='.4', y2='-20px')),
    'com.barcodescanner.qrcodereaders': (0, '#1557d6', '#06205e', '#3fd0ff', '#ff5470',
        R(30, 36, 140, 140, 22, W) + ''.join(R(x, y, 38, 38, 9, K) + R(x + 9, y + 9, 20, 20, 4, W) + R(x + 14, y + 14, 10, 10, 2, K) for x, y in ((46, 52), (116, 52), (46, 122))) + ''.join(R(x, y, 10, 10, 3, K) for x, y in ((92, 54), (92, 74), (48, 100), (66, 100), (92, 96), (110, 102), (130, 100), (144, 116), (118, 124), (136, 138), (100, 146), (116, 150), (92, 124)))
        + P('M18 60V34a10 10 0 0 1 10-10h26M146 24h26a10 10 0 0 1 10 10v26M182 152v26a10 10 0 0 1-10 10h-26M54 188H28a10 10 0 0 1-10-10v-26', 'none', M, 6) + g('m', 0, R(24, 44, 152, 6, 3, '#ff2f55'), y='118px') + g('a', 9, tick(166, 178, 22), s='.2')),
    'com.km.eyecon360': (0, '#d9691c', '#5c1d08', '#ffb25a', '#2fe3d5',
        phone + R(62, 30, 76, 26, 10, W) + ''.join(g('a', i, C(74 + i * 13, 43, 4, K), s='.1') for i in range(5)) + ''.join(g('p', i * 2, C(75 + (i % 3) * 25, 132 + (i // 3) * 24, 9, '#ffd9b8')) for i in range(9))
        + g('a', 6, R(12, 66, 104, 34, 15, W) + R(26, 78, 60, 9, 4, '#f0a060'), x='-60px') + g('a', 9, R(92, 92, 98, 34, 15, '#12a150') + R(106, 104, 54, 9, 4, '#d8ffe6'), x='60px')),
    'com.km.clicktoglowblink': (0, '#26408f', '#070d2b', '#ffd43f', '#3f7bff',
        g('p', 0, P('M74 118 4 8h192l-70 110z', 'rgba(255,224,110,.5)') + P('M84 118 46 8h108l-38 110z', 'rgba(255,240,180,.75)')) + P('M62 114h76l-12 32H74z', '#d8deee') + R(74, 144, 52, 70, 12, '#eef1fa') + R(91, 160, 18, 28, 9, '#e5134a') + C(100, 167, 6, W)
        + g('a', 4, R(66, 42, 68, 36, 13, K) + T(100, 67, 'SOS', 21, Y), s='.3')),
    'com.km.noteora': (0, '#6d2ff0', '#240a66', '#c9a6ff', '#ffd43f',
        turn(-5, 100, 110, R(34, 26, 132, 164, 18, Y) + R(34, 26, 132, 30, 15, '#ffb92e') + ''.join(R(48, y, 20, 20, 6, W) + g('l', i * 3, R(78, y + 5, w, 10, 5, K)) + g('a', i * 3 + 2, P(f'M52 {y + 10}l5 6 9-12', 'none', '#12a150', 5), s='.1') for i, (y, w) in enumerate(((72, 72), (104, 54), (136, 64))))) + g('m', 0, turn(38, 160, 160, R(152, 112, 16, 74, 5, '#ff6a8f') + P('M152 186h16l-8 16z', '#ffe2c2')), x='-26px', y='-30px', r='-8deg')),
    'com.khalidmustafatech.talkkeep': (0, '#c21a3c', '#45081c', '#ff7a8a', '#ffd43f',
        R(14, 20, 172, 84, 20, 'rgba(255,255,255,.16)') + bars(30, 62, W, (22, 40, 58, 34, 50, 64, 30, 46, 60, 38, 54, 28, 44, 24, 34, 20)) + ''.join(g('a', 2 + i * 2, R(14, y, 172, 30, 12, W) + C(31, y + 15, 9, '#e5134a') + play(31, y + 15, .6, W) + R(48, y + 7, 62, 7, 3, K) + R(48, y + 18, 92, 5, 2, '#c9c6d6'), x='50px') for i, y in enumerate((114, 148, 182)))),
    'com.Kmtech.voicereaderai': (0, '#d9481c', '#531208', '#ffa25a', '#ffd43f',
        R(20, 20, 122, 176, 18, W) + ''.join(R(34, y, w, 11, 5, '#e6e2ee') + g('l', i * 2, R(34, y, w, 11, 5, O)) for i, (y, w) in enumerate(((38, 92), (60, 74), (82, 88), (104, 60)))) + C(128, 158, 36, K) + P('M110 150h10l13-12v40l-13-12h-10z', W) + g('p', 0, P('M141 148q7 10 0 20', 'none', Y, 5)) + g('p', 2, P('M172 138q14 20 0 40', 'none', Y, 6)) + g('p', 4, P('M185 128q20 30 0 60', 'none', Y, 6))),
    'com.kmtech.spacetidy': (0, '#0f8a4c', '#04301f', '#5cf0a0', '#3fd0ff',
        R(22, 28, 156, 156, 26, 'rgba(255,255,255,.16)') + ''.join(g('a', i, R(34 + (i % 3) * 46, 40 + (i // 3) * 46, 40, 40, 11, c), x=f'{(-70, 20, 80)[i % 3]}px', y=f'{(-60, 90, 40)[(i * 2) % 3]}px', r=f'{(-50, 60, 35)[i % 3]}deg') for i, c in enumerate((M, Y, B, W, L, V, O, W, M))) + g('a', 11, tick(172, 182, 22), s='.2')),
    'km.status.saver': (1, '#0f8f3c', '#053019', '#6cf08a', '#2fe3d5',
        g('r', 0, f'<circle cx="100" cy="86" r="66" fill="none" stroke="{W}" stroke-width="9" stroke-linecap="round" stroke-dasharray="52 17"/>') + C(100, 86, 52, Y) + P('M52 106l30-30 22 22 14-14 30 26a52 52 0 0 1-96-4z', '#0f8f3c') + C(122, 64, 10, W)
        + g('a', 2, tile(22, 150, W, 46, 58), y='-60px', s='.3') + g('a', 4, tile(77, 150, M, 46, 58), y='-60px', s='.3') + g('a', 6, tile(132, 150, B, 46, 58), y='-60px', s='.3')),
    'com.kmtech.statussaver': (1, '#12796b', '#052a30', '#3ee9a0', '#ffd43f',
        ''.join(C(x, 46, 30, W) + C(x, 46, 25, c) + C(x, 39, 8, K) + P(f'M{x - 14} 62a14 12 0 0 1 28 0z', K) for x, c in ((34, B), (100, M), (166, Y))) + g('m', 0, C(100, 46, 34, 'none', f'stroke="{L}" stroke-width="6"'), y='0px', s='1.15')
        + R(40, 98, 120, 104, 22, W) + g('a', 2, R(54, 112, 92, 76, 12, M) + P('M54 176l26-30 20 20 14-14 32 30v6H54z', '#0b5c50') + C(124, 132, 9, W), y='-70px', s='.4') + g('a', 6, tick(156, 194, 20), s='.2')),
    'com.kmtech.allvideodownloader': (1, '#1b53d1', '#071a55', '#5fb0ff', '#ff7ac0',
        ''.join(g('a', i * 2, R(x, y, 84, 32, 16, c) + P(f'M{x + 20} {y + 16}h14m-18 6a6 6 0 0 1 0-12h5m8 0h5a6 6 0 0 1 0 12h-5', 'none', K, 4) + R(x + 48, y + 13, 24, 7, 3, K), y='40px', y2='90px', s2='.3') for i, (x, y, c) in enumerate(((8, 14, W), (106, 30, M), (20, 62, Y), (110, 78, B)))) + R(40, 126, 120, 82, 18, W) + R(40, 116, 56, 30, 12, W) + C(100, 166, 25, '#1b53d1') + g('m', 0, down(100, 167), y='6px')),
    'com.kmtech.feedgrab': (1, '#1757c9', '#061c50', '#6cc0ff', '#a8e84c',
        phone + '<clipPath id="fg"><rect x="54" y="14" width="92" height="194" rx="15"/></clipPath><g clip-path="url(#fg)">' + g('m', 0, ''.join(R(61, 24 + i * 68, 78, 60, 11, W) + C(73, 36 + i * 68, 6, c) + R(84, 33 + i * 68, 36, 6, 3, '#c9c6d6') + R(67, 48 + i * 68, 66, 30, 7, c) for i, c in enumerate((M, Y, B, V, L))), y='-136px') + '</g>' + g('a', 5, R(92, 92, 100, 74, 15, W) + R(100, 100, 84, 58, 9, L) + play(142, 129, 1.3), x='-26px', s='.5') + g('a', 8, C(180, 172, 19, '#1757c9', 'stroke="#fff" stroke-width="4"') + down(180, 173), s='.2')),
    'com.kmtech.reelgrab': (1, '#d1581c', '#4d0f3c', '#ffc23f', '#ff4f9a',
        g('r', 0, C(88, 84, 70, W) + C(88, 84, 60, K) + ''.join(C(88 + x, 84 + y, 16, c) for x, y, c in ((0, -36, Y), (34, -11, B), (21, 29, M), (-21, 29, V), (-34, -11, O))) + C(88, 84, 9, W)) + P('M88 154q60 4 104 40', 'none', K, 20) + P('M88 154q60 4 104 40', 'none', W, 3)
        + g('a', 2, tile(20, 146, Y, 42, 56), y='-50px', s='.3') + g('a', 5, tile(72, 152, M, 42, 56), y='-50px', s='.3')),
    'com.kmtech.liksaver': (1, '#3a3fe0', '#120d55', '#8f9bff', '#ffd43f',
        ''.join(turn(a, 100, 210, g('a', i * 2, tile(68, 66, c, 64, 100), y='120px', s='.7')) for i, (a, c) in enumerate(((-21, B), (-7, M), (7, Y), (21, W)))) + g('a', 9, C(160, 184, 22, '#12a150', 'stroke="#fff" stroke-width="4"') + down(160, 185), s='.2')),
    'com.kmtech.arrows': (2, '#d12f28', '#4a0a14', '#ff9a5a', '#ffd43f',
        R(22, 26, 156, 156, 26, 'rgba(255,255,255,.17)') + ''.join(g('a', i, turn(a, 48 + (i % 3) * 52, 52 + (i // 3) * 52, arrow(48 + (i % 3) * 52, 52 + (i // 3) * 52, c)), s='.2', x2=f'{(130, 0, -130, 0)[a // 90]}px', y2=f'{(0, 130, 0, -130)[a // 90]}px') for i, (a, c) in enumerate(((270, W), (0, Y), (0, M), (180, B), (90, W), (0, L), (90, Y), (180, M), (90, W))))),
    'com.kmtech.arrowmaze': (2, '#1a4fd0', '#08154d', '#4fc3ff', '#a8e84c',
        R(18, 22, 164, 164, 26, 'rgba(255,255,255,.14)') + P('M50 54h100M50 104h44M130 104h22M50 154h60', 'none', 'rgba(255,255,255,.28)', 12) + '<path class="d" pathLength="100" d="M44 160V128h68V78H44V48h112v84" fill="none" stroke="#ffd43f" stroke-width="12" stroke-linecap="round" stroke-linejoin="round"/>' + g('a', 9, P('M138 128l18 22 18-22z', Y, Y, 6), s='.2') + C(44, 160, 11, W) + C(156, 168, 0, W)),
    'com.sinkhole.teeter': (2, '#0f9a83', '#06342f', '#5cf0d5', '#ffd43f',
        g('m', 0, R(18, 24, 164, 164, 28, '#e9b872') + R(28, 34, 144, 144, 20, '#f7d9a4') + ''.join(C(x, y, 14, '#4a2d12') + C(x, y + 2, 11, K) for x, y in ((64, 70), (136, 64), (100, 106), (60, 146), (140, 148))) + R(82, 62, 9, 34, 4, '#b57b38') + R(108, 126, 40, 9, 4, '#b57b38'), r='9deg', x='0px', y='0px') + g('r', 0, C(100, 106, 54, 'none') + C(100, 52, 13, '#cfd6e6') + C(96, 47, 4, W))),
    'com.kmtech.fruitmatchpuzzle': (2, '#e08a12', '#6b1d08', '#ffe06a', '#ff5470',
        g('p', 0, P('M100 20v24M100 168v24M24 106h24M152 106h24M46 52l16 16M138 144l16 16M46 160l16-16M138 68l16-16', 'none', W, 7)) + g('a', 0, C(64, 92, 27, '#ff4747') + P('M64 66q2-12 12-16', 'none', '#2f7a2b', 5) + C(55, 83, 6, '#ffb0b0'), x='-90px', r='-90deg', s2='1.5') + g('a', 1, C(136, 92, 27, '#ff9a1f') + P('M136 66q10-12 20-6-6 12-20 6z', '#43a047') + C(127, 83, 6, '#ffd9a6'), x='90px', r='90deg', s2='1.5') + g('a', 2, C(88, 142, 14, '#7b3ff2') + C(112, 142, 14, '#7b3ff2') + C(100, 158, 14, '#9a66ff') + C(100, 130, 14, '#9a66ff') + P('M100 116v-12', 'none', '#2f7a2b', 5), y='90px', s2='1.5')),
}
ART = {p: (i, f'--a:{a};--z:{z};--g:{x};--h:{h}', f'<svg class="sc" viewBox="0 0 200 220" aria-hidden="true">{s}</svg>') for p, (i, a, z, x, h, s) in SCENES.items()}
