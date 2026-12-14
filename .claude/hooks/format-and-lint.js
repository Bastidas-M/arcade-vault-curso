#!/usr/bin/env node
"use strict";

const { spawnSync } = require("child_process");
const path = require("path");
const fs = require("fs");

const PROJECT_ROOT = path.resolve(__dirname, "..", "..");

const PRETTIER_BIN = path.join(
  PROJECT_ROOT,
  "node_modules",
  "prettier",
  "bin",
  "prettier.cjs"
);
const ESLINT_BIN = path.join(
  PROJECT_ROOT,
  "node_modules",
  "eslint",
  "bin",
  "eslint.js"
);

const PRETTIER_EXTS = new Set([
  ".tsx",
  ".ts",
  ".js",
  ".jsx",
  ".md",
  ".mdx",
  ".json",
  ".css",
]);

const ESLINT_EXTS = new Set([".tsx", ".ts", ".js", ".jsx"]);

function run(binPath, args) {
  return spawnSync(process.execPath, [binPath, ...args], {
    cwd: PROJECT_ROOT,
    encoding: "utf8",
    stdio: "pipe",
  });
}

let raw = "";
process.stdin.setEncoding("utf8");

process.stdin.on("data", (chunk) => {
  raw += chunk;
});

process.stdin.on("end", () => {
  try {
    const payload = JSON.parse(raw);
    const filePath = payload?.tool_input?.file_path;

    if (!filePath) {
      process.exit(0);
    }

    const absPath = path.isAbsolute(filePath)
      ? filePath
      : path.resolve(PROJECT_ROOT, filePath);

    if (!fs.existsSync(absPath)) {
      process.exit(0);
    }

    const ext = path.extname(absPath).toLowerCase();

    if (PRETTIER_EXTS.has(ext) && fs.existsSync(PRETTIER_BIN)) {
      run(PRETTIER_BIN, ["--write", absPath]);
    }

    if (ESLINT_EXTS.has(ext) && fs.existsSync(ESLINT_BIN)) {
      run(ESLINT_BIN, ["--fix", absPath]);
    }
  } catch (_err) {
    // Silently swallow errors to never block Claude Code's workflow
  }

  process.exit(0);
});
