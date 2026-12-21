import { describe, expect, it } from "vitest";
import { highlight } from "../web/src/highlight.js";
import { SAMPLES, applyFix, exportSnippet, needsReview, tone } from "../web/src/landing/proof.js";
import { validTaxId } from "../web/src/api.js";
import { normalizeCorrection } from "../src/correction.js";

describe("regra de confiança da prova da landing", () => {
  it("DV inválido nasce abaixo do corte e a correção válida vira revisão humana", () => {
    const sample = SAMPLES.nfe;
    const flagged = sample.fields.find((f) => f.id === sample.flagged);
    expect(flagged && needsReview(flagged)).toBe(true);
    expect(flagged && tone(flagged)).toBe("bad");
    const bad = applyFix(sample, sample.fields, "cnpj", "11.222.333/0001-99");
    expect(bad.error).toBe("tax");
    const ok = applyFix(sample, sample.fields, "cnpj", "11.222.333/0001-81");
    expect(ok.error).toBe("");
    expect(ok.fields.find((f) => f.id === "cnpj")).toMatchObject({ origin: "humano", confidence: 1 });
    expect(exportSnippet(sample, ok.fields, "csv")).toContain("11.222.333/0001-81");
    expect(exportSnippet(sample, ok.fields, "json")).toContain('"origem": "humano"');
    expect(exportSnippet(sample, ok.fields, "xml")).toContain("<cnpj>11.222.333/0001-81</cnpj>");
  });
  it("dinheiro corrigido precisa ser número e sai com duas casas", () => {
    const sample = SAMPLES.recibo;
    expect(applyFix(sample, sample.fields, "total", "abc").error).toBe("money");
    const ok = applyFix(sample, sample.fields, "total", "380,5");
    expect(ok.fields.find((f) => f.id === "total")?.value).toBe("380.50");
  });
  it("validTaxId do navegador confere CNPJ e CPF com a mesma regra do servidor", () => {
    expect(validTaxId("11.222.333/0001-81")).toBe(true);
    expect(validTaxId("11222333000182")).toBe(false);
    expect(validTaxId("529.982.247-25")).toBe(true);
    expect(validTaxId("111.111.111-11")).toBe(false);
  });
});

describe("destaque do original e normalização da correção", () => {
  it("marca o valor lido onde ele aparece no texto original", () => {
    const parts = highlight("Total: 1284.90 pago", [{ key: "valor_total", value: "1284.90" }]);
    expect(parts.map((p) => p.key ?? "-")).toEqual(["-", "valor_total", "-"]);
  });
  it("acha o valor brasileiro mesmo quando o campo guarda decimal com ponto", () => {
    const parts = highlight("Valor R$ 1.284,90", [{ key: "valor_total", value: "1284.90" }]);
    expect(parts.some((p) => p.key === "valor_total" && p.text === "1.284,90")).toBe(true);
  });
  it("normaliza dinheiro, data e documento digitados na revisão", () => {
    expect(normalizeCorrection("valor_total", "1.284,90")).toBe("1284.90");
    expect(normalizeCorrection("data_vencimento", "15/01/2026")).toBe("2026-01-15");
    expect(normalizeCorrection("documento_emitente", "11.222.333/0001-81")).toBe("11222333000181");
    expect(() => normalizeCorrection("documento_emitente", "11.222.333/0001-82")).toThrow(/dígito verificador/);
    expect(() => normalizeCorrection("valor_total", "abc")).toThrow(/Valor inválido/);
    expect(normalizeCorrection("numero", " 4813 ")).toBe("4813");
  });
});
