#!/usr/bin/env python3
"""Cut, sew, drape and bake the clothes: python3 build.py <garment ...> [--h 0.006] [--redrape] [--out dir] (README.md).
Reads body.json (dump_body.mjs). Writes <garment>.bin (meshes), <garment>_a.webp (hanging folds + shade), <garment>_b.webp
(joint folds + wear) and the garment's entry in clothes.json. Draped states are cached in .drape_cache/ (hours of work reused)."""
import sys, os, json, time, argparse, hashlib, numpy as np
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from rig import Rig, POSES, rotations, blend, outward
from pattern import Sewn, Sim, nearest, rays
import garments as GM, hard as HD
from bake import Baker, KEYS, SLOTS
from wardrobe import WARDROBE, BELT_Y
from scipy.spatial import cKDTree
HERE = os.path.dirname(os.path.abspath(__file__)); SIM = 7  # raise when the way things are draped changes: cached drapes are thrown away
LODS = [('body', 1.), ('body_lod1', 2.1), ('body_lod2', 4.2)]

def groups(rig, W):
    g = np.zeros((len(W), 5)); 
    for i, b in enumerate(rig.bones):
        k = 1 if 'Left' in b or b == 'LThumb' else 2 if 'Right' in b or b == 'RThumb' else 0; arm = any(q in b for q in ('Arm', 'Hand', 'Thumb', 'Finger')); leg = any(q in b for q in ('UpLeg', 'Leg', 'Foot', 'Toe')); g[:, (k if arm else k + 2 if leg else 0)] += W[:, i]
    return g.argmax(1)

