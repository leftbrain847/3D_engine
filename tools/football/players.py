"""The football player body: fetch its source data, build it in headless Blender, pack it for the web.

  python3 tools/football/players.py fetch            # MPFB2 data and the community targets into $FOOTBALL_WORK (default ./.football_work)
  python3 tools/football/players.py body             # build/body.glb -> kits/bodies/football/assets/body.gltf + .bin + the morph sets
  python3 tools/football/players.py morphs           # only the morph sets (morph_sets()), against the shipped body.gltf
  python3 tools/football/players.py skins <dir>      # skin textures from world_builder's packed people (CC0 MakeHuman skins)
  python3 tools/football/players.py fetch-motions    # the CMU takes tools/football/capture.py CLIPS uses, into $FOOTBALL_WORK/cmu
  python3 tools/football/players.py motions [clip..] # retarget them onto the rig -> tools/football/capture/ (then: node tools/football/motions.mjs)

The motion set: captured clips are retargeted by capture.py (numpy and scipy; the rig is read from the shipped
body.gltf) and staged in tools/football/capture/; node tools/football/motions.mjs bakes them with the clips authored in
kits/motions/football/motion/ into the assets.

The morph sets: body.morphs.* is the game's (the body types' and the faces' targets: football_game vendors it, so it
stays small); body.morphs_full.* is every other target a character control names (src/character_controls.js), for
the close-up lab and any designer (readFigureAssets merges it: morphs.extra).

Needs: a venv with bpy, numpy, scipy, pillow ($BLENDER_PY, default $FOOTBALL_WORK/blv/bin/python; bpy 4.5 on Python 3.11
reproduces the shipped files) and node (npx @gltf-transform/cli for quantizing). Run the packing steps with that venv's
python too (they need scipy). Nothing here runs in CI; commit the packed folder. Sources and licences: kits/bodies/football/CREDITS.md (motion: kits/motions/football/CREDITS.md).
"""
import hashlib, json, os, subprocess, sys, shutil, urllib.request
import numpy as np

HERE = os.path.dirname(os.path.abspath(__file__)); REPO = os.path.abspath(os.path.join(HERE, '..', '..'))
WORK = os.path.abspath(os.environ.get('FOOTBALL_WORK', os.path.join(REPO, '.football_work')))
OUT = os.path.join(REPO, 'kits', 'bodies', 'football', 'assets')
MPFB = os.path.join(WORK, 'mpfb2', 'src', 'mpfb', 'data')
MPFB_REV = 'd9648f3257a0b9712281d466245f30d656250154'   # github.com/makehumancommunity/mpfb2 (assets CC0)
GLTF_TRANSFORM = os.environ.get('GLTF_TRANSFORM', 'npx -y @gltf-transform/cli@4.1.1')
PY = os.environ.get('BLENDER_PY', os.path.join(WORK, 'blv', 'bin', 'python'))

