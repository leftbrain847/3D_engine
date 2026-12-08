// Project skills: each has frontmatter whose name matches its folder and a description, and its scripts parse.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { execFileSync } from 'node:child_process';

const dir = new URL('../.claude/skills/', import.meta.url);
test('project skills are well formed', () => {
  const names = readdirSync(dir);
  assert.ok(names.length >= 3);
  for (const n of names) {
    const md = readFileSync(new URL(`${n}/SKILL.md`, dir), 'utf8');
    const fm = md.match(/^---\n([\s\S]*?)\n---\n/);
    assert.ok(fm, `${n}: frontmatter`);
    assert.match(fm[1], new RegExp(`^name: ${n}$`, 'm'), `${n}: name matches folder`);
    assert.match(fm[1], /^description: .{40,}$/m, `${n}: description`);
    const script = new URL(`${n}/render.mjs`, dir);
    if (existsSync(script)) execFileSync(process.execPath, ['--check', script.pathname]);
  }
});
