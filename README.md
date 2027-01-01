# diceglot-fvtt

Reads Foundry VTT dice notation, for [diceglot](https://github.com/paulosincos/diceglot), a dice engine for JavaScript and TypeScript: `4d6kh3`, `5d10x10cs>=8`, `{1d20, 10}kh + @prof`.

This is an independent project, not affiliated with, endorsed by or sponsored by Foundry Gaming LLC. Foundry Virtual Tabletop is a trademark of its owner, and the name is used here only to say which notation this is. The package was written from the public documentation, has none of the code of Foundry VTT, and was not compared with rolls made in it.

## Install

```sh
npm install diceglot diceglot-fvtt
```

It needs version 2 of diceglot, from 2.5.0 on.

## Use

Give the notation to the engine, alone or with others:

```ts
import { createEngine, random, rpgdiceroller } from 'diceglot';
import { fvtt } from 'diceglot-fvtt';

const engine = createEngine({ notation: [fvtt, rpgdiceroller] });

const attack = engine.roll('2d20kh + @abilities.str.mod # Longsword', {
  random: random.sequence([0.3, 0.8]),
  resolve: (path) => (path === 'abilities.str.mod' ? 4 : undefined),
});
attack.text; // → '2d20kh + @abilities.str.mod = [7d, 17] + 4 = 21 (Longsword)'
attack.total; // → 21
```

A path such as `@abilities.str.mod` asks `resolve`, without the `@`. The package exports one thing, `fvtt`, and `diceglot` is a peer dependency: the program and the notation must use the same copy of the engine.

## Documentation

- [The notation](docs/notation.md): what can be written, what differs, and what the documentation of Foundry VTT leaves in doubt.
- [Decisions](docs/decisions.md) and [safeguards](docs/safeguards.md): the choices and the limits behind the code.
- [The guides of diceglot](https://github.com/paulosincos/diceglot/tree/main/docs): results, errors, limits, names, dice from outside and editing a roll work here as in any notation.

## Roadmap

This is a guide of direction, not a commitment: there is no promise and no date, and the order says nothing. These are the items that the first version left out.

- **Compare with a real Foundry VTT.** Roll the [points in doubt](docs/notation.md#in-doubt) in a licensed copy, without reading its code, and follow what it does.
- **Amounts that are worked out**, such as `4d6kh(@n)`, `4d6dl(1d2)` and `4d6min(@n)`. Today they need a written number. It needs a change in diceglot, where the steps that keep, drop and replace take only a number.
- **Counting, and then another modifier**, such as `10d6cs=6x6`. Foundry VTT adds the new dice to the count by their value, and here the formula is refused.
- **The total of each flavor**, such as how much of `2d6[slashing] + 1d8[fire]` is fire. Today a flavor only shows in the text. It needs a change in diceglot.

Ideas and use cases are welcome in the [issues](https://github.com/paulosincos/diceglot-fvtt/issues).

## Versions

The package follows [semantic versioning](https://semver.org), at its own pace: its version says nothing about the one of the engine. The `peerDependencies` say which versions of `diceglot` it works with, now any 2.x from 2.6.0 on.

- **Major:** an export leaves or changes, a formula that was read is refused or means something else, the same random numbers give another result, or the package needs a new major version of `diceglot`.
- **Minor:** a new export, a new formula that is read, or a newer 2.x of `diceglot` is needed.
- **Patch:** a fix. A formula that did not do what Foundry VTT does, such as one of the [points in doubt](docs/notation.md#in-doubt), may change its result, and the [CHANGELOG](https://github.com/paulosincos/diceglot-fvtt/blob/main/CHANGELOG.md) says so.

## Development

The tests use [diceglot](https://github.com/paulosincos/diceglot) from a folder beside this one. Clone it there, run `npm ci && npm run build` in it, and then `npm ci` here. It needs Node 22.18 or later.

```sh
npm run check   # types
npm run lint
npm test
npm run test:coverage   # with its floors
npm run build
npm run test:package    # the packed file, as a program gets it
```

## License

[MIT](LICENSE).
