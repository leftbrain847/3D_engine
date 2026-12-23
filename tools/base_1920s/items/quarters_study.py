"""The study end of the officer's quarters, on its own sheet to stay inside the byte budget: the pedestal desk and its
swivel chair, the leather chesterfield, and Poly Haven's carved chest of
drawers and armchair (re-covered in striped silk)."""
from parts import *
from bake import ph_model
from items.quarters import writing_desk, leather_chair, buttoned, stud, mahog


def recover(o, color, stripe, lo=.09, hi=.2, gain=2.0, every=.075):
    """Re-cover a scanned chair's pale upholstery in a Regency stripe: where its colour map is bright, the weave is dyed
    `color` with broad and hairline `stripe` bands running up it; the carved wood stays."""
    for m in {s.material for s in o.material_slots if s.material}:
        N, L = m.node_tree.nodes, m.node_tree.links; b = next(n for n in N if n.type == 'BSDF_PRINCIPLED'); was = b.inputs['Base Color'].links[0].from_socket

        def math_(op, a, c):
            n = N.new('ShaderNodeMath'); n.operation = op
            for i, v in enumerate((a, c)):
                if hasattr(v, 'links'): L.new(v, n.inputs[i])
                else: n.inputs[i].default_value = v
            return n.outputs[0]

        def mix(f, a, c, mode='MIX'):
            n = N.new('ShaderNodeMix'); n.data_type = 'RGBA'; n.blend_type = mode
            for i, v in ((0, f), (6, a), (7, c)):
                if hasattr(v, 'links'): L.new(v, n.inputs[i])
                else: n.inputs[i].default_value = v
            return n.outputs[2]
        bw = N.new('ShaderNodeRGBToBW'); L.new(was, bw.inputs[0])
        f = N.new('ShaderNodeMapRange'); f.inputs[1].default_value = lo; f.inputs[2].default_value = hi; L.new(bw.outputs[0], f.inputs[0])
        t = N.new('ShaderNodeTexCoord'); x = N.new('ShaderNodeSeparateXYZ'); L.new(t.outputs['Object'], x.inputs[0])
        u = math_('PINGPONG', math_('ADD', x.outputs[0], math_('MULTIPLY', x.outputs[1], .9)), every / 2)
        u = math_('DIVIDE', u, every / 2)
        broad = math_('LESS_THAN', u, .34); hair = math_('LESS_THAN', math_('ABSOLUTE', math_('SUBTRACT', u, .62), 0), .07)
        band = math_('MAXIMUM', broad, hair)

        def dye(h):
            c = srgb(h); return mix(1, was, (c[0] * gain, c[1] * gain, c[2] * gain, 1), 'MULTIPLY')
        L.new(mix(f.outputs[0], was, mix(band, dye(color), dye(stripe))), b.inputs['Base Color'])
    return o


def quarters_armchair():
    """Poly Haven's carved armchair, re-covered in striped silk (its own seams keep the piping)."""
    return recover(ph_model('ArmChair_01'), '#2f4c38', '#a8874a')


