/**
 * What the notation page says, line by line, and rules that hold for any formula. The formulas of the second part come from
 * the grammar, so almost all of them have dice and modifiers.
 */
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';

import { createEngine, obsidiandiceroller, random } from 'diceglot';
import type { RandomSource } from 'diceglot';
import { fvtt } from '../src/index.ts';
import { code, engine, total } from './helpers.ts';

const page = readFileSync(new URL('../docs/notation.md', import.meta.url), 'utf8');

type Dice = [sides: number, ...values: number[]][];
/** The text of the page, a formula, its dice, and the total that the text says. A die of three faces shows -1, 0 or 1 as 1, 2 or 3. */
const SAYS: [text: string, formula: string, dice: Dice, total: number][] = [
  ['| Fate dice, from -1 to 1 | `4df` |', '4df', [[3, 1, 1, 2, 3]], -1],
  ['| Coins, which count the heads | `3dc`', '3dc', [[2, 2, 1, 2]], 2],
  ['`3dcc1` for heads and `3dcc0` for tails', '3dcc1', [[2, 2, 1, 2]], 2],
  ['`3dcc1` for heads and `3dcc0` for tails', '3dcc0', [[2, 2, 1, 2]], 1],
  ['`6d6xodd` is `x` and `odd`', '3d6xodd', [[6, 6, 1, 3, 5]], 3],
  ['| `kh2` or `k2`, `kl2` | keeps the two highest, or the two lowest |', '4d6kh2', [[6, 1, 5, 3, 4]], 9],
  ['| `kh2` or `k2`, `kl2` | keeps the two highest, or the two lowest |', '4d6k2', [[6, 1, 5, 3, 4]], 9],
  ['| `kh2` or `k2`, `kl2` | keeps the two highest, or the two lowest |', '4d6kl2', [[6, 1, 5, 3, 4]], 4],
  ['| `dl2` or `d2`, `dh2` | drops the two lowest, or the two highest.', '4d6dl2', [[6, 1, 5, 3, 4]], 9],
  ['| `dl2` or `d2`, `dh2` | drops the two lowest, or the two highest.', '4d6d2', [[6, 1, 5, 3, 4]], 9],
  ['| `dl2` or `d2`, `dh2` | drops the two lowest, or the two highest.', '4d6dh2', [[6, 1, 5, 3, 4]], 4],
  ['With fewer dice than that, all of them stay', '2d6dl3', [[6, 1, 5]], 6],
  ['| `r<3` | rolls a die again, once |', '3d6r<3', [[6, 2, 1, 3, 1, 6]], 10],
  ['| `r2=1` | does it only for the first two dice that show a 1 |', '4d6r2=1', [[6, 1, 5, 1, 4, 1, 1]], 11],
  ['| `rr<3` | rolls a die again until it does not match |', '1d6rr<3', [[6, 2, 1, 2, 4]], 4],
  ['| `x`, `x>=9` | explodes: one more die for each match, and for the matches of the new ones |', '1d6x', [[6, 6, 6, 2]], 14],
  ['| `x`, `x>=9` | explodes: one more die for each match, and for the matches of the new ones |', '1d10x>=9', [[10, 9, 10, 8]], 27],
  ['| `x3>=9`, `xo` | the same, at most three times for each die, or once |', '1d10x3>=9', [[10, 9, 9, 9, 9]], 36],
  ['| `x3>=9`, `xo` | the same, at most three times for each die, or once |', '1d6xo', [[6, 6, 6]], 12],
  ['| `min2`, `max5` | a lower value becomes 2, a higher one becomes 5 |', '3d6min2', [[6, 1, 3, 6]], 11],
  ['| `min2`, `max5` | a lower value becomes 2, a higher one becomes 5 |', '3d6max5', [[6, 1, 3, 6]], 9],
  ['| `cs>=8`, `cf<3` | counts the dice that match |', '3d10cs>=8', [[10, 8, 7, 10]], 2],
  ['| `cs>=8`, `cf<3` | counts the dice that match |', '3d10cf<3', [[10, 2, 3, 1]], 2],
  ['| `even`, `odd` | counts the even or the odd dice |', '3d6even', [[6, 2, 3, 6]], 2],
  ['| `even`, `odd` | counts the even or the odd dice |', '3d6odd', [[6, 2, 3, 6]], 1],
  ['| `cs>=6df=1` | counts, and takes 1 for each failure |', '4d10cs>=6df=1', [[10, 6, 9, 1, 3]], 1],
  ['| `df=1` | alone, adds the dice, and a failure is worth -1 |', '3d6df=1', [[6, 1, 4, 5]], 8],
  ['| `sf<3` | adds the dice, and subtracts the ones that are failures |', '3d6sf<3', [[6, 2, 4, 5]], 7],
  ['| `ms12` or `ms>12` | the total less 12 |', '3d6ms12', [[6, 2, 4, 5]], -1],
  ['| `ms12` or `ms>12` | the total less 12 |', '3d6ms>12', [[6, 2, 4, 5]], -1],
  ['With no sign, it is `=`: `cs20`', '2d20cs20', [[20, 20, 19]], 1],
  ['the number can be below zero: `4dfr=-1`', '2dfr=-1', [[3, 1, 2, 3]], 1],
  ['`x` and `cs` look at the largest face', '2d6cs', [[6, 6, 5]], 1],
  ['and `r`, `rr`, `cf`, `df` and `sf` at the 1', '2d6r', [[6, 1, 2, 5]], 7],
  ['and `r`, `rr`, `cf`, `df` and `sf` at the 1', '2d6rr', [[6, 1, 2, 1, 5]], 7],
  ['and `r`, `rr`, `cf`, `df` and `sf` at the 1', '2d6cf', [[6, 1, 2]], 1],
  ['and `r`, `rr`, `cf`, `df` and `sf` at the 1', '2d6df', [[6, 1, 2]], 1],
  ['and `r`, `rr`, `cf`, `df` and `sf` at the 1', '2d6sf', [[6, 1, 2]], 1],
  ['**`x3` and `r2` alone** mean `x=3` and `r=2`', '1d6x3', [[6, 3, 3, 4]], 10],
  ['**`x3` and `r2` alone** mean `x=3` and `r=2`', '1d6r2', [[6, 2, 5]], 5],
  ['`k`, `kh`, `kl`, `d`, `dl` and `dh` alone are of one die', '3d6k', [[6, 1, 5, 3]], 5],
  ['`k`, `kh`, `kl`, `d`, `dl` and `dh` alone are of one die', '3d6kl', [[6, 1, 5, 3]], 1],
  ['`k`, `kh`, `kl`, `d`, `dl` and `dh` alone are of one die', '3d6d', [[6, 1, 5, 3]], 8],
  ['`k`, `kh`, `kl`, `d`, `dl` and `dh` alone are of one die', '3d6dh', [[6, 1, 5, 3]], 4],
  ['With no modifier, the pool is the sum', '{2d6, 1d8}', [[6, 1, 5], [8, 7]], 13],
  ['| Pools | `{2d6, 1d8}kh` |', '{2d6, 1d8}kh', [[6, 1, 5], [8, 7]], 7],
  ['`{3d6}kh` is the total of the three dice', '{3d6}kh', [[6, 1, 5, 3]], 9],
  ['| A die that is a success and a failure | Nothing | A failure |', '2d6cs>3df>3', [[6, 4, 2]], -1],
  ['The limit is for each die', '2d6x1=6', [[6, 6, 6, 6, 6]], 24],
  ['The limit is for all the dice of the term', '2d6r1=1', [[6, 1, 1, 4]], 5],
  ['Only the dice that are kept explode, or are rolled again', '2d6kh1x1', [[6, 1, 3]], 3],
  ['Below zero rolls nothing, and a fraction is rounded', '(1 - 3)d6', [], 0],
  ['Below zero rolls nothing, and a fraction is rounded', '(5 / 2)d6', [[6, 1, 2, 3]], 6],
];

