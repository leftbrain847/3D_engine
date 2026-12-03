"""The football player body: fetch its source data, build it in headless Blender, pack it for the web.

  python3 tools/football/players.py fetch            # MPFB2 data into $FOOTBALL_WORK (default ./.football_work)
  python3 tools/football/players.py body             # build/body.glb -> kits/football/assets/players/body.gltf + .bin + body.morphs.*
  python3 tools/football/players.py morphs           # only body.morphs.* (body and face targets), against the shipped body.gltf
  python3 tools/football/players.py skins <dir>      # skin textures from world_builder's packed people (CC0 MakeHuman skins)
  python3 tools/football/players.py fetch-motions    # the CMU takes tools/football/capture.py CLIPS uses, into $FOOTBALL_WORK/cmu
  python3 tools/football/players.py motions [clip..] # retarget them onto the rig -> tools/football/capture/ (then: node tools/football/motions.mjs)

The motion set: captured clips are retargeted by capture.py (numpy and scipy; the rig is read from the shipped
body.gltf) and staged in tools/football/capture/; node tools/football/motions.mjs bakes them with the clips authored in
kits/football/motion/ into the assets.

Needs: a venv with bpy, numpy, scipy, pillow ($BLENDER_PY, default $FOOTBALL_WORK/blv/bin/python) and node (npx
@gltf-transform/cli for quantizing). Nothing here runs in CI; commit the packed folder. Sources and licences: kits/football/CREDITS.md.
"""
import json, os, subprocess, sys, shutil
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
WORK = os.path.abspath(os.environ.get('FOOTBALL_WORK', os.path.join(REPO, '.football_work')))
OUT = os.path.join(REPO, 'kits', 'football', 'assets', 'players')
MPFB = os.path.join(WORK, 'mpfb2', 'src', 'mpfb', 'data')
MPFB_REV = 'd9648f3257a0b9712281d466245f30d656250154'   # github.com/makehumancommunity/mpfb2 (assets CC0)
GLTF_TRANSFORM = os.environ.get('GLTF_TRANSFORM', 'npx -y @gltf-transform/cli@4.1.1')
PY = os.environ.get('BLENDER_PY', os.path.join(WORK, 'blv', 'bin', 'python'))

M = 'macrodetails/'
# the base body: a young, athletic man of no one ethnicity (MakeHuman's three ethnic targets in equal parts), muscular
# and a little heavier than average, about 1.85 m. Body types (kits/football/players.js) shape it with the morph set.
BASE = [[M + 'universal-male-young-maxmuscle-averageweight.target.gz', 0.55], [M + 'universal-male-young-averagemuscle-averageweight.target.gz', 0.25],
        [M + 'universal-male-young-maxmuscle-maxweight.target.gz', 0.2],
        [M + 'african-male-young.target.gz', 1 / 3], [M + 'caucasian-male-young.target.gz', 1 / 3], [M + 'asian-male-young.target.gz', 1 / 3],
        [M + 'height/male-young-averagemuscle-averageweight-maxheight.target.gz', 0.18],
        ['torso/measure-bust-circ-decr.target.gz', 0.6], ['breast/breast-point-decr.target.gz', 0.5]]

# the morph set: the character controls a football body type moves (src/character_controls.js names), as MakeHuman targets.
# Macro composites are the male macro blends as plain deltas (world_builder cast.py COMPOSITE, male side only).
def U(age='young', mus='averagemuscle', wt='averageweight'): return f'{M}universal-male-{age}-{mus}-{wt}'
COMPOSITE = {
    'macro/height-incr': [[0.35, f'{M}height/male-young-averagemuscle-averageweight-maxheight']],
    'macro/height-decr': [[0.35, f'{M}height/male-young-averagemuscle-averageweight-minheight']],
    'macro/weight-incr': [[1, U(wt='maxweight')], [-1, U()]],
    'macro/weight-decr': [[1, U(wt='minweight')], [-1, U()]],
    'macro/muscle-incr': [[1, U(mus='maxmuscle')], [-1, U()]],
    'macro/muscle-decr': [[1, U(mus='minmuscle')], [-1, U()]],
}
PAIRS = ['macro/weight', 'macro/muscle', 'macro/height', 'stomach/stomach-pregnant', 'torso/measure-shoulder-dist', 'neck/measure-neck-circ',
         'arms/measure-upperarm-circ', 'legs/measure-thigh-circ', 'torso/measure-waist-circ']
