#!/usr/bin/env node
"use strict";
const fs = require("fs");
const os = require("os");
const path = require("path");
const asar = require("@electron/asar");
const { locateAppAsar } = require("./locate-app");
const { stripInjectionBlock, hasInjectionBlock } = require("./markers");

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
  const bakPath = asarPath + ".bak";

  if (fs.existsSync(bakPath)) {
    fs.copyFileSync(bakPath, asarPath);
    console.log("نسخه‌ی اصلی (بدون وصله) بازگردانده شد:", asarPath);
    console.log("Claude Desktop را کامل ببند و دوباره باز کن.");
    return;
  }

  console.log("فایل پشتیبان پیدا نشد؛ تلاش برای حذف دستی وصله از فایل اصلی برنامه...");
  const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), "rtl-claude-unpatch-"));
  try {
    asar.extractAll(asarPath, tmpDir);
    const pkgPath = path.join(tmpDir, "package.json");
    const pkg = JSON.parse(fs.readFileSync(pkgPath, "utf8"));
    const mainPath = path.join(tmpDir, pkg.main || "main.js");
    const mainSource = fs.readFileSync(mainPath, "utf8");

    if (!hasInjectionBlock(mainSource)) {
      console.log("هیچ وصله‌ای در برنامه پیدا نشد؛ کاری برای انجام دادن نیست.");
      return;
    }

    const cleaned = stripInjectionBlock(mainSource) + "\n";
    fs.writeFileSync(mainPath, cleaned, "utf8");
    await asar.createPackage(tmpDir, asarPath);
    console.log("وصله با موفقیت حذف شد.");
    console.log("Claude Desktop را کامل ببند و دوباره باز کن.");
  } finally {
    fs.rmSync(tmpDir, { recursive: true, force: true });
  }
}

main().catch((err) => {
  console.error("خطا:", err.message);
  process.exit(1);
});
