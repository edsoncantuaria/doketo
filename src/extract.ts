import { FIELD_KEYS, type DocType, type ExtractedField, type Extraction, type FieldKey } from "./domain.js";
import { extractText, extractXml, moneyToCents, centsToDecimal, parseBoleto, parseDate, validChaveNfe, validCnpj, validCpf } from "./parsers.js";
import { HttpError } from "./util.js";

export type FetchFn = typeof fetch;

export interface VisionExtractor {
  configured: boolean;
  model: string;
  extract(filename: string, mime: string, base64: string): Promise<Extraction>;
}

const PROMPT = [
  "Você lê um documento fiscal ou financeiro (nota, boleto, recibo ou fatura).",
  "Responda SOMENTE com JSON válido neste formato:",
  '{"doc_type":"nfe|nfse|boleto|recibo|fatura|outro","fields":[{"key":"...","value":"...","confidence":0.0,"note":"onde você leu"}]}',
  `Chaves permitidas: ${FIELD_KEYS.join(", ")}.`,
  "Nunca invente: campo que você não consegue ler fica fora da lista.",
  "confidence é a sua certeza de leitura entre 0 e 1; ilegível fica abaixo de 0.6.",
  "valor_total e valor_impostos como decimal com ponto (ex.: 1234.56), sem símbolo de moeda.",
  "datas como AAAA-MM-DD. documento_emitente só com dígitos.",
].join("\n");

interface VisionField { key?: unknown; value?: unknown; confidence?: unknown; note?: unknown }

export function sanitizeVision(raw: string): Extraction {
  const jsonText = raw.replace(/^```(?:json)?/m, "").replace(/```\s*$/m, "").trim();
  let parsed: { doc_type?: unknown; fields?: unknown };
  try {
    parsed = JSON.parse(jsonText) as { doc_type?: unknown; fields?: unknown };
  } catch {
    throw new HttpError(502, "O extrator de visão respondeu fora do formato. O documento fica na fila para eu tentar de novo.");
  }
  const allowed = new Set<string>(FIELD_KEYS);
  const fields: ExtractedField[] = [];
  const list = Array.isArray(parsed.fields) ? (parsed.fields as VisionField[]) : [];
  for (const item of list) {
    const key = String(item.key ?? "");
    const value = String(item.value ?? "").trim();
    if (!allowed.has(key) || !value || fields.some((f) => f.key === key)) continue;
    let confidence = Number(item.confidence);
    if (!Number.isFinite(confidence)) confidence = 0.5;
    confidence = Math.min(0.97, Math.max(0.05, confidence));
    let note = String(item.note ?? "lido da imagem pelo extrator de visão").slice(0, 160);
    let finalValue = value;
    if (key === "documento_emitente" || key === "documento_destinatario") {
      finalValue = value.replace(/\D/g, "");
      const ok = finalValue.length === 14 ? validCnpj(finalValue) : validCpf(finalValue);
      if (!ok) { confidence = Math.min(confidence, 0.45); note = "dígito verificador inválido; confira na imagem"; }
    }
    if (key === "chave_acesso") {
      finalValue = value.replace(/\D/g, "");
      if (!validChaveNfe(finalValue)) { confidence = Math.min(confidence, 0.45); note = "dígito verificador inválido; confira na imagem"; }
    }
    if (key === "linha_digitavel") {
      const boleto = parseBoleto(value);
      if (boleto && !boleto.valid) { confidence = Math.min(confidence, 0.5); note = boleto.problems.join("; "); }
    }
    if (key === "valor_total" || key === "valor_impostos") {
      const cents = moneyToCents(value);
      if (cents === null) continue;
      finalValue = centsToDecimal(cents);
    }
    if (key === "data_emissao" || key === "data_vencimento") {
      const date = parseDate(value);
      if (!date) continue;
      finalValue = date;
    }
    fields.push({ key: key as FieldKey, value: finalValue, confidence, origin: "visao", note });
  }
  const docTypeRaw = String(parsed.doc_type ?? "outro");
  const docType = (["nfe", "nfse", "boleto", "recibo", "fatura"].includes(docTypeRaw) ? docTypeRaw : "outro") as DocType;
  if (!fields.some((f) => f.key === "tipo")) {
    fields.unshift({ key: "tipo", value: docType, confidence: 0.8, origin: "visao", note: "tipo lido da imagem" });
  }
  return {
    docType, fields,
    needsReview: fields.some((f) => f.confidence < 0.85) || !fields.some((f) => f.key === "valor_total"),
    summary: "Li a imagem com o extrator de visão e validei os dígitos verificadores.",
  };
}

export function createVisionExtractor(env: NodeJS.ProcessEnv = process.env, fetchFn: FetchFn = fetch): VisionExtractor {
  const apiKey = env.OPENROUTER_API_KEY ?? "";
  const model = env.OPENROUTER_VISION_MODEL ?? env.OPENROUTER_MODEL ?? "";
  return {
    configured: Boolean(apiKey && model),
    model,
    async extract(filename, mime, base64) {
      if (!apiKey || !model) {
        throw new HttpError(503, "Meu extrator de visão não está configurado: falta OPENROUTER_API_KEY ou OPENROUTER_VISION_MODEL. O documento fica aguardando, sem campo inventado.");
      }
      const isPdf = mime === "application/pdf";
      const content: unknown[] = [{ type: "text", text: PROMPT }];
      if (isPdf) {
        content.push({ type: "file", file: { filename, file_data: `data:application/pdf;base64,${base64}` } });
      } else {
        content.push({ type: "image_url", image_url: { url: `data:${mime};base64,${base64}` } });
      }
      const res = await fetchFn("https://openrouter.ai/api/v1/chat/completions", {
        method: "POST",
        headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
        body: JSON.stringify({
          model, temperature: 0,
          messages: [{ role: "user", content }],
          response_format: { type: "json_object" },
        }),
      });
      if (!res.ok) throw new HttpError(502, `O extrator de visão respondeu ${res.status}. O documento volta para a fila.`);
      const data = (await res.json()) as { choices?: Array<{ message?: { content?: string } }> };
      const text = data.choices?.[0]?.message?.content ?? "";
      if (!text) throw new HttpError(502, "O extrator de visão respondeu vazio. O documento volta para a fila.");
      return sanitizeVision(text);
    },
  };
}

/** Caminho local e determinístico: XML fiscal e texto. Imagem/PDF vão para a visão. */
export function extractLocal(filename: string, mime: string, text: string): Extraction | null {
  const lower = filename.toLowerCase();
  if (mime.includes("xml") || lower.endsWith(".xml")) {
    return extractXml(text) ?? extractText(text);
  }
  if (mime.startsWith("text/") || lower.endsWith(".txt") || lower.endsWith(".csv")) {
    return extractText(text);
  }
  return null;
}
