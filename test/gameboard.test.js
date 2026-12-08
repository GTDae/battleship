import { describe, expect, test } from "@jest/globals";
import Gameboard, { BOARD_SIZE } from "../src/gameboard.js";

// A seeded stand-in for Math.random, so "random" tests give the same result every run.
const seeded = (seed) => () => {
  seed = (seed * 1664525 + 1013904223) % 4294967296;
  return seed / 4294967296;
};

describe("placing ships", () => {
  test("the board is 10 by 10", () => {
    expect(BOARD_SIZE).toBe(10);
  });

  test("a horizontal ship covers squares to the right of its start", () => {
    const board = new Gameboard();
    const ship = board.placeShip(3, [2, 4], "horizontal");
    expect(ship.length).toBe(3);
    for (const square of [
      [2, 4],
      [3, 4],
      [4, 4],
    ])
      expect(board.shipAt(square)).toBe(ship);
    expect(board.shipAt([5, 4])).toBeNull();
    expect(board.shipAt([2, 5])).toBeNull();
  });

  test("a vertical ship covers squares below its start", () => {
    const board = new Gameboard();
    const ship = board.placeShip(2, [7, 0], "vertical");
    expect(board.shipAt([7, 0])).toBe(ship);
    expect(board.shipAt([7, 1])).toBe(ship);
    expect(board.shipAt([8, 0])).toBeNull();
  });

  test("a ship may sit right against the edge", () => {
    const board = new Gameboard();
    expect(() => board.placeShip(5, [5, 9], "horizontal")).not.toThrow();
    expect(() => board.placeShip(4, [0, 6], "vertical")).not.toThrow();
  });

  test("a ship that would stick out over the edge is refused", () => {
    const board = new Gameboard();
    expect(() => board.placeShip(5, [6, 0], "horizontal")).toThrow("does not fit");
    expect(() => board.placeShip(2, [0, 9], "vertical")).toThrow("does not fit");
    expect(() => board.placeShip(1, [-1, 0], "horizontal")).toThrow("does not fit");
    expect(() => board.placeShip(1, [0, 10], "horizontal")).toThrow("does not fit");
    expect(board.ships).toHaveLength(0);
  });

  test("a ship that would overlap another is refused, and nothing is half placed", () => {
    const board = new Gameboard();
    board.placeShip(3, [2, 2], "horizontal");
    expect(() => board.placeShip(4, [4, 0], "vertical")).toThrow("overlap");
    expect(board.ships).toHaveLength(1);
    expect(board.shipAt([4, 0])).toBeNull();
    expect(board.shipAt([4, 3])).toBeNull();
  });

  test("an unknown direction is refused", () => {
    expect(() => new Gameboard().placeShip(2, [0, 0], "diagonal")).toThrow("direction");
  });

  test("canPlaceShip answers without placing", () => {
    const board = new Gameboard();
    board.placeShip(3, [0, 0], "horizontal");
    expect(board.canPlaceShip(2, [5, 5], "vertical")).toBe(true);
    expect(board.canPlaceShip(2, [2, 0], "horizontal")).toBe(false);
    expect(board.canPlaceShip(2, [9, 0], "horizontal")).toBe(false);
    expect(board.ships).toHaveLength(1);
  });
});

