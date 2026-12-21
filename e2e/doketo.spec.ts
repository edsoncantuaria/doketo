import { createHmac } from "node:crypto";
import { expect, test, type Page } from "@playwright/test";

const SECRET = "segredo-e2e";
const NFE = (cnpj: string, numero: string): string => `<?xml version="1.0"?>
<nfeProc><NFe><infNFe Id="NFe35260111222333000181550010000048121000048125">
<ide><nNF>${numero}</nNF><serie>1</serie><dhEmi>2026-01-10T09:30:00-03:00</dhEmi></ide>
<emit><CNPJ>${cnpj}</CNPJ><xNome>Papelaria Central LTDA</xNome></emit>
<dest><xNome>Escritório Horizonte</xNome></dest>
<total><ICMSTot><vNF>1284.90</vNF><vTotTrib>231.28</vTotTrib></ICMSTot></total>
</infNFe></NFe></nfeProc>`;
const PNG_1PX = Buffer.from("iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mNkYPhfDwAChwGA60e6kgAAAABJRU5ErkJggg==", "base64");

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (msg) => {
    // A sondagem inicial de sessão responde 401 para visitante; não é erro da tela.
    if (msg.type() === "error" && !msg.text().includes("401") && !msg.text().includes("409")) errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));
  return errors;
}
async function register(page: Page, email: string, office: string): Promise<void> {
  await page.goto("/");
  await page.getByRole("button", { name: "Criar conta e enviar documento" }).first().click();
  await page.getByLabel("Nome", { exact: true }).fill("Edson");
  await page.getByLabel("Nome do escritório").fill(office);
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill("senha-forte-1");
  await page.getByRole("button", { name: "Criar conta", exact: true }).click();
  await expect(page.getByRole("button", { name: "Enviar documento" }).first()).toBeVisible();
}
async function sendFile(page: Page, file: { name: string; mimeType: string; buffer: Buffer }): Promise<void> {
  await page.getByRole("button", { name: "Enviar documento" }).first().click();
  await page.locator('.dialog input[type="file"]').setInputFiles(file);
  await expect(page.locator(".dialog")).toHaveCount(0, { timeout: 15_000 });
}

