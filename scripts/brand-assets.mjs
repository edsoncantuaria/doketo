/* Gera favicon, ícones PWA e imagem OG a partir do ícone ScanText do pacote @lucide/svelte (ISC). */
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { chromium } from "@playwright/test";

const NAME = "Doketo";
const out = "web/public";
mkdirSync(out, { recursive: true });
const source = readFileSync("node_modules/@lucide/svelte/dist/icons/scan-text.svelte", "utf8");
const node = JSON.parse(/"node": (\[\[.*?\]\]) \}/s.exec(source)?.[1] ?? "[]");
const paths = node.map(([, attrs]) => `<path d="${attrs.d}"/>`).join("");
const glyph = (size, stroke, width) => `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" width="${size}" height="${size}" fill="none" stroke="${stroke}" stroke-width="${width}" stroke-linecap="round" stroke-linejoin="round">${paths}</svg>`;

const tile = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 32 32"><rect width="32" height="32" rx="6" fill="#0f6e8c"/><g transform="translate(5 5)">${glyph(22, "#ffffff", 1.7).replace(/^<svg[^>]*>/, "<svg viewBox=\"0 0 24 24\" width=\"22\" height=\"22\" fill=\"none\" stroke=\"#ffffff\" stroke-width=\"1.7\" stroke-linecap=\"round\" stroke-linejoin=\"round\">")}</g></svg>`;
writeFileSync(`${out}/favicon.svg`, tile);

const font = (weight) => readFileSync(`node_modules/@fontsource/schibsted-grotesk/files/schibsted-grotesk-latin-${weight}-normal.woff2`).toString("base64");
const faces = [400, 600].map((w) => `@font-face{font-family:"Schibsted Grotesk";font-weight:${w};src:url(data:font/woff2;base64,${font(w)}) format("woff2")}`).join("");
const page = await (await chromium.launch()).newPage();
async function png(file, width, height, html) {
  await page.setViewportSize({ width, height });
  await page.setContent(`<style>*{box-sizing:border-box;margin:0}body{width:${width}px;height:${height}px;font-family:"Schibsted Grotesk",system-ui,sans-serif}${faces}</style>${html}`);
  await page.screenshot({ path: `${out}/${file}` });
}
const iconHtml = (size) => `<div style="width:100%;height:100%;display:grid;place-items:center;background:#0f6e8c">${glyph(Math.round(size * 0.58), "#fff", 1.5)}</div>`;
await png("icon-192.png", 192, 192, iconHtml(192));
await png("icon-512.png", 512, 512, iconHtml(512));
await png("og.png", 1200, 630, `<div style="width:100%;height:100%;background:#e7ebef;padding:72px;display:grid;align-content:space-between;color:#16212b">
  <div style="display:flex;align-items:center;gap:16px">${glyph(56, "#0f6e8c", 1.5)}<b style="font-size:44px;font-weight:600;letter-spacing:-.01em">${NAME}</b></div>
  <div style="font-size:76px;line-height:1.05;font-weight:600;letter-spacing:-.02em;max-width:900px">Cada campo do documento fiscal, com confiança e origem.</div>
  <div style="font-size:28px;color:#485968">Nota, boleto e recibo para a contabilidade · CSV, JSON e XML</div></div>`);
writeFileSync(`${out}/manifest.webmanifest`, JSON.stringify({
  name: NAME, short_name: NAME, start_url: "/", display: "standalone", background_color: "#e7ebef", theme_color: "#0f6e8c",
  icons: [{ src: "/icon-192.png", sizes: "192x192", type: "image/png" }, { src: "/icon-512.png", sizes: "512x512", type: "image/png" }],
}, null, 2));
await page.context().browser()?.close();
process.stdout.write(`ativos de marca gravados em ${out}/\n`);
