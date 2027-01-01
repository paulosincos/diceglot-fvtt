# Safeguards

A safeguard is a decision that limits something for security, stability, performance, memory, parity or compatibility. Never loosen or remove one on the way to something else, not even to make a test pass. Changing one is a decision of its own, in [decisions.md](decisions.md), that cites its id.

The ids that start with S and a number are the ones of [diceglot](https://github.com/paulosincos/diceglot/blob/main/docs/safeguards.md), where the engine keeps its own: they hold here too, and are not repeated.

| Id | Rule | Why | Where | Guarded by |
| --- | --- | --- | --- | --- |
| S5, S21 | The reader refuses a formula over `limits.length` with `tooLong` before it does anything else. | A long text must cost nothing, even to a program that calls `read` by itself. | `src/parser.ts` | `tests/notation.test.ts`, "a long text and a deep one are refused" |
| S6 | Every expression inside another one, signs included, counts in `limits.depth`, and too many give `tooDeep`. | The reader calls itself, and a deep text would overflow the stack. | `src/parser.ts` | the same test |
| SF1 | `x` and `rr` have no end of their own. The limits of the roll stop them, with `tooManyDice`. | The documentation gives no end, and a smaller one would give a wrong total without a word. | `src/parser.ts` | `tests/notation.test.ts`, "what never ends stops at the limits of the roll" |
| SF2 | A formula that the engine would roll in another way than the documentation says is refused: a modifier after a count, an amount that is worked out, and a `min` or a `max` with no number. | A wrong total looks like a right one. | `src/parser.ts` | `tests/notation.test.ts`, "what would roll in another way is refused" |
