"""Reads the finished garments in kits/1924/clothes back as what is worn under others (.drape_cache/worn_*.npz), so the hard pieces
(build.py gear: belts, caps, boards) can be made again in seconds on a machine that has none of the drapes.
    python3 tools/clothes/worn_from_kit.py [kit folder]"""
import json, os, sys, numpy as np
HERE = os.path.dirname(os.path.abspath(__file__)); KIT = sys.argv[1] if len(sys.argv) > 1 else HERE + '/../../kits/1924/clothes'
doc = json.load(open(KIT + '/clothes.json')); keys, bones = 2 * len(doc['keys']), len(json.load(open(HERE + '/.drape_cache/body.json'))['bones']); os.makedirs(HERE + '/.drape_cache', exist_ok=True)
for name, g in doc['garments'].items():
    f = f'{HERE}/.drape_cache/worn_{name}.npz'
    if g['sheet'] == 'gear' or os.path.exists(f): continue
    L, b = g['lods'][0], open(f'{KIT}/{name}_near.bin', 'rb').read(); n = L['nv']; at = lambda k, t, *s: np.frombuffer(b, t, int(np.prod(s)), L[k]).reshape(s)
    W = np.zeros((n, bones)); np.put_along_axis(W, at('si', np.uint8, n, 4).astype(int), at('sw', np.uint8, n, 4) / 255., 1)
    s = at('slot', np.uint8, n, 3, 2)[:, :, 0].astype(int); q = at('shape', np.int16, n, 9).reshape(n, 3, 3) / 32767. * g.get('range', .3); D = np.zeros((n, keys, 3)); [np.add.at(D, (np.arange(n), s[:, i]), q[:, i]) for i in range(3)]
    np.savez_compressed(f, P=at('pos', np.uint16, n, 3) / 65535. * np.array(L['span']) + np.array(L['lo']), W=W, D=D, tri=at('tri', np.uint16, L['nt'], 3).astype(np.int64), part=at('part', np.uint8, n, 2)[:, 0].astype(int)); print(name, n)
