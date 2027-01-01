# Changelog

## Unreleased

## 2.4.0

2027-01-01

- Fixed: `6d6xodd` explodes and counts the odd dice. Before, it was read as `xo`, `d` and `d`, and dropped two dice (DF10).
- Fixed: `4d6min` and `4d6max` with no number are refused (SF2, DF11). Before, they did nothing. A formula that has one of them is an error now.
- Fixed: `{3d6}dl1cs>5` is 0. Before, the piece that was dropped was counted.
- Fixed: a modifier of the program can have another one right after it, as in `4d6topkh1`.
- Fixed: the error of `{1d6, 1d6}df1` names `df`, and not a `d`.
- After a comparison, a target can be below zero, as in `4dfr=-1`.
- The dice that count for `even`, `odd`, `df` and `sf` have a mark in the breakdown and in `outcome.dice` (DF13). The totals are the same.
- An explosion or a reroll that no face can start, such as `3d6x10`, has a note in `outcome.notes` (DF12).
- The error of a modifier that is not for these dice, as in `4dfx`, says so, with the code `modifierDice` (DF14).
- The error of another notation of the program suggests this one when it reads the formula (`otherNotation`).
- It needs diceglot 2.6.0 or later.
- For who works on the package: a new setup, the same in the five packages of notations, and a CI that tries the packed file and two versions of the engine.

## 2.3.0

2026-12-31

- It needs diceglot 2.5.0 or later.
- Fixed: the modifiers of a pool act from left to right, as the documentation says. Before, `kh` and `kl` came first, so `{1d6, 1d8, 1d10}dh1kh1` dropped everything and gave 0.
- Fixed: a die that was dropped does not explode, and is not rolled again. Before, `4d6kh1x1` added a die for each 1 that `kh1` had dropped. A formula with `x`, `xo`, `r` or `rr` after a modifier that keeps or drops can take fewer random numbers now, and so give another result with the same seed.

## 2.2.0

2026-12-31

- It needs diceglot 2.4.0 or later. The error that was only an English text has a code now, so a program can translate it: `writtenNumber`, for `kh(@n)` and the others that need a written number. Before, it had the code `text`. Every formula rolls as before.

## 2.1.0

2026-12-31

- It needs diceglot 2.3.0 or later: its functions use `arg.number()` of the engine, in the place of a copy of the same lines here. Every formula rolls as before.

## 2.0.2

2026-12-26

- Nothing changes in the package. This version was made to test how it is published.

## 2.0.1

2026-12-26

- Nothing changes in the package. This version was made to test how it is published.

## 2.0.0

2026-12-25

The first version: Foundry VTT dice notation, for diceglot 2.1.0 or later. It was written from the public documentation, and not compared with a real Foundry VTT yet: see the [points in doubt](docs/notation.md#in-doubt).

From here on, the package follows [semantic versioning](README.md#versions).