def sofa():
    """A deep-buttoned leather chesterfield: rolled arms level with the back, three seat cushions, nails, turned feet."""
    lea = leather('#6c3014', key='sofa_leather', rough=.38, wear=.25, wear_color='#86522e'); dim = leather('#2e1206', key='sofa_button', rough=.3)
    m = mahog(); br = metal('brass', spots=.12, wear=.35); o = []; W, D = 1.92, .88; R = .12; AH = .66
    for sx in (-1, 1):
        for sy in (-1, 1):
            o.append(lathe(m, [(0, 0), (.028, 0), (.038, .012), (.026, .028), (.05, .05), (.056, .075), (.04, .095), (.048, .11)], 16, sx * (W / 2 - .09), sy * (D / 2 - .09), 0))
    o.append(box(lea, W - .02, D - .02, .19, 0, 0, .1, bevel=.035, seg=3))
    for i in range(33): x = -W / 2 + .05 + i * (W - .1) / 32; o.append(stud(br, x, -D / 2 + .008, .135, .0095))
    cw = (W - .46) / 3
    for i in range(3):
        o.append(cushion(lea, cw - .006, .6, .17, (i - 1) * cw, -.11, .285, puff=.42, n=9, square=8))
        o.append(tube(lea, [((i - 1) * cw + sx * (cw / 2 - .018), -.11 + sy * .278, .37) for sx, sy in ((-1, -1), (1, -1), (1, 1), (-1, 1))], .007, 6, closed=True))
    # the back: buttoned inner face, then the roll over its top
    iw = W - .4

    def back(u, v):
        x = (u - .5) * iw; z = .33 + v * (AH - .03 - .33)
        return (x, .2 + (z - .33) * .28, z), (0, -.96, .28)
    buttoned(o, lea, back, iw, .34, 66, 18, 3, 9, depth=.072, br=.022, button=dim)
    o.append(box(lea, W - .12, .13, AH - .27, 0, D / 2 - .085, .27, bevel=.03, seg=3))
    o.append(move(lathe(lea, [(0, 0), (R * .6, .004), (R, .02), (R, W - .06), (R * .6, W - .044), (0, W - .04)], 24, axis='x'), -(W - .04) / 2, D / 2 - .12, AH))
    # the arms: a slab, buttoned inside, with a scrolled roll
    for s in (-1, 1):
        o.append(box(lea, .14, D - .1, AH - .28, s * (W / 2 - .1), -.03, .28, bevel=.035, seg=3))
        x = s * (W / 2 - .11)

        def inner(u, v, s=s):
            y = -D / 2 + .1 + u * (D - .34) if s < 0 else -D / 2 + .1 + (1 - u) * (D - .34)
            return (s * (W / 2 - .17 - .012 * v), y, .33 + v * (AH - .06 - .33)), (-s, 0, 0)
        buttoned(o, lea, inner, D - .34, .3, 20, 14, 3, 3, depth=.045, br=.02, button=dim)
        o.append(move(lathe(lea, [(0, 0), (R * .6, .004), (R * 1.02, .025), (R * 1.02, D - .06), (R * .6, D - .042), (0, D - .038)], 24, axis='y'), x + s * .01, -D / 2 + .012, AH))
        o.append(move(lathe(lea, [(R * .8, 0), (R * .74, .016), (R * .45, .03), (R * .2, .034), (0, .035)], 24), x + s * .01, -D / 2 + .028, AH, rx=math.pi / 2))
        o.append(move(lathe(dim, [(.024, 0), (.018, .012), (0, .016)], 14), x + s * .01, -D / 2 - .005, AH, rx=math.pi / 2))
        for k in range(20): a = k * math.pi / 10; o.append(stud(br, x + s * .01 + .1 * math.cos(a), -D / 2 + .004, AH + .1 * math.sin(a), .0095))
        o.append(box(lea, .135, .05, AH - .2, x + s * .01, -D / 2 + .038, .14, bevel=.022, seg=3))
        for k in range(10): z = .17 + k * .042; o.append(stud(br, x - s * .045, -D / 2 + .012, z, .0095)); o.append(stud(br, x + s * .06, -D / 2 + .012, z, .0095))
    return o


def commode(): return ph_model('GothicCommode_01')


ITEMS = {
    'writing_desk': dict(build=writing_desk, label='Pedestal writing desk', hero=True, tris=6800, density=1.2,
                         spots=[dict(verb='write', at=[0, .5, .55], face=180), dict(verb='sit', at=[0, .5, .6], face=180)]),
    'leather_chair': dict(build=leather_chair, label='Leather wing chair', tris=4900, density=1.3, spots=[dict(verb='sit', at=[0, .57, .08], face=0)]),
    'commode': dict(build=commode, label='Carved chest of drawers', tris=4000, density=1.0),
    'sofa': dict(build=sofa, label='Buttoned leather sofa', tris=4900, density=1.4, spots=[dict(verb='sit', at=[-.45, .45, .08], face=0), dict(verb='sit', at=[.45, .45, .08], face=0), dict(verb='lie', at=[0, .45, .08], face=90)]),
    'quarters_armchair': dict(build=quarters_armchair, label='Carved armchair', tris=4900, density=1.1, spots=[dict(verb='sit', at=[0, .47, .06], face=0)]),
}
