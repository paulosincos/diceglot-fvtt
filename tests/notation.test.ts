// The expected totals are worked out by hand, from what the public documentation of Foundry VTT says.
import assert from 'node:assert/strict';
import test from 'node:test';
import { createEngine, random, rpgdiceroller } from 'diceglot';
import type { Resolved } from 'diceglot';
import { fvtt } from '../src/index.ts';
import { code, engine, faces, total } from './helpers.ts';

type Case = [formula: string, dice: [number, ...number[]][], total: number];
const all = (cases: Case[]) => {
  for (const [formula, dice, expected] of cases) assert.equal(total(formula, dice), expected, formula);
};

test('calculations, with the usual precedence', () => {
  all([
    ['2d8 + 1d6 + 3', [[8, 2, 7], [6, 4]], 16],
    ['1d20 / 4 + 1', [[20, 10]], 3.5],
    ['2 + 3 * 4 - 6 / 2', [], 11],
    ['(2 + 3) * 4', [], 20],
    ['10 - 3 - 2', [], 5],
    ['7 % 4', [], 3],
    ['-1d6 + 10', [[6, 4]], 6],
    ['2 * -3', [], -6],
    ['d12', [[12, 9]], 9],
    ['1.5 * 4', [], 6],
    ['0d6 + 2', [], 2],
  ]);
});

test('a number of dice and of faces that is worked out', () => {
  all([
    ['(1d3)d8', [[3, 2], [8, 5, 6]], 11],
    ['1d(2d6)', [[6, 4, 4], [8, 7]], 7],
    ['(1 + 1)d(2 * 3)', [[6, 1, 6]], 7],
  ]);
});

test('keep and drop', () => {
  all([
    ['3d8k', [[8, 2, 7, 5]], 7],
    ['3d8kh2', [[8, 2, 7, 5]], 12],
    ['3d8kl', [[8, 2, 7, 5]], 2],
    ['3d8kl2', [[8, 2, 7, 5]], 7],
    ['3d8d', [[8, 2, 7, 5]], 12],
    ['3d8dl2', [[8, 2, 7, 5]], 7],
    ['3d8dh', [[8, 2, 7, 5]], 7],
    ['3d8dh2', [[8, 2, 7, 5]], 2],
    ['2d8kh5', [[8, 2, 7]], 9],
    // Fewer dice than the ones to drop: all of them stay.
    ['2d8dl5', [[8, 2, 7]], 9],
    ['2d8dl2', [[8, 2, 7]], 0],
  ]);
});

test('rerolls', () => {
  all([
    ['3d6r', [[6, 1, 4, 1], [6, 1, 5]], 10],
    ['2d6r2', [[6, 2, 1], [6, 2]], 3],
    ['2d6r<3', [[6, 2, 5], [6, 1]], 6],
    ['1d6rr<3', [[6, 2, 1, 2, 5]], 5],
    ['1d6rr', [[6, 1, 1, 3]], 3],
    ['3d6r1=1', [[6, 1, 1, 4], [6, 6]], 11],
    ['3d6r2=1', [[6, 1, 1, 1], [6, 6, 5]], 12],
    ['1d6r<=(1 + 1)', [[6, 2, 4]], 4],
    // The second condition does not go back to the first.
    ['1d6rr=1rr=2', [[6, 2, 1]], 1],
  ]);
});

test('explosions', () => {
  all([
    ['2d6x', [[6, 6, 3], [6, 6, 2]], 17],
    ['2d6x5', [[6, 5, 6], [6, 1]], 12],
    ['1d6x>=5', [[6, 5, 6, 2]], 13],
    ['2d6xo', [[6, 6, 3], [6, 6]], 15],
    ['1d6xo>4', [[6, 5, 6]], 11],
    ['1d6x1=6', [[6, 6, 6]], 12],
    ['1d6x3>=5', [[6, 5, 6, 5, 6]], 22],
    ['1d8x<4kh', [[8, 2, 3, 6]], 6],
  ]);
});

test('min and max replace a value', () => {
  all([
    ['3d6min3', [[6, 1, 3, 5]], 11],
    ['3d6max4', [[6, 1, 5, 6]], 9],
    ['3d6min2max4', [[6, 1, 3, 6]], 9],
  ]);
});

