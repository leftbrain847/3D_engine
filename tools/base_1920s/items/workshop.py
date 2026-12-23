"""The smithy and joiner's corner: anvil on its stump, a brick forge with hood and bellows, the workbench with its vice,
a treadle grindstone (the stone turns) and the tool board."""
import math, random
import bpy, bmesh, numpy as np
from mathutils import Matrix, Vector
from parts import *
import parts as P
from bake import ph_model
from items.barracks import screw, picture, lay_uv, hexrgb
from items.barracks_shared import loft, straw_mat


def _tiled(name, c, rough, per_metre, bump=.9, depth=.008):
    """A painted picture tiled by UVs in metres, with its own brightness as relief."""
    if name in bpy.data.materials: return bpy.data.materials[name]
    m = picture(name, c, rough); N, L = m.node_tree.nodes, m.node_tree.links
    t = next(q for q in N if q.type == 'TEX_IMAGE'); b = next(q for q in N if q.type == 'BSDF_PRINCIPLED'); t.extension = 'REPEAT'
    mp = N.new('ShaderNodeMapping'); mp.inputs['Scale'].default_value = (per_metre,) * 3; L.new(t.inputs[0].links[0].from_socket, mp.inputs[0]); L.new(mp.outputs[0], t.inputs[0])
    bp = N.new('ShaderNodeBump'); bp.inputs['Strength'].default_value = bump; bp.inputs['Distance'].default_value = depth
    L.new(t.outputs[0], bp.inputs['Height']); L.new(bp.outputs[0], b.inputs['Normal'])
    return m


def brick():
    """Running bond, one tile 0.5 m: eight courses, two bricks each, lime mortar, each brick its own colour, sooted."""
    n = 512; rs = np.random.default_rng(5); c = np.ones((n, n, 3)) * hexrgb('#b9ad97')
    a = rs.random((66, 66)); y = np.linspace(0, 64.9, n); yi = y.astype(int); fy = (y - yi)[:, None]
    nz = (a[yi][:, yi] * (1 - y + yi)[None, :] + a[yi][:, yi + 1] * (y - yi)[None, :]) * (1 - fy) + (a[yi + 1][:, yi] * (1 - y + yi)[None, :] + a[yi + 1][:, yi + 1] * (y - yi)[None, :]) * fy
    for row in range(8):
        for k in range(3):
            x0 = k * 256 - (128 if row % 2 else 0); col = hexrgb(('#8d4228', '#9c5030', '#7a3822', '#a65c36', '#68301f')[rs.integers(0, 5)])
            for x in range(x0 + 5, x0 + 251): c[row * 64 + 6:row * 64 + 62, x % n] = col
    c *= (.72 + .55 * nz)[..., None]
    return _tiled('brickwork', c, .88, 2.0, 1.0, .012)


def _uvm(o, grain=None):
    """UVs in metres for the tiled pictures: along the face, v up."""
    me = o.data; L = me.uv_layers['src']
    for p in me.polygons:
        n = max(range(3), key=lambda i: abs(p.normal[i]))
        for i in p.loop_indices:
            c = me.vertices[me.loops[i].vertex_index].co
            L.data[i].uv = (c.y, c.z) if n == 0 else (c.x, c.z) if n == 1 else (c.x, c.y)
    return o


def _rect(x, y, z, a=0.0):
    return [Vector((-x, -y, z)), Vector((x, -y, z)), Vector((x, y, z)), Vector((-x, y, z))]


def thin(o, tris, small=0.0):
    """A scanned tool cut down once: its loose pins and screws dropped (each costs the far mesh triangles), then collapsed."""
    bm = bmesh.new(); bm.from_mesh(o.data); bmesh.ops.remove_doubles(bm, verts=bm.verts, dist=1e-5); seen = set(); gone = []
    for v in bm.verts:
        if v in seen: continue
        stack = [v]; seen.add(v); part = []
        while stack:
            q = stack.pop(); part.append(q)
            for e in q.link_edges:
                w = e.other_vert(q)
                if w not in seen: seen.add(w); stack.append(w)
        if max(max(p.co[i] for p in part) - min(p.co[i] for p in part) for i in range(3)) < small: gone += part
    bmesh.ops.delete(bm, geom=gone, context='VERTS'); bm.to_mesh(o.data); bm.free()
    bpy.context.view_layer.objects.active = o; md = o.modifiers.new('d', 'DECIMATE'); md.ratio = min(1, tris / sum(len(p.vertices) - 2 for p in o.data.polygons)); bpy.ops.object.modifier_apply(modifier=md.name)
    return o


