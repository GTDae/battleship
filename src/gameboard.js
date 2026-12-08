// One player's 10 by 10 grid: where their ships are and where they have been shot at.
// No page code. Squares are [x, y] with x across and y down, both from 0 to 9.
import Ship from "./ship.js";

export const BOARD_SIZE = 10;

const isOnBoard = (square) =>
  Array.isArray(square) &&
  square.length === 2 &&
  square.every((n) => Number.isInteger(n) && n >= 0 && n < BOARD_SIZE);

// Two arrays are never equal to each other, so squares are looked up by a text key.
const keyOf = ([x, y]) => `${x},${y}`;

// The squares a ship would cover, starting at "start" and running right or down.
function squaresFor(length, [x, y], direction) {
  if (direction !== "horizontal" && direction !== "vertical") {
    throw new Error('A ship\'s direction must be "horizontal" or "vertical"');
  }
  return Array.from({ length }, (_, i) => (direction === "horizontal" ? [x + i, y] : [x, y + i]));
}

export default class Gameboard {
  #ships = []; // every ship placed, in order
  #shipBySquare = new Map(); // "x,y" -> the ship covering that square
  #positions = new Map(); // ship -> where it starts and which way it runs
  #attacks = new Map(); // "x,y" -> the square, for every square shot at

  get ships() {
    return [...this.#ships];
  }

  shipAt(square) {
    return this.#shipBySquare.get(keyOf(square)) ?? null;
  }

  canPlaceShip(length, start, direction = "horizontal") {
    const squares = squaresFor(length, start, direction);
    return squares.every((square) => isOnBoard(square) && this.shipAt(square) === null);
  }

  // Stricter than canPlaceShip: the ship must fit AND have open water all
  // round it, corners included. Used when ships are dealt at random, so a
  // random fleet never has two ships side by side.
  isClearOfShips(length, start, direction = "horizontal") {
    if (!this.canPlaceShip(length, start, direction)) return false;
    return squaresFor(length, start, direction).every(([x, y]) => {
      for (let dx = -1; dx <= 1; dx += 1) {
        for (let dy = -1; dy <= 1; dy += 1) {
          const neighbour = [x + dx, y + dy];
          if (isOnBoard(neighbour) && this.shipAt(neighbour) !== null) return false;
        }
      }
      return true;
    });
  }

  // Creates the ship and records which squares it covers.
  // Everything is checked first, so a refused ship leaves no trace.
  placeShip(length, start, direction = "horizontal") {
    const squares = squaresFor(length, start, direction);
    if (!isOnBoard(start) || !squares.every(isOnBoard)) {
      throw new Error("That ship does not fit on the board");
    }
    if (squares.some((square) => this.shipAt(square) !== null)) {
      throw new Error("That ship would overlap another ship");
    }

    const ship = new Ship(length);
    this.#ships.push(ship);
    for (const square of squares) this.#shipBySquare.set(keyOf(square), ship);
    this.#positions.set(ship, { start: [...start], direction });
    return ship;
  }

  // Where a placed ship is, or null for a ship that is not on this board.
  positionOf(ship) {
    const position = this.#positions.get(ship);
    return position ? { start: [...position.start], direction: position.direction } : null;
  }

  // Would the ship be allowed at this new spot? With "apart" it must also
  // have water all round it. A ship is never in its own way: it is lifted
  // off the board for the length of the check and then put back.
  canMoveShip(ship, start, direction, { apart = false } = {}) {
    const position = this.#positions.get(ship);
    if (!position || this.#attacks.size > 0) return false;
    if (direction !== "horizontal" && direction !== "vertical") return false;

    const current = squaresFor(ship.length, position.start, position.direction);
    for (const square of current) this.#shipBySquare.delete(keyOf(square));
    const allowed = apart
      ? this.isClearOfShips(ship.length, start, direction)
      : this.canPlaceShip(ship.length, start, direction);
    for (const square of current) this.#shipBySquare.set(keyOf(square), ship);
    return allowed;
  }

  // Moves a ship that is already placed. It stays the same Ship object.
  // Returns false, and changes nothing, when the move is not allowed.
  // Only for setting up: once a shot has been fired, ships stay where they are.
  moveShip(ship, start, direction, options) {
    if (!this.canMoveShip(ship, start, direction, options)) return false;
    const position = this.#positions.get(ship);
    for (const square of squaresFor(ship.length, position.start, position.direction)) {
      this.#shipBySquare.delete(keyOf(square));
    }
    for (const square of squaresFor(ship.length, start, direction)) {
      this.#shipBySquare.set(keyOf(square), ship);
    }
    this.#positions.set(ship, { start: [...start], direction });
    return true;
  }

  hasBeenAttacked(square) {
    return this.#attacks.has(keyOf(square));
  }

  // Works out whether the shot hit a ship, passes the hit on to that ship,
  // and remembers the square either way.
  receiveAttack(square) {
    if (!isOnBoard(square)) throw new Error("That square is not on the board");
    if (this.hasBeenAttacked(square)) throw new Error("That square has already been attacked");

    this.#attacks.set(keyOf(square), [...square]);
    const ship = this.shipAt(square);
    if (ship === null) return { hit: false, sunk: false };

    ship.hit();
    return { hit: true, sunk: ship.isSunk() };
  }

  // The squares shot at that held no ship, in the order they were shot.
  get missedAttacks() {
    return [...this.#attacks.values()]
      .filter((square) => this.shipAt(square) === null)
      .map((square) => [...square]);
  }

  // A board with no ships has not lost. It has not started.
  allSunk() {
    return this.#ships.length > 0 && this.#ships.every((ship) => ship.isSunk());
  }

  // What to draw in a square: "empty", "ship", "miss", "hit" or "sunk".
  // With hideShips, a ship that has not been hit looks like empty water.
  cellState(square, { hideShips = false } = {}) {
    const ship = this.shipAt(square);
    if (this.hasBeenAttacked(square)) {
      if (ship === null) return "miss";
      return ship.isSunk() ? "sunk" : "hit";
    }
    return ship !== null && !hideShips ? "ship" : "empty";
  }

  clear() {
    this.#ships = [];
    this.#shipBySquare.clear();
    this.#positions.clear();
    this.#attacks.clear();
  }

  // Empties the board and places one ship of each given length at a random
  // spot with water all round it. "random" is passed in so tests can supply
  // a predictable one.
  // If a ship finds no room after many tries, the earlier ships have boxed it
  // out, so the whole fleet is dealt again. That keeps this from looping forever.
  placeFleetRandomly(lengths, random = Math.random) {
    const TRIES_PER_SHIP = 500;
    let dealt = false;
    while (!dealt) {
      this.clear();
      dealt = lengths.every((length) => {
        for (let attempt = 0; attempt < TRIES_PER_SHIP; attempt += 1) {
          const direction = random() < 0.5 ? "horizontal" : "vertical";
          const start = [Math.floor(random() * BOARD_SIZE), Math.floor(random() * BOARD_SIZE)];
          if (this.isClearOfShips(length, start, direction)) {
            this.placeShip(length, start, direction);
            return true;
          }
        }
        return false;
      });
    }
  }
}