test('counts of successes and of failures', () => {
  all([
    ['4d10cs10', [[10, 10, 9, 10, 1]], 2],
    ['4d10cs=10', [[10, 10, 9, 10, 1]], 2],
    ['4d10cs>7', [[10, 7, 8, 9, 1]], 2],
    ['4d10cs>=7', [[10, 7, 8, 9, 1]], 3],
    ['4d10cs<7', [[10, 7, 6, 9, 1]], 2],
    ['1d100cs<=35', [[100, 35]], 1],
    // Without a target, the largest face for `cs`, and 1 for `cf`.
    ['4d10cs', [[10, 10, 9, 10, 1]], 2],
    ['4d10cf', [[10, 1, 9, 10, 1]], 2],
    ['4d10cf>=9', [[10, 1, 9, 10, 1]], 2],
    ['4d6even', [[6, 2, 3, 6, 1]], 2],
    ['4d6odd', [[6, 2, 3, 5, 1]], 3],
  ]);
});

test('failures that take from the result', () => {
  all([
    ['4d10cs>=7df=1', [[10, 7, 1, 9, 1]], 0],
    ['4d10cs>=7df', [[10, 7, 1, 9, 5]], 1],
    ['1d10cs=10df=1', [[10, 1]], -1],
    ['1d10cs=10df=1', [[10, 5]], 0],
    // A die that is both is a failure.
    ['1d6cs>2df=3', [[6, 3]], -1],
    ['3d6df', [[6, 1, 4, 5]], 8],
    ['3d6df<3', [[6, 1, 2, 5]], 3],
    ['3d6sf<3', [[6, 1, 2, 5]], 2],
    ['3d6sf', [[6, 1, 4, 5]], 8],
    ['4d6kh2sf<4', [[6, 1, 2, 3, 5]], 2],
  ]);
});

test('the margin of success', () => {
  all([
    ['2d6ms8', [[6, 5, 6]], 3],
    ['2d6ms>8', [[6, 1, 2]], -5],
    ['2d6ms8 * 2', [[6, 5, 6]], 6],
    ['20 - 2d6ms8', [[6, 5, 6]], 17],
    ['2d6ms(1d4)', [[6, 5, 6], [4, 3]], 8],
    ['4d6cs>3ms1', [[6, 4, 5, 6, 1]], 2],
  ]);
});

test('modifiers one after the other, from left to right', () => {
  all([
    ['3d10r<5x10cs>=8', [[10, 9, 3, 10], [10, 8], [10, 2]], 3],
    ['2d6x6min2', [[6, 6, 1], [6, 1]], 10],
  ]);
});

test('a die that was dropped does not explode, and is not rolled again', () => {
  // Every die given has to be used, so a draw for a dropped die fails here.
  for (const formula of ['4d6kh1x1', '4d6kh1xo1', '4d6kh1x2=1', '4d6kh1r1', '4d6kh1rr1', '4d6kh1r2=1']) assert.equal(total(formula, [[6, 1, 2, 3, 4]]), 4, formula);
  assert.equal(total('4d6kl1x1', [[6, 1, 2, 3, 4, 5]]), 6);
  assert.equal(total('4d6dl1x4', [[6, 1, 2, 3, 4, 5]]), 14);
  assert.equal(total('4d6x1kh1', [[6, 1, 2, 3, 4, 5]]), 5);
});

test('Fate dice and coins', () => {
  all([
    ['4df', [[3, 1, 3, 3, 2]], 1],
    ['4dfkh2', [[3, 1, 3, 3, 2]], 2],
    ['4df + 2', [[3, 1, 1, 2, 2]], 0],
    ['4dc', [[2, 1, 2, 2, 1]], 2],
    ['3dcc1', [[2, 2, 2, 1]], 2],
    ['3dcc0', [[2, 2, 2, 1]], 1],
  ]);
});

