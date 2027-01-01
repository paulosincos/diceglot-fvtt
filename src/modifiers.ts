/**
 * The modifiers of the notation that no step of the engine does. They are written with the contract that any program has
 * for its own modifiers.
 */
import type { DiceModifier, StepInput, Target } from 'diceglot';

/**
 * Each die kept is worth `points`, and not its value, and the ones of `marked` have a mark, as the ones of a count. The count before it matches nothing: it is there because an
 * average of these has no meaning, and the engine refuses the average of a count.
 */
function scoring(name: string, target: Target | null, points: (value: number, met: boolean) => number, as: 'success' | 'failure', marked: (value: number, met: boolean) => boolean): StepInput[] {
  const modifier: DiceModifier = {
    takes: target ? 'target' : 'nothing',
    required: false,
    groups: false,
    average: false,
    apply(dice, { test }) {
      const met = (value: number): boolean => test?.(value) ?? false;
      dice.score((value) => points(value, met(value)));
      for (const piece of dice.kept) if (marked(piece.value, met(piece.value))) dice.mark(piece, as);
    },
  };
  return [
    { type: 'count', successes: [] },
    { type: 'custom', name, modifier, target },
  ];
}

/** `even` and `odd`: how many dice show an even, or an odd, number. */
export const parity = (name: 'even' | 'odd'): StepInput[] => {
  const counts = (value: number): boolean => (value % 2 === 0) === (name === 'even');
  return scoring(name, null, (value) => Number(counts(value)), 'success', counts);
};

/** `df` with no count before it: a failure is worth -1, and the other dice their value. */
export const deduct = (target: Target): StepInput[] => scoring('df', target, (value, failed) => (failed ? -1 : value), 'failure', (_value, failed) => failed);

/** `sf`: the value of a failure is subtracted. */
export const subtract = (target: Target): StepInput[] => scoring('sf', target, (value, failed) => (failed ? -value : value), 'failure', (_value, failed) => failed);

/** `dl2` and `dh2`. With fewer dice than the ones to drop, all of them stay, as the documentation says. */
export function drop(name: string, which: 'high' | 'low', count: number): StepInput {
  const sign = which === 'low' ? 1 : -1;
  const modifier: DiceModifier = {
    takes: 'number',
    required: true,
    groups: true,
    average: true,
    apply(dice) {
      const { kept } = dice;
      if (kept.length < count) return;
      for (const piece of [...kept].sort((a, b) => sign * (a.value - b.value)).slice(0, count)) dice.discard(piece);
    },
  };
  return { type: 'custom', name, modifier, number: count };
}

/** `r2=1`: only the first two dice that meet the target are drawn again, once each. */
export function rerollFirst(count: number, target: Target): StepInput {
  const modifier: DiceModifier = {
    takes: 'target',
    required: true,
    groups: false,
    average: false,
    apply(dice, { test }) {
      for (const piece of dice.kept.filter(({ value }) => test?.(value)).slice(0, count)) dice.reroll(piece);
    },
  };
  return { type: 'custom', name: 'r', modifier, target };
}
