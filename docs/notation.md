# The notation

The name of the notation in the engine is `fvtt`. The rules come from the public documentation of Foundry VTT, read in December 2026, when its API was in version 14: [Basic Dice](https://foundryvtt.com/article/dice/), [Advanced Dice](https://foundryvtt.com/article/dice-advanced/), [Dice Modifiers](https://foundryvtt.com/article/dice-modifiers/) and the [API reference](https://foundryvtt.com/api/modules/foundry.dice.html).

## A formula

| Part | Examples |
| --- | --- |
| Dice | `2d8`, `d20` |
| Dice with a number or faces that are worked out | `(1d4)d6`, `1d(2 * 4)`, `1d@die` |
| Calculations | `+`, `-`, `*`, `/`, `%` and parentheses |
| Fate dice, from -1 to 1 | `4df` |
| Coins, which count the heads | `3dc`, or `3dcc1` for heads and `3dcc0` for tails |
| Pools | `{2d6, 1d8}kh` |
| Values of the program | `@abilities.dex.mod` |
| Functions | `floor(1d10 / 3)` |
| A flavor, which shows in the text | `2d6[slashing]` |
| A comment, at the end | `1d20 + 2 # Stealth` |

The functions are the ones of `Math` in JavaScript that work on numbers: `abs`, `acos`, `asin`, `atan`, `atan2`, `cbrt`, `ceil`, `cos`, `exp`, `floor`, `hypot`, `log`, `log10`, `log2`, `max`, `min`, `pow`, `round`, `sign`, `sin`, `sqrt`, `tan` and `trunc`. A program cannot add others.

## Modifiers

They are written just after the dice, with no space and in small letters, and act from left to right. When the names are together, they are cut into the fewest ones: `6d6xodd` is `x` and `odd`.

| Modifier | What it does |
| --- | --- |
| `kh2` or `k2`, `kl2` | keeps the two highest, or the two lowest |
| `dl2` or `d2`, `dh2` | drops the two lowest, or the two highest. With fewer dice than that, all of them stay |
| `r<3` | rolls a die again, once |
| `r2=1` | does it only for the first two dice that show a 1 |
| `rr<3` | rolls a die again until it does not match |
| `x`, `x>=9` | explodes: one more die for each match, and for the matches of the new ones |
| `x3>=9`, `xo` | the same, at most three times for each die, or once |
| `min2`, `max5` | a lower value becomes 2, a higher one becomes 5 |
| `cs>=8`, `cf<3` | counts the dice that match |
| `even`, `odd` | counts the even or the odd dice |
| `cs>=6df=1` | counts, and takes 1 for each failure |
| `df=1` | alone, adds the dice, and a failure is worth -1 |
| `sf<3` | adds the dice, and subtracts the ones that are failures |
| `ms12` or `ms>12` | the total less 12 |

- **A target** is `=`, `>`, `>=`, `<` or `<=`, and a number, a value in parentheses or a path: `cs<=(@power)`. With no sign, it is `=`: `cs20`. After a sign, the number can be below zero: `4dfr=-1`.
- **Without a target,** `x` and `cs` look at the largest face, and `r`, `rr`, `cf`, `df` and `sf` at the 1.
- **`x3` and `r2` alone** mean `x=3` and `r=2`. The number is a limit only before a comparison.
- **Numbers of dice** (`kh2`, `dl2`), and the ones of `min2` and `max5`, must be written in digits. `k`, `kh`, `kl`, `d`, `dl` and `dh` alone are of one die, and `min` and `max` always need the number.
- **A modifier of the program** ([Extending](https://github.com/paulosincos/diceglot/blob/main/docs/guides/extending.md)) can be before or after the others.
- **Fate dice** take `k`, `kh`, `kl`, `d`, `dh`, `dl`, `r` and `rr`. **Coins** take only `c`.

## Pools

A pool compares the total of each expression in it, and takes `k`, `kh`, `kl`, `d`, `dh`, `dl`, `cs` and `cf`. In a pool, `cs` and `cf` need a target. With no modifier, the pool is the sum. A pool with one expression has one piece: `{3d6}kh` is the total of the three dice. A piece that a `dl` or a `kh0` took out is not counted.

## What is refused

- **A modifier after a count,** such as `10d6cs=6x6`, except `df` after `cs`, and `ms` at the end. Write the count last: `10d6x6cs=6`.
- **An amount that is worked out,** such as `4d6kh(@n)`.
- **Capital letters,** such as `1D20` and `4dF`: all the letters of a formula are small.
- **`min` and `max` with no number,** such as `4d6min`.

The first two are in the [roadmap](../README.md#roadmap).

## What differs

- **A path that gives a formula** is worth its result, as if it were in parentheses. In Foundry VTT, the text of the value takes the place of the path, so `2 * @bonus` with `1d6 + 1` can be another calculation.
- **`-` is never a part of a path:** `@prof-1` is a subtraction.
- **Chat commands** (`/roll`, `/gmroll`) and inline rolls in a text (`[[1d20]]`) are for the program to read. This package reads the formula in them.
- **The random numbers** come from the engine, and not from a Mersenne Twister.

## In doubt

The documentation contradicts itself, or does not say. This is what the package does until somebody compares it with a real Foundry VTT:

| Point | What the documentation says | What happens here |
| --- | --- | --- |
| `cs` with no target | The article: every die is a success. The API: only the largest face. | The largest face |
| `cf` with no target | The article: like `cs`. The API: the lowest value. | The 1 |
| `4df` | The article: the faces are worth zero. The API: it works like `1d3-2`. | From -1 to 1 |
| `cs>3df` | One example of the API reads `df` as the opposite of `cs`. Its text says that `df` with no target is the lowest value. | The 1 |
| A die that is a success and a failure | Nothing | A failure |
| `x3=6` | "Up to a maximum number of times", and `x1` is the same as `xo` | The limit is for each die |
| `r2=1` | One example: `r1=1` rolls a single 1 again | The limit is for all the dice of the term |
| `min` and `max` with no number | Nothing | They are refused |
| `xodd`, with no number between the two | Nothing | `x` and then `odd` |
| `dl5` with fewer than 5 dice | All of them stay | All of them stay |
| `x`, `r` and `rr` after a `k` or a `d`, as in `4d6kh1x1` | Only that the modifiers act from left to right | Only the dice that are kept explode, or are rolled again |
| The order of `+`, `-`, `*`, `/` and `%` | Nothing | As in JavaScript |
| A number of dice that is below zero, or has a fraction | Nothing | Below zero rolls nothing, and a fraction is rounded |
