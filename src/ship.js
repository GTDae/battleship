// One ship: how long it is and how many times it has been hit.
// It does not know where it is. That is the gameboard's business.
export default class Ship {
  #hits = 0;

  constructor(length) {
    if (!Number.isInteger(length) || length < 1) {
      throw new Error("A ship's length must be a whole number of at least 1");
    }
    this.length = length;
  }

  // Read-only from outside: there is a getter and no setter.
  get hits() {
    return this.#hits;
  }

  hit() {
    if (!this.isSunk()) this.#hits += 1;
  }

  // Worked out from the two facts above, never stored separately,
  // so it cannot disagree with them.
  isSunk() {
    return this.#hits >= this.length;
  }
}
