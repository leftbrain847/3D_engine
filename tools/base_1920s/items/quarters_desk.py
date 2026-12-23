"""The officer's desk things: a library globe with a painted earth, a brass ashtray, the framed campaign map and a
banker's lamp. (The rest of the quarters' small things are quarters_small.)"""
import math, random
import numpy as np
from PIL import Image, ImageDraw, ImageFont
from parts import *
from items.quarters_small import dwood, brass, ring, cigar


def painted(key, img, uv, rough=.4):
    """A material whose colour is a painting made here: uv(N, L, position socket) -> the (u, v) sockets."""
    m = mat(key, '#ffffff', rough=rough, grime=.22, blotch=.08, grime_dist=.02)
    if '_painted' in m: return m
    m['_painted'] = 1; N, L = m.node_tree.nodes, m.node_tree.links; bs = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); was = bs.inputs[0].links[0].from_socket
    a = np.asarray(img.convert('RGBA'), dtype=np.float32)[::-1] / 255.0
    bi = bpy.data.images.new(key + '_paint', img.width, img.height, alpha=True); bi.pixels.foreach_set(a.ravel()); bi.pack()
    u, v = uv(N, L, N.new('ShaderNodeTexCoord').outputs['Object']); c = N.new('ShaderNodeCombineXYZ'); L.new(u, c.inputs[0]); L.new(v, c.inputs[1])
    t = N.new('ShaderNodeTexImage'); t.image = bi; L.new(c.outputs[0], t.inputs['Vector'])
    mx = N.new('ShaderNodeMix'); mx.data_type = 'RGBA'; mx.blend_type = 'MULTIPLY'; mx.inputs[0].default_value = 1; L.new(was, mx.inputs[6]); L.new(t.outputs[0], mx.inputs[7]); L.new(mx.outputs[2], bs.inputs[0])
    return m


def sums(N, L, op, a, b=None):
    n = N.new('ShaderNodeMath'); n.operation = op
    for i, x in enumerate((a, b)):
        if x is None: continue
        if isinstance(x, (int, float)): n.inputs[i].default_value = x
        else: L.new(x, n.inputs[i])
    return n.outputs[0]


def dot(N, L, a, vec):
    n = N.new('ShaderNodeVectorMath'); n.operation = 'DOT_PRODUCT'; L.new(a, n.inputs[0]); n.inputs[1].default_value = vec
    return n.outputs['Value']


def font(px, bold=False, italic=False):
    k = ('-BoldItalic' if italic else '-Bold') if bold else ('-Italic' if italic else '')
    return ImageFont.truetype('/usr/share/fonts/truetype/dejavu/DejaVuSerif%s.ttf' % k, px)


