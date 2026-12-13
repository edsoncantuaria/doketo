import { describe, expect, it } from "vitest";
import {
  extractText, extractXml, moneyToCents, parseBoleto, parseDate,
  validChaveNfe, validCnpj, validCpf,
} from "../src/parsers.js";
import { sanitizeVision } from "../src/extract.js";

import { BOLETO_LINHA, NFE_XML } from "./fixtures.js";

describe("dígitos verificadores", () => {
  it("valida CNPJ e CPF reais de exemplo e rejeita DV errado", () => {
    expect(validCnpj("11.222.333/0001-81")).toBe(true);
    expect(validCnpj("11.222.333/0001-82")).toBe(false);
    expect(validCpf("529.982.247-25")).toBe(true);
    expect(validCpf("529.982.247-26")).toBe(false);
    expect(validCnpj("11111111111111")).toBe(false);
  });
  it("valida chave de acesso da NF-e", () => {
    expect(validChaveNfe("35260111222333000181550010000048121000048125")).toBe(true);
    expect(validChaveNfe("35260111222333000181550010000048121000048126")).toBe(false);
  });
});

describe("boleto", () => {
  it("lê valor e vencimento da linha digitável com DV válido", () => {
    const boleto = parseBoleto(BOLETO_LINHA);
    expect(boleto?.valid).toBe(true);
    expect(boleto?.valorCents).toBe(128490);
    expect(boleto?.vencimento).toBe("2026-01-15");
    expect(boleto?.codigoBarras).toHaveLength(44);
    expect(parseBoleto(boleto?.codigoBarras ?? "")?.linhaDigitavel).toBe(BOLETO_LINHA);
  });
  it("marca DV inválido em vez de aceitar calado", () => {
    const broken = `${BOLETO_LINHA.slice(0, 46)}1`;
    const boleto = parseBoleto(broken);
    expect(boleto?.valid).toBe(false);
    expect(boleto?.problems.length).toBeGreaterThan(0);
  });
});

describe("extração local", () => {
  it("extrai NF-e do XML com confiança alta e origem xml", () => {
    const result = extractXml(NFE_XML);
    const byKey = Object.fromEntries((result?.fields ?? []).map((f) => [f.key, f]));
    expect(result?.docType).toBe("nfe");
    expect(byKey.emitente?.value).toBe("Papelaria Central LTDA");
    expect(byKey.documento_emitente?.value).toBe("11222333000181");
    expect(byKey.valor_total?.value).toBe("1284.90");
    expect(byKey.data_vencimento?.value).toBe("2026-01-15");
    expect(byKey.chave_acesso?.confidence).toBeGreaterThan(0.9);
    expect(byKey.valor_total?.origin).toBe("xml");
    expect(result?.needsReview).toBe(false);
  });
  it("extrai boleto do texto pela linha digitável", () => {
    const result = extractText(`Beneficiário: Papelaria Central LTDA\nLinha digitável: ${BOLETO_LINHA}`);
    const byKey = Object.fromEntries(result.fields.map((f) => [f.key, f]));
    expect(result.docType).toBe("boleto");
    expect(byKey.valor_total?.value).toBe("1284.90");
    expect(byKey.valor_total?.origin).toBe("boleto");
    expect(byKey.emitente?.value).toContain("Papelaria Central");
  });
  it("extrai recibo em português sem inventar campo ausente", () => {
    const result = extractText(
      "RECIBO nº 77\nEmitente: Ana Souza\nCPF 529.982.247-25\nData: 03/01/2026\nValor total: R$ 850,00");
    const byKey = Object.fromEntries(result.fields.map((f) => [f.key, f]));
    expect(result.docType).toBe("recibo");
    expect(byKey.valor_total?.value).toBe("850.00");
    expect(byKey.documento_emitente?.confidence).toBeGreaterThan(0.85);
    expect(byKey.chave_acesso).toBeUndefined();
    expect(byKey.linha_digitavel).toBeUndefined();
  });
  it("derruba confiança de CNPJ com DV inválido", () => {
    const result = extractText("Fatura\nCNPJ 11.222.333/0001-82\nTotal: R$ 10,00");
    const field = result.fields.find((f) => f.key === "documento_emitente");
    expect(field?.confidence).toBeLessThan(0.85);
    expect(result.needsReview).toBe(true);
  });
  it("lê valores e datas nos formatos daqui e de fora", () => {
    expect(moneyToCents("1.284,90")).toBe(128490);
    expect(moneyToCents("1,284.90")).toBe(128490);
    expect(parseDate("15/01/2026")).toBe("2026-01-15");
    expect(parseDate("2026-02-30")).toBe("");
  });
});

describe("extrator de visão", () => {
  it("aceita só chaves conhecidas e revalida DV", () => {
    const result = sanitizeVision(JSON.stringify({
      doc_type: "recibo",
      fields: [
        { key: "valor_total", value: "R$ 99,90", confidence: 0.93, note: "rodapé" },
        { key: "documento_emitente", value: "11222333000182", confidence: 0.95 },
        { key: "campo_inventado", value: "x", confidence: 0.99 },
      ],
    }));
    const byKey = Object.fromEntries(result.fields.map((f) => [f.key, f]));
    expect(byKey.valor_total?.value).toBe("99.90");
    expect(byKey.documento_emitente?.confidence).toBeLessThan(0.85);
    expect(byKey.campo_inventado).toBeUndefined();
    expect(result.needsReview).toBe(true);
  });
  it("recusa resposta fora do formato", () => {
    expect(() => sanitizeVision("não é json")).toThrow();
  });
});
