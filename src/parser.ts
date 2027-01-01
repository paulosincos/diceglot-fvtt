import { DiceError, MAX_NUMBER, TextReader, isDigit, isNameStart, isWord, message } from 'diceglot';
import type { DiceMessage, Comparison, Faces, FormulaArg, FormulaNode, Notation, ReadContext, NotedReading, StepInput, Target } from 'diceglot';
import { FUNCTIONS } from './functions.ts';
import { deduct, drop, parity, rerollFirst, subtract } from './modifiers.ts';

/*
 * Parser of the dice notation of Foundry VTT, written from its public documentation only. `docs/notation.md` says what
 * each part does, and what the documentation leaves in doubt.
 *
 *   formula  := expr ['#' comment]
 *   expr     := term (('+' | '-') term)*
 *   term     := signed (('*' | '/' | '%') signed)*
 *   signed   := ('+' | '-')* factor
 *   factor   := (number | dice | '(' expr ')' | pool | call | data) flavor*
 *   dice     := [integer | '(' expr ')'] 'd' (integer | '(' expr ')' | data | 'f' | 'c') modifier*
 *   pool     := '{' expr (',' expr)* '}' modifier*
 *   call     := name '(' [expr (',' expr)*] ')'
 *   data     := '@' name ('.' name)*
 *   flavor   := '[' text ']'
 *   modifier := name, and then what it takes: a number, a target, or a number and a target
 *   target   := [comparison] (number | '(' expr ')' | data)
 */

type Kind = 'die' | 'fate' | 'coin' | 'pool';

const KEEP_AND_DROP = ['kh', 'kl', 'k', 'dh', 'dl', 'd'];

/** The modifiers that each kind of term takes. `split` says how the letters of a formula are cut into these names. */
const MODIFIERS: Readonly<Record<Kind, readonly string[]>> = {
  die: [...KEEP_AND_DROP, 'r', 'rr', 'x', 'xo', 'min', 'max', 'cs', 'cf', 'df', 'sf', 'ms', 'even', 'odd'],
  fate: [...KEEP_AND_DROP, 'r', 'rr'],
  coin: ['c'],
  pool: [...KEEP_AND_DROP, 'cs', 'cf'],
};

const ALL_MODIFIERS = [...new Set(Object.values(MODIFIERS).flat())];

const COMPARISONS: readonly Comparison[] = ['>=', '<=', '>', '<', '='];

/** The modifiers after which no other can come, but `df` (after `cs`) and `ms`. */
const COUNTS = new Set(['cs', 'cf', 'df', 'sf', 'ms', 'even', 'odd', 'c']);

// Safeguard SF1 (docs/safeguards.md): the documentation gives no end to `x` and `rr`, so the limits of the roll are the end.
const ENDLESS = MAX_NUMBER;

/** What the modifiers of a term gave. */
interface Modified {
  steps: StepInput[];
  /** `ms`: what is subtracted from the total, and where the text of the modifier starts. */
  margin: { value: FormulaNode; start: number } | null;
}

function parse(text: string, context: ReadContext): NotedReading {
  // Safeguards S5 and S21 (docs/safeguards.md): the length is checked before anything is read.
  if (text.length > context.limits.length) throw new DiceError(message('tooLong', { max: context.limits.length }));
  return new Parser(text, context).run();
}

/** Is this an explosion or a reroll of a face that the dice, from `low` to `high`, do not have? Only for a target that is a written number. */
function neverActs(step: StepInput | undefined, low: number, high: number): boolean {
  if (step?.type !== 'explode' && step?.type !== 'reroll') return false;
  const { targets = [] } = step;
  return targets.length > 0 && targets.every(({ op, value }) => {
    const face = value.type === 'number' ? value.value : value.type === 'sign' && value.sign === '-' && value.expr.type === 'number' ? -value.expr.value : null;
    if (face === null) return false;
    if (op === '=') return face < low || face > high || !Number.isInteger(face);
    if (op === '>' || op === '>=') return op === '>' ? high <= face : high < face;
    return op === '<' ? low >= face : low > face;
  });
}

class Parser {
  private readonly r: TextReader;
  private readonly context: ReadContext;
  private depth = 0;
  /** Where the last part of the formula ended, spaces not included. */
  private end = 0;
  /** What the person should know of a formula that rolls. */
  private readonly notes: DiceMessage[] = [];

  constructor(text: string, context: ReadContext) {
    this.r = new TextReader(text);
    this.context = context;
  }

