"use strict";
const fs = require("fs");
const path = require("path");
const asar = require("@electron/asar");

function compareVersionsDesc(a, b) {
  const va = a.replace(/^app-/i, "").split(".").map(Number);
  const vb = b.replace(/^app-/i, "").split(".").map(Number);
  for (let i = 0; i < Math.max(va.length, vb.length); i++) {
    const diff = (vb[i] || 0) - (va[i] || 0);
    if (diff) return diff;
  }
  return 0;
}

function findAsarInDir(dir) {
  if (!fs.existsSync(dir)) return null;
  const entries = fs.readdirSync(dir, { withFileTypes: true });
  // Squirrel.Windows layout: <root>/app-x.y.z/resources/app.asar
  const versionDirs = entries
    .filter((e) => e.isDirectory() && /^app-/i.test(e.name))
    .map((e) => e.name)
    .sort(compareVersionsDesc);
  for (const vDir of versionDirs) {
    const candidate = path.join(dir, vDir, "resources", "app.asar");
    if (fs.existsSync(candidate)) return candidate;
  }
  // Some installers place resources directly under the root.
  const direct = path.join(dir, "resources", "app.asar");
  if (fs.existsSync(direct)) return direct;
  return null;
}

function isClaudeAsar(asarPath) {
  try {
    const pkgRaw = asar.extractFile(asarPath, "package.json").toString("utf8");
    const pkg = JSON.parse(pkgRaw);
    const name = `${pkg.name || ""} ${pkg.productName || ""}`.toLowerCase();
    return name.includes("claude");
  } catch {
    return false;
  }
}

// MSIX/Microsoft Store layout: C:\Program Files\WindowsApps\Claude_<ver>_<arch>__<id>\app\resources\app.asar
function findAsarInWindowsApps() {
  const windowsApps = path.join(
    process.env.ProgramFiles || "C:\\Program Files",
    "WindowsApps"
  );
  if (!fs.existsSync(windowsApps)) return [];
  let entries;
  try {
    entries = fs.readdirSync(windowsApps, { withFileTypes: true });
  } catch {
    // WindowsApps is locked down by the system; readdir can fail without elevation.
    return [];
  }
  const found = [];
  for (const entry of entries) {
    if (entry.isDirectory() && /^claude/i.test(entry.name)) {
      const candidate = path.join(windowsApps, entry.name, "app", "resources", "app.asar");
      if (fs.existsSync(candidate)) found.push(candidate);
    }
  }
  return found;
}

function locateAppAsar(explicitPath) {
  if (explicitPath) {
    if (!fs.existsSync(explicitPath)) {
      throw new Error(`مسیر داده‌شده پیدا نشد: ${explicitPath}`);
    }
    return explicitPath;
  }

  const localAppData = process.env.LOCALAPPDATA;
  if (!localAppData) {
    throw new Error("متغیر محیطی LOCALAPPDATA پیدا نشد. این ابزار فقط روی ویندوز قابل اجراست.");
  }

  const candidates = [];
  for (const entry of fs.readdirSync(localAppData, { withFileTypes: true })) {
    if (entry.isDirectory() && /claude/i.test(entry.name)) {
      const found = findAsarInDir(path.join(localAppData, entry.name));
      if (found) candidates.push(found);
    }
  }
  // Fallbacks in case the folder-name scan above misses the real install name.
  for (const guess of [
    "AnthropicClaude",
    "Claude",
    "claude-desktop",
    path.join("Programs", "Claude"),
    path.join("Programs", "AnthropicClaude"),
  ]) {
    const found = findAsarInDir(path.join(localAppData, guess));
    if (found && !candidates.includes(found)) candidates.push(found);
  }
  candidates.push(...findAsarInWindowsApps());

  const valid = candidates.filter(isClaudeAsar);
  if (valid.length === 0) {
    throw new Error(
      "نصب Claude Desktop پیدا نشد. مسیر app.asar را با گزینه --path مشخص کن، مثلا:\n" +
        '  node patcher\\patch.js --path "C:\\Users\\<user>\\AppData\\Local\\AnthropicClaude\\app-1.2.3\\resources\\app.asar"'
    );
  }
  return valid[0];
}

module.exports = { locateAppAsar, findAsarInDir, isClaudeAsar };
