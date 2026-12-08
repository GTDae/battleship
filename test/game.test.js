import { describe, expect, test } from "@jest/globals";
import createGame, { FLEET } from "../src/game.js";

const seeded = (seed) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

const allSquares = () => {
  const squares = [];
  for (let y = 0; y < 10; y += 1) for (let x = 0; x < 10; x += 1) squares.push([x, y]);
  return squares;
};
const shipSquares = (board) => allSquares().filter((square) => board.shipAt(square));
const openWater = (board) => allSquares().filter((square) => !board.shipAt(square));

describe("setting up", () => {
  test("a new game has a real player, a computer player, and both fleets placed", () => {
    const game = createGame({ random: seeded(1) });
    expect(game.human.type).toBe("real");
    expect(game.computer.type).toBe("computer");
    expect(FLEET).toEqual([5, 4, 3, 3, 2]);
    expect(shipSquares(game.human.gameboard)).toHaveLength(17);
    expect(shipSquares(game.computer.gameboard)).toHaveLength(17);
    expect(game.phase).toBe("placing");
    expect(game.winner).toBeNull();
  });

  test("the two fleets are not laid out the same", () => {
    const game = createGame({ random: seeded(1) });
    expect(String(shipSquares(game.human.gameboard))).not.toBe(
      String(shipSquares(game.computer.gameboard)),
    );
  });

  test("the player can shuffle their ships before starting, and only theirs move", () => {
    const game = createGame({ random: seeded(2) });
    const mine = String(shipSquares(game.human.gameboard));
    const theirs = String(shipSquares(game.computer.gameboard));
    expect(game.randomisePlacement()).toBe(true);
    expect(String(shipSquares(game.human.gameboard))).not.toBe(mine);
    expect(shipSquares(game.human.gameboard)).toHaveLength(17);
    expect(String(shipSquares(game.computer.gameboard))).toBe(theirs);
  });

  test("no attacking before the game has started", () => {
    const game = createGame({ random: seeded(3) });
    expect(game.attack([0, 0])).toBeNull();
    expect(game.computer.gameboard.hasBeenAttacked([0, 0])).toBe(false);
  });

  test("no shuffling once the game has started", () => {
    const game = createGame({ random: seeded(3) });
    game.start();
    expect(game.phase).toBe("playing");
    const mine = String(shipSquares(game.human.gameboard));
    expect(game.randomisePlacement()).toBe(false);
    expect(String(shipSquares(game.human.gameboard))).toBe(mine);
  });
});

describe("taking turns", () => {
  const started = (seed) => {
    const game = createGame({ random: seeded(seed) });
    game.start();
    return game;
  };

  test("one attack is one round: the player shoots, then the computer shoots back once", () => {
    const game = started(4);
    const [miss] = openWater(game.computer.gameboard);
    const round = game.attack(miss);
    expect(round.player).toEqual({ square: miss, hit: false, sunk: false });
    expect(game.computer.gameboard.hasBeenAttacked(miss)).toBe(true);
    expect(round.computer.square).toHaveLength(2);
    const shotsAtMe = allSquares().filter((square) => game.human.gameboard.hasBeenAttacked(square));
    expect(shotsAtMe).toEqual([round.computer.square]);
  });

  test("a hit is reported as a hit", () => {
    const game = started(5);
    const [target] = shipSquares(game.computer.gameboard);
    expect(game.attack(target).player.hit).toBe(true);
  });

  test("an illegal attack uses no turn: nothing happens and the computer does not shoot", () => {
    const game = started(6);
    const [square] = openWater(game.computer.gameboard);
    game.attack(square);
    const shotsAtMe = () =>
      allSquares().filter((s) => game.human.gameboard.hasBeenAttacked(s)).length;
    const before = shotsAtMe();
    expect(game.attack(square)).toBeNull(); // same square again
    expect(game.attack([10, 10])).toBeNull(); // off the board
    expect(game.attack("nonsense")).toBeNull();
    expect(shotsAtMe()).toBe(before);
  });
});

describe("ending", () => {
  test("the player wins by sinking the whole enemy fleet, and the computer gets no last shot", () => {
    const game = createGame({ random: seeded(7) });
    game.start();
    const targets = shipSquares(game.computer.gameboard);
    let last;
    for (const target of targets) last = game.attack(target);

    expect(game.phase).toBe("over");
    expect(game.winner).toBe(game.human);
    expect(last.player.sunk).toBe(true);
    expect(last.computer).toBeNull();
    // 17 shots from the player, so the computer answered 16 times.
    const shotsAtMe = allSquares().filter((s) => game.human.gameboard.hasBeenAttacked(s)).length;
    expect(shotsAtMe).toBe(16);
  });

  test("the computer wins if the player only ever shoots water", () => {
    const game = createGame({ random: seeded(8) });
    game.start();
    for (const square of openWater(game.computer.gameboard)) {
      if (game.phase === "over") break;
      game.attack(square);
    }
    expect(game.phase).toBe("over");
    expect(game.winner).toBe(game.computer);
    expect(game.human.gameboard.allSunk()).toBe(true);
    expect(game.computer.gameboard.allSunk()).toBe(false);
  });

  test("no more attacks after the game is over", () => {
    const game = createGame({ random: seeded(9) });
    game.start();
    for (const target of shipSquares(game.computer.gameboard)) game.attack(target);
    const [square] = openWater(game.computer.gameboard);
    expect(game.attack(square)).toBeNull();
    expect(game.computer.gameboard.hasBeenAttacked(square)).toBe(false);
  });

  test("reset gives a fresh game", () => {
    const game = createGame({ random: seeded(10) });
    game.start();
    for (const target of shipSquares(game.computer.gameboard)) game.attack(target);
    const oldHuman = game.human;
    game.reset();
    expect(game.phase).toBe("placing");
    expect(game.winner).toBeNull();
    expect(game.human).not.toBe(oldHuman);
    expect(game.computer.gameboard.allSunk()).toBe(false);
    expect(allSquares().some((s) => game.human.gameboard.hasBeenAttacked(s))).toBe(false);
  });

  test("100 whole games played by shooting every square in turn all end with a winner", () => {
    for (let seed = 100; seed < 200; seed += 1) {
      const game = createGame({ random: seeded(seed) });
      game.start();
      let rounds = 0;
      for (const square of allSquares()) {
        if (game.phase === "over") break;
        game.attack(square);
        rounds += 1;
      }
      expect(game.phase).toBe("over");
      expect([game.human, game.computer]).toContain(game.winner);
      expect(rounds).toBeGreaterThanOrEqual(17);
      expect(game.winner.gameboard.allSunk()).toBe(false);
    }
  });
});
