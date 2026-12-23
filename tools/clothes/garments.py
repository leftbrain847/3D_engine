"""The patterns themselves, cut for the engine's base body (metres; v = 0 at the neck point of the shoulder, or the waist)."""
import numpy as np
VERSION = 2  # raise to throw away cached drapes when a pattern's placing changes
from pattern import Piece, bez, line, length

def arc(P, cx, cz, rx, rz, y, side=1, front=1):
    """Round an ellipse: u runs from the middle (front or back) out to the side."""
    r = (rx + rz) / 2; th = P[:, 0] / r; return np.c_[cx + rx * np.sin(th), y, cz + front * rz * np.cos(th)]

def shirt(rig, o={}):
    """A work shirt: two fronts, a back, sleeves on a real cap, a collar with stand and leaf."""
    o = dict(chest=0.275, hem=-0.64, hemw=0.265, sh=0.222, drop=0.05, cap=0.125, bic=0.205, slen=0.60, cuff=0.135, open=0.10, collar=True, neck=0.076, neckd=0.085, scye=-0.235, **{}) | o
    y0 = 1.625; A = rig.J; z0 = 0.02; rx, rz = 0.215, 0.165
    fr = Piece('frontL', [
        ('cfo', line((0, -o['neckd']), (0, -o['neckd'] - o['open']))), ('cf', line((0, -o['neckd'] - o['open']), (0, o['hem']))), ('hem', line((0, o['hem']), (o['hemw'], o['hem']))),
        ('side', line((o['hemw'], o['hem']), (o['chest'], o['scye']))),
        ('arm', bez((o['chest'], o['scye']), (o['chest'] - .06, o['scye'] - .002), (o['sh'] - .035, o['scye'] + .08), (o['sh'], -o['drop']))),
        ('sho', line((o['sh'], -o['drop']), (o['neck'], 0))), ('neck', bez((o['neck'], 0), (o['neck'] - .004, -.045), (.045, -o['neckd']), (0, -o['neckd'])))],
        lambda P: arc(P, 0, z0, rx, rz, y0 + P[:, 1], front=1), part='body')
    fr2 = fr.mirror('frontR', lambda P: arc(P, 0, z0, rx, rz, y0 + P[:, 1], front=1))
    half = [('side', line((o['hemw'], o['hem']), (o['chest'], o['scye']))), ('arm', bez((o['chest'], o['scye']), (o['chest'] - .045, o['scye'] - .002), (o['sh'] - .02, o['scye'] + .08), (o['sh'], -o['drop'] + .004))),
            ('sho', line((o['sh'], -o['drop'] + .004), (o['neck'], 0)))]
    neck = bez((o['neck'], 0), (o['neck'] - .012, -.02), (.035, -.024), (0, -.024)); m = lambda e: (e * [-1, 1])[::-1]
    back = Piece('back', [('hem', line((-o['hemw'], o['hem']), (o['hemw'], o['hem'])))] + half + [('neckL', neck), ('neckR', m(neck))] + [(n + 'R', m(e)) for n, e in half[::-1]],
        lambda P: arc(P, 0, z0 - .01, rx, rz, y0 + P[:, 1], front=-1), part='body')
    pieces = [fr, fr2, back]; seams = [(('frontL', 'cf'), ('frontR', 'cf')), (('frontL', 'side'), ('back', 'side')), (('frontR', 'side'), ('back', 'sideR')), (('frontL', 'sho'), ('back', 'sho')), (('frontR', 'sho'), ('back', 'shoR'))]
    # sleeves: cylinders along the arm (the arm starts raised: see POSES sew); u = 0 on the arm's top, front of the cap at +u for the left arm
    fa, ba = length(fr.edges[[n for n, _ in fr.edges].index('arm')][1]), length(half[1][1]); w, c, L, k = o['bic'], o['cap'], o['slen'], o['cuff']
    capf = bez((w, -c), (w * .62, -c), (w * .5, 0), (0, 0)); capb = bez((0, 0), (-w * .55, 0), (-w * .62, -c), (-w, -c))
    sf = [('hem', line((-k, -L), (k, -L))), ('inF', line((k, -L), (w, -c))), ('capF', capf), ('capB', capb), ('inB', line((-w, -c), (-k, -L)))]
    def on_arm(s, flip):
        S, E, H = (rig.JS[s + b] for b in ('Arm', 'ForeArm', 'Hand')); d1, d2 = E - S, H - E; l1, l2 = np.linalg.norm(d1), np.linalg.norm(d2); d1, d2 = d1 / l1, d2 / l2
        def f(P):
            t = -P[:, 1] - .015; a = np.where((t < l1)[:, None], S + d1 * t[:, None], E + d2 * (t - l1)[:, None]); d = np.where((t < l1)[:, None], d1, d2)
            up = np.array([0, 1., 0]) - d * d[:, 1:2]; up /= np.linalg.norm(up, axis=1)[:, None]; fw = np.cross(up, d) ; fw *= np.sign(fw[:, 2:3] + 1e-9); r = np.maximum(.07, (w + (k - w) * np.clip((t - c) / (L - c), 0, 1)) / np.pi); th = P[:, 0] * flip / r
            return a + r[:, None] * (np.cos(th)[:, None] * up + np.sin(th)[:, None] * fw)
        return f
    sl = Piece('sleeveL', sf, on_arm('Left', 1), part='sleeve'); sr = sl.mirror('sleeveR', on_arm('Right', -1)); pieces += [sl, sr]
    seams += [(('frontL', 'arm'), ('sleeveL', 'capF')), (('back', 'arm'), ('sleeveL', 'capB')), (('sleeveL', 'inF'), ('sleeveL', 'inB')), (('frontR', 'arm'), ('sleeveR', 'capF')), (('back', 'armR'), ('sleeveR', 'capB')), (('sleeveR', 'inF'), ('sleeveR', 'inB'))]
    if o['collar']:
        # the collar, one piece: sewn on along its bottom, stand up to the fold, leaf down outside it. In four runs, one per neck edge
        nf, nb = length(fr.edges[-1][1]) if fr.edges[-1][0] == 'neck' else length(dict(fr.edges)['neck']), length(neck); st, lf = .03, .062; W = nf + nb
        lo = [('cR', line((-W, 0), (-nb, 0))), ('bR', line((-nb, 0), (0, 0))), ('bL', line((0, 0), (nb, 0))), ('cL', line((nb, 0), (W, 0)))]
        co = Piece('collar', lo + [('eL', line((W, 0), (W - .004, st), (W + .016, st + lf))), ('top', line((W + .016, st + lf), (-W - .016, st + lf))), ('eR', line((-W - .016, st + lf), (-W + .004, st), (-W, 0)))],
            lambda P: (lambda th, h: np.c_[(.083 + .02 * (P[:, 1] > st)) * np.sin(th), y0 - .012 + h - .035 * np.maximum(0, np.cos(th)) ** 2 * 1.6 + .01, .018 + (.083 + .02 * (P[:, 1] > st)) * -np.cos(th)])(P[:, 0] / W * 2.75, np.where(P[:, 1] < st, P[:, 1], 2 * st - P[:, 1])), layer=1, part='collar', fold=st, fine=.45)
        pieces.append(co); seams += [(('frontL', 'neck'), ('collar', 'cL')), (('back', 'neckL'), ('collar', 'bL')), (('back', 'neckR'), ('collar', 'bR')), (('frontR', 'neck'), ('collar', 'cR'))]
    return pieces, seams