test("prova da landing: ler, DV inválido pede revisão, corrigir e exportar", async ({ page }) => {
  const errors = watchErrors(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Cada campo do documento fiscal");
  await page.getByRole("button", { name: "Ler documento" }).click();
  await expect(page.getByText("CNPJ do emitente")).toBeVisible({ timeout: 8_000 });
  await expect(page.getByText("45%")).toBeVisible();
  await page.getByLabel("CNPJ do emitente").fill("11.222.333/0001-99");
  await page.getByRole("button", { name: "Aplicar correção" }).click();
  await expect(page.locator(".fixbox .field-error")).toContainText("dígito verificador inválido");
  await page.getByLabel("CNPJ do emitente").fill("11.222.333/0001-81");
  await page.getByRole("button", { name: "Aplicar correção" }).click();
  await expect(page.locator(".snippet")).toContainText("11.222.333/0001-81");
  await page.getByRole("radio", { name: "JSON" }).click();
  await expect(page.locator(".snippet")).toContainText('"origem": "humano"');
  expect(errors).toEqual([]);
});

test("jornada: cliente com foto, XML com DV inválido, correção auditada, exportação, cobrança e isolamento", async ({ page, browser }) => {
  const errors = watchErrors(page);
  const email = `edson-${Date.now()}@exemplo.com.br`;
  await register(page, email, "Escritório Horizonte");

  await page.getByRole("button", { name: "Clientes" }).first().click();
  await page.getByRole("button", { name: "Novo cliente" }).first().click();
  await page.getByLabel("Nome do cliente").fill("Papelaria Central");
  await page.getByLabel("CNPJ ou CPF").fill("11222333000199");
  await expect(page.locator(".dialog .field-error")).toContainText("dígito verificador inválido");
  await page.getByLabel("CNPJ ou CPF").fill("11222333000181");
  await page.locator('.dialog input[type="file"]').setInputFiles({ name: "logo.png", mimeType: "image/png", buffer: PNG_1PX });
  await expect(page.locator(".dialog .image-pick img")).toBeVisible();
  await page.getByRole("button", { name: "Salvar cliente" }).click();
  await expect(page.locator(".list-row img.avatar")).toBeVisible();

  await page.getByRole("button", { name: "Entrada" }).first().click();
  await page.getByRole("button", { name: "Enviar documento" }).first().click();
  await page.getByRole("combobox", { name: "Cliente do documento" }).click();
  await page.getByRole("option", { name: "Papelaria Central" }).click();
  await page.locator('.dialog input[type="file"]').setInputFiles({
    name: "nota-4813.xml", mimeType: "application/xml", buffer: Buffer.from(NFE("11222333000182", "4813")),
  });
  await expect(page.locator(".dialog")).toHaveCount(0, { timeout: 15_000 });
  await expect(page.getByRole("button", { name: "Revisar 1 campo" })).toBeVisible({ timeout: 15_000 });
  await expect(page.locator(".frow", { hasText: "CNPJ/CPF do emitente" })).toContainText("dígito verificador inválido");

  // Corrigir o CNPJ (DV válido) e conferir o histórico
  const cnpjRow = page.locator(".frow", { hasText: "CNPJ/CPF do emitente" });
  await cnpjRow.getByRole("button", { name: "Corrigir" }).click();
  await page.locator("#corr-value").fill("11222333000181");
  await page.getByRole("button", { name: "Salvar correção" }).click();
  await expect(cnpjRow).toContainText("Corrigido");
  await page.getByRole("button", { name: /Histórico de correções/ }).click();
  await expect(page.locator(".history")).toContainText("11222333000182");
  await page.getByRole("button", { name: "Concluir revisão" }).click();
  await expect(page.locator(".reader-head")).toContainText("Pronto");

  // Duplicado por hash abre o existente
  await sendFile(page, { name: "copia.xml", mimeType: "application/xml", buffer: Buffer.from(NFE("11222333000182", "4813")) });
  await expect(page.getByText("já está na caixa")).toBeVisible();

  // Foto sem chave de visão fica aguardando, sem inventar campo
  await sendFile(page, { name: "recibo.png", mimeType: "image/png", buffer: PNG_1PX });
  await expect(page.locator(".row", { hasText: "recibo.png" })).toContainText("Aguardando extrator");

  // Exportação traz cliente e valor corrigido nos três formatos
  await page.getByRole("button", { name: "Exportar" }).first().click();
  for (const format of ["CSV", "JSON", "XML"]) {
    await page.getByRole("radio", { name: format }).click();
    const download = page.waitForEvent("download");
    await page.getByRole("link", { name: "Baixar arquivo" }).click();
    const file = await download;
    expect(file.suggestedFilename()).toContain(`doketo-documentos.${format.toLowerCase()}`);
    const path = await file.path();
    const text = (await import("node:fs")).readFileSync(path, "utf8");
    expect(text).toContain("11222333000181");
    expect(text).toContain("Papelaria Central");
  }

  // Arquivar com desfazer
  await page.getByRole("button", { name: "Entrada" }).first().click();
  await page.locator(".row", { hasText: "nota-4813.xml" }).click();
  await page.getByRole("button", { name: "Mais ações" }).click();
  await page.getByRole("menuitem", { name: "Arquivar" }).click();
  await expect(page.locator(".row", { hasText: "nota-4813.xml" })).toHaveCount(0);
  await page.getByRole("button", { name: "Desfazer" }).click();
  await expect(page.locator(".row", { hasText: "nota-4813.xml" })).toHaveCount(1);

  // Cobrança: parcial, recibo do pago, cancelar pendente preservando o pago
  await page.getByRole("button", { name: "Cobrança" }).first().click();
  await page.getByRole("combobox", { name: "Plano" }).click();
  await page.getByRole("option", { name: /Studio/ }).click();
  await page.getByRole("radio", { name: "Metade do saldo" }).click();
  await page.getByRole("button", { name: "Cobrar saldo" }).click();
  await expect(page.locator(".pix")).toContainText("BR.GOV.BCB.PIX");
  const charges = await page.evaluate(() => fetch("/api/billing").then((res) => res.json()));
  const first = (charges as { subscriptions: Array<{ id: string }> }).subscriptions[0]?.id ?? "";
  const payload = JSON.stringify({ id: `evt-${first}`, subscriptionId: first, status: "paid" });
  const hook = await page.request.post("/api/webhooks/pix", {
    headers: { "x-pix-signature": createHmac("sha256", SECRET).update(payload).digest("hex") }, data: payload,
  });
  expect(hook.status()).toBe(200);
  await page.reload();
  await page.getByRole("button", { name: "Cobrança" }).first().click();
  await page.getByRole("button", { name: "Recibo" }).first().click();
  await expect(page.locator(".receipt")).toContainText("R$ 59,50");
  await page.keyboard.press("Escape");
  await page.getByRole("combobox", { name: "Plano" }).click();
  await page.getByRole("option", { name: /Studio/ }).click();
  await page.getByRole("button", { name: "Cobrar saldo" }).click();
  await expect(page.locator(".pix")).toBeVisible();
  await page.getByRole("button", { name: "Mais ações" }).first().click();
  await page.getByRole("menuitem", { name: "Cancelar cobrança" }).click();
  await page.getByRole("button", { name: "Cancelar cobrança" }).click();
  await expect(page.getByText("valor já pago foi preservado")).toBeVisible();
  await expect(page.locator(".balance")).toContainText("R$ 59,50");

  // Sair e entrar: tudo persiste
  await page.getByRole("button", { name: "Sair" }).first().click();
  await page.getByRole("button", { name: "Entrar" }).first().click();
  await page.getByLabel("E-mail").fill(email);
  await page.getByLabel("Senha", { exact: true }).fill("senha-forte-1");
  await page.getByRole("button", { name: "Entrar", exact: true }).click();
  await expect(page.locator(".row", { hasText: "nota-4813.xml" })).toBeVisible();

  // Outra empresa não enxerga nada
  const other = await browser.newPage();
  await register(other, `bia-${Date.now()}@exemplo.com.br`, "Contábil Sul");
  await expect(other.locator(".row")).toHaveCount(0);
  await other.getByRole("button", { name: "Clientes" }).first().click();
  await expect(other.getByText("Papelaria Central")).toHaveCount(0);
  const ids = await page.evaluate(() => fetch("/api/documents").then((res) => res.json()));
  const docId = (ids as { documents: Array<{ id: string }> }).documents[0]?.id ?? "";
  expect((await other.request.get(`/api/documents/${docId}`)).status()).toBe(404);
  await other.close();
  expect(errors).toEqual([]);
});

test("sem overflow horizontal e com alvos de toque no celular", async ({ page }) => {
  for (const width of [390, 768, 1366, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth), `landing ${width}`).toBeLessThanOrEqual(0);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await register(page, `mobile-${Date.now()}@exemplo.com.br`, "Escritório Móvel");
  expect(await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth)).toBeLessThanOrEqual(0);
  const nav = page.locator(".bottombar button");
  await expect(nav.first()).toBeVisible();
  for (const box of await nav.evaluateAll((els) => els.map((el) => el.getBoundingClientRect().height))) {
    expect(box).toBeGreaterThanOrEqual(44);
  }
});

test("seletor de idioma por bandeira troca a interface inteira", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("radio", { name: "English (United States)" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Every field of the tax document");
  await page.getByRole("radio", { name: "Español (España)" }).click();
  await expect(page.getByRole("heading", { level: 1 })).toContainText("Cada campo del documento fiscal");
});