def anvil():
    """A London-pattern anvil spiked to an oak stump, with a cross-pein hammer on the face and tongs hung on a band."""
    iron = metal('iron', key='anvil_iron', color='#3b3a39', rough=.42, spots=.2, wear=.85, wear_color='#a09c94')
    face = metal('steel', key='anvil_face', rough=.22, spots=.1); ir = metal('iron'); o = []
    bark = mat('bark', '#4a3524', rough=.95, noise_bump=1.0, noise_scale=28, spots=.4, spot_color='#20150c', spot_scale=14, grime=.7)
    rings_ = np.zeros((384, 384, 3)); yy, xx = np.mgrid[0:384, 0:384]; rs = np.random.default_rng(1); d = np.hypot(xx - 200, yy - 180) + 5 * np.sin(np.arctan2(yy - 180, xx - 200) * 7)
    rings_[:] = hexrgb('#a9814f'); rings_[(d % 13) < 4] = hexrgb('#80592f'); rings_ *= (.85 + .3 * rs.random((48, 48)).repeat(8, 0).repeat(8, 1))[..., None]
    for t in (.4, 2.1, 3.9, 5.2): rings_[(np.abs(np.arctan2(yy - 180, xx - 200) + math.pi - t) < .02) & (d > 40)] = hexrgb('#3a2616')
    n = 24; rnd = random.Random(3); wob = [rnd.uniform(.93, 1.08) for _ in range(n)]; SH = .48
    stump = [[Vector(((r + (.011 if (k % 2) else -.009) * (z < SH)) * wob[k] * math.cos(2 * math.pi * k / n), (r + (.011 if (k % 2) else -.009) * (z < SH)) * wob[k] * .92 * math.sin(2 * math.pi * k / n), z)) for k in range(n)] for r, z in ((.3, 0), (.265, .05), (.235, .14), (.228, .33), (.232, SH))]
    o.append(loft(bark, stump, caps=(True, False), smooth=25))
    top = loft(picture('end_grain', rings_, .8), [stump[-1], [p * .02 + Vector((0, 0, SH * .98)) for p in stump[-1]]], caps=(False, True), smooth=30)
    lay_uv(top, lambda c: (c.x / .5 + .5, c.y / .5 + .5)); o.append(top)
    o.append(P.lathe(ir, [(.238, 0), (.243, .006), (.243, .044), (.238, .05)], 24, 0, 0, .36))
    z = SH
    # foot, waist, and the body under the face
    o.append(loft(iron, [_rect(.19, .12, z), _rect(.19, .12, z + .025), _rect(.13, .085, z + .05), _rect(.085, .052, z + .085), _rect(.082, .048, z + .13), _rect(.125, .062, z + .17), _rect(.165, .064, z + .2), _rect(.165, .064, z + .235)], smooth=35))
    o.append(box(face, .34, .124, .022, .002, 0, z + .235, bevel=.004))
    o.append(box(iron, .05, .12, .055, -.19, 0, z + .185, bevel=.004))  # the step
    horn = []
    for i, x in enumerate((0, .05, .11, .17, .23, .27)):
        r = (.058, .052, .043, .031, .017, .004)[i]; zc = z + .24 - r + .006 * i
        horn.append([Vector((-.213 - x, r * math.cos(a), zc + r * math.sin(a))) for a in (2 * math.pi * k / 14 for k in range(14))])
    o.append(loft(iron, horn))
    o.append(box(face, .07, .11, .045, .205, 0, z + .212, bevel=.004))  # the heel
    hole = mat('hardy', '#050505', rough=.9, grime=0)
    o.append(box(hole, .022, .022, .004, .2, 0, z + .2545)); o.append(P.rod(hole, .007, .004, .225, .032, z + .2545))
    for sx in (-1, 1):
        for sy in (-1, 1): o.append(tube(ir, [(sx * .2, sy * .14, z), (sx * .2, sy * .14, z + .03), (sx * .17, sy * .11, z + .035)], .007, 5))
    h = ph_model('cross_pein_hammer'); h.data.transform(Matrix.Rotation(math.pi / 2, 4, 'X'))
    zs = [v.co.z for v in h.data.vertices]; h.data.transform(Matrix.Translation((0, 0, -min(zs)))); move(h, .06, -.02, z + .257, rz=1.95); o.append(h)
    # tongs hanging from the band
    for s in (-1, 1):
        o.append(tube(ir, [(.245, -.02 + s * .045, .02), (.25, -.02 + s * .022, .22), (.25, -.02 - s * .006, .31), (.255, -.02 - s * .02, .355), (.262, -.02 - s * .006, .4)], .0085, 6, smooth_path=3))
    o.append(P.rod(ir, .011, .025, .243, -.02, .303, axis='x')); o.append(tube(ir, [(.23, -.02, .39), (.268, -.02, .41), (.268, -.02, .385)], .007, 5))
    return o


