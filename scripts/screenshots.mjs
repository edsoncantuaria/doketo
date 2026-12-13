import { spawn } from "node:child_process";
import { mkdirSync, rmSync } from "node:fs";
import { chromium } from "@playwright/test";

const port = 4191;
const dataDir = "/tmp/exvia-shots";
rmSync(dataDir, { recursive: true, force: true });
mkdirSync("capturas", { recursive: true });
const server = spawn("node", ["dist/main.js"], {
  env: { ...process.env, PORT: String(port), EXVIA_DATA: dataDir, EXVIA_DB: `${dataDir}/exvia.db`, PIX_KEY: "empresa@exemplo.com.br" },
  stdio: "inherit",
});
const base = `http://127.0.0.1:${port}`;
async function waitHealth() {
  for (let i = 0; i < 60; i++) {
    try {
      const res = await fetch(`${base}/api/health`);
      if (res.ok) return;
    } catch { /* subindo */ }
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
const BOLETO = "Beneficiário: Papelaria Central LTDA\nCNPJ 11.222.333/0001-81\nLinha digitável: 23791.23454 67890.123457 67890.123457 3 13270000128490";
const RECIBO = "RECIBO nº 77\nEmitente: Ana Souza\nCPF 529.982.247-25\nData: 03/01/2026\nValor total: R$ 850,00";

try {
  await waitHealth();
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1440, height: 900 } });
  await page.goto(base);
  await page.getByRole("button", { name: "Abrir caixa" }).click();
  await page.getByLabel("Nome", { exact: true }).fill("Edson");
  await page.getByLabel("Nome do escritório").fill("Escritório Horizonte");
  await page.getByLabel("E-mail").fill("edson@exemplo.com.br");
  await page.getByLabel("Senha", { exact: true }).fill("senha-forte-1");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await page.getByText("Pilha", { exact: true }).first().waitFor();

  await page.evaluate(async ({ nfe, boleto, recibo }) => {
    const post = (path, body) => fetch(path, {
      method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body),
    }).then((res) => res.json());
    const client = await post("/api/clients", {
      name: "Papelaria Central", taxId: "11222333000181", email: "", photo: "",
    });
    const upload = (filename, mime, text, clientId) => post("/api/documents", {
      filename, mime, base64: btoa(unescape(encodeURIComponent(text))), clientId,
    });
    await upload("nota-4812.xml", "application/xml", nfe, client.id);
    await upload("boleto-janeiro.txt", "text/plain", boleto, client.id);
    await upload("recibo-ana.txt", "text/plain", recibo, null);
  }, { nfe: NFE_XML, boleto: BOLETO, recibo: RECIBO });
  await page.waitForTimeout(2500);
  await page.reload();
  await page.getByText("Papelaria Central LTDA").first().waitFor({ timeout: 15000 });
  await page.locator(".doc-item", { hasText: "nota-4812.xml" }).click();
  await page.getByText("Campos extraídos").waitFor();

  const shots = [
    ["revisao-1440.png", 1440, 900],
    ["revisao-1366.png", 1366, 768],
    ["revisao-768.png", 768, 1024],
    ["revisao-390.png", 390, 844],
  ];
  for (const [name, width, height] of shots) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/${name}` });
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  await page.getByRole("button", { name: "Exportar" }).click();
  await page.waitForTimeout(400);
  await page.screenshot({ path: "capturas/exportar-1440.png" });

  await page.evaluate(() => fetch("/api/auth/logout", { method: "POST", body: "{}" }));
  await page.goto(base);
  await page.getByText("Folha de conferência").waitFor();
  for (const [name, width, height] of [
    ["landing-1440.png", 1440, 900], ["landing-1366.png", 1366, 768],
    ["landing-768.png", 768, 1024], ["landing-390.png", 390, 844],
  ]) {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(400);
    await page.screenshot({ path: `capturas/${name}` });
  }
  await browser.close();
  process.stdout.write("capturas gravadas em capturas/\n");
} finally {
  server.kill();
}
