"""Every garment: which pattern, how it is cut, how its cloth behaves, and its details (pockets, stitches, bands, buttons)."""
import numpy as np
BELT_Y = 1.068
PART = dict(cloth=0, trim=1, lining=2, metal=3)

def hem(piece_edges, depth=.022, thick=.0024, part=0, stitch=True, **k):
    """A turned hem: round the edge and up inside."""
    return dict(edges=piece_edges, profile=[(.0004, .0002), (-.0012, -.0006), (-.0012, -.0022), (.0006, -.003), (depth, -.0032)], part=part, shade=([0, .003, .006, .012, .05], [1, .8, .45, .25, .12]), **k)
def cuff(piece_edges, up=.055, thick=.003, part=0, drop=.0, **k):
    """A band sewn over the end of a sleeve or a leg: outside face, rounded edge, a little inside."""
    t = thick; return dict(edges=piece_edges, profile=[(.018, -.002), (-.004 - drop, -.0015), (-.0055 - drop, .0002), (-.0045 - drop, t), (.004, t + .0012), (up * .5, t + .0014), (up - .004, t + .0008), (up - .001, t * .4), (up + .001, -.0008)], part=part, shade=([0, .02, .024, .03, 1], [.3, .5, .9, 1, 1]), **k)
def roll(piece_edges, up=.05, **k):
    """A sleeve rolled up: three turns of cloth."""
    return dict(edges=piece_edges, profile=[(.02, -.002), (.0, -.001), (-.004, .003), (-.001, .0075), (.012, .0095), (.024, .0085), (.0275, .0062), (.031, .0082), (.041, .0088), (up - .003, .006), (up, .001), (up + .001, -.001)], part=0, crumple=.0022, wear=.6, shade=([0, .02, .026, .05, .056, .062, .07, 1], [.25, .4, .95, 1, .5, .55, 1, 1]), **k)

ARM_AVOID = {'body': {'Arm': .62, 'Hand': .1}, 'sleeve': {'Leg': .1, 'Hips': .1, 'Spine': .5}}
SHIRT_SEAM = {'arm': (.004,), 'armR': (.004,), 'side': (.004,), 'sideR': (.004,), 'sho': (.004,), 'shoR': (.004,)}
def shirt_hang(b, G): return np.zeros(G.n)
def leg_hang(b, G):
    y = b.S['stand'][:, 1]; return np.clip((.5 - y) / .4, 0, 1) ** 1.5 * .6
def pocket(x, y, w, h, point=.012): return [(x - w / 2, y), (x + w / 2, y), (x + w / 2, y - h + point), (x, y - h), (x - w / 2, y - h + point)]

def buttons(piece, x, ys, part=1, **k): return [dict(piece=piece, at=(x, y), part=part, **k) for y in ys]

WARDROBE = {
    'work_boots': dict(hard='boot', opts=dict(height=.165), hides=('Foot', 'Toe')),
    # the hero's: a worn cotton work shirt, sleeves rolled to the elbow, open at the neck, tucked in
    'work_shirt': dict(
        pattern='shirt', cut=dict(slen=.375, cuff=.165, open=.115, hem=-.66), h=.021, bend=1.4, mass=.19, keys=['elbow', 'arm_fwd', 'arm_back', 'arm_out', 'hip'], sim=dict(kb=3e-3, mu=.45), belt=dict(blouse=.03, off=.005),
        stiff_parts={'collar': .15}, avoid=ARM_AVOID, part={'collar': 2}, parts=['cloth', 'button', 'collar'], crumple=.0008, pucker=.0005, topstitch=SHIRT_SEAM | {('collar', 'top'): (.005,), ('collar', 'eL'): (.005,), ('collar', 'eR'): (.005,)}, noseam={'frontL': ('cf',), 'frontR': ('cf',)},
        details=[dict(piece='frontL', at=[(-.016, -.05), (.0165, -.05), (.0165, -.7), (-.016, -.7)], stitch=(.0045,), **{'raise': .0014}), dict(piece='frontR', at=[(-.0165, -.05), (.016, -.05), (.016, -.7), (-.0165, -.7)], stitch=(.0045,), **{'raise': .0014}),
                 dict(piece='frontL', at=pocket(.125, -.215, .105, .125), stitch=(.0035, .0085)), dict(piece='frontR', at=pocket(-.125, -.215, .105, .125), stitch=(.0035, .0085))],
        trims=buttons('frontL', .001, (-.215, -.305, -.395, -.485)), bands=[roll([('sleeveL', 'hem', 0)]), roll([('sleeveR', 'hem', 0)])], cut_y=BELT_Y - .035, hang=shirt_hang),
    # his canvas trousers: straight, high in the waist, a break over the boot
    'work_trousers': dict(over=['work_boots'],
        pattern='trousers', cut=dict(len=-1.0, hf=.225, hb=.25, kf=.232, kb=.258), h=.026, bend=2.2, mass=.32, thick=.0065, keys=['knee', 'hip'], sim=dict(kb=3e-3, mu=.35), waist=.012, avoid={'front': {'Arm': .1, 'Hand': .1}, 'back': {'Arm': .1, 'Hand': .1}}, part={}, parts=['cloth', 'button'], crumple=.0008, pucker=.0004,
        topstitch={'outU': (.0035,), 'outL': (.0035,), 'in': (.0035,), 'cro': (.0035,), 'cf': (.0035,), 'hem': (.022,)}, bands=[hem([('tfL', 'hem', 0), ('tbL', 'hem', 1)]), hem([('tfR', 'hem', 0), ('tbR', 'hem', 1)])], hang=leg_hang,
        details=[dict(piece='tbL', at=pocket(.155, -.085, .125, .14), stitch=(.0035, .0085)), dict(piece='tbR', at=pocket(-.155, -.085, .125, .14), stitch=(.0035, .0085)), dict(piece='tfL', at=[(.150, .02), (.158, .02), (.232, -.155), (.224, -.158)], stitch=(), **{'raise': .0018}), dict(piece='tfR', at=[(-.150, .02), (-.158, .02), (-.232, -.155), (-.224, -.158)], stitch=(), **{'raise': .0018})],
        worn={'front': [(.12, -.55, .07, .5), (-.12, -.55, .07, .5)], 'back': [(.13, -.24, .09, .4), (-.13, -.24, .09, .4)]}),
    'work_belt': dict(hard='belt', on=['work_trousers', 'work_shirt'], size=256, cover=False),
}
for s in WARDROBE.values():
    if 'cut_y' in s: y = s.pop('cut_y'); s['cut_low'] = y