describe("receiving attacks", () => {
  const setUp = () => {
    const board = new Gameboard();
    const destroyer = board.placeShip(2, [0, 0], "horizontal");
    const submarine = board.placeShip(1, [5, 5], "horizontal");
    return { board, destroyer, submarine };
  };

  test("an attack on a ship hits that ship and no other", () => {
    const { board, destroyer, submarine } = setUp();
    expect(board.receiveAttack([1, 0])).toEqual({ hit: true, sunk: false });
    expect(destroyer.hits).toBe(1);
    expect(submarine.hits).toBe(0);
  });

  test("the attack that finishes a ship reports it sunk", () => {
    const { board } = setUp();
    board.receiveAttack([0, 0]);
    expect(board.receiveAttack([1, 0])).toEqual({ hit: true, sunk: true });
  });

  test("an attack on open water is a miss and its square is recorded", () => {
    const { board, destroyer } = setUp();
    expect(board.receiveAttack([3, 3])).toEqual({ hit: false, sunk: false });
    expect(board.receiveAttack([9, 9])).toEqual({ hit: false, sunk: false });
    expect(board.missedAttacks).toEqual([
      [3, 3],
      [9, 9],
    ]);
    expect(destroyer.hits).toBe(0);
  });

  test("hits are not recorded as misses", () => {
    const { board } = setUp();
    board.receiveAttack([0, 0]);
    expect(board.missedAttacks).toEqual([]);
  });

  test("the same square cannot be attacked twice, hit or miss", () => {
    const { board, destroyer } = setUp();
    board.receiveAttack([0, 0]);
    board.receiveAttack([4, 4]);
    expect(() => board.receiveAttack([0, 0])).toThrow("already been attacked");
    expect(() => board.receiveAttack([4, 4])).toThrow("already been attacked");
    expect(destroyer.hits).toBe(1);
    expect(board.missedAttacks).toHaveLength(1);
  });

  test("an attack off the board is refused", () => {
    const { board } = setUp();
    for (const bad of [[10, 0], [0, -1], [1.5, 1], "a1", null]) {
      expect(() => board.receiveAttack(bad)).toThrow("not on the board");
    }
  });

  test("hasBeenAttacked", () => {
    const { board } = setUp();
    board.receiveAttack([0, 0]);
    expect(board.hasBeenAttacked([0, 0])).toBe(true);
    expect(board.hasBeenAttacked([1, 0])).toBe(false);
  });
});

describe("all sunk", () => {
  test("false until every ship is sunk, then true", () => {
    const board = new Gameboard();
    board.placeShip(2, [0, 0], "horizontal");
    board.placeShip(1, [5, 5], "horizontal");
    expect(board.allSunk()).toBe(false);
    board.receiveAttack([0, 0]);
    board.receiveAttack([1, 0]);
    expect(board.allSunk()).toBe(false); // one ship down, one to go
    board.receiveAttack([5, 5]);
    expect(board.allSunk()).toBe(true);
  });

  test("an empty board has not lost", () => {
    expect(new Gameboard().allSunk()).toBe(false);
  });
});

describe("what a square looks like", () => {
  test("to its owner and to the enemy", () => {
    const board = new Gameboard();
    board.placeShip(2, [0, 0], "horizontal");
    expect(board.cellState([0, 0])).toBe("ship");
    expect(board.cellState([0, 0], { hideShips: true })).toBe("empty"); // the enemy cannot see it
    expect(board.cellState([3, 3])).toBe("empty");
    board.receiveAttack([3, 3]);
    expect(board.cellState([3, 3], { hideShips: true })).toBe("miss");
    board.receiveAttack([0, 0]);
    expect(board.cellState([0, 0], { hideShips: true })).toBe("hit");
    board.receiveAttack([1, 0]);
    expect(board.cellState([0, 0], { hideShips: true })).toBe("sunk");
    expect(board.cellState([1, 0])).toBe("sunk");
  });
});

describe("random placement", () => {
  const FLEET = [5, 4, 3, 3, 2];

  test("places the whole fleet, on the board, with no overlaps", () => {
    for (let seed = 1; seed <= 50; seed += 1) {
      const board = new Gameboard();
      board.placeFleetRandomly(FLEET, seeded(seed));
      expect(board.ships.map((ship) => ship.length)).toEqual(FLEET);
      let occupied = 0;
      for (let x = 0; x < BOARD_SIZE; x += 1) {
        for (let y = 0; y < BOARD_SIZE; y += 1) {
          if (board.shipAt([x, y])) occupied += 1;
        }
      }
      expect(occupied).toBe(17); // 5 + 4 + 3 + 3 + 2, so no two ships share a square
    }
  });

  test("replaces whatever was there before", () => {
    const board = new Gameboard();
    board.placeShip(1, [0, 0], "horizontal");
    board.receiveAttack([9, 9]);
    board.placeFleetRandomly(FLEET, seeded(7));
    expect(board.ships).toHaveLength(5);
    expect(board.missedAttacks).toEqual([]);
  });

  test("different random numbers give different layouts", () => {
    const layout = (seed) => {
      const board = new Gameboard();
      board.placeFleetRandomly(FLEET, seeded(seed));
      let text = "";
      for (let y = 0; y < BOARD_SIZE; y += 1)
        for (let x = 0; x < BOARD_SIZE; x += 1) text += board.shipAt([x, y]) ? "#" : ".";
      return text;
    };
    expect(layout(1)).not.toBe(layout(2));
    expect(layout(3)).toBe(layout(3));
  });
});