# the continents, roughly, as (longitude, latitude)
LANDS = [
    [(-168, 66), (-156, 71), (-128, 70), (-95, 72), (-82, 68), (-94, 60), (-82, 55), (-78, 62), (-64, 60), (-56, 52), (-66, 45), (-70, 43), (-76, 35), (-81, 31), (-80, 25), (-84, 30), (-97, 28), (-97, 21), (-91, 19), (-87, 21), (-88, 16), (-83, 15), (-83, 9), (-78, 9), (-80, 7), (-86, 11), (-95, 16), (-105, 20), (-110, 24), (-115, 30), (-122, 37), (-124, 48), (-135, 58), (-152, 60), (-165, 55), (-158, 59), (-166, 62)],
    [(-78, 8), (-72, 12), (-62, 10), (-52, 5), (-50, 0), (-35, -5), (-39, -13), (-40, -22), (-48, -25), (-53, -34), (-58, -35), (-57, -38), (-65, -41), (-65, -47), (-69, -52), (-74, -53), (-73, -44), (-71, -33), (-70, -18), (-76, -14), (-81, -5), (-80, 1), (-77, 4)],
    [(-17, 15), (-16, 22), (-9, 32), (-6, 36), (10, 37), (11, 33), (20, 31), (32, 31), (37, 22), (43, 12), (51, 11), (48, 5), (40, -3), (40, -15), (35, -20), (33, -26), (28, -33), (20, -35), (18, -32), (12, -18), (14, -10), (9, -1), (9, 4), (-8, 4), (-13, 9)],
    [(-9, 37), (-9, 43), (-2, 44), (-5, 48), (2, 51), (8, 54), (9, 57), (6, 58), (5, 62), (15, 69), (26, 71), (40, 68), (45, 68), (60, 69), (73, 73), (100, 77), (130, 72), (160, 70), (180, 68), (180, 65), (163, 60), (156, 51), (156, 57), (142, 59), (135, 55), (141, 53), (131, 43), (127, 39), (129, 35), (126, 35), (121, 40), (118, 39), (122, 31), (110, 20), (106, 20), (109, 12), (105, 9), (100, 13), (104, 1), (98, 8), (94, 17), (87, 22), (80, 13), (77, 8), (72, 20), (67, 25), (57, 26), (50, 30), (48, 30), (52, 24), (59, 22), (55, 17), (43, 13), (39, 21), (35, 28), (32, 31), (35, 37), (27, 37), (26, 40), (23, 37), (19, 42), (13, 46), (18, 40), (16, 38), (8, 44), (3, 43), (0, 39), (-5, 36)],
    [(114, -22), (122, -18), (130, -12), (136, -12), (136, -15), (141, -12), (146, -19), (153, -25), (150, -37), (141, -38), (135, -35), (130, -32), (115, -34)],
    [(-55, 60), (-43, 60), (-22, 70), (-20, 81), (-40, 84), (-60, 81), (-72, 77), (-55, 70)],
    [(44, -25), (43, -16), (49, -12), (50, -16), (47, -25)], [(-5, 50), (1, 51), (-2, 56), (-5, 58), (-6, 55), (-3, 54)], [(-10, 52), (-6, 52), (-6, 55), (-10, 54)],
    [(131, 31), (136, 34), (141, 36), (142, 45), (139, 40), (132, 35)], [(96, 5), (106, -6), (103, -5), (96, 2)], [(109, 1), (117, 7), (119, 1), (115, -4), (110, -3)], [(131, -1), (141, -3), (150, -10), (138, -8)],
    [(173, -35), (178, -38), (175, -41)], [(173, -41), (174, -42), (168, -47), (167, -45)], [(-85, 22), (-74, 20), (-80, 22)], [(-24, 66), (-14, 66), (-18, 63)],
    [(-180, -72), (-120, -74), (-60, -66), (-55, -70), (-20, -72), (40, -68), (100, -66), (170, -71), (180, -72), (180, -90), (-180, -90)],
]


def earth():
    W, H = 2048, 1024; im = Image.new('RGB', (W, H), (108, 148, 150)); d = ImageDraw.Draw(im)
    xy = lambda lon, lat: ((lon + 180) / 360 * W, (90 - lat) / 180 * H)
    cols = [(188, 148, 92), (132, 150, 86), (206, 168, 90), (176, 118, 96), (190, 126, 80), (206, 208, 190)]
    for p in LANDS:
        d.line([xy(*q) for q in p + p[:1]], fill=(150, 182, 176), width=13, joint='curve')
    for i, p in enumerate(LANDS):
        d.polygon([xy(*q) for q in p], fill=cols[i] if i < 6 else (224, 224, 212) if i == len(LANDS) - 1 else cols[i % 5])
        d.line([xy(*q) for q in p + p[:1]], fill=(66, 46, 30), width=4, joint='curve')
    for lon in range(-180, 181, 30): d.line([xy(lon, 80), xy(lon, -80)], fill=(70, 90, 92), width=2)
    for lat in (-60, -30, 0, 30, 60): d.line([xy(-180, lat), xy(180, lat)], fill=(70, 90, 92), width=5 if lat == 0 else 2)
    for s, lon, lat in (('OCÉANO ATLÁNTICO', -35, 24), ('OCÉANO PACÍFICO', -125, -12), ('OCÉANO ÍNDICO', 78, -22), ('AMÉRICA', -103, 46), ('AMÉRICA', -58, -12), ('ÁFRICA', 18, 10), ('ASIA', 92, 48), ('EUROPA', 25, 53), ('OCEANÍA', 134, -26)):
        d.text(xy(lon, lat), s, font=font(30, True), fill=(40, 30, 22), anchor='mm')
    return im


