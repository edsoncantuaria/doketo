import { validTaxId } from "../api";

export type Origin = "xml" | "boleto" | "visao" | "humano";
export interface ProofField { id: string; label: string; value: string; origin: Origin; confidence: number; kind: "text" | "tax" | "money" }
export interface Sample { key: "nfe" | "boleto" | "recibo"; title: string; text: string; fields: ProofField[]; flagged: string; fix: string }

export const REVIEW_AT = 0.85;

export const SAMPLES: Record<Sample["key"], Sample> = {
  nfe: {
    key: "nfe", title: "NF-e", flagged: "cnpj", fix: "11.222.333/0001-81",
    text: `<infNFe Id="NFe3526...">\n  <ide><nNF>4812</nNF><dhEmi>2026-01-10</dhEmi></ide>\n  <emit>\n    <xNome>Papelaria Central LTDA</xNome>\n    <CNPJ>11.222.333/0001-82</CNPJ>\n  </emit>\n  <total><ICMSTot>\n    <vNF>1284.90</vNF>\n    <vTotTrib>231.28</vTotTrib>\n  </ICMSTot></total>\n</infNFe>`,
    fields: [
      { id: "emitente", label: "Emitente", value: "Papelaria Central LTDA", origin: "xml", confidence: 0.99, kind: "text" },
      { id: "cnpj", label: "CNPJ do emitente", value: "11.222.333/0001-82", origin: "xml", confidence: 0.45, kind: "tax" },
      { id: "numero", label: "Número", value: "4812", origin: "xml", confidence: 0.98, kind: "text" },
      { id: "total", label: "Valor total", value: "1284.90", origin: "xml", confidence: 0.99, kind: "money" },
      { id: "impostos", label: "Impostos", value: "231.28", origin: "xml", confidence: 0.97, kind: "money" },
    ],
  },
  boleto: {
    key: "boleto", title: "Boleto", flagged: "cnpj", fix: "11.444.777/0001-61",
    text: `Beneficiário: Gráfica Aurora LTDA\nCNPJ 11.444.777/0001-60\nVencimento: 15/01/2026\nValor do documento: 480.00\nLinha digitável:\n23791.23454 67890.123457 67890.123457 3 13270000048000`,
    fields: [
      { id: "benef", label: "Beneficiário", value: "Gráfica Aurora LTDA", origin: "boleto", confidence: 0.97, kind: "text" },
      { id: "cnpj", label: "CNPJ do beneficiário", value: "11.444.777/0001-60", origin: "boleto", confidence: 0.45, kind: "tax" },
      { id: "venc", label: "Vencimento", value: "15/01/2026", origin: "boleto", confidence: 0.98, kind: "text" },
      { id: "total", label: "Valor total", value: "480.00", origin: "boleto", confidence: 0.98, kind: "money" },
      { id: "linha", label: "Linha digitável", value: "23791.23454 67890.123457", origin: "boleto", confidence: 0.96, kind: "text" },
    ],
  },
  recibo: {
    key: "recibo", title: "Recibo", flagged: "total", fix: "380.00",
    text: `RECIBO Nº 77\nEmitente: Oficina do Bairro\nReferente a: troca de óleo e filtro\nData: 08/01/2026\nValor: 38.00`,
    fields: [
      { id: "emitente", label: "Emitente", value: "Oficina do Bairro", origin: "visao", confidence: 0.91, kind: "text" },
      { id: "data", label: "Data", value: "08/01/2026", origin: "visao", confidence: 0.93, kind: "text" },
      { id: "total", label: "Valor total", value: "38.00", origin: "visao", confidence: 0.62, kind: "money" },
    ],
  },
};

export function tone(field: ProofField): "ok" | "warn" | "bad" | "human" {
  if (field.origin === "humano") return "human";
  if (field.confidence >= REVIEW_AT) return "ok";
  return field.confidence < 0.6 ? "bad" : "warn";
}
export const needsReview = (field: ProofField): boolean => field.confidence < REVIEW_AT;

/** Aplica a correção digitada: CNPJ/CPF precisa fechar o dígito verificador; dinheiro precisa ser número. */
export function applyFix(sample: Sample, fields: ProofField[], id: string, typed: string): { fields: ProofField[]; error: string } {
  const field = fields.find((f) => f.id === id);
  const value = typed.trim();
  if (!field || !value) return { fields, error: "empty" };
  if (field.kind === "tax" && !validTaxId(value)) return { fields, error: "tax" };
  if (field.kind === "money" && !Number.isFinite(Number(value.replace(",", ".")))) return { fields, error: "money" };
  const stored = field.kind === "money" ? Number(value.replace(",", ".")).toFixed(2) : value;
  return {
    error: "",
    fields: fields.map((f) => (f.id === id ? { ...f, value: stored, origin: "humano", confidence: 1 } : f)),
  };
}

const esc = (v: string): string => v.replace(/&/g, "&amp;").replace(/</g, "&lt;");
export function exportSnippet(sample: Sample, fields: ProofField[], format: "csv" | "json" | "xml"): string {
  const pairs = fields.map((f) => [f.id, f.value] as const);
  if (format === "csv") return `${pairs.map(([k]) => k).join(";")}\n${pairs.map(([, v]) => v).join(";")}`;
  if (format === "json") {
    return JSON.stringify({ tipo: sample.key, ...Object.fromEntries(fields.map((f) => [f.id, { valor: f.value, origem: f.origin, confianca: f.confidence }])) }, null, 2);
  }
  return `<documento tipo="${sample.key}">\n${pairs.map(([k, v]) => `  <${k}>${esc(v)}</${k}>`).join("\n")}\n</documento>`;
}