def trousers(rig, o={}):
    """Two fronts and two backs, cut with a rise and a crotch curve; v = 0 at the waist."""
    o = dict(waist=1.085, w=.212, hip=.272, rise=-.265, knee=-.56, len=-1.0, kf=.225, kb=.25, hf=.21, hb=.235, yb=.02) | o
    y0 = o['waist']; R = o['rise']; K, H = o['knee'], o['len']; out_f, in_f = .235 + (o['kf'] - .225) / 2, .01 - (o['kf'] - .225) / 2; hof, hif = .1225 + o['hf'] / 2, .1225 - o['hf'] / 2
    F = [('waist', line((0, 0), (o['w'], 0))), ('outU', bez((o['w'], 0), (o['w'] + .035, -.08), (o['hip'], -.13), (o['hip'], -.2))), ('outL', np.vstack([bez((o['hip'], -.2), (o['hip'], -.32), (out_f + .008, -.45), (out_f, K))[:-1], line((out_f, K), (hof, H))])),
         ('hem', line((hof, H), (hif, H))), ('in', np.vstack([line((hif, H), (in_f, K))[:-1], bez((in_f, K), (in_f - .012, -.42), (-.03, R - .06), (-.05, R))])), ('cro', bez((-.05, R), (-.02, R + .004), (0, R + .03), (0, R + .085))), ('cf', line((0, R + .085), (0, 0)))]
    obk, ibk = .12 + o['kb'] / 2, .12 - o['kb'] / 2; ohb, ihb = .12 + o['hb'] / 2, .12 - o['hb'] / 2; w = o['w'] + .012
    B = [('waist', line((.032, o['yb']), (.032 + w, 0))), ('outU', bez((.032 + w, 0), (.032 + w + .02, -.08), (o['hip'] + .008, -.13), (o['hip'] + .008, -.2))), ('outL', np.vstack([bez((o['hip'] + .008, -.2), (o['hip'] + .008, -.32), (obk + .008, -.45), (obk, K))[:-1], line((obk, K), (ohb, H))])),
         ('hem', line((ohb, H), (ihb, H))), ('in', np.vstack([line((ihb, H), (ibk, K))[:-1], bez((ibk, K), (ibk - .012, -.42), (-.075, R - .06), (-.112, R - .008))])), ('cro', bez((-.112, R - .008), (-.05, R - .006), (-.004, R + .02), (.004, R + .1))), ('cf', line((.004, R + .1), (.032, o['yb'])))]
    def place(s, front):
        hipj, knj, ank = (rig.JS[s + b] for b in ('UpLeg', 'Leg', 'Foot')); sg = 1 if s == 'Left' else -1
        def f(P):
            u = P[:, 0] * sg; y = P[:, 1]; yy = y0 + y; t = np.clip((hipj[1] - yy) / (hipj[1] - ank[1]), 0, 1); cx = abs(hipj[0]) + (abs(ank[0]) - abs(hipj[0])) * t; c = .125; r = .115; a = np.maximum(0, u - c)
            x = np.where(u < c, cx + (u - c), cx + r * np.sin(np.minimum(a / r, 1.7))); dz = np.where(u < c, 0, r * (1 - np.cos(np.minimum(a / r, 1.7)))); z = (.165 - dz) if front else (-.15 + dz)
            return np.c_[x * sg, yy, z + (0.0)]
        return f
    fl = Piece('tfL', F, place('Left', True), part='front', y0=y0); bl = Piece('tbL', B, place('Left', False), part='back'); fr = fl.mirror('tfR', place('Right', True)); br = bl.mirror('tbR', place('Right', False))
    s = []
    for x in 'LR': s += [((f'tf{x}', e), (f'tb{x}', e)) for e in ('outU', 'outL', 'in')]
    # mirrored pieces run the other way round, so both sides of the middle seams run head to tail
    s += [((f't{k}L', e), (f't{k}R', e)) for k in 'fb' for e in ('cf', 'cro')]
    return [fl, fr, bl, br], s