def globe():
    """A library globe on a turned tripod: brass meridian, horizon ring on a curved cradle, a painted earth."""
    m = dwood(); br = brass(); o = []; R = .24; cz = .86; tilt = math.radians(23); ax = Vector((math.sin(tilt), 0, math.cos(tilt)))
    for k in range(3):
        a = k * 2 * math.pi / 3 - math.pi / 2; c, s = math.cos(a), math.sin(a)
        o.append(tube(m, [(c * .05, s * .05, .28), (c * .16, s * .16, .22), (c * .25, s * .25, .09), (c * .31, s * .31, .035)], .03, 10, smooth_path=4, radii=[.032, .032, .022, .03]))
        o.append(lathe(br, [(.022, 0), (.026, .018), (.015, .036), (0, .038)], 10, c * .31, s * .31, 0))
    o.append(lathe(m, [(0, .2), (.035, .2), (.075, .25), (.08, .28), (.05, .3), (.032, .34), (.055, .4), (.06, .43), (.03, .48), (.024, .52), (.04, .535), (.022, .555), (.022, .565), (0, .565)], 18))

    def uv(N, L, p):
        rel = N.new('ShaderNodeVectorMath'); rel.operation = 'SUBTRACT'; L.new(p, rel.inputs[0]); rel.inputs[1].default_value = (0, 0, cz); q = rel.outputs[0]
        up = sums(N, L, 'DIVIDE', dot(N, L, q, ax), R)
        lat = sums(N, L, 'ARCSINE', sums(N, L, 'MINIMUM', sums(N, L, 'MAXIMUM', up, -1.0), 1.0))
        lon = sums(N, L, 'ARCTAN2', dot(N, L, q, (math.cos(tilt), 0, -math.sin(tilt))), dot(N, L, q, (0, -1, 0)))
        u = sums(N, L, 'ADD', sums(N, L, 'DIVIDE', lon, 2 * math.pi), .5 - 62 / 360)  # the Americas face the room
        v = sums(N, L, 'ADD', sums(N, L, 'DIVIDE', lat, math.pi), .5)
        return u, v
    ball = lathe(painted('globe_earth', earth(), uv, rough=.28), [(R * math.sin(a), -R * math.cos(a)) for a in (i * math.pi / 18 for i in range(19))], 36, 0, 0, cz, smooth=180)
    o.append(ball)
    Rm = R + .022
    o.append(tube(br, [(Rm * math.cos(a), 0, cz + Rm * math.sin(a)) for a in (i * 2 * math.pi / 56 for i in range(56))], .0085, 8, closed=True))
    for s in (-1, 1):
        p = Vector((0, 0, cz)) + ax * s * R
        o.append(tube(br, [p - ax * s * .004, Vector((0, 0, cz)) + ax * s * (Rm + .02)], .007, 8))
        k = Vector((0, 0, cz)) + ax * s * (Rm + .022); o.append(lathe(br, [(0, -.016), (.013, -.008), (.014, .006), (0, .016)], 10, k.x, k.y, k.z))
    n = 48
    o.append(extrude(m, [((R + .098) * math.cos(a), (R + .098) * math.sin(a)) for a in (i * 2 * math.pi / n for i in range(n))], .026, 'z', 0, 0, cz - .012, bevel=.007, holes=[[((R + .036) * math.cos(a), (R + .036) * math.sin(a)) for a in (-i * 2 * math.pi / n for i in range(n))]]))
    o.append(ring(br, R + .067, 0, 0, cz + .002, .0032, 'z', 48, 4))
    # four cradle arms: a quarter ellipse each, from the column up to the horizon ring
    for k in range(4):
        a = k * math.pi / 2 + math.pi / 4; c, s = math.cos(a), math.sin(a)
        pts = [(c * r, s * r, z) for r, z in ((.02 + (R + .05) * math.sin(t), .55 + (cz - .565) * (1 - math.cos(t))) for t in (i * math.pi / 2 / 12 for i in range(13)))]
        o.append(tube(m, pts, .017, 10, radii=[.022 - .006 * math.sin(math.pi * i / 12) for i in range(13)]))
    o.append(tube(br, [(0, 0, .565), (0, 0, cz - Rm)], .012, 10))
    return o