  run(): NotedReading {
    const { r } = this;
    r.skipSpaces();
    if (r.done || r.peek() === '#') throw new DiceError(message('empty'));
    const tree = this.expr();
    if (!r.done && r.peek() !== '#') throw r.peek() === ')' ? new DiceError(message('unmatchedClose')) : r.unexpected();
    return { tree, end: this.end, notes: this.notes };
  }

  // Calculations. Each one leaves the cursor after the spaces that follow it.

  private expr(): FormulaNode {
    this.deeper();
    let left = this.term();
    for (let c = this.r.peek(); c === '+' || c === '-'; c = this.r.peek()) {
      this.skip(1);
      left = this.context.build.binary({ op: c, left, right: this.term() });
    }
    this.depth--;
    return left;
  }

  private term(): FormulaNode {
    let left = this.signed();
    for (let c = this.r.peek(); c === '*' || c === '/' || c === '%'; c = this.r.peek()) {
      this.skip(1);
      left = this.context.build.binary({ op: c, left, right: this.signed() });
    }
    return left;
  }

  private signed(): FormulaNode {
    const sign = this.r.peek();
    if (sign !== '+' && sign !== '-') return this.factor();
    const start = this.r.position;
    this.skip(1);
    this.deeper();
    const expr = this.signed();
    this.depth--;
    return this.context.build.sign({ sign, expr, start, end: expr.end });
  }

  /** Safeguard S6 (docs/safeguards.md): every call that can call itself again passes here first. */
  private deeper(): void {
    if (++this.depth > this.context.limits.depth) throw new DiceError(message('tooDeep'));
  }

  private skip(size: number): void {
    this.r.position += size;
    this.r.skipSpaces();
  }

  // Parts

  private factor(): FormulaNode {
    const { r } = this;
    const c = r.peek();
    const start = r.position;
    let node: FormulaNode;
    if (c === '(') {
      node = this.paren();
      if (this.diceNext()) node = this.dice(node, start);
    } else if (isDigit(c)) {
      const value = r.readNumber();
      node = this.context.build.number({ value, start, end: r.position });
      if (this.diceNext()) {
        if (!Number.isInteger(value)) throw new DiceError(message('wholeDice'));
        node = this.dice(node, start);
      }
    } else if (c === 'd') {
      // No function starts with a `d`.
      node = this.dice(null, start);
    } else if (c === '{') {
      node = this.pool();
    } else if (c === '@') {
      node = this.data();
    } else if (isNameStart(c)) {
      node = this.call();
    } else {
      throw c === ')' ? new DiceError(message('unmatchedClose')) : r.unexpected();
    }
    this.flavors();
    return node;
  }

  private diceNext(): boolean {
    return this.r.peek() === 'd';
  }

  /** `[fire]`, any number of them. They stay in the text, and the breakdown shows them. */
  private flavors(): void {
    const { r } = this;
    this.end = r.position;
    r.skipSpaces();
    while (r.peek() === '[') {
      const close = r.text.indexOf(']', r.position);
      if (close < 0) throw new DiceError(message('missingBracket'));
      this.end = r.position = close + 1;
      r.skipSpaces();
    }
  }

  private paren(): FormulaNode {
    const { r } = this;
    const start = r.position;
    this.skip(1);
    const expr = this.expr();
    if (r.done) throw new DiceError(message('missingClose'));
    r.expect(')');
    return this.context.build.paren({ expr, start, end: r.position });
  }

  /** `@abilities.dex.mod`: a value that the program gives, by the path without the `@`. */
  private data(): FormulaNode {
    const { r } = this;
    const start = r.position++;
    if (!isNameStart(r.peek())) throw r.unexpected();
    r.readName();
    while (r.peek() === '.' && isWord(r.peek(1))) {
      r.position++;
      r.readName();
    }
    return this.context.build.name({ name: r.slice(start + 1, r.position), start, end: r.position });
  }

  private call(): FormulaNode {
    const { r } = this;
    const start = r.position;
    const name = r.readName();
    if (r.peek() !== '(') throw r.unexpected(start);
    if (!this.context.functions.has(name)) throw new DiceError(message('unknownFunction', { name, pos: start + 1 }));
    const args = /^\(\s*\)/.test(r.rest()) ? [] : this.list();
    if (args.length === 0) this.skip(1);
    r.expect(')');
    return this.context.build.call({ name, args, start, end: r.position });
  }

