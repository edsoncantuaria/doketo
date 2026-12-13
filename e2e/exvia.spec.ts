import { expect, test } from "@playwright/test";

const NFE_XML = `<?xml version="1.0"?>
<nfeProc><NFe><infNFe Id="NFe35260111222333000181550010000048121000048125">
<ide><nNF>4812</nNF><serie>1</serie><dhEmi>2026-01-10T09:30:00-03:00</dhEmi></ide>
<emit><CNPJ>11222333000181</CNPJ><xNome>Papelaria Central LTDA</xNome></emit>
<dest><xNome>Escritório Horizonte</xNome></dest>
<total><ICMSTot><vNF>1284.90</vNF><vTotTrib>231.28</vTotTrib></ICMSTot></total>
</infNFe></NFe></nfeProc>`;

test("landing, cadastro, extração, correção e exportação", async ({ page }) => {
  const errors: string[] = [];
  page.on("console", (msg) => {
    // A sondagem inicial de sessão responde 401 para visitante; não é erro da tela.
    if (msg.type() === "error" && !msg.text().includes("401")) errors.push(msg.text());
  });
  page.on("pageerror", (err) => errors.push(err.message));

  await page.goto("/");
  await expect(page.getByRole("heading", { name: /nota, boleto e recibo na caixa/i })).toBeVisible();
  await expect(page.getByText("Folha de conferência")).toBeVisible();
  await page.getByRole("button", { name: "Abrir caixa" }).click();
  await page.getByLabel("Nome", { exact: true }).fill("Edson");
  await page.getByLabel("Nome do escritório").fill("Escritório Horizonte");
  await page.getByLabel("E-mail").fill(`edson-${Date.now()}@exemplo.com.br`);
  await page.getByLabel("Senha", { exact: true }).fill("senha-forte-1");
  await page.getByRole("button", { name: "Criar conta" }).click();
  await expect(page.getByRole("button", { name: "Pilha", exact: true })).toBeVisible();

  await page.locator('input[type="file"]').setInputFiles({
    name: "nota-4812.xml", mimeType: "application/xml", buffer: Buffer.from(NFE_XML),
  });
  await expect(page.getByText("Papelaria Central LTDA").first()).toBeVisible({ timeout: 15_000 });
  await expect(page.getByText(/1\.284,90/).first()).toBeVisible();
  await expect(page.getByText("origem: XML fiscal").first()).toBeVisible();

  const numeroRow = page.locator(".field-row", { hasText: "NÚMERO" });
  await numeroRow.getByRole("button", { name: "Corrigir" }).click();
  await page.getByLabel("Número", { exact: true }).fill("4813");
  await page.getByRole("button", { name: "Guardar correção" }).click();
  await expect(page.getByText("corrigido manualmente")).toBeVisible();
  await expect(page.locator(".corrections ul")).toHaveCount(0);
  await page.getByRole("button", { name: /Correções/ }).click();
  await expect(page.locator(".corrections ul")).toBeVisible();

  await page.getByRole("button", { name: "Fechar conferência" }).click();
  await expect(page.getByText("Prontos").first()).toBeVisible();

  await page.getByRole("button", { name: "Exportar" }).click();
  const downloadPromise = page.waitForEvent("download");
  await expect(page.getByRole("button", { name: "Visão desligada" })).toBeVisible();
  await page.getByRole("link", { name: "Baixar", exact: true }).click();
  const download = await downloadPromise;
  expect(download.suggestedFilename()).toContain("exvia-documentos.csv");
  expect(errors).toEqual([]);
});

test("sem overflow horizontal nas larguras do padrão", async ({ page }) => {
  for (const width of [390, 768, 1366, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/");
    const overflow = await page.evaluate(() => document.documentElement.scrollWidth - window.innerWidth);
    expect(overflow, `largura ${width}`).toBeLessThanOrEqual(0);
  }
});