class Shop:
    def __init__(self, path, h):
        self.r = Rig(path); self.B = self.r.meshes['body']; self.h = h; self.M = {k: self.r.mats(rotations(self.r.J, p)) for k, p in POSES.items()}
        m = self.M['sew']; self.r.JS = {b: (m[self.r.index[b]] @ np.append(self.r.J[b], 1))[:3] for b in self.r.bones}
    def body(self, p, lev='body'): B = self.r.meshes[lev]; return self.r.skin(B['P'], B['W'], self.r.mats(rotations(self.r.J, p)) if isinstance(p, dict) else self.M[p]).astype(np.float32)
    def drape(self, name, redo=False):
        S = WARDROBE[name]; r, T = self.r, self.B['T']; pc, sm = getattr(GM, S['pattern'])(r, S.get('cut', {})); out = outward(r.JS); G = Sewn(pc, sm, self.h, out); ph = {k: S.get('sim', {}).get(k) for k in S.get('sim', {})}
        key = hashlib.sha1(repr((S.get('drape_as', name), self.h, [(p.name, p.poly.round(6).tobytes(), p.layer) for p in pc], sm, sorted(ph.items(), key=str), {k: getattr(S.get(k), '__name__', S.get(k)) for k in ('belt', 'waist', 'thick', 'rest', 'keys', 'over', 'bend', 'mass', 'stiff_parts', 'tie')}, [os.path.getsize(f'{HERE}/.drape_cache/worn_{q}.npz') for q in S.get('over', [])], POSES, GM.VERSION, SIM) + (('armless',) if S.get('armless') else ()) + ((S['robe'],) if 'robe' in S else ()) + ((S['tie_up'],) if 'tie_up' in S else ())).encode()).hexdigest()[:12]
        os.makedirs(HERE + '/.drape_cache', exist_ok=True); f = f"{HERE}/.drape_cache/{S.get('drape_as', name)}_{key}.npz"
        if os.path.exists(f) and not redo: z = np.load(f); return pc, G, out, {k: z[k] for k in z.files}
        t0 = time.time(); CB, CT, T = self.collide(S.get('over', []), S.get('armless')); b0 = CB(POSES['sew']); fold = {i: p.kw['fold'] for i, p in enumerate(pc) if p.kw.get('fold')}; sk = S.get('stiff_parts', {})
        def bk(uv, a, b):
            k = np.full(len(uv), S.get('bend', 1.))
            for i, p in enumerate(pc):
                q = (a == i) & (b == i); 
                if p.part in sk: k[q] = sk[p.part]
                if i in fold: k[q & (abs(uv[:, 1] - fold[i]) < self.h * .8)] = 60
            return k
        th = S['thick'](G) if callable(S.get('thick')) else np.full(G.n, S.get('thick', .004)); s = Sim(G, mass=S.get('mass', .2), thick=th, bendk=bk, rest=S['rest'](G) if 'rest' in S else None); kw = {k: v for k, v in S.get('sim', {}).items()}
        [s.run([b0], T, n, **(kw | dict(g=0, mu=0, damp=3, pull=v))) for n, v in ((24, 2.5), (20, 2.5), (18, 1.2))]; gap = s.gap(); s.weld(); s.run([b0], T, 12, **(kw | dict(g=0, damp=6)))
        path = [CB(blend(POSES['sew'], POSES['stand'], k / 12)) for k in range(13)]
        tor = np.where(groups(r, self.B['W'])[T].max(1) == 0)[0]
        def ring(pts, y, V, off, comp, x=None):  # hold points to the skin level with height y (m), straight in from where they are
            q = (s.x if x is None else x)[pts].copy(); q[:, 1] = y; t, b, d = nearest(q, V, T[tor], .4); return pts, tor[t], b, np.full(len(pts), off), np.full(len(pts), comp)
        join = lambda a, b: [np.concatenate(q) for q in zip(a, b)]
        if 'waist' in S: # trousers: the waistband rides the body at its own height, a little higher behind
            wa = np.unique(np.concatenate([G.edge[(p.name, n)] for p in pc for n, _ in p.edges if n in ('waist', 'waistL', 'waistR')])); y = pc[0].kw.get('y0', 1.085) + G.uv[wa][:, 1]
            up = np.where((G.uv[:, 1] > -.022) & np.isin(G.pid, np.unique(G.pid[wa])))[0]; waisted = ring(up, pc[0].kw.get('y0', 1.085) + G.uv[up][:, 1], b0, S['waist'], 1e-7); s.pin(*waisted); s.run([b0], T, 25, **(kw | dict(g=0, damp=6)))
        if 'neckhold' in S: # a cape hangs from its neck: held to what lies there
            q = np.unique(np.concatenate([G.edge[(p.name, 'neck')] for p in pc])); V0 = b0; t, b, d = nearest(s.x[q], V0, CT, .3); s.pin(q, t, b, np.full(len(q), S['neckhold']), np.full(len(q), 1e-6))
        if 'tie' in S: # an end that stays put: under a boot, a puttee or a glove
            q = np.unique(np.concatenate([G.edge[(p.name, e)] for p in pc for e, _ in p.edges if e in S['tie']])); x = s.x[q].copy(); x[:, 1] = G.x0[q, 1] + S.get('tie_up', 0); t, b, d = nearest(x, b0, T, .3); P_ = (q, t, b, np.full(len(q), S.get('tie_off', .005)), np.full(len(q), 1e-6)); held = P_; s.pin(*(join(waisted, P_) if 'waist' in S else P_)); s.run([b0], T, 20, **(kw | dict(g=0, damp=6)))
        if S.get('over'): s.run([CB(POSES['sew'], grow=g) for g in np.linspace(.1, 1, 10)], CT, 45, **(kw | dict(g=0, damp=4))) # what is worn under it swells out from the bone, so the cloth ends up outside
        s.run([b0], CT, 15, **kw); s.run(path, CT, 60, **kw)
        if 'belt' in S: # drawn in at the waist, with a little blouse over the belt, and flat under the trousers below it
            V = path[-1]; bt = S['belt']; tors = np.array([p.part in bt.get('parts', ('body',)) for p in pc])[G.pid]; bl = bt.get('blouse', .02); x = s.x.copy(); q = np.where(tors & (abs(x[:, 1] - (BELT_Y - bl)) < bt.get('w', .012)))[0]
            P_ = ring(q, BELT_Y, V, bt.get('off', .006), 1e-6, x)
            if bt.get('tuck', True): lo = np.where(tors & (x[:, 1] < BELT_Y - bl - bt.get('w', .012)))[0]; P_ = join(P_, ring(lo, x[lo, 1] + bl, V, bt.get('off', .006) - .003, 1e-6, x))
            s.pin(*P_); s.run([V], CT, 50, **kw)
        s.run([path[-1]], CT, 70, **(kw | dict(damp=4))); st = {'stand': s.x.copy()}; keep = (s.cx.copy(), s.cv.copy() * 0); print(f'{name}: {G.n} points, seams within {gap * 1000:.0f} mm before closing, standing after {time.time() - t0:.0f} s', flush=True)
        for k in S['keys']:
            s.cx[:], s.cv[:] = keep; mid = [CB(blend(POSES['stand'], POSES[k], a / 14), k, a / 14) for a in range(15)]; s.run(mid, CT, 50, **kw); s.run([mid[-1]], CT, 45, **(kw | dict(damp=4))); st[k] = s.x.copy()
        print(f'  posed after {time.time() - t0:.0f} s', flush=True); np.savez_compressed(f, **st); return pc, G, out, st
    def build(self, name, out_dir, redo=False, size=1024):
        S = WARDROBE[name]
        pc, G, out, st = self.drape(name, redo); t0 = time.time(); bk = Baker(self.r, self.B, G, st, self.M, S, size); bk.out = out; bk.layout()
        bk.hang = S['hang'](bk, G) if S.get('hang') else np.zeros(G.n); lods = []; 
        for k, (lev, q) in enumerate(LODS): lods.append(bk.mesh(S['h'] * q, k))
        self.keep(name, lods[0]); A, B, ao, wear = bk.maps(lods[0], size); self.write(name, S, lods, A, B, ao, wear, bk, out_dir); print(f'  baked in {time.time() - t0:.0f} s:', [len(l["tri"]) for l in lods], 'triangles; atlas', round(bk.side, 2), 'm'); return bk, lods
    def gear(self, out_dir, size=1024, pieces=None):
        """Every hard piece (boots, belts, caps), all drawing from one sheet of maps, so an outfit can wear several for the cost of one."""
        t0 = time.time(); H = {}
        for n, S in WARDROBE.items():
            if 'hard' not in S or (pieces and n not in pieces): continue
            u = {}
            if S.get('on'):
                miss = [q for q in S['on'] if not os.path.exists(f'{HERE}/.drape_cache/worn_{q}.npz')]
                if miss: print(f'{n}: skipped, {miss} not built'); continue
                W = [self.worn(q) for q in S['on']]; u['under'] = dict(P=[self.r.skin(w['P'], w['W'], self.M['stand']) for w in W], W=[w['W'] for w in W], T=[w['tri'] for w in W], D=[w['D'] for w in W], part=[w['part'] for w in W], M=self.M, B=self.B, body=self.body('stand'))
            H[n] = getattr(HD, S['hard'])(self.r, **u, **S.get('opts', {}))
        at, side = HD.sheet(list(H.values())); maps = HD.sheet_maps(list(H.values()), size)
        for n, h in H.items(): lods = [h.mesh(k) for k in range(3)]; self.write(n, WARDROBE[n] | {'parts': h.parts, 'sheet': 'gear'}, lods, None, None, None, None, h, out_dir); self.keep(n, lods[0]); print(f'{n}:', [len(l['tri']) for l in lods], 'triangles', flush=True)
        j = f'{out_dir}/clothes.json'; doc = json.load(open(j)) # a piece not on this sheet any more would draw from the wrong place: it goes
        for n in [n for n, g in doc['garments'].items() if g.get('sheet') == 'gear' and n not in H]:
            del doc['garments'][n]; [os.remove(f'{out_dir}/{n}{e}') for e in ('.bin', '_near.bin') if os.path.exists(f'{out_dir}/{n}{e}')]
        open(j, 'w').write(json.dumps(doc, separators=(',', ':')) + '\n')
        self.pictures('gear', *maps, out_dir); print(f'gear: {len(H)} pieces in {time.time() - t0:.0f} s; sheet {side:.2f} m', flush=True)
    def pictures(self, name, A, B, ao, wear, out):
        from PIL import Image; import cv2; os.makedirs(out, exist_ok=True); E = lambda N, c: np.clip(np.stack([N[..., 0] * .5 + .5, N[..., 1] * .5 + .5, c], -1) * 255 + .5, 0, 255).astype(np.uint8)
        def pic(im, f, size, q): im = im if im.shape[0] == size else cv2.resize(im, (size, size), interpolation=cv2.INTER_AREA); Image.fromarray(im).save(f'{out}/{name}{f}.webp', quality=q, method=6, use_sharp_yuv=True)
        big = A.shape[0]; pic(E(A, ao), '_a', big, 90); pic(E(B, wear), '_b', big // 2, 88); pic(E(A, ao), '_a_far', 256, 84); pic(E(B, wear), '_b_far', 128, 84)
    def keep(self, name, m): np.savez_compressed(f'{HERE}/.drape_cache/worn_{name}.npz', **{k: m[k] for k in ('P', 'W', 'D', 'tri', 'part')})
    def worn(self, name):
        f = f'{HERE}/.drape_cache/worn_{name}.npz'
        if not os.path.exists(f): raise SystemExit(f'build {name} first: it is worn under this')
        z = np.load(f); return {k: z[k] for k in z.files}
    def collide(self, over, armless=False):
        """What the cloth falls on: the body, and the garments under it, at any pose -> posed(angles, key, t), triangles"""
        out_r = outward(self.r.J); W = [self.worn(n) for n in over]; T = [self.B['T'].copy()]; n = len(self.B['P'])
        for w in W: # only what faces out: the inside of a boot's top or a hem would pull the cloth in
            q = w['P'][w['tri']]; m = np.cross(q[:, 1] - q[:, 0], q[:, 2] - q[:, 0]); m /= np.linalg.norm(m, axis=1, keepdims=True) + 1e-20; o = out_r(q.mean(1)); o /= np.linalg.norm(o, axis=1, keepdims=True) + 1e-20; T.append(w['tri'][((m * o).sum(1) > .1) | (q[:, :, 1].max(1) < .05)] + n)
            if armless: T[-1] = T[-1][w['W'][:, [i for i, b in enumerate(self.r.bones) if any(k in b for k in ('Arm', 'Hand'))]].sum(1)[T[-1] - n].max(1) < .75] # the sleeves hang beside it and must not pinch it
            n += len(w['P'])
        shod = [i for i, b in enumerate(self.r.bones) if 'Foot' in b or 'Toe' in b]
        if any(w['W'][:, shod].sum(1).max() > .9 for w in W): T[0] = T[0][~(self.B['W'][:, shod].sum(1) > .3)[T[0]].any(1)] # the boot stands for the foot in it
        def f(p, key=None, t=0, grow=1):
            M = self.r.mats(rotations(self.r.J, p)); out = [self.r.skin(self.B['P'], self.B['W'], M)]
            for w in W: d = 0 if key not in KEYS else (w['D'][:, 2 * KEYS.index(key)] + w['D'][:, 2 * KEYS.index(key) + 1]) * t; q = w['P'] + d; q = q - out_r(q) * (1 - grow); out.append(self.r.skin(q, w['W'], M))
            return np.vstack(out).astype(np.float32)
        return f, np.vstack(T).astype(np.int32), T[0]
    def write(self, name, S, lods, A, B, ao, wear, bk, out):
        os.makedirs(out, exist_ok=True)
        if A is not None: self.pictures(name, A, B, ao, wear, out)
        blob = b''; head = {'side': round(bk.side, 4), 'lods': []}; st = self.r.skin
        def put(a, L, k): nonlocal blob; blob += b'\0' * (-len(blob) % 4); L[k] = len(blob); blob += np.ascontiguousarray(a).tobytes()
        for k, m in enumerate(lods): # the near level is a file of its own (loaded when someone comes close); the middle and far levels share one
            if k == 1: open(f'{out}/{name}_near.bin', 'wb').write(blob); blob = b''
            lev = LODS[k][0]; bd = self.r.meshes[lev]; n = len(m['P']); L = {'nv': n, 'nt': len(m['tri'])}; lo, hi = m['P'].min(0), m['P'].max(0); L['lo'], L['span'] = lo.round(5).tolist(), (hi - lo).round(5).tolist()
            put(np.round((m['P'] - np.array(L['lo'])) / np.array(L['span']) * 65535).clip(0, 65535).astype(np.uint16), L, 'pos'); put(np.round(np.c_[m['N'], np.zeros(n)] * 127).astype(np.int8), L, 'nrm'); put(np.round(m['Tn'] * 127).astype(np.int8), L, 'tan'); put(np.round(np.clip(m['uv'], -.5, 1.5) * 16384 + 8192).clip(0, 65535).astype(np.uint16), L, 'uv')
            si = np.argsort(-m['W'], 1)[:, :4]; sw = np.take_along_axis(m['W'], si, 1); q = np.round(sw / sw.sum(1, keepdims=True) * 255).astype(int); q[:, 0] += 255 - q.sum(1); put(si.astype(np.uint8), L, 'si'); put(q.astype(np.uint8), L, 'sw')
            mk, im = m['M'][:, :, 0], m['M'][:, :, 1]; s3 = np.argsort(-im, 1)[:, :SLOTS]; d = np.take_along_axis(m['D'], s3[..., None], 1); mk = np.take_along_axis(mk, s3, 1); d[np.take_along_axis(im, s3, 1) < 1e-4] = 0
            put(np.round(np.clip(d / S.get('range', .3), -1, 1) * 32767).astype(np.int16), L, 'shape'); put(np.stack([s3, np.round(mk * 255)], -1).astype(np.uint8), L, 'slot'); put(np.stack([m['part'], np.round(m['hang'] * 255)], -1).astype(np.uint8), L, 'part'); put(m['tri'].astype(np.uint16), L, 'tri')
            # which skin point each follows when the body's shape changes
            g = groups(self.r, m['W']); gb = groups(self.r, bd['W'])[bd['T']]; body = self.body('stand', lev); X = st(m['P'], m['W'], self.M['stand']); bi = np.zeros((n, 3), np.uint16); bw = np.zeros((n, 3))
            for a in range(5):
                q = g == a; 
                if not q.any(): continue
                T = bd['T'][((gb == a) | (gb == 0)).all(1)]; t, b, _ = nearest(X[q], body, T, .4); bi[q] = T[t]; bw[q] = b
            put(bi, L, 'bind'); put(np.round(bw * 255).clip(0, 255).astype(np.uint8), L, 'bary')
            # skin this cloth hides: whichever way you look out from it (straight, and four ways aslant) there is cloth close by
            from bake import vnormals, norm; hid = np.zeros(len(bd['P']), np.uint8)
            if S.get('cover', True):
                bn = norm(vnormals(body.astype(float), bd['T'])); u = norm(np.cross(bn, [.3, .2, .9])); v = np.cross(bn, u); a = S.get('cover_slant', (.8, .5, .35)[k]); ok = np.ones(len(body), bool)
                for dx, dy in ((0, 0), (a, 0), (-a, 0), (0, a), (0, -a)): q = np.where(ok)[0]; ok[q] &= rays(body[q] - bn[q] * .001, norm(bn + u * dx + v * dy)[q], X, m['tri'], S.get('cover_reach', .12)) < S.get('cover_reach', .12) - 1e-4
                if S.get('hands', True): ok &= ~np.isin(groups(self.r, bd['W']), (1, 2)) | np.isin(groups(self.r, bd['W']), np.unique(g)) # an arm hanging by the trousers isn't in them
                if S.get('hides'): ok |= (bd['W'][:, [i for i, b in enumerate(self.r.bones) if any(q in b for q in S['hides'])]].sum(1) > .5) & (bd['P'][:, 1] < S['opts']['height'] - .014)
                if S.get('sleeve'): # the arm in its sleeve, down to a little short of the end
                    for sd in ('Left', 'Right'):
                        a, e, h = (self.r.J[sd + q] for q in ('Arm', 'ForeArm', 'Hand')); l1, l2 = np.linalg.norm(e - a), np.linalg.norm(h - e); fw = bd['W'][:, [self.r.index[sd + 'ForeArm'], self.r.index[sd + 'Hand']]].sum(1); t = np.where(fw > .5, l1 + (bd['P'] - e) @ (h - e) / l2, (bd['P'] - a) @ (e - a) / l1); ok |= (groups(self.r, bd['W']) == (1 if sd == 'Left' else 2)) & (t < min(S['sleeve'], l1 + l2 - .085)); ok &= ~((groups(self.r, bd['W']) == (1 if sd == 'Left' else 2)) & (t > S['sleeve'] + .012)) # and the bare arm below it is never hidden, however close the skirt hangs
                for kind, lo, hi in S.get('hide', ()): gr = groups(self.r, bd['W']); y = bd['P'][:, 1]; ok |= np.isin(gr, {'torso': (0,), 'yoke': (0, 1, 2), 'arm': (1, 2), 'leg': (3, 4)}[kind]) & (y > lo) & (y < hi) & ((kind != 'yoke') | (np.abs(bd['P'][:, 0]) > .095)) # the yoke: the shoulders, clear of the neck
                if S.get('cap'): hd = bd['W'][:, self.r.index['Head']] > .5; ok |= hd & (bd['P'][:, 1] > bd['P'][hd][:, 1].max() - .068)
                if k == 0: near_ = (cKDTree(bd['P']), ok.copy())
                else: j_ = near_[0].query(bd['P'])[1]; ok |= near_[1][j_] # a coarse level hides at least what the near one does: its own cloth is too rough to judge by
                hid = ok.astype(np.uint8)
            put(np.packbits(hid, bitorder='little'), L, 'hide'); L['nb'] = len(hid); L['hidden'] = int(hid.sum()); head['lods'].append(L)
        open(f'{out}/{name}.bin', 'wb').write(blob); j = f'{out}/clothes.json'; doc = json.load(open(j)) if os.path.exists(j) else {'keys': KEYS, 'garments': {}}; doc['keys'] = KEYS; head.update({'range': S['range']} if 'range' in S else {}); head['parts'] = S['parts']; head['sheet'] = S.get('sheet', name); head.update({'cap': True} if S.get('cap') else {}); head['pieces'] = {p.name: [*np.round(bk.at[i] - bk.box[i], 5).tolist(), int(bk.G.flip[p.name])] for i, p in enumerate(bk.G.pieces)} if hasattr(bk, 'G') else {}; doc['garments'][name] = head; doc['garments'] = dict(sorted(doc['garments'].items())); open(j, 'w').write(json.dumps(doc, separators=(',', ':')) + '\n')

if __name__ == '__main__':
    a = argparse.ArgumentParser(); a.add_argument('names', nargs='*'); a.add_argument('--h', type=float, default=.006); a.add_argument('--redrape', action='store_true'); a.add_argument('--pieces', help='only these hard pieces (comma separated)'); a.add_argument('--out', default=HERE + '/../../kits/1924/clothes'); a.add_argument('--body', default=HERE + '/.drape_cache/body.json'); o = a.parse_args(); s = Shop(o.body, o.h)
    names = o.names or list(WARDROBE); hard = lambda n: n == 'gear' or 'hard' in WARDROBE[n]
    if any(hard(n) for n in names): s.gear(o.out, pieces=o.pieces and o.pieces.split(',')) # what cloth is draped over first
    for n in names:
        if not hard(n): s.build(n, o.out, o.redrape)
    if any('on' in WARDROBE[n] for n in WARDROBE) and any(not hard(n) for n in names): s.gear(o.out, pieces=o.pieces and o.pieces.split(',')) # and what is worn over the cloth
