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
