#!/usr/bin/env node
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const asar = require("@electron/asar");
const { locateAppAsar } = require("./locate-app");
const { buildInjection } = require("./build-injection");
const { buildInjectionBlock, stripInjectionBlock, hasInjectionBlock } = require("./markers");

function parseArgs(argv) {
  const out = {};
  for (let i = 0; i < argv.length; i++) {
    if (argv[i] === "--path") out.path = argv[++i];
  }
  return out;
}

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const asarPath = locateAppAsar(args.path);
  console.log("نصب Claude Desktop پیدا شد:", asarPath);

  const bakPath = asarPath + ".bak";
  try {
    if (!fs.existsSync(bakPath)) {
      fs.copyFileSync(asarPath, bakPath);
      console.log("نسخه‌ی اصلی (پشتیبان) ذخیره شد:", bakPath);
    }
  } catch (err) {
    if (err.code === "EPERM" || err.code === "EACCES") {
      throw new Error(
        "اجازه‌ی نوشتن در مسیر نصب وجود ندارد.\n" +
          "اگر Claude Desktop از مایکروسافت استور (WindowsApps) نصب شده، این پوشه حتی با دسترسی ادمین قفل است.\n" +
          "این ابزار را با Command Prompt یا PowerShell با «Run as administrator» اجرا کن. اگر باز هم خطا گرفتی،\n" +
          "نسخه‌ی WindowsApps را نمی‌توان به این روش پچ کرد و باید نسخه‌ی Squirrel (نصب از سایت Anthropic) را جایگزین کنی."
      );
    }
    throw err;
  }

  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rtl-claude-patch-"));
  try {
    asar.extractAll(asarPath, tmpDir);

    const pkgPath = path.join(tmpDir, "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    const mainRel = pkg.main || "main.js";
    const mainPath = path.join(tmpDir, mainRel);
    if (!fs.existsSync(mainPath)) {
      throw new Error(`فایل اصلی برنامه پیدا نشد: ${mainRel}`);
    }

    let mainSource = fs.readFileSync(mainPath, "utf8");
    const alreadyPatched = hasInjectionBlock(mainSource);
    mainSource = stripInjectionBlock(mainSource);

    const { css, js } = buildInjection();
    mainSource += "\n\n" + buildInjectionBlock(css, js) + "\n";
    fs.writeFileSync(mainPath, mainSource, "utf8");

    await asar.createPackage(tmpDir, asarPath);
    console.log(alreadyPatched ? "وصله مجدد با موفقیت اعمال شد." : "وصله با موفقیت اعمال شد.");
    console.log("Claude Desktop را کامل ببند (از System Tray هم خارج کن) و دوباره باز کن.");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("خطا:", err.message);
  process.exit(1);
});
