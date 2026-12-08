# battleship

The Battleship project from [The Odin Project](https://www.theodinproject.com/lessons/node-path-javascript-battleship), the final project of the JavaScript course. You against the computer.

![The Battleship game with the player's fleet placed on a grid](docs/screenshot.jpg)

**Live:** https://gtdae.github.io/battleship/

## How to play

Arrange your ships, then press **Start game**. Drag a ship to move it and click it to turn it, or press **Shuffle my ships** for a random layout. From the keyboard, Tab to a ship, move it with the arrow keys and turn it with Enter. Click a square in the enemy waters to fire. The computer fires back after every shot. Sink all five enemy ships (lengths 5, 4, 3, 3 and 2) before yours go down.

## Built test first

The brief asks for test driven development: no user interface until the logic is proven by tests. The commits follow that. Each pair is tests first, failing, then the code that makes them pass.

| Commits | Module                                                                        | Tests                |
| ------- | ----------------------------------------------------------------------------- | -------------------- |
| B, C    | `src/ship.js`. Length, hits, `hit()`, `isSunk()`                              | 6                    |
| D, E    | `src/gameboard.js`. Placing ships, `receiveAttack`, missed shots, `allSunk()` | 21                   |
| F, G    | `src/player.js`. `Player` and `ComputerPlayer`, each with their own gameboard | 10                   |
| H, I    | `src/game.js`. Turns, the end of the game, shuffling ships before the start   | 13                   |
| J       | `src/display.js` and the page. The only code that touches the DOM             | Checked in a browser |

68 tests, run with `npm test`. Anything random (ship placement, the computer's aim) takes its random number source as an argument, so the tests pass in a seeded one and get the same result every run. That is how the tests can play 100 whole games.

## Decisions

- **Illegal moves use no turn.** Firing at a square twice, or off the board, changes nothing and the computer does not fire back.
- **The gameboard refuses bad placements whole.** A ship that would overlap or stick out is not partly placed.
- **The enemy's ships are hidden by the gameboard,** through `cellState(square, { hideShips: true })`, so the page never has to know where they are.
- **Every square state has a colour and a mark,** so the board can be read without relying on colour.
- **Ships dealt at random never touch.** There is water between every pair, corners included. This was changed on review on 8 December 2026: before that they could sit side by side. `placeShip` itself still allows touching ships, because the brief does not forbid it.
- **A row of small ships under each board** shows which are left, by length, with sunk ones struck through.

## Extra credit

- **Done: a smarter computer.** After a hit it tries the squares beside it until that ship sinks. A test shows it finishes a fleet in fewer shots than random fire.
- **Done: placing ships** with a button that cycles through random layouts, one of the two options the brief gives.
- **Done: drag and drop placement**, added on review on 8 December 2026. It uses pointer events, so one set of listeners covers mouse, touch and pen, and there is a keyboard way to do the same. The rules for a move live in the game and are tested there. The page only asks whether a ship may go somewhere and draws the answer.
- Not done: the two player pass-the-device mode. Left out on purpose: two fleets on one screen is a poor fit.

## Running it

```
npm install
npm test
npm run dev
npm run build
npm run lint
```

Jest needs Babel to run `import` and `export`, which is what `babel.config.js` is for.
