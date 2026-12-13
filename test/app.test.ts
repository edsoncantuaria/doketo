import { mkdtempSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { describe, expect, it } from "vitest";
import { createApp } from "../src/app.js";
import { Db } from "../src/db.js";
import { createVisionExtractor } from "../src/extract.js";
import { signHmacHex } from "../src/util.js";
import { BOLETO_LINHA, NFE_XML } from "./fixtures.js";

function setup(visionEnv: NodeJS.ProcessEnv = {}) {
  const dataDir = mkdtempSync(join(tmpdir(), "exvia-test-"));
  const db = new Db(":memory:");
  const sent: Array<{ to: string; subject: string; text: string }> = [];
  const app = createApp({
    db, dataDir, manualQueue: true,
    mailer: {
      configured: true,
      async send(to, subject, text) { sent.push({ to, subject, text }); },
    },
    vision: createVisionExtractor(visionEnv, async () => new Response(JSON.stringify({
      choices: [{ message: { content: JSON.stringify({
        doc_type: "recibo",
        fields: [
          { key: "emitente", value: "Ana Souza", confidence: 0.9 },
          { key: "valor_total", value: "120.00", confidence: 0.62 },
        ],
      }) } }],
    }), { status: 200 })),
    paymentEnv: { pixKey: "empresa@exemplo.com.br", pixCity: "SAO PAULO", stripeKey: "", mercadoPagoToken: "" },
    fetchFn: fetch,
  });
  return { app, db, sent };
}

async function register(app: ReturnType<typeof setup>["app"]): Promise<string> {
  const res = await app.request("/api/auth/register", {
    method: "POST", headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      name: "Edson", email: "edson@exemplo.com.br", password: "senha-forte-1",
      companyName: "Escritório Horizonte", locale: "pt-BR",
    }),
  });
  expect(res.status).toBe(201);
  return (res.headers.get("set-cookie") ?? "").split(";")[0] ?? "";
}

function upload(cookie: string, filename: string, mime: string, content: string | Buffer) {
  return {
    method: "POST",
    headers: { "Content-Type": "application/json", cookie },
    body: JSON.stringify({
      filename, mime,
      base64: Buffer.isBuffer(content) ? content.toString("base64") : Buffer.from(content).toString("base64"),
      clientId: null,
    }),
  };
}