  /** Expressions with commas between them, from the character that opens the list up to the one that closes it. */
  private list(): FormulaArg[] {
    const args: FormulaArg[] = [];
    do {
      this.skip(1);
      const start = this.r.position;
      const expr = this.expr();
      args.push({ expr, start, end: this.end });
    } while (this.r.peek() === ',');
    return args;
  }

  private pool(): FormulaNode {
    const { r } = this;
    const { build } = this.context;
    const start = r.position;
    const args = this.list();
    r.expect('}');
    const stepsStart = r.position;
    const { steps } = this.modifiers('pool', null, '');
    return build.group({ args, steps: args.length === 1 ? onePiece(steps) : steps, stepsStart, start, end: r.position });
  }

  // Dice

  /** A die from its `d`, which is at the cursor. */
  private dice(count: FormulaNode | null, start: number): FormulaNode {
    const { r } = this;
    const { build } = this.context;
    r.position++;
    const { faces, kind, highest } = this.faces();
    const { steps, margin } = this.modifiers(kind, highest, r.slice(start, r.position));
    const end = margin?.start ?? r.position;
    const dice = build.dice({ count, faces, steps, critical: { extremes: kind === 'die' }, start, end });
    if (!margin) return dice;
    // The margin is a calculation of its own, so the parts of the sum around it do not mix with it.
    return build.paren({ expr: build.binary({ op: '-', left: dice, right: margin.value }), start, end: r.position });
  }

  private faces(): { faces: Faces; kind: Kind; highest: number | null } {
    const { r } = this;
    const c = r.peek();
    if (c === 'f' || c === 'c') {
      r.position++;
      return c === 'f'
        ? { faces: { type: 'range', min: -1, max: 1 }, kind: 'fate', highest: 1 }
        : { faces: { type: 'range', min: 0, max: 1 }, kind: 'coin', highest: 1 };
    }
    if (c === '(' || c === '@') return { faces: { type: 'expr', expr: c === '(' ? this.paren() : this.data() }, kind: 'die', highest: null };
    const at = r.position;
    const max = r.readInteger();
    if (max === null) throw r.done ? new DiceError(message('missingFaces', { pos: at })) : r.unexpected();
    if (max === 0) throw new DiceError(message('noFaces'));
    return { faces: { type: 'range', min: 1, max }, kind: 'die', highest: max };
  }

  // Modifiers

  /** The modifiers at the cursor, which act from left to right. `highest` is the largest face, when it is known, and `dice` is the dice as they are written. */
  private modifiers(kind: Kind, highest: number | null, dice: string): Modified {
    const { r } = this;
    const steps: StepInput[] = [];
    let margin: Modified['margin'] = null;
    let counted: { name: string; successes: Target[] } | null = null;
    // The names of the letters at the cursor that were not read yet: a name with another one after it takes nothing.
    let names: readonly string[] = [];
    while (isNameStart(r.peek())) {
      const start = r.position;
      if (names.length === 0) names = this.names(kind, dice);
      const [name] = names;
      names = names.slice(1);
      const external = MODIFIERS[kind].includes(name) ? undefined : this.context.modifiers.get(name);
      // Safeguard SF2 (docs/safeguards.md): what the engine would roll in another way is refused, and not rolled wrong.
      const fits = counted === null || (margin === null && name === 'ms') || (counted.name === 'cs' && name === 'df' && margin === null);
      if (!fits) throw new DiceError(message('repeatedModifier', { name, pos: start + 1 }));
      r.position += name.length;
      if (external) {
        const { takes } = external;
        steps.push({ type: 'custom', name, modifier: external, number: takes === 'number' ? r.readInteger() : null, target: takes === 'target' ? this.target(name) : null });
      } else if (name === 'ms') {
        margin = { value: this.margin(), start };
      } else if (name === 'df' && counted) {
        steps.pop();
        steps.push({ type: 'count', successes: counted.successes, failures: [this.target(name) ?? this.equal(1, start)], onBoth: 'failure' });
        counted = { name, successes: [] };
      } else {
        const step = this.step(name, start, highest);
        const [first] = step;
        // A clamp before it gives the dice values that are not faces.
        if (highest !== null && !steps.some(({ type }) => type === 'clamp') && neverActs(first, kind === 'fate' ? -1 : 1, highest)) this.notes.push(message('neverMatches', { text: r.slice(start, r.position), pos: start + 1 }));
        steps.push(...step);
        if (COUNTS.has(name)) counted = { name, successes: first?.type === 'count' ? [...first.successes] : [] };
      }
      if (name === 'ms' && !counted) counted = { name, successes: [] };
    }
    if (kind === 'coin' && steps.length === 0) steps.push({ type: 'count', successes: [this.equal(1, r.position)] });
    return { steps, margin };
  }

