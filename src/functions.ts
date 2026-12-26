/**
 * The functions a formula can call: the ones of `Math` in JavaScript, except `random`, which would not use the random
 * source of the engine. They are always the same, so they are part of the notation and not of the settings.
 */
import { message } from 'diceglot';
import type { FunctionArg, FunctionContext, RolledItem, RollFunction } from 'diceglot';

/** The only result of an argument, as a number. */
function single(arg: FunctionArg, ctx: FunctionContext): { value: number; item: RolledItem } {
  const { items } = arg.roll();
  if (items.length !== 1) ctx.fail(message('listHere'));
  const [item] = items;
  return { value: item.value.kind === 'number' ? item.value.value : ctx.fail(message('notNumber')), item };
}

const ofOne = (map: (value: number) => number): RollFunction => ({ args: { min: 1, max: 1 }, map });

/** A calculation with every argument. All the dice count in the result. */
const ofMany = (min: number, max: number | null, calculate: (...values: number[]) => number): RollFunction => ({
  args: { min, max },
  evaluate(args, ctx) {
    const rolled = args.map((arg) => single(arg, ctx));
    const value = calculate(...rolled.map((one) => one.value));
    if (!Number.isFinite(value)) ctx.fail(message('notFinite'));
    return { items: [{ value: { kind: 'number', value }, dice: rolled.flatMap(({ item }) => item.dice) }] };
  },
});

/** The argument with the best total. The dice of the others are dropped. */
const best = (better: (a: number, b: number) => boolean): RollFunction => ({
  args: { min: 1, max: null },
  evaluate(args, ctx) {
    const rolled = args.map((arg) => single(arg, ctx));
    return { items: [rolled.reduce((a, b) => (better(b.value, a.value) ? b : a)).item] };
  },
});

export const FUNCTIONS: Readonly<Record<string, RollFunction>> = {
  abs: /* @__PURE__ */ ofOne(Math.abs),
  acos: /* @__PURE__ */ ofOne(Math.acos),
  asin: /* @__PURE__ */ ofOne(Math.asin),
  atan: /* @__PURE__ */ ofOne(Math.atan),
  atan2: /* @__PURE__ */ ofMany(2, 2, Math.atan2),
  cbrt: /* @__PURE__ */ ofOne(Math.cbrt),
  ceil: /* @__PURE__ */ ofOne(Math.ceil),
  cos: /* @__PURE__ */ ofOne(Math.cos),
  exp: /* @__PURE__ */ ofOne(Math.exp),
  floor: /* @__PURE__ */ ofOne(Math.floor),
  hypot: /* @__PURE__ */ ofMany(1, null, Math.hypot),
  log: /* @__PURE__ */ ofOne(Math.log),
  log10: /* @__PURE__ */ ofOne(Math.log10),
  log2: /* @__PURE__ */ ofOne(Math.log2),
  max: /* @__PURE__ */ best((a, b) => a > b),
  min: /* @__PURE__ */ best((a, b) => a < b),
  pow: /* @__PURE__ */ ofMany(2, 2, Math.pow),
  round: /* @__PURE__ */ ofOne(Math.round),
  sign: /* @__PURE__ */ ofOne(Math.sign),
  sin: /* @__PURE__ */ ofOne(Math.sin),
  sqrt: /* @__PURE__ */ ofOne(Math.sqrt),
  tan: /* @__PURE__ */ ofOne(Math.tan),
  trunc: /* @__PURE__ */ ofOne(Math.trunc),
};
