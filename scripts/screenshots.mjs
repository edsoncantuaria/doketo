import { spawn } from "node:child_process";
import { createHmac } from "node:crypto";
import { mkdirSync, rmSync } from "node:fs";
/* global document, window */
import { chromium } from "@playwright/test";

const out = process.env.SHOTS_DIR ?? "capturas";
const port = 4191;
const dataDir = "/tmp/exvia-shots";
const secret = "segredo-das-capturas";
rmSync(dataDir, { recursive: true, force: true });
mkdirSync(out, { recursive: true });
const server = spawn("node", ["dist/main.js"], {
  env: {
    ...process.env, PORT: String(port), EXVIA_DATA: dataDir, EXVIA_DB: `${dataDir}/exvia.db`,
    PIX_KEY: "escritorio@exemplo.com.br", PIX_WEBHOOK_SECRET: secret,
  },
  stdio: "inherit",
});
const base = `http://127.0.0.1:${port}`;
async function waitHealth() {
  for (let i = 0; i < 60; i++) {
    try { if ((await fetch(`${base}/api/health`)).ok) return; } catch { /* subindo */ }
    await new Promise((resolve) => setTimeout(resolve, 500));
  }
  throw new Error("servidor não subiu");
}

const NFE_XML = `<?xml version="1.0"?>
<nfeProc><NFe><infNFe Id="NFe35260111222333000181550010000048121000048125">
<ide><nNF>4812</nNF><serie>1</serie><dhEmi>2026-01-10T09:30:00-03:00</dhEmi></ide>
<emit><CNPJ>11222333000181</CNPJ><xNome>Papelaria Central LTDA</xNome></emit>
<dest><CNPJ>11444777000161</CNPJ><xNome>Escritório Horizonte</xNome></dest>
<total><ICMSTot><vNF>1284.90</vNF><vTotTrib>231.28</vTotTrib></ICMSTot></total>
<cobr><dup><dVenc>2026-01-15</dVenc></dup></cobr>
</infNFe></NFe></nfeProc>`;
const BOLETO = "Beneficiário: Gráfica Aurora LTDA\nCNPJ 11.444.777/0001-61\nLinha digitável: 23791.23454 67890.123457 67890.123457 3 13270000128490";
const RECIBO = "RECIBO nº 77\nEmitente: Ana Souza\nCPF 529.982.247-25\nData: 03/01/2026\nValor total: R$ 850,00";
const NFE_DV_RUIM = NFE_XML.replace("11222333000181</CNPJ><xNome>Papelaria", "11222333000182</CNPJ><xNome>Papelaria").replace("nNF>4812", "nNF>4813");

const shot = (page, name) => page.screenshot({ path: `${out}/${name}.png` });

