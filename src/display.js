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
  let placingNote = ""; // why the last move or turn was refused, if it was
  let drag = null; // the ship being dragged, while the pointer is down

  const DIRECTION_WORDS = { horizontal: "lying across", vertical: "lying down the board" };
  const ownCell = ([x, y]) =>
    x >= 0 && x < BOARD_SIZE && y >= 0 && y < BOARD_SIZE
      ? ownBoard.children[y * BOARD_SIZE + x]
      : null;
  const squaresOf = (length, [x, y], direction) =>
    Array.from({ length }, (_, i) => (direction === "horizontal" ? [x + i, y] : [x, y + i]));

  // Draws one board from its Gameboard. The enemy's ships stay hidden until hit.
  const renderBoard = (container, gameboard, { isEnemy }) => {
    const canShoot = isEnemy && game.phase === "playing";
    const canArrange = !isEnemy && game.phase === "placing";
    container.classList.toggle("placing", canArrange);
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
          const ship = gameboard.shipAt([x, y]);
          if (canArrange && ship) {
            // While setting up, every square of a ship can be dragged, and
            // the ship's first square can be reached and worked by keyboard.
            const index = gameboard.ships.indexOf(ship);
            const { start, direction } = gameboard.positionOf(ship);
            cell.classList.add("movable");
            cell.dataset.ship = index;
            if (start[0] === x && start[1] === y) {
              cell.tabIndex = 0;
              cell.setAttribute("role", "button");
              cell.setAttribute(
                "aria-label",
                `Ship of ${ship.length} at ${squareName(start)}, ${DIRECTION_WORDS[direction]}. Arrow keys move it, Enter turns it.`,
              );
            }
          }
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
      if (placingNote) parts.push(placingNote);
      parts.push("Drag a ship to move it, click it to turn it, or shuffle. Then start the game.");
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
    placingNote = "";
    render();
  });

  // ---- Placing ships by hand -------------------------------------------
  // Pointer events cover mouse, touch and pen with one set of listeners.
  // The board is not redrawn during a drag. Only classes change, and the
  // game is asked at each square whether the ship could go there.

  const NO_ROOM_TO_MOVE = "That ship cannot go there. Ships need water between them.";
  const NO_ROOM_TO_TURN = "There is no room to turn that ship there.";

  const clearPreview = () => {
    for (const cell of ownBoard.querySelectorAll(".preview")) {
      cell.classList.remove("preview", "ok", "bad");
    }
  };

  const squareUnder = (event) => {
    const cell = document.elementFromPoint(event.clientX, event.clientY)?.closest(".cell");
    if (!cell || cell.parentElement !== ownBoard) return null;
    return [Number(cell.dataset.x), Number(cell.dataset.y)];
  };

  ownBoard.addEventListener("pointerdown", (event) => {
    const cell = event.target.closest(".movable");
    if (!cell || game.phase !== "placing") return;
    const index = Number(cell.dataset.ship);
    const ship = game.human.gameboard.ships[index];
    const { start, direction } = game.human.gameboard.positionOf(ship);
    const square = [Number(cell.dataset.x), Number(cell.dataset.y)];
    drag = {
      index,
      length: ship.length,
      direction,
      // How far along the ship it was picked up, so it does not jump to the pointer.
      offset: direction === "horizontal" ? square[0] - start[0] : square[1] - start[1],
      from: square,
      moved: false,
      target: null,
    };
    ownBoard.setPointerCapture(event.pointerId);
    for (const part of ownBoard.querySelectorAll(`[data-ship="${index}"]`)) {
      part.classList.add("lifted");
    }
    event.preventDefault(); // no text selection, no native image drag
  });

  ownBoard.addEventListener("pointermove", (event) => {
    if (!drag) return;
    const square = squareUnder(event);
    clearPreview();
    drag.target = null;
    if (square === null) {
      drag.moved = true; // dragged right off the board
      return;
    }
    if (square[0] !== drag.from[0] || square[1] !== drag.from[1]) drag.moved = true;
    if (!drag.moved) return;

    const start =
      drag.direction === "horizontal"
        ? [square[0] - drag.offset, square[1]]
        : [square[0], square[1] - drag.offset];
    const allowed = game.canMoveShip(drag.index, start, drag.direction);
    for (const covered of squaresOf(drag.length, start, drag.direction)) {
      ownCell(covered)?.classList.add("preview", allowed ? "ok" : "bad");
    }
    if (allowed) drag.target = start;
  });

  ownBoard.addEventListener("pointerup", () => {
    if (!drag) return;
    const { index, moved, target, direction } = drag;
    drag = null;
    if (!moved) {
      // Pressed and let go on the same square: a click. Turn the ship.
      placingNote = game.rotateShip(index) ? "" : NO_ROOM_TO_TURN;
    } else if (target) {
      game.moveShip(index, target, direction);
      placingNote = "";
    } else {
      placingNote = NO_ROOM_TO_MOVE;
    }
    render();
  });

  ownBoard.addEventListener("pointercancel", () => {
    drag = null;
    render();
  });

  // The same two actions from the keyboard, on a ship's first square.
  ownBoard.addEventListener("keydown", (event) => {
    const cell = event.target.closest("[data-ship][tabindex]");
    if (!cell || game.phase !== "placing") return;
    const index = Number(cell.dataset.ship);
    const steps = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    let done;
    let refusal;
    if (steps[event.key]) {
      const ship = game.human.gameboard.ships[index];
      const { start, direction } = game.human.gameboard.positionOf(ship);
      const [dx, dy] = steps[event.key];
      done = game.moveShip(index, [start[0] + dx, start[1] + dy], direction);
      refusal = NO_ROOM_TO_MOVE;
    } else if (event.key === "Enter" || event.key === " ") {
      done = game.rotateShip(index);
      refusal = NO_ROOM_TO_TURN;
    } else {
      return;
    }
    event.preventDefault(); // arrow keys and space would scroll the page
    placingNote = done ? "" : refusal;
    render();
    ownBoard.querySelector(`[data-ship="${index}"][tabindex]`)?.focus();
  });

  startButton.addEventListener("click", () => {
    game.start();
    render();
  });

  newGameButton.addEventListener("click", () => {
    game.reset();
    lastRound = null;
    placingNote = "";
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
