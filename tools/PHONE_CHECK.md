# Phone check

This repo's own timings come from a software renderer (SwiftShader) and Node, not a phone GPU. Phone speed is unproven until this check runs on a real phone.

## The step
1. Open the Close-up lab artifact on the phone. Leave motion playing.
2. Tap the stats line at the bottom left, or add `?perf=1` to the lab's URL. It shows: `ready X s · N fps · D× dpr · [heap] · GPU name`, followed by the usual tris, draws and cpu/gpu ms.
   - **ready**: time from page start until the figure, hair strands included, has fully appeared.
   - **fps**: frames per second over the last second.
   - **GPU name**: some browsers hide it ("GPU hidden").
3. Screenshot it for three looks (one with long hair, one bald, one bearded), at the default view and at `detail=phone`.
4. Scripts can read the same numbers from `window.__lab.phone()`.
5. After ready, the line also shows the biggest load spans (ms), and `__lab.phone().load` has them all (src/load_marks.js, on with `LAB.load.marks`; each is also a `performance.measure` named `load:<span>`): `modules`, `setup` (renderer, environment map), `assets` (body, morph sets, denoise), `motions`, `figure` (with `figure.morphs`, `figure.bake` and its steps `figure.bake.subdivide/thin/ageFace/…`, `figure.expressions`, `figure.faceParts`), `scene`, `warm` (shader compile), `frame1` (the first draw), `groom` (hair and beard strands), `wait` (time no span covers) and `ready`. Screenshot it for the looks above.

## Load breakdown (Node + SwiftShader, 512 px, `render.mjs --time --spec`)
In-page ms. Software GL: it shows what changed, not what the phone will see.

| look | assets | figure (bake · expressions) | frame1 | groom | other | ready |
|---|---|---|---|---|---|---|
| m_office_34, before | 2254 | 4024 (1964 · 898) | 2193 | 4365 | 610 | 13446 |
| m_office_34, after | 1669 | 3286 (1281 · 828) | 2415 | 1039 | 616 | 9025 |
| f_bun_47, before | 1913 | 4383 (1425 · 1852) | 2256 | 383 | ~600 (est.) | ~9.5 s (est.) |
| f_bun_47, after | 1668 | 3574 (1425 · 958) | 2099 | 299 | 594 | 8234 |

What changed (2026-12-09), the final image byte-identical (frame 0, both looks):
- The beard's tuft search (src/beard_strands.js beardTufts) keyed its grid by strings and visited every cell in reach: now one number per cell, the dart test stops at the first hit, and the children skip cells beyond their reach. Beard groom 2.9 → 1.1 s in Node for m_office_34, the same tufts bit for bit.
- The morph denoise (src/morph_denoise.js denoiseTarget, run on every coarse target at load) passed over all vertices; now only the rings each pass can reach. 0.87 → 0.50 s in Node, the same targets bit for bit.

Next biggest: the face bake (1.3–2 s: thin, ageFace, subdivide) and the first draw's shader compile (~2.2 s here; check `warm` on the phone, where KHR_parallel_shader_compile may exist). Then the expressions (0.8–1.9 s: auDisplacement, expressionMorphs).

Target, until J sets another: ready under 1.5 s on a recent phone, and 60 fps (30 at worst) with motion playing.

## Ideas to get there without losing quality
Each one needs a before and after on the phone check.

**Load (ready time)**
- Bake each look's finished face ahead of time (subdivision, thinning, ageing, lips, lids) and ship it as data, instead of building it on the phone.
- Show something within about 200 ms: a coarse figure first, then refine over the next frames. The final image is unchanged.
- Compile and cache shaders while loading, not on the first draw (`LAB.load.warm` exists; check it on a phone). Use parallel compile (KHR_parallel_shader_compile) where the browser has it.
- Compressed GPU textures (KTX2/Basis): faster to load and several times less GPU memory than JPEG/PNG.
- Load only the morph set a look needs. The body morph files are 1-2.5 MB as base64; send them as binary with gzip/brotli.
- Build in a Web Worker: the hair groom and the face steps off the main thread.

**Per frame (fps)**
- Detail by screen size: strand count, the skin shader's pore and scattering detail, and subdivision scale with how big the face is on screen. A small face needs no pores.
- Hair on phones: fewer, slightly thicker strands with alpha-to-coverage, smoothed by blending across frames. The usual trade-off.
- Cheaper scattering under the skin: precomputed lookup tables (pre-integrated skin) instead of screen-space blur on phones.
- Render the scene at a capped pixel ratio (about 2×) and keep text and UI sharp. Phones report 3×, which is 2.25× the pixels for little visible gain.
- Shadows: one shadow map at 1024 on phones, refreshed only when the light or pose changes.
- Still frames already stop drawing once converged (the still pass). Keep that, so a paused view costs nothing.

**Measure first**
- Find out which dominates on the phone before choosing: CPU build, shader compile, or GPU frame (the gpu ms comes from the timer-query extension where the phone has it).
