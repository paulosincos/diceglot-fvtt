// The documentation is tested: the code of the README gives what it says, the formulas of the notation page are read,
// and the links to files of the package point to something.
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import test from 'node:test';
import { fileURLToPath } from 'node:url';
import * as diceglot from 'diceglot';
import { fvtt } from '../src/index.ts';
import { code } from './helpers.ts';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const read = (file: string) => readFileSync(resolve(ROOT, file), 'utf8');
const files = ['README.md', 'CHANGELOG.md', ...readdirSync(resolve(ROOT, 'docs')).map((file) => `docs/${file}`)];

test('the code of the README runs, and gives the values it says', () => {
  const [, block] = /```ts\n([\s\S]*?)```/.exec(read('README.md')) ?? [];
  let checked = 0;
  // The example has no types, so it is JavaScript once the imports are out.
  const body = block.replace(/^import .*$/gm, '').replace(/^(.+?); \/\/ → (.+)$/gm, 'equal($1, $2);');
  const equal = (actual: unknown, expected: unknown) => (checked++, assert.deepEqual(actual, expected));
  new Function('createEngine', 'random', 'rpgdiceroller', 'fvtt', 'equal', body)(diceglot.createEngine, diceglot.random, diceglot.rpgdiceroller, fvtt, equal);
  assert.equal(checked, 2);
});

test('the formulas of the notation page are read', () => {
  const page = read('docs/notation.md');
  const [formulas, modifiers] = [/## A formula([\s\S]*?)\n\nThe functions/, /## Modifiers([\s\S]*?)\n\n- \*\*A target/].map((part) => part.exec(page)?.[1] ?? '');
  const inCode = (text: string) => [...text.matchAll(/`([^`]+)`/g)].map(([, found]) => found);
  const options = { resolve: () => 4 };
  const whole = inCode(formulas).filter((text) => !/^[-+*/%]$/.test(text));
  assert.ok(whole.length > 12);
  for (const formula of whole) assert.equal(code(formula, options), null, formula);
  const names = modifiers.split('\n').flatMap((line) => inCode(line.split('|')[1] ?? ''));
  assert.ok(names.length > 18);
  for (const name of names) assert.equal(code(`6d10${name}`, options), null, name);
});

test('every link to a file, or to a part of a page, points to something', () => {
  for (const file of files) {
    for (const [, target] of read(file).matchAll(/\]\((?!https?:)([^)]+)\)/g)) {
      const [path, anchor] = target.split('#');
      const to = path ? resolve(ROOT, dirname(file), path) : resolve(ROOT, file);
      assert.ok(existsSync(to), `${file}: ${target}`);
      if (anchor) assert.ok([...readFileSync(to, 'utf8').matchAll(/^#+ (.+)$/gm)].some(([, title]) => title.toLowerCase().replace(/ /g, '-') === anchor), `${file}: ${target}`);
    }
  }
});
