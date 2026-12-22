// The Boomtown cast (world_builder, 1924): ten townspeople in their own period clothes, hair and hats, plus loose hair for
// the engine's own bodies. MakeHuman CC0 bodies and clothes (CREDITS.md) on the engine's cmu_mb rig, packed for phones by
// tools/pack_dressed_people.mjs: about 6,900 triangles, one 1024 atlas and one draw call a person. Opt-in kit (~3 MB):
//   node scripts/vendor.mjs <game> --kits=1924,football,people_1924
// src/dressed_person.js loads and draws them; this file is plain data.
export const people1924 = {
  name: 'people_1924',
  folder: 'people_1924/assets/',
  /** Who there is: what they wear, in words (a game picks by it), and the sex the body was built as. */
  people: {
    broker: { label: 'Broker', wears: 'striped three-piece suit, fedora', sex: 'male' },
    dandy: { label: 'Dandy', wears: 'grey double-breasted suit, fedora', sex: 'male' },
    clerk: { label: 'Clerk', wears: 'dark suit and tie, fedora', sex: 'male' },
    henry: { label: 'Henry', wears: 'navy suit, red tie, bare head', sex: 'male' },
    jake: { label: 'Jake', wears: 'shirt, wool trousers, newsboy cap', sex: 'male' },
    otis: { label: 'Otis', wears: 'sweater, wool trousers, newsboy cap', sex: 'male' },
    walter: { label: 'Walter', wears: 'work overalls, cap', sex: 'male' },
    hattie: { label: 'Hattie', wears: 'flapper dress, cloche hat', sex: 'female' },
    daisy: { label: 'Daisy', wears: 'patterned dress, cloche hat', sex: 'female' },
    clara: { label: 'Clara', wears: 'striped blouse and long skirt', sex: 'female' },
  },
  /** Hair for the engine's own bodies (src/dressed_person.js hairPiece): style -> colour it is drawn in. */
  hair: { crop: { label: 'Short crop' }, bob: { label: 'Bob' }, bun: { label: 'Bun' }, capped: { label: 'The sides and back, under a hat or cap' } },
  files: { mesh: (name) => `${name}.glb`, atlas: (name) => `${name}.webp`, hairMesh: (s) => `hair_${s}.glb`, hairMap: (s) => `hair_${s}.webp` },
};
