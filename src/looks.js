// Ten stock looks for the close-up lab: five men and five women across ages, ancestries, hair and beard styles. Each is
// a seeded face (src/faces.js faceSpec) with a few choices pinned, so it is procedural (nobody's likeness) and stable.
// body: the lab's body type (tools/lab_state.js LAB.bodies) it is shown on.
import { faceSpec } from './faces.js';

export const LOOKS = [
  { id: 'm_office_34', body: 'qb', label: 'Man, 34, side part, short beard', seed: 101, profile: 'european', sex: 'male', age: 34, choices: { hair: 'side_part', beard: 'short' }, colors: { hair_color: '#4a3324' } },
  { id: 'f_long_28', body: 'kicker', label: 'Woman, 28, long straight hair', seed: 202, profile: 'east_asian', sex: 'female', age: 28, choices: { hair: 'long' } },
  { id: 'm_fade_45', body: 'big', label: 'Man, 45, fade, goatee', seed: 303, profile: 'west_african', sex: 'male', age: 45, choices: { hair: 'fade', beard: 'goatee' } },
  { id: 'f_bun_61', body: 'kicker', label: 'Woman, 61, greying bun', seed: 404, profile: 'european', sex: 'female', age: 61, choices: { hair: 'bun' }, colors: { hair_color: '#8a7058' } },
  { id: 'm_textured_29', body: 'skill', label: 'Man, 29, textured crop, stubble', seed: 505, profile: 'south_asian', sex: 'male', age: 29, choices: { hair: 'textured', beard: 'stubble' } },
  { id: 'f_wavy_38', body: 'kicker', label: 'Woman, 38, long wavy hair', seed: 606, profile: 'latino', sex: 'female', age: 38, choices: { hair: 'long' }, values: { hair_wave: 0.7 } },
  { id: 'm_crew_55', body: 'back', label: 'Man, 55, crew cut, clean-shaven', seed: 707, profile: 'east_asian', sex: 'male', age: 55, choices: { hair: 'crew', beard: 'clean' } },
  { id: 'f_afro_24', body: 'kicker', label: 'Woman, 24, afro', seed: 808, profile: 'west_african', sex: 'female', age: 24, choices: { hair: 'afro' } },
  { id: 'm_mustache_70', body: 'official', label: 'Man, 70, receding, moustache', seed: 909, profile: 'mediterranean', sex: 'male', age: 70, choices: { hair: 'crew', beard: 'mustache' }, values: { hairline: 0.55 } },
  { id: 'f_bun_47', body: 'kicker', label: 'Woman, 47, low bun', seed: 1010, profile: 'south_asian', sex: 'female', age: 47, choices: { hair: 'bun' } },
];

/** A look's character spec: its seeded face with the pinned choices, colours and values laid over it. */
export function lookSpec(look, o = {}) {
  const L = typeof look === 'string' ? LOOKS.find((l) => l.id === look) : look;
  if (!L) throw new Error(`no look ${look}`);
  const f = faceSpec(L.seed, { profile: L.profile, sex: L.sex, age: L.age, ...o });
  return { ...f, id: `look-${L.id}`, values: { ...f.values, ...(L.values || {}) }, colors: { ...f.colors, ...(L.colors || {}) }, choices: { ...f.choices, ...(L.choices || {}) } };
}