def ashtray():
    """A heavy brass ashtray: a smooth round bowl with three saddle rests, a lit cigar, ash and two matches."""
    br = metal('brass', key='ash_brass', spots=.04, wear=.18); o = []
    o.append(lathe(br, [(0, 0), (.074, 0), (.084, .004), (.092, .018), (.095, .03), (.093, .036), (.087, .038), (.081, .035), (.072, .022), (.062, .013), (.048, .0105), (0, .0105)], 44, smooth=55))
    saddle = [(-.017, 0), (.017, 0), (.016, .011), (.011, .012), (.0075, .006), (0, .0035), (-.0075, .006), (-.011, .012), (-.016, .011)]
    a0 = .3
    for k in range(3):
        a = a0 + k * 2 * math.pi / 3
        p = extrude(br, saddle, .024, 'x', 0, 0, 0, bevel=.0015); move(p, .085 * math.cos(a), .085 * math.sin(a), .035, rz=a); o.append(p)
    cigar(o, .048 * math.cos(a0), .048 * math.sin(a0), .048, a0, L_=.135, r=.0095, lit=True)
    r = random.Random(2); ash = mat('ash', '#a9a49a', rough=1)
    for i in range(7):
        x, y = r.uniform(-.042, .02), r.uniform(-.035, .035); q = r.uniform(.005, .011)
        o.append(lathe(ash, [(q, 0), (q * .6, .0025), (0, .0032)], 7, x, y, .0105))
    for x, y, rz in ((-.015, -.022, .9), (.002, .03, -.4)):
        p = [box(mat('match', '#c9a778', rough=.8), .045, .0028, .0028, 0, 0, 0), box(mat('char', '#171210', rough=.9), .008, .004, .004, .025, 0, 0, bevel=.0012)]
        move(p, x, y, .0115, rz=rz); o += p
    return o


W_MAP, H_MAP, FW = 1.05, .76, .055
TOWNS = [(.4, .3, 'San Rufino'), (.28, -.02, 'Puerto Esperanza'), (.6, .16, 'Villa del Carmen'), (.34, -.6, 'La Candelaria'), (.18, .62, 'Punta Gorda'), (.66, -.62, 'Santa Lucía')]


def coast():
    r = random.Random(11); pts = []
    for i in range(61):
        v = -1 + 2 * i / 60
        u = .02 + .2 * math.sin(2.1 * v + .7) + .09 * math.sin(6.3 * v) + .045 * math.sin(15 * v + 2) + r.uniform(-.018, .018)
        pts.append((max(-.95, min(.85, u)), v))
    return pts