try {
  await waitHealth();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base);
  await page.getByRole("button", { name: "Criar conta e enviar documento" }).first().waitFor();
  await page.waitForTimeout(500);
  await shot(page, "landing-1440");
  await page.getByRole("button", { name: "Ler documento" }).click();
  await page.waitForTimeout(1900);
  await shot(page, "landing-leitura-1440");
  await page.getByRole("button", { name: "11.222.333/0001-81" }).click();
  await page.getByRole("button", { name: "Aplicar correção" }).click();
  await page.waitForTimeout(500);
  await page.locator(".proof").scrollIntoViewIfNeeded();
  await shot(page, "landing-exportar-1440");

  await page.getByRole("button", { name: "Criar conta e enviar documento" }).first().click();
  await shot(page, "cadastro-1440");
  await page.getByLabel("Nome", { exact: true }).fill("Edson");
  await page.getByLabel("Nome do escritório").fill("Escritório Horizonte");
  await page.getByLabel("E-mail").fill("edson@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill("senha-forte-1");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  await page.getByRole("button", { name: "Enviar documento" }).first().waitFor();

  await page.evaluate(async ({ nfe, ruim, boleto, recibo }) => {
    const post = (path, body) => fetch(path, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    }).then((res) => res.json());
    const canvas = document.createElement("canvas");
    canvas.width = 96; canvas.height = 96;
    const ctx = canvas.getContext("2d");
    ctx.fillStyle = "#0f6e8c"; ctx.fillRect(0, 0, 96, 96);
    ctx.fillStyle = "#fbfcfd"; ctx.fillRect(18, 22, 60, 12); ctx.fillRect(18, 44, 40, 8); ctx.fillRect(18, 60, 52, 8);
    const photo = canvas.toDataURL("image/png");
    const client = await post("/api/clients", { name: "Papelaria Central", taxId: "11222333000181", email: "", photo });
    const upload = (filename, mime, text, clientId) => post("/api/documents", {
      filename, mime, base64: btoa(unescape(encodeURIComponent(text))), clientId,
    });
    const a = await upload("nota-4812.xml", "application/xml", nfe, client.id);
    await upload("nota-4813.xml", "application/xml", ruim, client.id);
    await upload("boleto-janeiro.txt", "text/plain", boleto, null);
    await upload("recibo-ana.txt", "text/plain", recibo, null);
    await post("/api/documents", { filename: "recibo-oficina.png", mime: "image/png", base64: "iVBORw0KGgo=", clientId: null });
    return { first: a.id };
  }, { nfe: NFE_XML, ruim: NFE_DV_RUIM, boleto: BOLETO, recibo: RECIBO });
  await page.waitForTimeout(3200);
  await page.reload();
  await page.locator(".row", { hasText: "nota-4813.xml" }).click();
  await page.waitForTimeout(1200);
  await shot(page, "bandeja-revisao-1440");
  await page.getByRole("button", { name: "Corrigir" }).first().click();
  await page.waitForTimeout(300);
  await shot(page, "correcao-1440");
  await page.keyboard.press("Escape");
  await page.locator(".row", { hasText: "nota-4812.xml" }).click();
  await page.waitForTimeout(1200);
  await shot(page, "sistema-1440");
  await page.getByRole("button", { name: "Recolher menu" }).click();
  await page.getByRole("button", { name: "Recolher campos" }).click();
  await page.waitForTimeout(500);
  await shot(page, "bandeja-recolhida-1440");
  await page.getByRole("button", { name: "Expandir menu" }).click();
  await page.getByRole("button", { name: "Mostrar campos" }).click();
  await page.getByRole("button", { name: "Enviar documento" }).first().click();
  await page.waitForTimeout(400);
  await shot(page, "enviar-1440");
  await page.keyboard.press("Escape");

  await page.getByRole("button", { name: "Clientes" }).first().click();
  await page.waitForTimeout(300);
  await shot(page, "clientes-1440");
  await page.getByRole("button", { name: "Exportar" }).first().click();
  await page.waitForTimeout(300);
  await shot(page, "exportar-1440");

  const charge = await page.evaluate(() => fetch("/api/billing/checkout", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ plan: "studio", provider: "pix", amountCents: 5000, installments: 1 }),
  }).then((res) => res.json()));
  const payload = JSON.stringify({ id: "evt-captura", subscriptionId: charge.subscription.id, status: "paid" });
  await fetch(`${base}/api/webhooks/pix`, {
    method: "POST", headers: { "x-pix-signature": createHmac("sha256", secret).update(payload).digest("hex") }, body: payload,
  });
  await page.getByRole("button", { name: "Cobrança" }).first().click();
  await page.waitForTimeout(600);
  await shot(page, "cobranca-1440");
  await page.getByRole("button", { name: "Recibo" }).first().click();
  await page.waitForTimeout(300);
  await shot(page, "recibo-1440");
  await page.keyboard.press("Escape");

  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Entrada" }).last().click();
  await page.getByRole("button", { name: "Voltar à bandeja" }).click();
  await page.waitForTimeout(500);
  await shot(page, "mobile-bandeja-390");
  await page.locator(".row", { hasText: "nota-4813.xml" }).click();
  await page.waitForTimeout(1200);
  await shot(page, "sistema-390");
  await page.getByRole("button", { name: "Voltar à bandeja" }).click();
  await page.getByRole("button", { name: "Cobrança" }).last().click();
  await page.waitForTimeout(400);
  await shot(page, "mobile-cobranca-390");

  await page.setViewportSize({ width: 1440, height: 900 });
  await page.evaluate(() => fetch("/api/auth/logout", { method: "POST", body: "{}" }));
  await page.goto(base);
  await page.getByRole("button", { name: "Entrar" }).first().click();
  await page.waitForTimeout(300);
  await shot(page, "login-1440");
  await page.setViewportSize({ width: 390, height: 844 });
  await page.getByRole("button", { name: "Voltar" }).click();
  await page.waitForTimeout(400);
  await shot(page, "landing-390");
  await page.evaluate(() => window.scrollTo(0, 700));
  await page.waitForTimeout(500);
  await shot(page, "landing-prova-390");
  await browser.close();
  process.stdout.write(`capturas gravadas em ${out}/\n`);
} finally {
  server.kill();
}