TARGETS = [f'{p}-{s}' for p in PAIRS for s in ('incr', 'decr')]
# faces (src/faces.js): every MakeHuman target the head, face, eyes, nose, mouth and ears controls name (and the double
# chin), read from src/character_controls.js so the sliders and the morph set agree, plus three ancestry blends: the
# base body's equal mix of MakeHuman's three ethnic macro targets moved toward one of them, on the head's skin only
# (a face blend; the body types shape the rest). Weight 1 is that macro target in full.
FACE_GROUPS = ['head', 'face', 'eyes', 'nose', 'mouth', 'ears']
ETHNIC = {k: f'{M}{k}-male-young' for k in ('african', 'asian', 'caucasian')}
for k in ETHNIC:
    COMPOSITE[f'macro/face-{k}'] = [[1, ETHNIC[k]]] + [[-1 / 3, t] for t in ETHNIC.values()]
FACE_MASK = {'Head': 1.0, 'Neck1': 0.6, 'Neck': 0.2}
def face_targets():
    js = ("import('./src/character_controls.js').then(({ CHARACTER_CONTROLS: C }) => console.log(JSON.stringify([...new Set(C.filter((c) => c.kind === 'morph' && "
          f"({json.dumps(FACE_GROUPS)}.includes(c.group) || c.id === 'double_chin')).flatMap((c) => [...c.pos, ...c.neg]))])))")
    names = json.loads(subprocess.run(['node', '-e', js], cwd=REPO, capture_output=True, text=True, check=True).stdout)
    have = lambda t: os.path.exists(os.path.join(MPFB, 'targets', t + '.target.gz'))
    return [t for t in names if have(t)] + [f'macro/face-{k}' for k in ETHNIC]

def body_spec():
    return {'mpfb_data': MPFB, 'out': os.path.join(WORK, 'build', 'body.glb'), 'targets': BASE,
            'rest_arms': 70, 'rest_clav': 4, 'relax_sign': -1,
            'relax_hands': {'index': [14, 24, 14], 'middle': [16, 26, 16], 'ring': [20, 30, 16], 'pinky': [24, 32, 16], 'thumb': [0, 0, 0]},
            'relax_spread': {'index': 4, 'ring': 4, 'pinky': 8, 'thumb': 18},
            'lods': [[0.4, 0.6], [0.06, 0]],
            'morphs': {'targets': TARGETS + face_targets(), 'composite': COMPOSITE, 'masks': {f'macro/face-{k}': FACE_MASK for k in ETHNIC}}}

def sh(cmd, **k):
    print('$', cmd if isinstance(cmd, str) else ' '.join(cmd)); return subprocess.run(cmd, shell=isinstance(cmd, str), check=True, **k)

def fetch():
    os.makedirs(WORK, exist_ok=True)
    d = os.path.join(WORK, 'mpfb2')
    if not os.path.isdir(d):
        sh(['git', 'clone', '-q', '--filter=blob:none', '--sparse', 'https://github.com/makehumancommunity/mpfb2', d])
        sh(['git', '-C', d, 'sparse-checkout', 'set', 'src/mpfb/data']); sh(['git', '-C', d, 'checkout', '-q', MPFB_REV])

def blender(spec, name):
    p = os.path.join(WORK, 'build', f'spec_{name}.json'); os.makedirs(os.path.dirname(p), exist_ok=True)
    json.dump(spec, open(p, 'w'), indent=1)
    r = subprocess.run([PY, '-I', os.path.join(HERE, 'build_player.py'), '--', p], capture_output=True, text=True)
    keep = [l for l in (r.stdout + r.stderr).splitlines() if l.startswith(('wrote', 'lod', 'morphs', 'Traceback', '  File', 'Error')) or 'Error' in l]
    print(*keep, sep='\n')
    if r.returncode: sys.exit(r.returncode)