  /**
   * The names of the modifiers in the letters at the cursor: `xodd` is `x` and `odd`. The names of the notation go first, so a modifier
   * of the program never changes how a formula without it reads.
   */
  private names(kind: Kind, dice: string): readonly string[] {
    const { r } = this;
    const word = /^[a-z]*/i.exec(r.rest())?.[0] ?? '';
    const { modifiers } = this.context;
    const names = modifiers.has(word) ? [word] : (split(MODIFIERS[kind], word) ?? split([...MODIFIERS[kind], ...modifiers.keys()], word));
    if (names) return names;
    // A modifier that exists is only in the wrong place.
    const all = split(ALL_MODIFIERS, word) ?? [];
    const at = all.findIndex((name) => !MODIFIERS[kind].includes(name));
    if (at >= 0) throw new DiceError(kind === 'pool' ? message('modifierGroup', { name: all[at] }) : message('modifierDice', { name: all[at], pos: r.position + all.slice(0, at).join('').length + 1, dice }));
    let read = 0;
    for (let name = longest(MODIFIERS[kind], word); name !== null; name = longest(MODIFIERS[kind], word.slice(read))) read += name.length;
    r.position += read;
    throw new DiceError(message('unknownModifier', { name: word.slice(read) || r.readName(), pos: r.position + 1 }));
  }

  private step(name: string, start: number, highest: number | null): StepInput[] {
    switch (name) {
      case 'k':
      case 'kh':
      case 'kl':
        return [{ type: 'keep', which: name === 'kl' ? 'low' : 'high', count: this.written(name) ?? 1 }];
      case 'd':
      case 'dl':
      case 'dh':
        return [drop(name, name === 'dh' ? 'high' : 'low', this.written(name) ?? 1)];
      case 'min':
      case 'max': {
        const bound = this.written(name);
        if (bound === null) throw new DiceError(message('conditionNumber', { condition: name }));
        return [name === 'min' ? { type: 'clamp', low: bound } : { type: 'clamp', high: bound }];
      }
      case 'r':
      case 'x': {
        const limit = this.limit();
        const target = this.target(name);
        if (limit !== null && target) return [name === 'r' ? rerollFirst(limit, target) : { type: 'explode', among: 'kept', times: limit, targets: [target] }];
        return [{ type: name === 'r' ? 'reroll' : 'explode', among: 'kept', times: name === 'r' ? 1 : ENDLESS, targets: target ? [target] : [] }];
      }
      case 'rr':
      case 'xo': {
        const target = this.target(name);
        return [{ type: name === 'rr' ? 'reroll' : 'explode', among: 'kept', times: name === 'rr' ? ENDLESS : 1, targets: target ? [target] : [] }];
      }
      case 'cs':
        return [{ type: 'count', successes: [this.target(name) ?? this.extreme(name, highest, start)] }];
      case 'cf':
        return [{ type: 'count', successes: [this.target(name) ?? this.extreme(name, highest === null ? null : 1, start)] }];
      case 'df':
        return deduct(this.target(name) ?? this.equal(1, start));
      case 'sf':
        return subtract(this.target(name) ?? this.equal(1, start));
      case 'even':
      case 'odd':
        return parity(name);
      default: {
        // `c`, the called side of a coin: 1 is heads and 0 is tails.
        const side = this.r.peek();
        if (side === '0' || side === '1') this.r.position++;
        return [{ type: 'count', successes: [this.equal(side === '0' ? 0 : 1, start)] }];
      }
    }
  }

  /** The target of a count that has none written: a face, which has to be known when the formula is read. */
  private extreme(name: string, face: number | null, start: number): Target {
    if (face === null) throw new DiceError(message('conditionNumber', { condition: name }));
    return this.equal(face, start);
  }

  private equal(value: number, start: number): Target {
    const end = this.r.position;
    return { op: '=', value: this.context.build.number({ value, start, end }), start, end };
  }

  /** The number of `kh2` or `min3`, or null when there is none. */
  private written(name: string): number | null {
    const c = this.r.peek();
    if (c === '(' || c === '@') throw new DiceError(message('writtenNumber', { name }));
    return this.r.readInteger();
  }

