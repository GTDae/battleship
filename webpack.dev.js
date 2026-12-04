// webpack.dev.js
// For working on the site: npm run dev
import { merge } from "webpack-merge";
import common from "./webpack.common.js";

export default merge(common, {
  mode: "development",
  // Makes browser errors point at the real source files, not the bundle.
  devtool: "eval-source-map",
  devServer: {
    watchFiles: ["./src/index.html"],
  },
});
