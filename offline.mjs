import { build } from "esbuild";
import { readFileSync, writeFileSync, mkdirSync } from "node:fs";
const contents =
  "import React from 'react';import{createRoot}from'react-dom/client';import Workspace from './app/workspace';createRoot(document.getElementById('root')).render(<Workspace hasAI={false}/>);";
const result = await build({
  stdin: { contents, loader: "tsx", resolveDir: process.cwd() },
  bundle: true,
  format: "iife",
  platform: "browser",
  minify: true,
  write: false,
  jsx: "automatic",
  define: { "process.env.NODE_ENV": '"production"' },
  logLevel: "error",
});
const font = readFileSync(
  "node_modules/@fontsource-variable/inter/files/inter-latin-wght-normal.woff2",
).toString("base64");
const styles =
  '@font-face{font-family:"Inter Variable";font-weight:100 900;src:url(data:font/woff2;base64,' +
  font +
  ")}" +
  readFileSync("app/style.css", "utf8");
const worker = readFileSync(
  "node_modules/pdfjs-dist/legacy/build/pdf.worker.min.mjs",
  "utf8",
);
const js =
  "globalThis.offlineWorker=URL.createObjectURL(new Blob([" +
  JSON.stringify(worker) +
  '],{type:"text/javascript"}));' +
  result.outputFiles[0].text;
mkdirSync("dist", { recursive: true });
writeFileSync(
  "dist/BriefReady.html",
  '<!doctype html><html lang="en"><meta charset=utf-8><title>BriefReady · Local review</title><meta name=viewport content="width=device-width, initial-scale=1"><style>' +
    styles +
    "</style><body><div id=root></div><script>" +
    js.replace(/<\/script/gi, "<\\/script") +
    "</script></body></html>",
);
