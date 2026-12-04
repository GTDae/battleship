// eslint.config.js
// ESLint reads the code and reports likely mistakes: unused variables,
// names that do not exist, comparisons that are always true.
import js from "@eslint/js";
import globals from "globals";
import prettier from "eslint-config-prettier";

export default [
  { ignores: ["dist/", "node_modules/"] },
  js.configs.recommended,
  {
    // Code that runs in the browser may use window, document, localStorage.
    files: ["src/**/*.js"],
    languageOptions: { globals: globals.browser },
  },
  {
    // Tests and config files run in Node.
    files: ["test/**/*.js", "*.js"],
    languageOptions: { globals: globals.node },
  },
  {
    rules: {
      eqeqeq: "error", // always === and !==
      "no-var": "error",
      "prefer-const": "error",
    },
  },
  // Last, so it wins: switches off every ESLint rule about layout,
  // because layout is Prettier's job and the two must not argue.
  prettier,
];