test('pools compare the total of each expression', () => {
  all([
    ['{2d6, 1d8}kh', [[6, 2, 3], [8, 7]], 7],
    ['{2d6, 1d8}kl', [[6, 2, 3], [8, 7]], 5],
    ['{1d20, 10}kh + 5', [[20, 4]], 15],
    ['{1d8x, 1d6x}kh', [[8, 5], [6, 6, 3]], 9],
    ['{2d6, 1d8, 3}dl', [[6, 2, 3], [8, 7]], 12],
    ['{2d6, 1d8, 3}dh2', [[6, 2, 3], [8, 7]], 3],
    ['{2d6, 1d8, 1d10}cs>6', [[6, 2, 3], [8, 7], [10, 8]], 2],
    ['{2d6, 1d8}cf<6', [[6, 2, 3], [8, 7]], 1],
    ['{2d6, 1d8}', [[6, 2, 3], [8, 7]], 12],
    ['{4d6kh3, 4d6kh3}', [[6, 1, 2, 3, 4], [6, 6, 6, 6, 1]], 27],
    // One expression is one piece, and not the dice in it.
    ['{3d6}kh', [[6, 1, 2, 3]], 6],
    ['{3d6}kl2', [[6, 1, 2, 3]], 6],
    ['{3d6}kh0', [[6, 1, 2, 3]], 0],
    ['{3d6}dl', [[6, 1, 2, 3]], 0],
    ['{3d6}dl2', [[6, 1, 2, 3]], 6],
    ['{3d6}cs>5', [[6, 1, 2, 3]], 1],
    ['{3d6 + 1}cs7', [[6, 1, 2, 3]], 1],
    ['{2d6 + 1d8}cf<9', [[6, 2, 3], [8, 7]], 0],
    ['{{2d6, 1d8}kh}cs>6', [[6, 2, 3], [8, 7]], 1],
    ['{12}cs>5', [], 1],
  ]);
});

test('the modifiers of a pool act from left to right, as the ones of dice do', () => {
  const dice: [number, ...number[]][] = [[6, 1, 2, 6]];
  assert.equal(total('{1d6, 1d6, 1d6}dh1kh1', dice), 2);
  assert.equal(total('3d6dh1kh1', dice), 2);
  assert.equal(total('{1d6, 1d6, 1d6}kh2dl1', dice), 6);
  assert.equal(total('{1d6, 1d6, 1d6}dl1kl1', dice), 2);
  assert.equal(total('{1d6, 1d6, 1d6}kh1dh1', dice), 0);
  assert.equal(total('{1d6, 1d6, 1d6}dh1kh2cs>1', dice), 1);
  assert.equal(engine.rollTotal('{1d6, 1d8, 1d10}dh1kh1', { average: true }), 4.5);
});

test('functions', () => {
  all([
    ['floor(1d10 / 3)', [[10, 8]], 2],
    ['ceil(1d10 / 3)', [[10, 8]], 3],
    ['round(1d10 / 3)', [[10, 8]], 3],
    ['abs(1d6 - 10)', [[6, 4]], 6],
    ['max(2d6, 1d8, 3)', [[6, 2, 3], [8, 7]], 7],
    ['min(2d6, 1d8)', [[6, 2, 3], [8, 7]], 5],
    ['pow(2, 1d4)', [[4, 3]], 8],
    ['sqrt(16) + trunc(2.7)', [], 6],
  ]);
  assert.equal(code('floor()'), 'functionArgs');
  assert.equal(code('pow(2)'), 'functionArgs');
  assert.equal(code('sqrt(0 - 1)'), 'notFinite');
  assert.equal(code('random()'), 'unknownFunction');
});

test('data paths ask the program, in any place of a number', () => {
  const values: Record<string, Resolved> = { 'abilities.dex.mod': 3, prof: 2, die: 8, saved: { formula: '1d6 + 1', notation: 'fvtt' } };
  const resolve = (name: string) => values[name];
  const at = (formula: string, dice: [number, ...number[]][]) => total(formula, dice, { resolve });
  assert.equal(at('1d20 + @abilities.dex.mod', [[20, 10]]), 13);
  assert.equal(at('(@prof)d6', [[6, 2, 3]]), 5);
  assert.equal(at('1d@die', [[8, 7]]), 7);
  assert.equal(at('3d6cs<=(@prof)', [[6, 1, 2, 3]]), 2);
  assert.equal(at('3d6cs<=@prof', [[6, 1, 2, 3]]), 2);
  assert.equal(at('2d6ms@prof', [[6, 1, 5]]), 4);
  assert.equal(at('@prof-1', []), 1);
  // A path that gives a formula is worth its result, as if it were in parentheses.
  assert.equal(at('2 * @saved', [[6, 4]]), 10);
  assert.equal(code('1d20 + @nothing', { resolve }), 'unknownName');
});

