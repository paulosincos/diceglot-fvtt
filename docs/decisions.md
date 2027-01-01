# Decisions

The choices of design of this package. An id is never reused, and a decision changes only by a new one that names it.

| Id | Decision |
| --- | --- |
| DF1 | The notation is a package of its own and uses only the public contract of diceglot ([writing a notation](https://github.com/paulosincos/diceglot/blob/main/docs/guides/writing-a-notation.md)). `diceglot` is a peer dependency. |
| DF2 | The only sources are the public documentation and, later, rolls made in a licensed copy. Nobody reads or copies the code or the grammar of Foundry VTT for this package: its terms do not allow reverse engineering, and its license does not allow parts of it in another program. |
| DF3 | The package is `diceglot-fvtt`, and its text says "Foundry VTT". The [brand guidelines](https://foundryvtt.com/article/branding) ask projects not to have "Foundry Virtual Tabletop" in the title, and not to look official. There is no logo. |
| DF4 | Where the articles and the API reference disagree, the API reference counts, because it is written beside the code and has a version. Each case is in the [list of doubts](notation.md#in-doubt). |
| DF5 | What cannot be rolled as the documentation says is refused with an error, and never rolled in another way (SF2). |
| DF6 | The first version changes nothing in diceglot. What needs a change there is in the roadmap of the README. |
| DF7 | The functions are the ones of `Math`, always the same, without `random`: it would not use the random source of the engine. |
| DF8 | The package follows [semantic versioning](../README.md#versions) from 2.0.0 on, at its own pace. It starts at 2.0.0, as the other notations did, and after that the numbers are not kept equal. A point in doubt that turns out to be wrong is a fix, and so a patch. The only version before it, 0.1.0-beta.0, was there to create the package on npm. |
| DF9 | Every error has a code of diceglot, `message(code, values)`, so a program can say it in another language ([S70](https://github.com/paulosincos/diceglot/blob/main/docs/safeguards.md#s70-every-error-of-the-engine-and-of-a-notation-has-a-code) of diceglot). A new kind of error gets its code there first, and the lint fails on one that is only a text. |
| DF10 | The letters after the dice are cut into the fewest modifiers, and the longest first when there are two ways. Before, the longest name was taken at each step, so `6d6xodd` was `xo`, `d` and `d`, and dropped two dice without a word (SF2). The names of the program are only tried when the ones of the notation do not fit. |
| DF11 | `min` and `max` with no number are refused, as DF5 and SF2 say. Before, `4d6min` rolled as `4d6`. |
