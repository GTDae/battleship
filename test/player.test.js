import { describe, expect, test } from "@jest/globals";
import Player, { ComputerPlayer } from "../src/player.js";
import Gameboard, { BOARD_SIZE } from "../src/gameboard.js";

const seeded = (seed) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

describe("players", () => {
  test("a real player has a type and a gameboard of their own", () => {
    const one = new Player();
    const two = new Player();
    expect(one.type).toBe("real");
    expect(one.gameboard).toBeInstanceOf(Gameboard);
    expect(one.gameboard).not.toBe(two.gameboard);
  });

  test("a computer player is a player of type computer", () => {
    const computer = new ComputerPlayer();
    expect(computer).toBeInstanceOf(Player);
    expect(computer.type).toBe("computer");
    expect(computer.gameboard).toBeInstanceOf(Gameboard);
  });
});

describe("the computer choosing where to shoot", () => {
  test("always picks a square on the board", () => {
    const computer = new ComputerPlayer(seeded(1));
    const [x, y] = computer.chooseAttack(new Gameboard());
    expect(Number.isInteger(x) && x >= 0 && x < BOARD_SIZE).toBe(true);
    expect(Number.isInteger(y) && y >= 0 && y < BOARD_SIZE).toBe(true);
  });

  test("never shoots the same square twice: 100 shots cover all 100 squares", () => {
    const computer = new ComputerPlayer(seeded(2));
    const enemy = new Gameboard();
    enemy.placeFleetRandomly([5, 4, 3, 3, 2], seeded(3));
    const shot = new Set();
    for (let turn = 0; turn < 100; turn += 1) {
      const square = computer.chooseAttack(enemy);
      const result = enemy.receiveAttack(square); // throws if the square was already shot
      computer.noteResult(square, result);
      shot.add(String(square));
    }
    expect(shot.size).toBe(100);
    expect(enemy.allSunk()).toBe(true);
  });

  test("with one square left, that is the one it picks", () => {
    const computer = new ComputerPlayer(seeded(4));
    const enemy = new Gameboard();
    for (let x = 0; x < BOARD_SIZE; x += 1) {
      for (let y = 0; y < BOARD_SIZE; y += 1) {
        if (!(x === 6 && y === 3)) enemy.receiveAttack([x, y]);
      }
    }
    expect(computer.chooseAttack(enemy)).toEqual([6, 3]);
  });

  test("with no squares left there is nothing to choose", () => {
    const computer = new ComputerPlayer(seeded(5));
    const enemy = new Gameboard();
    for (let x = 0; x < BOARD_SIZE; x += 1)
      for (let y = 0; y < BOARD_SIZE; y += 1) enemy.receiveAttack([x, y]);
    expect(computer.chooseAttack(enemy)).toBeNull();
  });

  test("after a hit it tries a square next to the hit", () => {
    const computer = new ComputerPlayer(seeded(6));
    const enemy = new Gameboard();
    enemy.placeShip(3, [4, 4], "horizontal");
    const result = enemy.receiveAttack([5, 4]);
    computer.noteResult([5, 4], result);

    const [x, y] = computer.chooseAttack(enemy);
    expect(Math.abs(x - 5) + Math.abs(y - 4)).toBe(1);
  });

  test("it does not look off the board for a neighbour of a corner hit", () => {
    const computer = new ComputerPlayer(seeded(7));
    const enemy = new Gameboard();
    enemy.placeShip(2, [0, 0], "horizontal");
    computer.noteResult([0, 0], enemy.receiveAttack([0, 0]));
    const next = computer.chooseAttack(enemy);
    expect([
      [1, 0],
      [0, 1],
    ]).toContainEqual(next);
  });

  test("once the ship is sunk it goes back to shooting anywhere", () => {
    const computer = new ComputerPlayer(seeded(8));
    const enemy = new Gameboard();
    enemy.placeShip(1, [5, 5], "horizontal");
    computer.noteResult([5, 5], enemy.receiveAttack([5, 5])); // hit and sunk in one
    // If it were still hunting round [5,5], every pick would be a neighbour.
    const picks = new Set();
    for (let i = 0; i < 12; i += 1) {
      const square = computer.chooseAttack(enemy);
      computer.noteResult(square, enemy.receiveAttack(square));
      picks.add(String(square));
    }
    const neighbours = ["4,5", "6,5", "5,4", "5,6"];
    expect([...picks].some((square) => !neighbours.includes(square))).toBe(true);
  });

  test("hunting makes it finish a fleet in fewer shots than pure luck, on average", () => {
    const shotsToWin = (smart, seed) => {
      const computer = new ComputerPlayer(seeded(seed));
      const enemy = new Gameboard();
      enemy.placeFleetRandomly([5, 4, 3, 3, 2], seeded(seed + 1000));
      let shots = 0;
      while (!enemy.allSunk()) {
        const square = computer.chooseAttack(enemy);
        const result = enemy.receiveAttack(square);
        if (smart) computer.noteResult(square, result); // without this it never learns of a hit
        shots += 1;
      }
      return shots;
    };
    let smart = 0;
    let lucky = 0;
    for (let seed = 1; seed <= 40; seed += 1) {
      smart += shotsToWin(true, seed);
      lucky += shotsToWin(false, seed);
    }
    expect(smart).toBeLessThan(lucky);
  });
});