def chart():
    """The painting of the map: sea and land, coast, rivers, hills, grid, compass, title, names and legend."""
    W, H = 1808, 1250; im = Image.new('RGB', (W, H), (180, 196, 182)); d = ImageDraw.Draw(im); r = random.Random(11)
    P = lambda u, v: ((u + 1) / 2 * W, (1 - v) / 2 * H)
    ink = (58, 40, 26); red = (156, 34, 24); blue = (38, 58, 112); water = (52, 92, 112)
    cl = coast()
    for off, c in ((46, (168, 188, 176)), (28, (150, 176, 170)), (12, (122, 156, 156))):
        d.line([(P(*p)[0] - off, P(*p)[1]) for p in cl], fill=c, width=5)
    d.polygon([P(*p) for p in cl] + [P(1.02, 1), P(1.02, -1)], fill=(222, 204, 152))
    for cu, cv, n, s in ((.62, .5, 5, .28), (.52, -.34, 4, .24), (.8, -.1, 3, .18)):
        ph = r.uniform(0, 6)
        for k in range(n):
            R_ = s * (1 - k / (n + .5))
            d.line([P(cu + R_ * math.cos(a) * (1 + .22 * math.sin(3 * a + ph)) * .75, cv + R_ * math.sin(a) * (1 + .18 * math.sin(2 * a + ph))) for a in (i * 2 * math.pi / 60 for i in range(61))], fill=(150, 100, 58), width=3)
    for k in range(1, 4):
        d.line([P(-1 + k * .5, -1), P(-1 + k * .5, 1)], fill=(120, 110, 88), width=2); d.line([P(-1, -1 + k * .5), P(1, -1 + k * .5)], fill=(120, 110, 88), width=2)
    d.line([P(*p) for p in cl], fill=ink, width=6, joint='curve')
    for river in ([(.98, .36), (.55, .34), (.42, .2), (.45, .06), (.3, -.04), (cl[29][0], cl[29][1])], [(.9, -.42), (.55, -.48), (.34, -.74), (.2, -.78), (cl[8][0], cl[8][1])]):
        d.line([P(*p) for p in river], fill=water, width=7, joint='curve')
    road = [TOWNS[i][:2] for i in (4, 0, 1, 2)] + [TOWNS[5][:2], TOWNS[3][:2]]
    for a, b in zip(road, road[1:]):
        A, B_ = Vector(P(*a)), Vector(P(*b)); n = int((B_ - A).length / 26)
        for i in range(n): d.line([tuple(A.lerp(B_, i / n)), tuple(A.lerp(B_, (i + .6) / n))], fill=red, width=5)
    halo = dict(stroke_width=5, stroke_fill=(222, 204, 152))
    for i, (u, v, name) in enumerate(TOWNS):
        x, y = P(u, v); d.ellipse((x - 11, y - 11, x + 11, y + 11), outline=ink, width=4)
        dx, dy, anchor = ((24, -26, 'lm'), (24, 34, 'lm'), (40, -52, 'mm'), (0, 50, 'mm'), (24, -26, 'lm'), (0, -50, 'mm'))[i]
        d.text((x + dx, y + dy), name, font=font(44, True), fill=ink, anchor=anchor, **halo)
    d.text(P(.62, .75), 'SIERRA DEL CÓNDOR', font=font(42, False, True), fill=(116, 72, 38), anchor='mm', **halo)
    d.text(P(.74, .49), 'Río Pardo', font=font(38, False, True), fill=water, anchor='mm', **halo)
    d.text(P(.58, -.85), 'Río Hondo', font=font(38, False, True), fill=water, anchor='mm', **halo)
    d.text(P(-.55, .02), 'MAR  ORIENTAL', font=font(70, False, True), fill=(56, 84, 92), anchor='mm')
    for u, v, s in ((cl[44][0] - .2, cl[44][1], 'Cabo Negro'), (cl[24][0] - .27, cl[24][1], 'Bahía de los Lobos'), (cl[39][0] - .26, cl[39][1], 'Punta del Faro')):
        d.text(P(u, v), s, font=font(38, False, True), fill=ink, anchor='mm')
    # title cartouche
    x0, y0 = P(-.96, .96); d.rectangle((x0, y0, x0 + 800, y0 + 250), fill=(226, 212, 168), outline=ink, width=7); d.rectangle((x0 + 14, y0 + 14, x0 + 786, y0 + 236), outline=ink, width=2)
    d.text((x0 + 400, y0 + 66), 'CARTA DE LA', font=font(46, True), fill=ink, anchor='mm')
    d.text((x0 + 400, y0 + 136), 'COSTA ORIENTAL', font=font(70, True), fill=red, anchor='mm')
    d.text((x0 + 400, y0 + 204), 'Estado Mayor del Ejército · 1924', font=font(34, False, True), fill=ink, anchor='mm')
    # legend
    x0, y0 = P(-.96, -.34); d.rectangle((x0, y0, x0 + 430, y0 + 390), fill=(226, 212, 168), outline=ink, width=5)
    d.text((x0 + 215, y0 + 40), 'LEYENDA', font=font(46, True), fill=ink, anchor='mm')
    for i, s in enumerate(('Cuartel', 'Puesto de guardia', 'Camino', 'Río', 'Alturas')):
        y = y0 + 100 + i * 52
        if i < 2: d.ellipse((x0 + 44, y - 14, x0 + 72, y + 14), fill=(red, blue)[i])
        elif i == 2:
            for k in range(3): d.line((x0 + 28 + k * 24, y, x0 + 44 + k * 24, y), fill=red, width=6)
        elif i == 3: d.line((x0 + 28, y + 8, x0 + 55, y - 8, x0 + 92, y + 6), fill=water, width=7)
        else:
            for q in (26, 15): d.ellipse((x0 + 58 - q, y - q * .7, x0 + 58 + q, y + q * .7), outline=(150, 100, 58), width=3)
        d.text((x0 + 112, y), s, font=font(36), fill=ink, anchor='lm')
    for k in range(5): d.rectangle((x0 + 40 + k * 70, y0 + 356, x0 + 110 + k * 70, y0 + 370), fill=ink if k % 2 == 0 else (226, 212, 168), outline=ink, width=2)
    d.text((x0 + 410, y0 + 340), '50 km', font=font(28), fill=ink, anchor='rm')
    # compass
    cx, cy = P(-.26, -.73)
    for k in range(8):
        a = k * math.pi / 4; rr = 112 if k % 2 == 0 else 66
        pt = lambda t, q: (cx + q * math.sin(t), cy - q * math.cos(t))
        d.polygon([(cx, cy), pt(a - .4, 26), pt(a, rr)], fill=ink); d.polygon([(cx, cy), pt(a, rr), pt(a + .4, 26)], fill=(226, 212, 168), outline=ink)
    d.ellipse((cx - 84, cy - 84, cx + 84, cy + 84), outline=ink, width=3)
    for s, dx, dy in (('N', 0, -142), ('S', 0, 142), ('E', 142, 0), ('O', -142, 0)): d.text((cx + dx, cy + dy), s, font=font(44, True), fill=ink, anchor='mm')
    return im