M = 'macrodetails/'
# the base body: a young, athletic man of no one ethnicity (MakeHuman's three ethnic targets in equal parts), muscular
# and a little heavier than average, about 1.85 m. Body types (kits/bodies/football/bodies.js) shape it with the morph set.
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
# the lab's macros (world_builder cast.py COMPOSITE, male side, over the base's equal ethnic mix): age toward old or a
# child, masculine to feminine, ordinary to idealised proportions, and MakeHuman's breast cup and firmness targets
# (female-only in MakeHuman: on this male base they are plain deltas, as world_builder draws them on anyone)
MIX = lambda f: [[w / 3, t] for k in ('african', 'asian', 'caucasian') for w, t in f(k)]
B = 'breast/female-young-averagemuscle-averageweight-'
COMPOSITE.update({
    'macro/age-incr': [[1, U('old')], [-1, U()]] + MIX(lambda k: [[1, f'{M}{k}-male-old'], [-1, f'{M}{k}-male-young']]),
    'macro/age-decr': [[1, U('child')], [-1, U()]] + MIX(lambda k: [[1, f'{M}{k}-male-child'], [-1, f'{M}{k}-male-young']]),
    'macro/gender-incr': [[1, f'{M}universal-female-young-averagemuscle-averageweight'], [-1, U()]] + MIX(lambda k: [[1, f'{M}{k}-female-young'], [-1, f'{M}{k}-male-young']]),
    'macro/gender-decr': [[-1, f'{M}universal-female-young-averagemuscle-averageweight'], [1, U()]] + MIX(lambda k: [[-1, f'{M}{k}-female-young'], [1, f'{M}{k}-male-young']]),
    'macro/proportions-incr': [[1, f'{M}proportions/male-young-averagemuscle-averageweight-idealproportions']],
    'macro/proportions-decr': [[1, f'{M}proportions/male-young-averagemuscle-averageweight-uncommonproportions']],
    'macro/bust-incr': [[1, B + 'maxcup-averagefirmness']], 'macro/bust-decr': [[1, B + 'mincup-averagefirmness']],
    'macro/bust-firm-incr': [[1, B + 'averagecup-maxfirmness']], 'macro/bust-firm-decr': [[1, B + 'averagecup-minfirmness']],
})
# targets made here: elf tips, each ear's upper rim drawn up and back (world_builder build_human.py synth/ear-elf)
SYNTH = {'synth/ear-elf': {'from': 'ears/{s}-ear-shape-pointed', 'move': [0, 0.35, -0.22]}}
# MakeHuman community targets (CC0; packs animal01 and ears01 of the community asset packs, authors in the names). The
# packs' host (files.makehumancommunity.org) is not reachable from the build sandbox, so they come from a mirror of
# those packs pinned by commit (github.com/slyedoc/bevy_make_human, assets CC0, Git LFS), each file checked by sha256.
COMMUNITY = {
    'url': 'https://media.githubusercontent.com/media/slyedoc/bevy_make_human/6d6652051db9795f4bb0f7b3ef5f27cbe217316c/assets/make_human/targets/',
    'dir': os.path.join(WORK, 'community', 'targets'),
    'files': {
        'animal/culturalibre_faun_face': '3bd1c6a366b738f65cd0e48cc76e3672ea41fb5e729ba951c9c63a80ef7d5394',
        'animal/elvs_piggy_nose1': '5d758c8df0695472bc71e9054d50e749b376dd2b28257368f3ea0d07123387c7',
        'animal/jaldmic_donkey_head': 'dbedadbd0d2a8fce628b16f384d1edbef28f94b4188fcd8ac03a53b5157640e5',
        'animal/jaldmic_equinus_headv2': 'e71fdc9cf3141a67879e8d3b348d438ae11d54a023525297e9ebc14c79ec1042',
        'animal/titleknown_catgirl_ears': 'cc0a2d74d0e20c8ef68559a4e4f7025c30e4265fce465424593fcdc5cedc09e4',
        'ears/elvs_flap_ears_1': '177a2791c87710d519b7bdccdf55e04a97b71ffe739c39384d5ee87d1a950c27',
    },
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
def control_targets():
    """[[target, control group, control id], ...] for every morph control (src/character_controls.js), in control order."""
    js = ("import('./src/character_controls.js').then(({ CHARACTER_CONTROLS: C }) => console.log(JSON.stringify("
          "C.filter((c) => c.kind === 'morph').flatMap((c) => [...c.pos, ...c.neg].map((t) => [t, c.group, c.id])))))")
    return json.loads(subprocess.run(['node', '-e', js], cwd=REPO, capture_output=True, text=True, check=True).stdout)

def face_targets():
    have = lambda t: os.path.exists(os.path.join(MPFB, 'targets', t + '.target.gz'))
    names = dict.fromkeys(t for t, g, cid in control_targets() if g in FACE_GROUPS or cid == 'double_chin')
    return [t for t in names if have(t)] + [f'macro/face-{k}' for k in ETHNIC]

# the morph sets, by file suffix: the game's (body types and faces, unchanged in size), then everything else the
# controls name (the lab's). LOD_GROUPS: control groups whose targets also go on the far detail levels (a body's
# shape shows at any distance; a face's doesn't). TARGETS always do.
LOD_GROUPS = ['body']
def morph_sets():
    game = TARGETS + face_targets(); seen = set(game)
    full = [t for t, g, cid in control_targets() if not (t in seen or seen.add(t))]
    return {'morphs': game, 'morphs_full': full}

def lod_targets():
    return set(TARGETS) | {t for t, g, cid in control_targets() if g in LOD_GROUPS and t not in face_targets()}

def body_spec():
    return {'mpfb_data': MPFB, 'out': os.path.join(WORK, 'build', 'body.glb'), 'targets': BASE,
            'rest_arms': 70, 'rest_clav': 4, 'relax_sign': -1,
            'relax_hands': {'index': [14, 24, 14], 'middle': [16, 26, 16], 'ring': [20, 30, 16], 'pinky': [24, 32, 16], 'thumb': [0, 0, 0]},
            'relax_spread': {'index': 4, 'ring': 4, 'pinky': 8, 'thumb': 18},
            'lods': [[0.4, 0.6], [0.06, 0]],
            'morphs': {'targets': [t for ts in morph_sets().values() for t in ts], 'composite': COMPOSITE, 'synth': SYNTH,
                       'dirs': [COMMUNITY['dir']], 'masks': {f'macro/face-{k}': FACE_MASK for k in ETHNIC}}}

def sh(cmd, **k):
    print('$', cmd if isinstance(cmd, str) else ' '.join(cmd)); return subprocess.run(cmd, shell=isinstance(cmd, str), check=True, **k)

def fetch():
    os.makedirs(WORK, exist_ok=True)
    d = os.path.join(WORK, 'mpfb2')
    if not os.path.isdir(d):
        sh(['git', 'clone', '-q', '--filter=blob:none', '--sparse', 'https://github.com/makehumancommunity/mpfb2', d])
        sh(['git', '-C', d, 'sparse-checkout', 'set', 'src/mpfb/data']); sh(['git', '-C', d, 'checkout', '-q', MPFB_REV])
    fetch_community()

def fetch_community(C=COMMUNITY):
    for name, sha in C['files'].items():
        dst = os.path.join(C['dir'], name + '.target')
        if os.path.exists(dst) and hashlib.sha256(open(dst, 'rb').read()).hexdigest() == sha: continue
        os.makedirs(os.path.dirname(dst), exist_ok=True)
        with urllib.request.urlopen(C['url'] + name + '.target', timeout=120) as r: data = r.read()
        got = hashlib.sha256(data).hexdigest()
        if got != sha: sys.exit(f'{name}: sha256 {got}, expected {sha}')
        open(dst, 'wb').write(data); print('fetched', name, len(data), 'bytes')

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

def pack_morphs(stem, sets=None):
    """Sparse morphs against the shipped vertices, one file pair per morph set (<stem>.<suffix>.json/.bin, morph_sets()):
    for each mesh (body and its LODs), each target's moved vertices (uint16) and their deltas (int8, scale per target
    and mesh) in the mesh's own (quantized) units, so geometry.userData.sparseMorphs bakes them directly. Joint moves go
    with them (metres in model space, and in units). Every set is packed against the same meshes, so sets merge."""
    z = np.load(os.path.join(WORK, 'build', 'body.morphs.npz')); joints = json.load(open(os.path.join(WORK, 'build', 'body.joints.json')))
    names = [str(n) for n in z['names']]; D = z['deltas']; base = z['base']; body = z['body']
    packed = positions(*read_gltf(os.path.join(OUT, stem + '.gltf'))); orig = positions(*read_gltf(os.path.join(WORK, 'build', stem + '.glb')))
    sets = sets or morph_sets(); lods = lod_targets()
    # the eyes move with the face (eye size, spacing, depth): their vertices are the base mesh's eye helpers
    sys.path.insert(0, HERE); from mhlib import Obj
    bobj = Obj(os.path.join(MPFB, '3dobjs', 'base.obj'))
    eye_ids = np.array(sorted({i for k, g in enumerate(bobj.g) if g in ('helper-l-eye', 'helper-r-eye') for i in bobj.f[k]}))
    for suffix, want in sets.items():
        buf = bytearray(); meta = {'version': 1, 'targets': want, 'meshes': {}, 'joints': {n: j for n, j in joints.items() if n in want}, 'min_delta': 0.0015}
        def put(b):
            while len(buf) % 4: buf.append(0)
            o = len(buf); buf.extend(b); return o
        for name, P in orig.items():
            if not (name.startswith('body') or name == 'eyes') or name not in packed: continue
            Q = packed[name]  # quantize keeps the vertex order: metres = Q * s + t, per axis (the scale went into the bind matrices)
            ids = eye_ids if name == 'eyes' else body
            tree = __import__('scipy.spatial', fromlist=['cKDTree']).cKDTree(base[ids])
            s = np.array([np.polyfit(Q[:, k], P[:, k], 1)[0] for k in range(3)]); t = (P - Q * s).mean(0)
            d, nb = tree.query(P); src = ids[nb]
            ent = {'count': len(P), 'unit': s.tolist(), 'offset': t.tolist(), 'fit': round(float(d.max()), 4), 'targets': []}
            for n in want:
                k = names.index(n)
                # face targets on the full body and the eyes only: the far levels keep the generic face (a few pixels tall there)
                if n not in lods and name not in ('body', 'eyes'): ent['targets'].append(None); continue
                Dk = D[k][src] / s  # mesh units
                moved = np.flatnonzero(np.linalg.norm(D[k][src], axis=1) > meta['min_delta'])
                if not len(moved): ent['targets'].append(None); continue
                sc = float(np.abs(Dk[moved]).max())
                vals = np.clip(np.round(Dk[moved] / sc * 127), -127, 127).astype(np.int8)
                ent['targets'].append({'n': len(moved), 'idx': put(moved.astype('<u2').tobytes()), 'd': put(vals.tobytes()), 'scale': sc})
            meta['meshes'][name] = ent
            print(suffix, 'for', name, len(P), 'verts, fit', ent['fit'], 'm')
        open(os.path.join(OUT, f'{stem}.{suffix}.bin'), 'wb').write(bytes(buf))
        json.dump(meta, open(os.path.join(OUT, f'{stem}.{suffix}.json'), 'w'), separators=(',', ':'))
        print('morph set', suffix, len(want), 'targets', len(buf) // 1024, 'KB')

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
    elif cmd == 'fetch-community': fetch_community()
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
