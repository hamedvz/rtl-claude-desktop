"use strict";

const MARKER_START = "/* RTL_PERSIAN_FIX_START */";
const MARKER_END = "/* RTL_PERSIAN_FIX_END */";
const MARKER_RE = /\/\* RTL_PERSIAN_FIX_START \*\/[\s\S]*?\/\* RTL_PERSIAN_FIX_END \*\//;

function buildInjectionBlock(css, js) {
  return [
    MARKER_START,
    "(function () {",
    "  try {",
    '    const { app, BrowserWindow } = require("electron");',
    `    const __RTL_FIX_CSS__ = ${JSON.stringify(css)};`,
    `    const __RTL_FIX_JS__ = ${JSON.stringify(js)};`,
    "    function __rtlFixInject(wc) {",
    "      if (!wc || wc.isDestroyed()) return;",
    "      wc.insertCSS(__RTL_FIX_CSS__).catch(() => {});",
    "      wc.executeJavaScript(__RTL_FIX_JS__).catch(() => {});",
    "    }",
    '    app.on("browser-window-created", (_e, win) => {',
    '      win.webContents.on("did-finish-load", () => __rtlFixInject(win.webContents));',
    '      win.webContents.on("dom-ready", () => __rtlFixInject(win.webContents));',
    "    });",
    "    BrowserWindow.getAllWindows().forEach((win) => __rtlFixInject(win.webContents));",
    "  } catch (e) {",
    '    console.error("[rtl-persian-fix] injection failed:", e);',
    "  }",
    "})();",
    MARKER_END,
  ].join("\n");
}

function stripInjectionBlock(source) {
  return source.replace(MARKER_RE, "").replace(/\s+$/, "");
}

function hasInjectionBlock(source) {
  return MARKER_RE.test(source);
}

module.exports = { buildInjectionBlock, stripInjectionBlock, hasInjectionBlock };