F = dict(w=1.3, d=.86, h=.82)


def forge():
    """A brick hearth with an arched ash hole, a coal bed glowing under a sheet-iron hood and flue, leather bellows on a
    frame to one side, tongs and a poker, a slack tub."""
    bk = brick(); ir = metal('iron', key='forge_iron', spots=.3); hood = metal('iron', key='forge_hood', color='#3a3733', rough=.6, spots=.35, spot_color='#6a3a1c'); o = []
    W, D, H = F['w'], F['d'], F['h']; f = -D / 2; rnd = random.Random(11)
    arch = [(-.24, .0), (.24, .0), (.24, .3)] + [(.24 * math.cos(a), .3 + .2 * math.sin(a)) for a in (math.pi * i / 8 for i in range(1, 8))] + [(-.24, .3)]
    o.append(_uvm(extrude(bk, [(-W / 2, 0), (-.24, 0)] + arch[::-1][1:-1] + [(.24, 0), (W / 2, 0), (W / 2, H), (-W / 2, H)], .1, 'y', 0, f + .05, 0)))
    o.append(box(mat('soot', '#0d0b0a', rough=.95, noise_bump=.8, noise_scale=60), .5, .02, .52, 0, f + .36, 0))
    for sx in (-1, 1): o.append(_uvm(box(bk, .1, D - .1, H, sx * (W / 2 - .05), .05, 0)))
    o.append(_uvm(box(bk, W - .2, .1, H, 0, D / 2 - .05, 0)))
    for i in range(9):  # the arch's ring of headers
        a = math.pi * (i + .5) / 9; v = box(bk, .075, .03, .095, 0, 0, 0, bevel=.004); move(v, 0, 0, -.047, ry=math.pi / 2 - a); move(v, .29 * math.cos(a), f - .012, .3 + .25 * math.sin(a)); o.append(_uvm(v))
    # hearth: iron-bound rim, a bed of clinker and live coal
    o.append(box(ir, W + .04, .09, .05, 0, f + .045, H, bevel=.006)); o.append(box(ir, W + .04, .09, .05, 0, D / 2 - .045, H, bevel=.006))
    for sx in (-1, 1): o.append(box(ir, .09, D - .16, .05, sx * (W / 2 - .025), 0, H, bevel=.006))
    o.append(box(mat('ash', '#4a453f', rough=.95, noise_bump=1.0, noise_scale=50, spots=.4, spot_color='#151311'), W - .12, D - .16, .02, 0, 0, H - .005))
    coal = mat('forge_coal', '#171517', rough=.4, noise_bump=.6, noise_scale=60, grime=0)
    glow = [mat('glow' + c, c, rough=.9, grime=0, rough_var=0, blotch=.55, spots=s, spot_color=sc, spot_scale=45) for c, sc, s in (('#ffb02a', '#ffe27a', .5), ('#ff6a10', '#ffb43a', .45), ('#b92a08', '#3a0c04', .5))]
    for i in range(95):
        a, q = rnd.random() * 6.283, rnd.random() ** .6; x, y = q * .34 * math.cos(a) - .04, q * .22 * math.sin(a)
        m = glow[0] if q < .28 else glow[1] if q < .46 else glow[2] if q < .6 and rnd.random() < .6 else coal
        r = rnd.uniform(.02, .038); c = P.box(m, r * 2, r * 1.6, r * 1.3, rot=Matrix.Rotation(rnd.random() * 3, 3, 'X') @ Matrix.Rotation(rnd.random() * 3, 3, 'Z'), taper=(.55, .7))
        move(c, x, y, H + .006 + .06 * (1 - q) + rnd.uniform(0, .012)); o.append(c)
    # chimney breast, hood and flue
    o.append(_uvm(box(bk, .9, .16, .72, 0, D / 2 - .08, H + .05)))
    hz = H + .55
    rings = [_rect(.55, .38, hz), _rect(.55, .38, hz + .07), _rect(.2, .17, hz + .52), _rect(.17, .15, hz + .58)]
    rings = [[p + Vector((0, q, 0)) for p in r] for r, q in zip(rings, (-.02, -.02, .13, .15))]
    o.append(loft(hood, rings, caps=(False, True), smooth=25))
    for k in (0, 1): o.append(tube(ir, [p for p in rings[k]], .012, 5, closed=True))
    for i in range(4): o.append(tube(ir, [rings[1][i], rings[2][i]], .008, 4))
    for i in range(7):
        for y in (-.4, ): o.append(screw(ir, -.48 + i * .16, y - .004, hz + .035, r=.012))
    o.append(P.lathe(hood, [(.14, 0), (.14, .5), (.148, .51), (.14, .52), (.14, .78)], 24, 0, .15, hz + .56))
    for sx in (-1, 1): o.append(tube(ir, [(sx * .5, D / 2 - .1, hz + .07), (sx * .42, D / 2 - .1, H + .72)], .012, 5))
    # bellows on a trestle to the left, worked by a lever on its own post, nozzle into the hearth
    bx = -W / 2 - .42; z = .74; T = .45  # the top board's lift about the nozzle end
    pear = [(.33, 0), (.27, .06), (.05, .2), (-.12, .235), (-.26, .19), (-.31, .08), (-.31, -.08), (-.26, -.19), (-.12, -.235), (.05, -.2), (.27, -.06)]
    board = wood('oak', key='bellows_board', color='#7a5630'); lt = leather('#2e1a10', key='bellows_skin'); br = metal('brass', spots=.4)

    def top_of(x, y, dz): return Matrix.Rotation(T, 3, 'Y') @ Vector((x - .33, y, dz)) + Vector((.33 + bx, 0, z + .03))
    e = extrude(board, pear, .035, 'z', 0, 0, 0, bevel=.007); move(e, bx, 0, z - .11); o.append(e)
    e = extrude(board, pear, .035, 'z', 0, 0, 0, bevel=.007); e.data.transform(Matrix.Translation((bx + .33, 0, z + .03)) @ Matrix.Rotation(T, 4, 'Y') @ Matrix.Translation((-.33, 0, 0))); o.append(e)
    skin = []
    for t, k in ((0, 1), (.12, .8), (.25, 1.07), (.37, .8), (.5, 1.07), (.63, .8), (.75, 1.07), (.88, .8), (1, 1)):
        skin.append([Vector((bx + x * k + .33 * (1 - k), y * k, z - .095)).lerp(top_of(x * k + .33 * (1 - k), y * k, -.016), t) for x, y in pear])
    o.append(loft(lt, skin, caps=(False, False), smooth=12))
    for x, y in pear[1:]:
        for p in (Vector((bx + x, y * 1.01, z - .11)), top_of(x, y * 1.01, 0)): o.append(P.lathe(br, [(.009, 0), (.006, .006), (0, .008)], 6, p.x, p.y + (.004 if y > 0 else -.004), p.z, axis='y' if y > 0 else 'z'))
    o.append(tube(ir, [(bx + .31, 0, z - .08), (bx + .47, 0, H - .03), (-W / 2 + .14, 0, H + .045)], .04, 10, radii=[.048, .034, .022]))
    o.append(tube(ir, [(bx + .33, 0, z - .08), (bx + .37, 0, z - .048)], .055, 10))
    for x in (bx + .18, bx - .22):
        o.append(box(board, .07, .44, .05, x, 0, z - .16, bevel=.008, grain='y'))
        for y in (-.17, .17): o.append(box(board, .06, .06, z - .15, x, y, 0, bevel=.008, grain='z'))
    for y in (-.17, .17): o.append(box(board, .46, .04, .06, bx - .02, y, .28, bevel=.006, grain='x'))
    px = bx - .36; pz = 1.47
    o.append(box(board, .09, .09, pz + .08, px, .31, 0, bevel=.012, grain='z')); o.append(box(board, .1, .44, .06, px, .22, 0, bevel=.01, grain='y'))
    o.append(tube(board, [(px, .14, .06), (px, .29, .46)], .025, 6))
    o.append(tube(ir, [(px, .34, pz), (px, -.05, pz)], .016, 8))  # the pivot pin
    for y in (.262, .358): o.append(box(ir, .11, .012, .11, px, y, pz - .055, bevel=.003))
    arm = bx - .12; o.append(tube(board, [(px - .42, 0, pz - .17), (px - .28, 0, pz - .07), (px, 0, pz), (arm, 0, pz + .06)], .028, 8, radii=[.02, .025, .034, .024], smooth_path=3))
    o.append(tube(wood('dark'), [(px - .42, 0, pz - .17), (px - .5, 0, pz - .23)], .033, 10))
    foot = top_of(arm - bx, 0, .035).z; n = max(4, int((pz + .045 - foot) / .045))
    for i in range(n):  # the chain down to the top board
        c = Vector((arm, 0, foot + (pz + .045 - foot) * (i + .5) / n)); h = (pz + .045 - foot) / n * .68
        o.append(tube(ir, [c + (Vector((.014 * math.cos(a), 0, h * math.sin(a))) if i % 2 else Vector((0, .014 * math.cos(a), h * math.sin(a)))) for a in (2 * math.pi * q / 8 for q in range(8))], .005, 4, closed=True))
    o.append(box(ir, .07, .06, .015, arm, 0, foot - .022, bevel=.003))
    # tools on a rail at the front, slack tub at the right
    o.append(tube(ir, [(.33, f - .02, H - .03), (.36, f - .08, H - .04), (.62, f - .08, H - .04), (.65, f - .02, H - .03)], .011, 6))
    for x, L_ in ((.4, .55), (.47, .5)):
        for s in (-1, 1): o.append(tube(ir, [(x - s * .012, f - .09, H - .03), (x + s * .012, f - .092, H - .14), (x + s * .03, f - .094, H - L_)], .0075, 5, smooth_path=2))
    o.append(tube(ir, [(.57, f - .095, H), (.57, f - .09, H - .025), (.57, f - .095, H - .6), (.595, f - .095, H - .63)], .008, 5))
    tx, ty = W / 2 + .27, -.12; pine = wood('dark', key='tub_wood'); hp = metal('iron', key='hoop')
    o.append(P.lathe(pine, [(0, .02), (.19, .02), (.2, 0), (.235, .46), (.215, .46), (.19, .08), (0, .08)], 24, tx, ty, 0))
    for zz, r in ((.07, .207), (.36, .229)): o.append(P.lathe(hp, [(r, 0), (r + .007, .006), (r + .009, .03), (r + .002, .036)], 24, tx, ty, zz))
    o.append(P.lathe(mat('slack', '#0c120f', rough=.04, grime=0, rough_var=0, blotch=.1), [(.218, 0), (0, .001)], 24, tx, ty, .41))
    return o


