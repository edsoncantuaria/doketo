export const PLANS = {
  starter: { name: "Starter", priceCents: 4900, docsPerMonth: 100, seats: 2 },
  studio: { name: "Studio", priceCents: 11900, docsPerMonth: 500, seats: 8 },
  firm: { name: "Firm", priceCents: 24900, docsPerMonth: 2000, seats: 25 },
} as const;
export type PlanKey = keyof typeof PLANS;

export const DOC_TYPES = ["nfe", "nfse", "boleto", "recibo", "fatura", "outro"] as const;
export type DocType = (typeof DOC_TYPES)[number];

export const FIELD_KEYS = [
  "tipo", "emitente", "documento_emitente", "destinatario", "documento_destinatario",
  "numero", "serie", "chave_acesso", "data_emissao", "data_vencimento",
  "valor_total", "valor_impostos", "moeda", "linha_digitavel", "codigo_barras",
] as const;
export type FieldKey = (typeof FIELD_KEYS)[number];

export type Origin = "xml" | "boleto" | "texto" | "visao" | "humano";

export interface ExtractedField {
  key: FieldKey;
  value: string;
  confidence: number;
  origin: Origin;
  note: string;
}

export interface Extraction {
  docType: DocType;
  fields: ExtractedField[];
  needsReview: boolean;
  summary: string;
}

/** Abaixo disto o campo entra na minha fila de revisão. Regra única, documentada. */
export const REVIEW_THRESHOLD = 0.85;

export function fieldStatus(confidence: number, corrected: boolean): string {
  if (corrected) return "corrected";
  return confidence >= REVIEW_THRESHOLD ? "ok" : "review";
}