  /** The 2 of `x2=6`, and null for `x2`, where it is the target. */
  private limit(): number | null {
    const { r } = this;
    const digits = /^(\d+)[<>=]/.exec(r.rest())?.[1];
    if (digits === undefined) return null;
    const at = r.position;
    const value = r.readInteger();
    if (value === 0) throw r.unexpected(at);
    return value;
  }

  /** `>=8`, `8` (which is `=8`), `>(1d4)` or `<@power`, or null when there is none. */
  private target(name: string): Target | null {
    const { r } = this;
    const start = r.position;
    const op = COMPARISONS.find((text) => r.startsWith(text));
    if (op) r.position += op.length;
    // Only after a comparison: in `cs-1`, the sign is the one of a calculation.
    const value = op && r.peek() === '-' && isDigit(r.peek(1)) ? this.below() : this.value();
    if (value) return { op: op ?? '=', value, start, end: r.position };
    if (op) throw new DiceError(message('conditionNumber', { condition: name + op }));
    return null;
  }

  /** `ms12`, and `ms>12`, which is the same. */
  private margin(): FormulaNode {
    if (this.r.peek() === '>' && this.r.peek(1) !== '=') this.r.position++;
    const value = this.value();
    if (!value) throw new DiceError(message('conditionNumber', { condition: 'ms' }));
    return value;
  }

  /** A number below zero, such as the -1 of `4dfr=-1`. */
  private below(): FormulaNode {
    const start = this.r.position++;
    const expr = this.value() as FormulaNode;
    return this.context.build.sign({ sign: '-', expr, start, end: expr.end });
  }

  private value(): FormulaNode | null {
    const { r } = this;
    const start = r.position;
    if (r.peek() === '(') return this.paren();
    if (r.peek() === '@') return this.data();
    if (!isDigit(r.peek())) return null;
    const value = r.readNumber();
    return this.context.build.number({ value, start, end: r.position });
  }
}

/**
 * The steps of a pool with one expression. The engine looks at the dice in it, and a pool looks at its total: one piece,
 * which stays in any `kh` and leaves only in a drop of one. A piece that left is not counted.
 */
function onePiece(steps: readonly StepInput[]): StepInput[] {
  const out: StepInput = { type: 'keep', which: 'high', count: 0 };
  let left = false;
  return steps.flatMap((step): StepInput[] => {
    // With no dice kept, a count of the dice is 0.
    if (step.type === 'count') return [left ? step : { ...step, counts: 'total' }];
    let leaves: boolean;
    if (step.type === 'keep') leaves = step.count === 0;
    else if (step.type === 'custom' && KEEP_AND_DROP.includes(step.name)) leaves = step.number === 1;
    else return [step];
    if (left || !leaves) return [];
    left = true;
    return [out];
  });
}

/**
 * Cuts `word` into names, with nothing left: the fewest names, and the longest one first. Null when it cannot be done. `xodd` is `x` and
 * `odd`, and not `xo`, `d` and `d`.
 */
function split(names: readonly string[], word: string): string[] | null {
  /** From each place to the end: how many names, and the first one. */
  const best: { count: number; name: string }[] = Array.from({ length: word.length + 1 }, () => ({ count: Infinity, name: '' }));
  best[word.length].count = 0;
  for (let at = word.length - 1; at >= 0; at--) {
    for (const name of names) {
      if (!word.startsWith(name, at)) continue;
      const count = 1 + best[at + name.length].count;
      if (count < best[at].count || (count === best[at].count && name.length > best[at].name.length)) best[at] = { count, name };
    }
  }
  if (word === '' || best[0].count === Infinity) return null;
  const found: string[] = [];
  for (let at = 0; at < word.length; at += best[at].name.length) found.push(best[at].name);
  return found;
}

/** The longest name that `word` starts with, or null. */
function longest(names: readonly string[], word: string): string | null {
  let found: string | null = null;
  for (const name of names) if (word.startsWith(name) && name.length > (found?.length ?? 0)) found = name;
  return found;
}

/** The dice notation of Foundry VTT, for the `notation` of the engine. */
export const fvtt: Notation = {
  name: 'fvtt',
  read: parse,
  rules: { commentMark: /^\s*#\s*/ },
  functions: FUNCTIONS,
  modifierNames: ALL_MODIFIERS,
  suggestsOthers: true,
  canBeSuggested: true,
};