def workbench():
    """A joiner's bench: a thick plank top with a tool well, square legs and pegged rails, a drawer and shelf, the iron
    vice at the left end, a plane, saw and mallet, curls of shaving on the top and the floor."""
    top = [wood('oak', key=f'bench_top{i}', color=c, scale=.9, wear=.6, spots=.2, spot_color='#3a2a18', spot_scale=8, grime=.7) for i, c in enumerate(('#96693c', '#855b33'))]
    leg = wood('oak', key='bench_leg', color='#6e4a2a'); dk = wood('dark'); ir = metal('iron'); br = metal('brass'); o = []; W, D, H = 1.9, .72, .86; t = .08
    for i, (y, d) in enumerate(((-.265, .19), (-.072, .19))): o.append(box(top[i], W, d - .005, t, 0, y, H - t, bevel=.007, grain='x'))
    o.append(box(top[0], W, .17, .03, 0, .108, H - t, bevel=.004, grain='x'))  # the well
    o.append(box(top[1], W, .1, t, 0, .245, H - t, bevel=.007, grain='x'))
    for x in (-W / 2 + .025, W / 2 - .025): o.append(box(leg, .05, .17, t + .004, x, .108, H - t - .002, bevel=.005))
    for sx in (-1, 1):
        x = sx * (W / 2 - .14)
        for y in (-.27, .2): o.append(box(leg, .095, .095, H - t, x, y, 0, bevel=.009, grain='z'))
        for z in (.14, H - .2): o.append(box(leg, .045, .38, .09, x, -.035, z, bevel=.006, grain='y'))
        for z in (.185, H - .155):
            for y in (-.27, .2): o.append(screw(dk, x, y - .048, z, r=.014))
    for y in (-.27, .2): o.append(box(leg, W - .34, .045, .09, 0, y, .14, bevel=.006, grain='x'))
    for i in range(3): o.append(box(top[i % 2], W - .38, .15, .024, 0, -.19 + i * .157, .23, bevel=.004, grain='x'))
    o.append(box(leg, W - .34, .035, .11, 0, -.285, H - t - .11, bevel=.006, grain='x'))
    o.append(box(dk, .52, .016, .085, .42, -.306, H - t - .1, bevel=.006)); o.append(P.lathe(br, [(0, 0), (.012, 0), (.007, .014), (.017, .026), (0, .032)], 12, .42, -.313, H - t - .057)); v = o[-1]; v.data.transform(Matrix.Translation((.42, -.313, H - t - .057)) @ Matrix.Rotation(math.pi / 2, 4, 'X') @ Matrix.Translation((-.42, .313, -(H - t - .057))))
    def on_top(obj, x, y, rz=0.0, z=H):
        zs = [v.co.z for v in obj.data.vertices]; obj.data.transform(Matrix.Translation((0, 0, -min(zs)))); move(obj, x, y, z, rz=rz); o.append(obj)
    on_top(ph_model('bench_vice_01'), -.72, -.3, 0)
    on_top(ph_model('hand_plane_no4'), .12, -.17, .25)
    saw = ph_model('handsaw_wood'); saw.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Y')); on_top(saw, .66, -.08, math.pi / 2 - .16)
    o.append(box(dk, .15, .08, .08, -.3, -.02, H, bevel=.018, seg=2)); o.append(tube(leg, [(-.3, -.04, H + .035), (-.28, -.27, H + .018)], .017, 8, radii=[.015, .02]))
    for i, x in enumerate((-.02, .06, .14)):
        o.append(tube(metal('steel'), [(x + .25, .09, H - .035), (x + .25, .14, H - .035)], .006, 6)); o.append(tube(top[1], [(x + .25, .14, H - .035), (x + .25, .165, H - .035)], .012, 8))
    sh = mat('shaving', '#d9b476', rough=.75, grime=.15, noise_bump=.4, noise_scale=120); rnd = random.Random(4)

    def curl(x, y, z):
        r0, turns, w, a0 = rnd.uniform(.014, .026), rnd.uniform(1.2, 2.2), rnd.uniform(.02, .032), rnd.random() * 6
        ax = rnd.random() * 6.28; u = Vector((math.cos(ax), math.sin(ax), 0)); s = Vector((-u.y, u.x, 0))
        def f(i, j):
            a = a0 + i * turns * 6.283; r = r0 * (1 - .45 * i)
            return Vector((x, y, z + r0)) + s * r * math.cos(a) + Vector((0, 0, r * math.sin(a))) + u * ((j - .5) * w + i * .02)
        o.append(grid(sh, 1, 1, 14, 1, f, thick=.0008))
    for _ in range(9): curl(rnd.uniform(-.05, .42), rnd.uniform(-.31, -.02), H)
    for _ in range(12): curl(rnd.uniform(-.55, .7), rnd.uniform(-.5, -.3), 0)
    return o


