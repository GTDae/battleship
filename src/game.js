// The game itself: whose go it is and when it is over.
// It steps through a game using only the methods of the players and their
// boards. It has no page code, so whole games can be played in the tests.
import Player, { ComputerPlayer } from "./player.js";

// Carrier, battleship, cruiser, submarine, destroyer.
export const FLEET = [5, 4, 3, 3, 2];

export default function createGame({ random = Math.random } = {}) {
  let human;
  let computer;
  let phase; // "placing", then "playing", then "over"
  let winner;

  const reset = () => {
    human = new Player("real");
    computer = new ComputerPlayer(random);
    human.gameboard.placeFleetRandomly(FLEET, random);
    computer.gameboard.placeFleetRandomly(FLEET, random);
    phase = "placing";
    winner = null;
  };

  // Shuffles the player's own ships. Only allowed before the game starts.
  const randomisePlacement = () => {
    if (phase !== "placing") return false;
    human.gameboard.placeFleetRandomly(FLEET, random);
    return true;
  };

  const start = () => {
    if (phase === "placing") phase = "playing";
  };

  const finishIfSunk = (loser, victor) => {
    if (!loser.gameboard.allSunk()) return false;
    phase = "over";
    winner = victor;
    return true;
  };

  // One round. The player shoots at a square on the computer's board, and
  // unless that ends the game the computer shoots straight back.
  // Returns what happened, or null if the shot was not allowed. A refused
  // shot uses no turn.
  const attack = (square) => {
    if (phase !== "playing") return null;

    let result;
    try {
      result = computer.gameboard.receiveAttack(square);
    } catch {
      return null; // off the board, or already shot
    }
    const round = { player: { square, ...result }, computer: null };
    if (finishIfSunk(computer, human)) return round;

    const reply = computer.chooseAttack(human.gameboard);
    const replyResult = human.gameboard.receiveAttack(reply);
    computer.noteResult(reply, replyResult);
    round.computer = { square: reply, ...replyResult };
    finishIfSunk(human, computer);
    return round;
  };

  reset();

  return {
    get human() {
      return human;
    },
    get computer() {
      return computer;
    },
    get phase() {
      return phase;
    },
    get winner() {
      return winner;
    },
    reset,
    randomisePlacement,
    start,
    attack,
  };
}
