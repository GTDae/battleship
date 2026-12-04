// webpack.prod.js
// For the version that gets deployed: npm run build
// Production mode minifies the code, so the files visitors download are smaller.
import { merge } from "webpack-merge";
import common from "./webpack.common.js";

export default merge(common, {
  mode: "production",
});