test('each value that the page says is the one of the notation', () => {
  for (const [text, formula, dice, expected] of SAYS) {
    assert.ok(page.includes(text), `the page does not say: ${text}`);
    assert.equal(total(formula, dice), expected, `${formula}: ${text}`);
  }
});

test('what the page says that is refused is refused', () => {
  const options = { resolve: () => 2 };
  const refused = page.split('\n## What is refused\n')[1].split('\n## ')[0];
  const examples = ['10d6cs=6x6', '4d6kh(@n)', '1D20', '4dF', '4d6min'];
  for (const formula of examples) {
    assert.ok(refused.includes(`\`${formula}\``), formula);
    assert.notEqual(code(formula, options), null, formula);
  }
  assert.ok(refused.includes('`10d6x6cs=6`'));
  assert.equal(code('10d6x6cs=6'), null);
  for (const formula of ['{1d6, 2}cs', '{1d6, 2}cf']) assert.equal(code(formula), 'conditionNumber', formula);
});

test('a function that gives no finite number is an error, also when what is around it would hide it', () => {
  for (const formula of ['1 / pow(10, 400)', '1 / hypot(1e308, 1e308)'.replaceAll('1e308', 'pow(10, 308.2)')]) assert.equal(code(formula), 'notFinite', formula);
});

test('the error of a formula of another notation says which one reads it', () => {
  const got = createEngine({ notation: [fvtt, obsidiandiceroller] }).tryRoll('1d66%');
  assert.equal(!got.ok && got.otherNotation, 'obsidiandiceroller');
});

test('a modifier of a program cannot have the name of one of the notation', () => {
  const triple = { takes: 'nothing', apply: () => undefined } as never;
  for (const name of ['kh', 'xo', 'even', 'ms']) assert.throws(() => engine.with({ modifiers: { add: { [name]: triple } } }).tryRoll('1d6'), /as modifiers of the notation|cannot be a modifier name/, name);
});

