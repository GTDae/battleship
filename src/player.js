// The two kinds of player. Each has a gameboard of their own.
import Gameboard, { BOARD_SIZE } from "./gameboard.js";

export default class Player {
  constructor(type = "real") {
    this.type = type;
    this.gameboard = new Gameboard();
  }
}

// A computer player decides for itself where to shoot.
export class ComputerPlayer extends Player {
  #random;
  #leads = []; // squares next to a hit that are worth trying next

  constructor(random = Math.random) {
    super("computer");
    this.#random = random;
  }

  // Picks a square on the enemy's board that has not been shot at yet.
  // Squares beside an earlier hit come first. Otherwise any open square, at random.
  // Returns null when every square has been shot.
  chooseAttack(enemyBoard) {
    while (this.#leads.length > 0) {
      const lead = this.#leads.pop();
      if (!enemyBoard.hasBeenAttacked(lead)) return lead;
    }

    const open = [];
    for (let x = 0; x < BOARD_SIZE; x += 1) {
      for (let y = 0; y < BOARD_SIZE; y += 1) {
        if (!enemyBoard.hasBeenAttacked([x, y])) open.push([x, y]);
      }
    }
    if (open.length === 0) return null;
    return open[Math.floor(this.#random() * open.length)];
  }

  // The game tells the computer how its last shot went, so it can plan the next.
  noteResult([x, y], result) {
    if (result.sunk) {
      this.#leads = []; // that ship is finished. Stop hunting around it
      return;
    }
    if (!result.hit) return;

    const neighbours = [
      [x + 1, y],
      [x - 1, y],
      [x, y + 1],
      [x, y - 1],
    ].filter(([nx, ny]) => nx >= 0 && nx < BOARD_SIZE && ny >= 0 && ny < BOARD_SIZE);

    // Shuffled, so it does not always try the same side first.
    neighbours.sort(() => this.#random() - 0.5);
    this.#leads.push(...neighbours);
  }
}
