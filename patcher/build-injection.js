"use strict";
const fs = require("fs");
const path = require("path");

function buildInjection() {
  const fontsDir = path.join(__dirname, "..", "fonts");
  const toDataUri = (file) =>
    "data:font/woff2;base64," + fs.readFileSync(path.join(fontsDir, file)).toString("base64");

  let css = fs.readFileSync(path.join(__dirname, "..", "rtl-fix", "styles.css"), "utf8");
  css = css
    .replace("FONT_REGULAR_DATA_URI", toDataUri("Vazirmatn-Regular.woff2"))
    .replace("FONT_MEDIUM_DATA_URI", toDataUri("Vazirmatn-Medium.woff2"))
    .replace("FONT_BOLD_DATA_URI", toDataUri("Vazirmatn-Bold.woff2"));

  const js = fs.readFileSync(path.join(__dirname, "..", "rtl-fix", "content.js"), "utf8");

  return { css, js };
}

module.exports = { buildInjection };