def read_gltf(path):
    """(json, accessor reader) for a .gltf with one external buffer, or a .glb."""
    raw = open(path, 'rb').read()
    if raw[:4] == b'glTF':
        n = int.from_bytes(raw[12:16], 'little'); g = json.loads(raw[20:20 + n]); o = 20 + n; bin_ = raw[o + 8:o + 8 + int.from_bytes(raw[o:o + 4], 'little')]
    else:
        g = json.loads(raw); bin_ = open(os.path.join(os.path.dirname(path), g['buffers'][0]['uri']), 'rb').read()
    CT = {5120: np.int8, 5121: np.uint8, 5122: np.int16, 5123: np.uint16, 5125: np.uint32, 5126: np.float32}
    N = {'SCALAR': 1, 'VEC2': 2, 'VEC3': 3, 'VEC4': 4, 'MAT4': 16}
    def acc(i):
        a = g['accessors'][i]; v = g['bufferViews'][a['bufferView']]; dt = np.dtype(CT[a['componentType']]); n = N[a['type']]
        stride = v.get('byteStride', dt.itemsize * n); off = v.get('byteOffset', 0) + a.get('byteOffset', 0)
        rows = [np.frombuffer(bin_, dtype=dt, count=n, offset=off + k * stride) for k in range(a['count'])]
        out = np.array(rows, dtype=np.float64)
        if a.get('normalized'):
            out = out / {5120: 127, 5121: 255, 5122: 32767, 5123: 65535}[a['componentType']]
            if a['componentType'] in (5120, 5122): out = np.maximum(out, -1)
        return out
    return g, acc

def positions(g, acc):
    return {n['name']: acc(g['meshes'][n['mesh']]['primitives'][0]['attributes']['POSITION']) for n in g['nodes'] if 'mesh' in n}