G = dict(z=.74)


def grindstone():
    """A sandstone wheel in a splay-legged oak frame over its water trough, with treadle, pitman and crank."""
    wd = wood('oak', key='grind_oak', color='#6e4b2a', wear=.6); ir = metal('iron'); o = []; z = G['z']
    for sx in (-1, 1):
        x = sx * .15
        for sy in (-1, 1): o.append(tube(wd, [(x * 1.45, sy * .46, .0), (x, sy * .26, z - .04)], .032, 4, radii=[.036, .032]))
        o.append(box(wd, .065, .76, .07, x, 0, z - .075, bevel=.008, grain='y'))
        o.append(box(ir, .07, .09, .028, x, 0, z - .012, bevel=.006))
        o.append(tube(wd, [(x * 1.3, -.37, .22), (x * 1.3, .37, .22)], .022, 4))
    for y in (-.36, .36): o.append(box(wd, .38, .05, .05, 0, y, .2, bevel=.008, grain='x'))
    tin = metal('tin', key='grind_trough')
    o.append(box(tin, .2, .52, .012, 0, 0, .31, bevel=.003))
    for sx in (-1, 1): o.append(box(tin, .012, .52, .1, sx * .1, 0, .31, bevel=.003))
    for sy in (-1, 1): o.append(box(tin, .2, .012, .1, 0, sy * .26, .31, bevel=.003))
    for sx in (-1, 1): o.append(box(ir, .02, .03, .36, sx * .11, 0, .31))
    o.append(box(mat('grit_water', '#2a2720', rough=.06, grime=0), .19, .5, .004, 0, 0, .375))
    o.append(box(wd, .17, .5, .028, .05, -.3, .075, bevel=.006, grain='y'))  # treadle, hinged at the back beam
    o.append(tube(ir, [(.05, -.08, .09), (.05, .32, .2)], .012, 5))
    o.append(tube(ir, [(.25, -.1, .09), (.25, 0, z - .09)], .011, 6))
    o.append(tube(ir, [(.19, 0, z), (.235, 0, z), (.235, 0, z - .09), (.27, 0, z - .09)], .014, 8))
    o.append(tube(wd, [(.265, 0, z - .09), (.34, 0, z - .09)], .02, 8))
    return o


