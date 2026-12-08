// Everything that touches the page: drawing the two boards and listening for
// clicks. It holds no rules. It asks the game what happened and draws that.
import { BOARD_SIZE } from "./gameboard.js";

const COLUMNS = "ABCDEFGHIJ";
const squareName = ([x, y]) => `${COLUMNS[x]}${y + 1}`;

const STATE_WORDS = {
  empty: "not shot",
  ship: "your ship",
  miss: "miss",
  hit: "hit",
  sunk: "sunk",
};

export default function createDisplay(game) {
  const status = document.querySelector("#status");
  const ownBoard = document.querySelector("#own-board");
  const enemyBoard = document.querySelector("#enemy-board");
  const shuffleButton = document.querySelector("#shuffle");
  const startButton = document.querySelector("#start");
  const newGameButton = document.querySelector("#new-game");

  let lastRound = null; // what happened in the most recent round, for the status line

  // Draws one board from its Gameboard. The enemy's ships stay hidden until hit.
  const renderBoard = (container, gameboard, { isEnemy }) => {
    const canShoot = isEnemy && game.phase === "playing";
    const cells = [];
    for (let y = 0; y < BOARD_SIZE; y += 1) {
      for (let x = 0; x < BOARD_SIZE; x += 1) {
        const state = gameboard.cellState([x, y], { hideShips: isEnemy });
        // Enemy squares are buttons, because they can be pressed.
        // Your own squares are only shown.
        const cell = document.createElement(isEnemy ? "button" : "div");
        cell.className = `cell ${state}`;
        cell.dataset.x = x;
        cell.dataset.y = y;
        const label = `${squareName([x, y])}, ${STATE_WORDS[state]}`;
        if (isEnemy) {
          cell.type = "button";
          cell.disabled = !canShoot || state !== "empty";
          cell.setAttribute("aria-label", label);
        } else {
          cell.setAttribute("role", "img");
          cell.setAttribute("aria-label", label);
        }
        cells.push(cell);
      }
    }
    container.replaceChildren(...cells);
  };

  const afloat = (gameboard) => gameboard.ships.filter((ship) => !ship.isSunk()).length;

  // One small drawing per ship, as long as the ship is, struck through once
  // it is sunk. For the enemy this gives nothing away: a sunk ship's length
  // can already be counted on the board.
  const renderFleet = (container, gameboard) => {
    const items = gameboard.ships.map((ship) => {
      const item = document.createElement("li");
      const sunk = ship.isSunk();
      item.className = sunk ? "sunk" : "";
      item.setAttribute("aria-label", `Ship of ${ship.length}, ${sunk ? "sunk" : "afloat"}`);
      for (let i = 0; i < ship.length; i += 1) {
        const pip = document.createElement("span");
        pip.className = "pip";
        item.append(pip);
      }
      return item;
    });
    container.replaceChildren(...items);
  };

  const describeShot = (who, shot) => {
    const outcome = shot.sunk ? "sank a ship" : shot.hit ? "hit" : "missed";
    return `${who} fired at ${squareName(shot.square)} and ${outcome}.`;
  };

  const renderStatus = () => {
    const parts = [];
    if (lastRound) {
      parts.push(describeShot("You", lastRound.player));
      if (lastRound.computer) parts.push(describeShot("The computer", lastRound.computer));
    }
    if (game.phase === "placing") {
      parts.push("Shuffle your ships until you like the layout, then start the game.");
    } else if (game.phase === "playing") {
      parts.push(lastRound ? "Your turn." : "Your turn. Pick a square in the enemy waters.");
    } else if (game.winner === game.human) {
      parts.push("You sank the whole enemy fleet. You win!");
    } else {
      parts.push("Your fleet has been sunk. The computer wins.");
    }
    status.textContent = parts.join(" ");
    status.classList.toggle("over", game.phase === "over");
  };

  const render = () => {
    renderBoard(ownBoard, game.human.gameboard, { isEnemy: false });
    renderBoard(enemyBoard, game.computer.gameboard, { isEnemy: true });
    document.querySelector("#own-count").textContent =
      `Ships afloat: ${afloat(game.human.gameboard)}`;
    document.querySelector("#enemy-count").textContent =
      `Ships afloat: ${afloat(game.computer.gameboard)}`;
    renderFleet(document.querySelector("#own-fleet"), game.human.gameboard);
    renderFleet(document.querySelector("#enemy-fleet"), game.computer.gameboard);
    shuffleButton.hidden = game.phase !== "placing";
    startButton.hidden = game.phase !== "placing";
    newGameButton.hidden = game.phase === "placing";
    renderStatus();
  };

  shuffleButton.addEventListener("click", () => {
    game.randomisePlacement();
    render();
  });

  startButton.addEventListener("click", () => {
    game.start();
    render();
  });

  newGameButton.addEventListener("click", () => {
    game.reset();
    lastRound = null;
    render();
  });

  // One listener for all hundred enemy squares.
  enemyBoard.addEventListener("click", (event) => {
    const cell = event.target.closest(".cell");
    if (!cell) return;
    const round = game.attack([Number(cell.dataset.x), Number(cell.dataset.y)]);
    if (round === null) return; // not a legal shot: nothing changed
    lastRound = round;
    render();
  });

  return { render };
}