test('flavors and the comment stay in the text', () => {
  const outcome = engine.roll('2d6[slashing] + 1d4 [cold damage] # Sword', { random: faces([6, 3, 4], [4, 2]) });
  assert.equal(outcome.total, 9);
  assert.equal(outcome.comment, 'Sword');
  assert.match(outcome.text, /\[slashing\].*\[cold damage\]/);
  assert.equal(engine.roll('(1d6 + 1)[fire] * 2', { random: faces([6, 3]) }).total, 8);
  assert.equal(engine.roll('{1d6[fire], 2}kh', { random: faces([6, 3]) }).total, 3);
});

test('the breakdown shows the formula as it was written', () => {
  const text = (formula: string, ...dice: [number, ...number[]][]) => engine.roll(formula, { random: faces(...dice) }).text;
  assert.equal(text('2d6ms8 + 1', [6, 5, 6]), '2d6ms8 + 1 = [5, 6]ms8 + 1 = 4');
  assert.equal(text('3d8dl', [8, 2, 7, 5]), '3d8dl = [2d, 7, 5] = 12');
  assert.equal(text('{3d6}kh', [6, 1, 2, 3]), '{3d6}kh = {[1, 2, 3]} = 6');
});

test('an average works for sums, and is refused for counts', () => {
  assert.equal(engine.rollTotal('2d6dl + 1', { average: true }), 4.5);
  assert.equal(engine.rollTotal('2d6r1=1x', { average: true }), 7);
  for (const formula of ['3d6cs', '3d6even', '3d6df', '3d6sf', '4dc']) assert.equal(code(formula, { average: true }), 'noAverage', formula);
});

test('the program can add modifiers', () => {
  const double = { takes: 'nothing', required: false, groups: false, average: false, apply: (dice: { score(points: (value: number) => number): void }) => dice.score((value) => value * 2) } as const;
  assert.equal(total('2d6double', [[6, 1, 5]], { modifiers: { add: { double } } }), 12);
  assert.equal(code('2d6double'), 'unknownModifier');
});

test('a wrong formula says what is wrong', () => {
  const wrong: Record<string, string> = {
    '': 'empty',
    '# only a comment': 'empty',
    '1d6 +': 'endsEarly',
    '1d': 'missingFaces',
    '1d0': 'noFaces',
    '1.5d6': 'wholeDice',
    '(1d6': 'missingClose',
    '1d6)': 'unmatchedClose',
    '{1d6': 'missing',
    '1d6[fire': 'missingBracket',
    '1d6zz': 'unknownModifier',
    '1d6X': 'unknownModifier',
    '4dfcs1': 'modifierDice',
    '4dfx': 'modifierDice',
    '{1d6, 2}x': 'modifierGroup',
    '1d6cs>': 'conditionNumber',
    '1d(1d6)cs': 'conditionNumber',
    '{1d6, 2}cs': 'conditionNumber',
    '1d6ms': 'conditionNumber',
    '1d6ms<3': 'conditionNumber',
    '2d6min': 'conditionNumber',
    '2d6max + 1': 'conditionNumber',
    '2d6minkh': 'conditionNumber',
    '4dfr=-': 'conditionNumber',
    '1d6x0=6': 'unexpected',
    '1d6rr2=1': 'unexpected',
    '1d20 fire': 'unexpected',
    '1d6 1d6': 'unexpected',
    strength: 'unexpected',
    '@': 'endsEarly',
  };
  for (const [formula, expected] of Object.entries(wrong)) assert.equal(code(formula), expected, formula);
});