def wall_map():
    """A framed campaign map of a coast that never was, named and keyed in Spanish, with pins and a ribbon."""
    m = dwood(); br = brass(); o = []; W, H, fw = W_MAP, H_MAP, FW
    for z in (0, H - fw): o.append(box(m, W, .04, fw, 0, 0, z, bevel=.014, seg=2, grain='x')); o.append(box(br, W - 2 * fw + .012, .006, .007, 0, -.02, z + (fw - .004 if z == 0 else -.003), bevel=.002))
    for x in (-W / 2 + fw / 2, W / 2 - fw / 2): o.append(box(m, fw, .04, H - 2 * fw, x, 0, fw, bevel=.014, seg=2, grain='z')); o.append(box(br, .007, .006, H - 2 * fw, x - math.copysign(fw / 2, x), -.02, fw, bevel=.002))
    for sx in (-1, 1):
        for z in (fw / 2, H - fw / 2): o.append(move(lathe(br, [(.018, 0), (.014, .005), (.007, .008), (0, .012)], 14), sx * (W / 2 - fw / 2), -.02, z, rx=math.pi / 2))
    w, h = W - 2 * fw, H - 2 * fw

    def uv(N, L, p):
        s = N.new('ShaderNodeSeparateXYZ'); L.new(p, s.inputs[0])
        return sums(N, L, 'ADD', sums(N, L, 'DIVIDE', s.outputs[0], w), .5), sums(N, L, 'DIVIDE', sums(N, L, 'SUBTRACT', s.outputs[2], fw), h)
    o.append(box(painted('map_paint', chart(), uv, rough=.75), w + .01, .006, h + .01, 0, .004, fw - .005, bevel=.001))
    o.append(box(m, W - fw, .008, H - fw, 0, .012, fw / 2, bevel=.002, grain='x'))  # the backing board
    P2 = lambda u, v: (u * w / 2, H / 2 + v * h / 2)
    for i, (u, v, _) in enumerate(TOWNS):
        a, b = P2(u, v)
        o.append(tube(metal('steel'), [(a, 0, b), (a, -.014, b)], .0016, 5))
        o.append(move(lathe(mat('pin%d' % (i % 2), ('#a3221a', '#223c6e')[i % 2], rough=.25), [(0, -.008), (.0068, -.0045), (.0085, 0), (.0068, .0055), (0, .0085)], 10), a, -.017, b))
    o.append(tube(cloth('cotton', '#9c1f18', key='ribbon', rough=.55), [(P2(*TOWNS[i][:2])[0], -.012, P2(*TOWNS[i][:2])[1]) for i in (4, 0, 1, 2, 5, 3)], .0022, 5))
    return o


