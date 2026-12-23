# Gallery

A scrolling list of small pictures; tap one, see it full size, turn it with a finger, pinch to zoom. One WebGL context.

1. Write `tools/gallery/lists/<name>.js` exporting `items` (the shape is at the top of `viewer.js`; `lists/engine_1924.js` is an example).
   Load the near level inside `build`. Moving things set `plays: true` and `update(dt)`, and get Pause and Slow buttons;
   `tools: [{ options: [...], pick(i) }]` adds a menu (body, outfit, speed).
2. `node tools/gallery/build.mjs --list tools/gallery/lists/<name>.js --title "0.0.08 PL" --out <folder outside the repo> --views 60`
   opens every item, takes its picture, and copies exactly the files the page used. Look at `<out>_shots/`.
3. Publish the folder's files as they are (`index.html` first). Pictures and the folder stay out of the repo.