test('what would roll in another way is refused (Safeguard SF2)', () => {
  for (const formula of ['10d6cs=6x6', '4d6cs>3kh2', '4d6cs>3cf1', '4d6evendf1', '4d6df1cs6', '4d6ms3ms2', '4d6ms3cs6', '4d6cs6df1df2']) assert.equal(code(formula), 'repeatedModifier', formula);
  for (const formula of ['4d6kh(@n)', '4d6dl@n', '4d6min(2)', '4d6max(1d4)', '{1d6, 2}kh(1)']) {
    const result = engine.tryRoll(formula);
    assert.equal(result.ok ? null : result.error.code, 'writtenNumber', formula);
    assert.match(result.ok ? '' : result.error.text, /^"\w+" needs a written number/, formula);
  }
});

test('what never ends stops at the limits of the roll (Safeguard SF1)', () => {
  assert.equal(code('1d1x'), 'tooManyDice');
  assert.equal(code('1d1rr'), 'tooManyDice');
  assert.equal(code('1d1x1000000=1'), 'tooManyDice');
});

test('a long text and a deep one are refused (Safeguards S5, S6 and S21)', () => {
  assert.equal(code('1'.repeat(1_000_000)), 'tooLong');
  for (const [open, close] of [['(', ')'], ['{', '}'], ['-', ''], ['abs(', ')'], ['1d(', ')'], ['1d6x>(', ')']]) assert.equal(code(open.repeat(110) + '1' + close.repeat(110)), 'tooDeep', open);
});

test('a roll can be edited, and the dice that fell stay', () => {
  for (const [formula, dice] of [['2d6ms8 + 1d4', [[6, 5, 6], [4, 2]]], ['{1d20, 10}kh + 3', [[20, 15]]], ['3d8dl + @x', [[8, 2, 7, 5]]], ['4d6even', [[6, 1, 2, 3, 4]]]] as [string, [number, ...number[]][]][]) {
    const options = { resolve: () => 2 };
    const before = engine.roll(formula, { ...options, random: faces(...dice) });
    const again = engine.roll(engine.edit(before), { ...options, random: random.sequence([]) });
    assert.equal(again.total, before.total, formula);
  }
});

test('no text throws anything but the error of a formula', () => {
  const next = random.seeded(7);
  const pieces = ['d', '6', '2', '1d8', 'kh', 'dl', 'r', 'x', 'xo', 'cs', 'df', 'sf', 'ms', 'even', 'min', 'c', 'f', '>=', '=', '+', '-', '*', '(', ')', '{', '}', ',', '[a]', '@a.b', '#', ' ', 'max(', '.', '$'];
  let rolled = 0;
  for (let i = 0; i < 60_000; i++) {
    const formula = Array.from({ length: 1 + (i % 9) }, () => pieces[Math.floor(next.next() * pieces.length)]).join('');
    // `tryRoll` gives a failure for a wrong formula, and throws for a mistake of the notation.
    if (engine.tryRoll(formula, { random: next, resolve: () => 3, limits: { dice: 200 } }).ok) rolled++;
  }
  assert.ok(rolled > 1000, `only ${rolled} formulas were rolled`);
});

/** What the error of a formula carries, or null when it rolls. */
const error = (formula: string) => {
  const result = engine.tryRoll(formula);
  return result.ok ? null : result.error.vars;
};

test('the operators need no spaces, and spaces may come first', () => {
  assert.deepEqual(['3*2', '6/2', '7%4', '3+2', '3-2'].map((formula) => total(formula)), [6, 3, 3, 5, 1]);
  assert.equal(total(' 2d6', [[6, 3, 4]]), 7);
});

test('of two equal arguments, min and max take the first', () => {
  for (const name of ['min', 'max']) assert.equal(engine.roll(`${name}(1d1,1d1)`).breakdown, `${name}([1],[1d])`);
});

test('an error says the condition, and the place, of what is wrong', () => {
  assert.deepEqual(error('2d6x>'), { condition: 'x>' });
  assert.deepEqual(error('2d6zz'), { name: 'zz', pos: 4 });
});