describe("fluxo completo", () => {
  it("cadastro, upload XML, revisão auditada e exportação", async () => {
    const { app } = setup();
    const cookie = await register(app);
    const clientRes = await app.request("/api/clients", {
      method: "POST", headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ name: "Papelaria Central", taxId: "11222333000181", email: "", photo: "" }),
    });
    expect(clientRes.status).toBe(201);

    const up = await app.request("/api/documents", upload(cookie, "nota-4812.xml", "application/xml", NFE_XML));
    expect(up.status).toBe(201);
    const { id } = (await up.json()) as { id: string };
    await app.processQueue();

    const detailRes = await app.request(`/api/documents/${id}`, { headers: { cookie } });
    const detail = (await detailRes.json()) as {
      document: { status: string; docType: string };
      fields: Array<{ key: string; value: string; origin: string }>;
    };
    expect(detail.document.docType).toBe("nfe");
    expect(detail.fields.find((f) => f.key === "valor_total")?.value).toBe("1284.90");

    const dup = await app.request("/api/documents", upload(cookie, "copia.xml", "application/xml", NFE_XML));
    expect(dup.status).toBe(409);
    expect(((await dup.json()) as { existingId: string }).existingId).toBe(id);

    const fix = await app.request(`/api/documents/${id}/fields/numero`, {
      method: "PATCH", headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ value: "4813" }),
    });
    expect(fix.status).toBe(200);
    const after = (await (await app.request(`/api/documents/${id}`, { headers: { cookie } })).json()) as {
      corrections: Array<{ key: string; oldValue: string; newValue: string }>;
    };
    expect(after.corrections[0]).toMatchObject({ key: "numero", oldValue: "4812", newValue: "4813" });

    const confirm = await app.request(`/api/documents/${id}/confirm`, {
      method: "POST", headers: { "Content-Type": "application/json", cookie }, body: "{}",
    });
    expect(confirm.status).toBe(200);

    for (const format of ["csv", "json", "xml"]) {
      const res = await app.request(`/api/export?format=${format}`, { headers: { cookie } });
      expect(res.status).toBe(200);
      const text = await res.text();
      expect(text).toContain("1284.90");
      expect(text).toContain("4813");
    }
    const search = await app.request("/api/documents?q=Papelaria", { headers: { cookie } });
    expect(((await search.json()) as { documents: unknown[] }).documents).toHaveLength(1);
  });

  it("boleto em texto extrai local; imagem sem chave aguarda extrator", async () => {
    const { app } = setup();
    const cookie = await register(app);
    const boleto = await app.request("/api/documents",
      upload(cookie, "boleto.txt", "text/plain", `Linha digitável: ${BOLETO_LINHA}`));
    const boletoId = ((await boleto.json()) as { id: string }).id;
    const image = await app.request("/api/documents",
      upload(cookie, "recibo.png", "image/png", Buffer.from([0x89, 0x50, 0x4e, 0x47, 1, 2, 3])));
    const imageId = ((await image.json()) as { id: string }).id;
    await app.processQueue();

    const boletoDetail = (await (await app.request(`/api/documents/${boletoId}`, { headers: { cookie } })).json()) as {
      document: { status: string }; fields: Array<{ key: string; value: string }>;
    };
    expect(boletoDetail.fields.find((f) => f.key === "data_vencimento")?.value).toBe("2026-01-15");

    const imageDetail = (await (await app.request(`/api/documents/${imageId}`, { headers: { cookie } })).json()) as {
      document: { status: string; error: string }; fields: unknown[];
    };
    expect(imageDetail.document.status).toBe("waiting_extractor");
    expect(imageDetail.document.error).toContain("OPENROUTER_API_KEY");
    expect(imageDetail.fields).toHaveLength(0);
  });

  it("imagem com extrator configurado extrai e marca incerto", async () => {
    const { app } = setup({ OPENROUTER_API_KEY: "chave-de-teste", OPENROUTER_VISION_MODEL: "modelo/visao" });
    const cookie = await register(app);
    const image = await app.request("/api/documents",
      upload(cookie, "recibo.jpg", "image/jpeg", Buffer.from([0xff, 0xd8, 0xff, 1, 2])));
    const imageId = ((await image.json()) as { id: string }).id;
    await app.processQueue();
    const detail = (await (await app.request(`/api/documents/${imageId}`, { headers: { cookie } })).json()) as {
      document: { status: string };
      fields: Array<{ key: string; origin: string; status: string }>;
    };
    expect(detail.document.status).toBe("review");
    expect(detail.fields.find((f) => f.key === "valor_total")?.status).toBe("review");
    expect(detail.fields.find((f) => f.key === "emitente")?.origin).toBe("visao");
  });

  it("cobrança Pix parcial com parcelas e webhook assinado", async () => {
    const { app, db } = setup();
    const cookie = await register(app);
    const checkout = await app.request("/api/billing/checkout", {
      method: "POST", headers: { "Content-Type": "application/json", cookie },
      body: JSON.stringify({ plan: "studio", provider: "pix", amountCents: 5950, installments: 3 }),
    });
    expect(checkout.status).toBe(201);
    const { subscription } = (await checkout.json()) as { subscription: { id: string; pixCode: string } };
    expect(subscription.pixCode).toContain("BR.GOV.BCB.PIX");

    process.env.PIX_WEBHOOK_SECRET = "segredo-de-teste";
    const payload = JSON.stringify({ id: "evt-1", subscriptionId: subscription.id, status: "paid" });
    const bad = await app.request("/api/webhooks/pix", {
      method: "POST", headers: { "x-pix-signature": "errada" }, body: payload,
    });
    expect(bad.status).toBe(400);
    const good = await app.request("/api/webhooks/pix", {
      method: "POST",
      headers: { "x-pix-signature": signHmacHex(payload, "segredo-de-teste") },
      body: payload,
    });
    expect(good.status).toBe(200);
    const company = db.get<{ plan: string }>("SELECT plan FROM companies");
    expect(company?.plan).toBe("studio");
    delete process.env.PIX_WEBHOOK_SECRET;
  });

  it("sem sessão não entra e recuperação usa e-mail", async () => {
    const { app, sent } = setup();
    expect((await app.request("/api/me")).status).toBe(401);
    await register(app);
    const forgot = await app.request("/api/auth/forgot", {
      method: "POST", headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ email: "edson@exemplo.com.br" }),
    });
    expect(forgot.status).toBe(200);
    expect(sent.some((mail) => mail.text.includes("reset="))).toBe(true);
  });
});