const draw = random.seeded('fvtt', 'mulberry32');
const int = (from: number, to: number): number => from + Math.floor(draw.next() * (to - from + 1));
const pick = <T>(list: readonly T[]): T => list[int(0, list.length - 1)];
const keep = (count: number): string => pick(['k', 'kh', 'kl', 'd', 'dl', 'dh']) + pick(['', String(int(1, count))]);

function dice(): string {
  const count = int(1, 5);
  const sides = pick([4, 6, 8, 20]);
  const few = (): string => pick(['<', '<=', '=']) + int(1, 2);
  const many = (): string => pick(['>', '>=', '=']) + int(sides - 1, sides);
  let text = `${count}${pick(['d', 'd', ' d']).trim()}${sides}`;
  for (let left = pick([0, 1, 1, 2, 3]); left > 0; left--) text += pick([() => 'r' + few(), () => 'rr' + few(), () => 'x' + many(), () => 'xo' + many(), () => `x2${many()}`, () => keep(count), () => `min${int(1, sides)}`, () => `max${int(sides - 1, sides)}`])();
  return text + pick([() => '', () => '', () => 'cs' + many(), () => 'cf' + few(), () => `cs${many()}df${few()}`, () => 'even', () => 'odd', () => 'sf' + few(), () => 'df' + few(), () => `ms${int(2, 12)}`, () => '[fire]'])();
}
const value = (depth: number): string =>
  pick([dice, dice, dice, () => String(int(1, 12)), () => '@str', () => `${int(1, 4)}df${pick(['', 'kh', 'r=-1'])}`, () => `${int(1, 4)}dc`, () => (depth > 2 ? '2.5' : `(${sum(depth + 1)})`), () => (depth > 2 ? 'd20' : `{${sum(depth + 1)}, ${sum(depth + 1)}}${pick(['', 'kh', 'kl', 'cs>3'])}`), () => (depth > 2 ? 'd12' : `${pick(['floor', 'abs', 'round'])}(${sum(depth + 1)} / 3)`), () => `max(${dice()}, 3)`, () => '(1d4)d6'])();
function sum(depth = 0): string {
  let text = value(depth);
  for (let left = pick([0, 1, 1, 2]); left > 0; left--) text += pick([' + ', ' - ', ' * ', '+', '-']) + value(depth);
  return text;
}

test('the rules that hold for any formula', async () => {
  const seen = new Set<string>();
  let wrong = 0;
  for (let seed = 1; seed <= 3000; seed++) {
    const text = sum() + pick(['', '', '', ' / 3', ' % 4', ' # a note']);
    seen.add(text);
    const options = (next: RandomSource = random.seeded(seed, 'mulberry32')) => ({ random: next, resolve: () => 3 });
    assert.equal(code(text, options()), null, text);
    const first = engine.roll(text, options());
    const same = (other: typeof first, what: string): void => assert.deepEqual([other.total, other.breakdown, other.highlight], [first.total, first.breakdown, first.highlight], `${what}: ${text} (${seed})`);
    same(engine.roll(text, options(random.sequence(first.draws))), 'the same numbers give the same roll');
    if (seed % 10 === 0) same(await engine.rollAsync(text, options()), 'rollAsync gives what roll gives');
    const again = engine.roll(engine.edit(first), options(random.sequence([])));
    assert.ok(Math.abs((again.total ?? NaN) - (first.total ?? NaN)) < 1e-9, `an edit that changes nothing keeps the dice: ${text} (${seed}): ${first.total}, ${again.total}`);
    // One character less: the error, when there is one, points inside the text.
    const at = int(0, text.length - 1);
    const cut = text.slice(0, at) + text.slice(at + 1);
    const got = engine.tryRoll(cut, options());
    if (got.ok) continue;
    wrong++;
    const { pos } = got.error.vars as { pos?: number };
    assert.ok(pos === undefined || (pos >= 1 && pos <= cut.length + 1), `${cut}: the place is ${pos}`);
  }
  assert.ok(seen.size > 2500 && wrong > 300, `${seen.size} different formulas, and ${wrong} errors`);
});

test('the dice that one modifier keeps are the ones that another drops', () => {
  for (let seed = 1; seed <= 300; seed++) {
    const count = int(2, 8);
    const kept = int(1, count - 1);
    const roll = (modifier: string): number => engine.roll(`${count}d6${modifier}`, { random: random.seeded(seed, 'mulberry32') }).total ?? NaN;
    assert.equal(roll(`kh${kept}`) + roll(`dh${kept}`), roll(''), `${count}d6, ${kept}`);
    assert.equal(roll(`kl${kept}`) + roll(`dl${kept}`), roll(''), `${count}d6, ${kept}`);
    assert.equal(roll('cs>3') + roll('cf<=3'), count, `${count}d6`);
    assert.equal(roll('even') + roll('odd'), count, `${count}d6`);
  }
});