test('the longest and the deepest formula are read, and one more is not', () => {
  assert.deepEqual([code('2d6', { limits: { length: 3 } }), code('2d6', { limits: { length: 2 } })], [null, 'tooLong']);
  assert.deepEqual([code('(1)', { limits: { depth: 2 } }), code('(1)', { limits: { depth: 1 } })], [null, 'tooDeep']);
});

test('the letters are cut into the fewest modifiers, so odd and even are found after another one', () => {
  all([
    ['3d6xodd', [[6, 6, 1, 4, 3]], 2],
    ['3d6x6odd', [[6, 6, 1, 4, 3]], 2],
    ['3d6xeven', [[6, 6, 1, 4, 3]], 2],
    ['2d6xoodd', [[6, 6, 1, 6]], 1],
    ['3d6kodd', [[6, 1, 3, 5]], 1],
    ['3d6rodd', [[6, 1, 3, 2, 4]], 1],
    ['3d6dodd', [[6, 1, 3, 2]], 1],
    ['4d6dd', [[6, 1, 2, 3, 4]], 7],
    ['3d6dldh', [[6, 1, 3, 5]], 3],
    ['1d20xokh', [[20, 20, 3]], 20],
  ]);
});

test('a modifier of the program can be next to another one, and never changes a formula without it', () => {
  const top = { takes: 'nothing', required: false, groups: true, average: false, apply: () => undefined } as const;
  const modifiers = { add: { top } };
  for (const formula of ['4d6topkh1', '4d6kh1top', '4d6khtop', '{1d6, 1d8}topkh']) assert.equal(code(formula, { modifiers }), null, formula);
  assert.equal(total('4d6topkh1', [[6, 1, 2, 3, 4]], { modifiers }), 4);
  assert.equal(total('3d6xodd', [[6, 6, 1, 4, 3]], { modifiers }), 2);
  assert.equal(code('4d6topkh1'), 'unknownModifier');
});

test('an error names the modifier that is wrong, and not a piece of it', () => {
  assert.deepEqual(error('{1d6,1d6}df1'), { name: 'df' });
  assert.deepEqual(error('{1d6,1d6}cs>5df1'), { name: 'df' });
  assert.deepEqual(error('{1d6,1d6}khx'), { name: 'x' });
  assert.deepEqual(error('{1d6,1d6}zz'), { name: 'zz', pos: 10 });
  assert.deepEqual(error('4d6khq1'), { name: 'q', pos: 6 });
});

test('a piece that left a pool of one expression is not counted', () => {
  all([
    ['{3d6}dl1cs>5', [[6, 1, 2, 3]], 0],
    ['{3d6}kh0cs>5', [[6, 1, 2, 3]], 0],
    ['{3d6}dlkh1cf>5', [[6, 1, 2, 3]], 0],
    ['{3d6}dl2cs>5', [[6, 1, 2, 3]], 1],
    ['{3d6}kh1cs>5', [[6, 1, 2, 3]], 1],
    ['{1d6, 1d6}dl2cs>1', [[6, 2, 3]], 0],
  ]);
});

test('a target can be below zero, after a comparison', () => {
  all([
    ['4dfr=-1', [[3, 1, 2, 3, 1], [3, 3, 2]], 2],
    ['4dfrr<=-1', [[3, 1, 2, 3, 3], [3, 1, 2]], 2],
    ['4dfr=(-1)', [[3, 1, 2, 3, 3], [3, 3]], 3],
    ['{1d6 - 5, 2}cs>-1', [[6, 3]], 1],
    // Without a comparison, the sign is the one of a calculation.
    ['4d6cs-1', [[6, 6, 6, 1, 2]], 1],
  ]);
});

test('each function of the page gives the value of its name', () => {
  const values: [formula: string, value: number][] = [
    ['acos(1)', 0], ['asin(1)', Math.PI / 2], ['atan(1)', Math.PI / 4], ['atan2(1, 2)', Math.atan2(1, 2)], ['cbrt(27)', 3], ['cos(0)', 1], ['exp(1)', Math.E], ['hypot(3, 4)', 5],
    ['log(10)', Math.LN10], ['log10(1000)', 3], ['log2(8)', 3], ['sign(-5)', -1], ['sin(0)', 0], ['sin(1)', Math.sin(1)], ['tan(1)', Math.tan(1)],
  ];
  for (const [formula, value] of values) assert.ok(Math.abs((total(formula) as number) - value) < 1e-9, formula);
});

