// Jest does not run import/export syntax on its own yet.
// Babel converts it in memory before each test run. No files are changed.
export default {
  presets: [["@babel/preset-env", { targets: { node: "current" } }]],
};