def pack_morphs(stem):
    """Sparse morphs against the shipped vertices: for each mesh (body and its LODs), each target's moved vertices
    (uint16) and their deltas (int8, scale per target and mesh) in the mesh's own (quantized) units, so
    geometry.userData.sparseMorphs bakes them directly. Joint moves go with them (metres in model space, and in units)."""
    z = np.load(os.path.join(WORK, 'build', 'body.morphs.npz')); joints = json.load(open(os.path.join(WORK, 'build', 'body.joints.json')))
    names = [str(n) for n in z['names']]; D = z['deltas']; base = z['base']; body = z['body']
    packed = positions(*read_gltf(os.path.join(OUT, stem + '.gltf'))); orig = positions(*read_gltf(os.path.join(WORK, 'build', stem + '.glb')))
    buf = bytearray(); meta = {'version': 1, 'targets': names, 'meshes': {}, 'joints': joints, 'min_delta': 0.0015}
    def put(b):
        while len(buf) % 4: buf.append(0)
        o = len(buf); buf.extend(b); return o
    # the eyes move with the face (eye size, spacing, depth): their vertices are the base mesh's eye helpers
    sys.path.insert(0, HERE); from mhlib import Obj
    bobj = Obj(os.path.join(MPFB, '3dobjs', 'base.obj'))
    eye_ids = np.array(sorted({i for k, g in enumerate(bobj.g) if g in ('helper-l-eye', 'helper-r-eye') for i in bobj.f[k]}))
    for name, P in orig.items():
        if not (name.startswith('body') or name == 'eyes') or name not in packed: continue
        Q = packed[name]  # quantize keeps the vertex order: metres = Q * s + t, per axis (the scale went into the bind matrices)
        ids = eye_ids if name == 'eyes' else body
        tree = __import__('scipy.spatial', fromlist=['cKDTree']).cKDTree(base[ids])
        s = np.array([np.polyfit(Q[:, k], P[:, k], 1)[0] for k in range(3)]); t = (P - Q * s).mean(0)
        d, nb = tree.query(P); src = ids[nb]
        ent = {'count': len(P), 'unit': s.tolist(), 'offset': t.tolist(), 'fit': round(float(d.max()), 4), 'targets': []}
        for k, n in enumerate(names):
            # face targets on the full body and the eyes only: the far levels keep the generic face (a few pixels tall there)
            if n not in TARGETS and name not in ('body', 'eyes'): ent['targets'].append(None); continue
            Dk = D[k][src] / s  # mesh units
            moved = np.flatnonzero(np.linalg.norm(D[k][src], axis=1) > meta['min_delta'])
            if not len(moved): ent['targets'].append(None); continue
            sc = float(np.abs(Dk[moved]).max())
            vals = np.clip(np.round(Dk[moved] / sc * 127), -127, 127).astype(np.int8)
            ent['targets'].append({'n': len(moved), 'idx': put(moved.astype('<u2').tobytes()), 'd': put(vals.tobytes()), 'scale': sc})
        meta['meshes'][name] = ent
        print('morphs for', name, len(P), 'verts, fit', ent['fit'], 'm')
    open(os.path.join(OUT, stem + '.morphs.bin'), 'wb').write(bytes(buf))
    json.dump(meta, open(os.path.join(OUT, stem + '.morphs.json'), 'w'), separators=(',', ':'))
    print('morph set', len(buf) // 1024, 'KB')

def pack(stem, morphs=False):
    os.makedirs(OUT, exist_ok=True)
    src = os.path.join(WORK, 'build', stem + '.glb'); dst = os.path.join(OUT, stem + '.gltf')
    # quantize (KHR_mesh_quantization: three's GLTFLoader reads it), one volume for the whole scene so every mesh
    # shares one unit; never meshopt or draco (their decoders need WebAssembly, which a 'self'-only CSP blocks)
    sh(f'{GLTF_TRANSFORM} quantize {src} {dst} --quantization-volume scene --quantize-position 14 --quantize-normal 10 --quantize-texcoord 12 --quantize-weight 8')
    shutil.copyfile(os.path.join(WORK, 'build', stem + '.json'), os.path.join(OUT, stem + '.json'))
    if morphs: pack_morphs(stem)

def fetch_motions():
    """The CMU takes capture.py CLIPS names (BVH, github.com/una-dinosauria/cmu-mocap at capture.CMU_REV), into $FOOTBALL_WORK/cmu."""
    import urllib.request
    q = "import json, capture; print(json.dumps([capture.CMU_REV, sorted({c['file'] for c in capture.CLIPS.values()})]))"
    rev, files = json.loads(subprocess.run([PY, '-c', q], cwd=HERE, capture_output=True, text=True, check=True).stdout)
    for f in files:
        rel = f'{int(f.split("_")[0]):03d}/{f}.bvh'; dst = os.path.join(WORK, 'cmu', rel)
        if os.path.exists(dst): continue
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with urllib.request.urlopen(f'https://raw.githubusercontent.com/una-dinosauria/cmu-mocap/{rev}/data/{rel}', timeout=120) as r, open(dst + '.part', 'wb') as fh: fh.write(r.read())
        os.replace(dst + '.part', dst); print('fetched', rel)


if __name__ == '__main__':
    cmd = sys.argv[1] if len(sys.argv) > 1 else ''
    if cmd == 'fetch': fetch()
    elif cmd == 'body': blender(body_spec(), 'body'); pack('body', morphs=True)
    elif cmd == 'pack-body': pack('body', morphs=True)
    elif cmd == 'morphs': blender(body_spec(), 'body'); pack_morphs('body')   # the morph set only, against the shipped body
    elif cmd == 'pack-morphs': pack_morphs('body')
    elif cmd == 'fetch-motions': fetch_motions()
    elif cmd == 'motions':
        r = subprocess.run([PY, '-I', os.path.join(HERE, 'capture.py'), os.path.join(WORK, 'cmu'), *sys.argv[2:]])
        if r.returncode: sys.exit(r.returncode)
    elif cmd == 'skins':
        src = sys.argv[2]; os.makedirs(OUT, exist_ok=True)
        for tone, who in (('light', 'walter'), ('medium', 'dandy'), ('dark', 'amos')):
            shutil.copyfile(os.path.join(src, who, 'baseColor_1.webp'), os.path.join(OUT, f'skin_{tone}.webp'))
            if tone == 'medium': shutil.copyfile(os.path.join(src, who, 'normal_1.webp'), os.path.join(OUT, 'skin_normal.webp'))
            print('skin', tone, 'from', who)
    else: print(__doc__)