test('the highlight, the remainder and a count with a fraction', () => {
  const highlight = (formula: string, ...dice: [number, ...number[]][]) => engine.roll(formula, { random: faces(...dice) }).highlight;
  assert.deepEqual([highlight('1d20 + 1', [20, 20]), highlight('1d20', [20, 1]), highlight('2d20', [20, 20, 1]), highlight('1d20', [20, 7])], ['max', 'min', 'mixed', null]);
  assert.equal(highlight('4df', [3, 3, 3, 1, 1]), null);
  assert.equal(total('-7 % 4'), -3);
  assert.equal(total('(5 / 2)d6', [[6, 1, 2, 3]]), 6);
  assert.equal(total('4dfr', [[3, 1, 2, 3, 3, 3]]), 3);
  assert.equal(code('2d6ms>=12'), 'conditionNumber');
});

test('what can never happen gives a note, and the roll goes on', () => {
  const notes = (formula: string) => engine.roll(formula, { limits: { dice: 100 } }).notes.map(({ code, vars }) => [code, vars]);
  assert.deepEqual(notes('3d6x10'), [['neverMatches', { text: 'x10', pos: 4 }]]);
  assert.deepEqual(notes('1 + 4d6kh3rr=7'), [['neverMatches', { text: 'rr=7', pos: 11 }]]);
  for (const formula of ['3d6xo0', '3d6r<1', '3d6xo>6', '3d6xo>=7', '3d6r<=0', '3d6xo=2.5', '4dfr=2', '4dfr<-1']) assert.deepEqual(notes(formula).map(([code]) => code), ['neverMatches'], formula);
  for (const formula of ['3d6xo', '3d6xo6', '3d6xo>5', '3d6xo>=6', '3d6r<2', '3d6r<=1', '4dfr=-1', '4dfr<0', '3d6min8r8', '3d(6)xo10', '3d6xo(10)']) assert.deepEqual(notes(formula), [], formula);
});

test('the dice that a count of the package looks at have its mark', () => {
  const shown = (formula: string, ...values: number[]) => engine.roll(formula, { random: faces([6, ...values]) }).breakdown;
  assert.equal(shown('4d6even', 1, 2, 3, 4), '[1, 2*, 3, 4*]');
  assert.equal(shown('4d6odd', 1, 2, 3, 4), '[1*, 2, 3*, 4]');
  assert.equal(shown('4d6df1', 1, 2, 1, 4), '[1-, 2, 1-, 4]');
  assert.equal(shown('4d6sf<=2', 1, 2, 3, 4), '[1-, 2-, 3, 4]');
  // A die that is out counts for nothing.
  assert.equal(shown('3d6dh1even', 2, 6, 4), '[2*, 6d, 4*]');
});

test('a modifier that is not for these dice says which dice they are', () => {
  const error = (formula: string) => {
    const result = engine.tryRoll(formula);
    return result.ok ? null : [result.error.code, result.error.vars];
  };
  assert.deepEqual(error('1 + 4dfkhx'), ['modifierDice', { name: 'x', pos: 10, dice: '4df' }]);
  assert.deepEqual(error('3dckh1'), ['modifierDice', { name: 'kh', pos: 4, dice: '3dc' }]);
  assert.deepEqual(error('(2)d6c'), ['modifierDice', { name: 'c', pos: 6, dice: '(2)d6' }]);
  assert.deepEqual(error('4d6q'), ['unknownModifier', { name: 'q', pos: 4 }]);
});

test('the error of another notation suggests this one, when it reads the formula', () => {
  const other = createEngine({ notation: [rpgdiceroller, fvtt] });
  const suggested = (formula: string) => {
    const result = other.tryRoll(formula);
    return result.ok ? null : result.otherNotation;
  };
  assert.equal(suggested('4d6rr1kh3'), 'fvtt');
  assert.equal(suggested('4d6??'), undefined);
});
