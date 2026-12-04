import "./styles.css";
import createGame from "./game.js";
import createDisplay from "./display.js";

// The game knows the rules. The display knows the page. They meet only here.
const game = createGame();
createDisplay(game).render();