def bankers_lamp():
    """A brass banker's lamp with a green cased-glass shade, a pull chain of beads and its cord."""
    br = brass(); o = []
    base = [(math.cos(a) * .12, math.sin(a) * .08) for a in (i * 2 * math.pi / 32 for i in range(32))]
    o.append(extrude(br, base, .018, 'z', 0, 0, .009, bevel=.006, seg=2))
    o.append(extrude(br, [(x * .72, y * .68) for x, y in base], .012, 'z', 0, 0, .023, bevel=.004))
    o.append(lathe(br, [(.035, 0), (.022, .012), (.012, .03), (.018, .05), (.01, .07)], 16, 0, .02, .028))
    o.append(tube(br, [(0, .02, .09), (0, .032, .2), (0, .025, .3), (0, 0, .335)], .0085, 10, smooth_path=4))
    for s in (-1, 1):
        o.append(tube(br, [(0, .025, .29), (s * .1, .02, .31), (s * .155, 0, .345)], .006, 8, smooth_path=4))
        o.append(lathe(br, [(0, -.014), (.012, -.008), (.012, .004), (.004, .01), (0, .012)], 10, s * .166, 0, .345, axis='x') if s > 0 else lathe(br, [(0, -.012), (.004, -.01), (.012, -.004), (.012, .008), (0, .014)], 10, s * .166, 0, .345, axis='x'))
    green = mat('shade_green', '#14503a', rough=.05, grime=.15, rough_var=.02); milk = mat('shade_milk', '#ece2c4', rough=.3)
    R, L_ = .078, .3

    def shade(rr, a0, a1):
        def f(u, v):
            a = a0 + (a1 - a0) * v; x = (u - .5) * L_; k = 1 - .35 * abs(2 * u - 1) ** 6
            return (x, -rr * k * math.cos(a) - .012, .333 + rr * k * math.sin(a))
        return f
    o.append(grid(green, 1, 1, 18, 12, shade(R, math.radians(-8), math.radians(168)), thick=.005))
    o.append(grid(milk, 1, 1, 12, 8, lambda u, v: shade(R - .007, math.radians(-4), math.radians(164))(u * .98 + .01, 1 - v)))
    for a in (math.radians(-8), math.radians(168)): o.append(tube(br, [shade(R, a, a)(i / 14, 0) for i in range(15)], .0044, 6))
    for u in (0, 1): o.append(tube(br, [shade(R, math.radians(-8), math.radians(168))(u, i / 10) for i in range(11)], .0044, 6))
    o.append(rod(milk, .018, .2, -.1, -.008, .345, axis='x'))
    chain = metal('nickel', key='chain')
    cx, cy, top, n, q = .07, -.04, .33, 20, .0036
    o.append(tube(br, [(cx, cy, top), (cx, cy, top - n * .0068)], .0012, 4))
    for i in range(n): o.append(lathe(chain, [(0, -q), (q * .87, -q * .5), (q * .87, q * .5), (0, q)], 6, cx, cy, top - .004 - i * .0068, smooth=80))
    o.append(lathe(br, [(0, -.022), (.009, -.016), (.0085, -.008), (.003, 0), (0, .002)], 10, cx, cy, top - n * .0068))
    o.append(tube(mat('flex', '#1c1612', rough=.7), [(0, .075, .008), (.05, .13, .005), (.14, .12, .005), (.2, .16, .005)], .0042, 6, smooth_path=8))
    return o


ITEMS = {
    'globe': dict(build=globe, label='Library globe', tris=4900, rays=True, density=1.4),
    'ashtray': dict(build=ashtray, label='Brass ashtray and cigar', tris=2000, density=1.8, solid=False),
    'wall_map': dict(build=wall_map, label='Campaign map', tris=2600, rays=True, density=2.2, solid=False),
    'bankers_lamp': dict(build=bankers_lamp, label='Green-shaded desk lamp', tris=4200, density=1.5, solid=False, spots=[dict(verb='use', at=[0, 0, .4], face=180)]),
}