def grindstone_wheel():
    """About its axle, which runs along x."""
    stone = mat('sandstone', '#b3936a', rough=.92, noise_bump=1.0, noise_scale=90, spots=.35, spot_color='#8a6c48', spot_scale=25, blotch=.3, grime=.5)
    ir = metal('iron'); wd = wood('dark'); o = []
    o.append(P.lathe(stone, [(.04, -.05), (.12, -.05), (.13, -.043), (.14, -.05), (.3, -.05), (.315, -.038), (.318, 0), (.315, .038), (.3, .05), (.14, .05), (.13, .043), (.12, .05), (.04, .05)], 40, 0, 0, 0, axis='x'))
    o.append(P.rod(ir, .018, .42, -.21, 0, 0, axis='x', seg=12))
    for sx in (-1, 1):
        o.append(box(ir, .016, .1, .1, sx * .058, 0, -.05, bevel=.006))
        o.append(P.lathe(ir, [(0, -.008), (.03, -.006), (.03, .006), (0, .008)], 8, sx * .072, 0, 0, axis='x'))
    for a in range(4): t = a * math.pi / 2 + .7; o.append(box(wd, .008, .03, .02, .052, .06 * math.cos(t), .06 * math.sin(t) - .01))
    return o


def tool_board():
    """Planks on the wall with each tool's shape painted behind it: saw, hammers, wrench, brace, square, chisels."""
    pl = [wood('pine', key=f'toolplank{i}', color=c, wear=.4, grime=.6) for i, c in enumerate(('#a98355', '#9a764a', '#b28d5e'))]
    shade = paint('#1f2e28', over='#4a3a28', chips=.3, rough=.7, key='silhouette'); ir = metal('iron', key='tool_iron', spots=.3); steel = metal('steel'); br = metal('brass'); dk = wood('dark'); ash = wood('oak', key='tool_handle', color='#b0793f'); o = []
    W, H = 1.3, .8
    for i in range(7): o.append(box(pl[i % 3], W / 7 - .004, .022, H, -W / 2 + W / 14 + i * W / 7, .012, 0, bevel=.005, grain='z'))
    for z in (.03, H - .07): o.append(box(dk, W + .02, .026, .04, 0, -.008, z, bevel=.006, grain='x'))

    def peg(x, z): o.append(P.rod(dk, .009, .055, x, -.055, z, axis='y', seg=10))
    def hang(obj, x, z, rz=0.0, ry=0.0, sil=1.16):
        v = [q.co.copy() for q in obj.data.vertices]; lo = Vector((min(p.x for p in v), min(p.y for p in v), min(p.z for p in v))); hi = Vector((max(p.x for p in v), max(p.y for p in v), max(p.z for p in v)))
        obj.data.transform(Matrix.Translation(-(lo + hi) / 2)); obj.data.transform(Matrix.Rotation(ry, 4, 'Y') @ Matrix.Rotation(rz, 4, 'Z'))
        d = max(p.co.y for p in obj.data.vertices)
        sh = obj.copy(); sh.data = obj.data.copy(); bpy.context.collection.objects.link(sh)
        sh.data.transform(Matrix.Diagonal((sil, 0, sil, 1))); sh.data.materials.clear(); sh.data.materials.append(shade)
        for p in sh.data.polygons: p.material_index = 0
        move(sh, x + .006, -.0005, z - .006); move(obj, x, -d - .006, z); o.extend((sh, obj))
    saw = thin(ph_model('handsaw_wood'), 500, .03); saw.data.transform(Matrix.Rotation(math.pi / 2, 4, 'Z')); hang(saw, -.24, .6, ry=.06)
    hang(thin(ph_model('cross_pein_hammer'), 240, .03), -.52, .28)
    hang(thin(ph_model('wooden_hammer_01'), 240, .03), -.35, .28)
    hang(thin(ph_model('pipe_wrench'), 420, .05), -.17, .28)
    for x, z in ((-.44, .62), (-.52, .4), (-.35, .4), (-.17, .42)): peg(x, z)

    def flat(shape, x, z, m, t=.008, sil=1.18):
        cx = sum(p[0] for p in shape) / len(shape); cz = sum(p[1] for p in shape) / len(shape)
        o.append(extrude(shade, [((u - cx) * sil + cx, (v - cz) * sil + cz) for u, v in shape], .002, 'y', x + .006, -.001, z - .006))
        o.append(extrude(m, shape, t, 'y', x, -.012 - t / 2, z, bevel=.0015))
    flat([(0, 0), (.034, 0), (.034, .25), (.2, .25), (.2, .29), (0, .29)], .02, .14, steel)  # try square
    o.append(box(br, .04, .012, .1, .037, -.02, .14, bevel=.002))
    # chisels in a rack
    o.append(box(dk, .34, .035, .045, .44, -.02, .2, bevel=.005))
    for i in range(5):
        x = .31 + i * .065
        o.append(box(steel, .012 + i * .003, .006, .12, x, -.045, .14, bevel=.001)); o.append(P.lathe(br, [(.009, 0), (.011, .004), (.011, .022), (.009, .026)], 10, x, -.045, .255))
        o.append(P.lathe(ash, [(.008, 0), (.012, .02), (.016, .07), (.012, .095), (0, .1)], 10, x, -.045, .28))
    # brace
    o.append(tube(ir, [(.33, -.035, .72), (.33, -.035, .65), (.41, -.035, .63), (.41, -.035, .53), (.33, -.035, .51), (.33, -.035, .44)], .009, 8))
    o.append(P.lathe(dk, [(0, 0), (.038, .004), (.035, .02), (.012, .028), (0, .03)], 16, .33, -.035, .72)); o.append(P.lathe(dk, [(.009, 0), (.017, .02), (.017, .055), (.009, .075)], 12, .41, -.035, .542))
    o.append(P.lathe(br, [(.012, 0), (.014, .005), (.014, .03), (.01, .04)], 10, .33, -.035, .41)); o.append(tube(steel, [(.33, -.035, .41), (.33, -.035, .34)], .005, 5))
    peg(.36, .645)
    for k, r in enumerate((.09, .1, .082)):
        o.append(tube(cloth('canvas', '#b59f70', key='hemp'), [(.54 + r * math.sin(a) * .8, -.02 - .011 * k, .6 - r + r * math.cos(a) + .008 * k) for a in (2 * math.pi * i / 16 for i in range(16))], .008, 5, closed=True))
    peg(.54, .6)
    return o


ITEMS = {
    'anvil': dict(build=anvil, tris=4900, density=1.3, label='Anvil', spots=[dict(verb='use', at=[0, 0, .65], face=180)]),
    'forge': dict(build=forge, tris=8600, hero=True, density=1.0, label='Forge', spots=[dict(verb='use', at=[0, 0, .85], face=180)]),
    'workbench': dict(build=workbench, rays=True, tris=8000, hero=True, density=1.1, label='Workbench', spots=[dict(verb='use', at=[0, 0, .75], face=180), dict(verb='hide', at=[0, 0, 0], face=0)]),
    'grindstone': dict(build=grindstone, tris=1800, density=1.1, label='Grindstone', spots=[dict(verb='use', at=[0, 0, .8], face=180)], parts={'wheel': dict(item='grindstone_wheel', at=[0, G['z'], 0], turn=dict(axis='x', deg=180))}),
    'grindstone_wheel': dict(build=grindstone_wheel, tris=1200, density=1.1, label='Grinding wheel', partOf='grindstone', ground=False, centre=False),
    'tool_board': dict(build=tool_board, rays=True, tris=4900, density=1.3, label='Tool board', solid=False),
}
