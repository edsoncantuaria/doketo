import type { DocType, ExtractedField, Extraction, FieldKey, Origin } from "./domain.js";

const digits = (v: string): string => v.replace(/\D/g, "");

function mod11Digit(base: string, weights: number[]): number {
  const sum = base.split("").reduce((acc, d, i) => acc + Number(d) * (weights[i] ?? 2), 0);
  const rest = sum % 11;
  return rest < 2 ? 0 : 11 - rest;
}

export function validCnpj(value: string): boolean {
  const d = digits(value);
  if (d.length !== 14 || /^(\d)\1+$/.test(d)) return false;
  const w1 = [5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  const w2 = [6, 5, 4, 3, 2, 9, 8, 7, 6, 5, 4, 3, 2];
  return mod11Digit(d.slice(0, 12), w1) === Number(d[12]) &&
    mod11Digit(d.slice(0, 13), w2) === Number(d[13]);
}

export function validCpf(value: string): boolean {
  const d = digits(value);
  if (d.length !== 11 || /^(\d)\1+$/.test(d)) return false;
  const calc = (len: number): number => {
    let sum = 0;
    for (let i = 0; i < len; i++) sum += Number(d[i]) * (len + 1 - i);
    const rest = (sum * 10) % 11;
    return rest === 10 ? 0 : rest;
  };
  return calc(9) === Number(d[9]) && calc(10) === Number(d[10]);
}

export function validChaveNfe(value: string): boolean {
  const d = digits(value);
  if (d.length !== 44) return false;
  let weight = 2;
  let sum = 0;
  for (let i = 42; i >= 0; i--) {
    sum += Number(d[i]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const rest = sum % 11;
  const dv = rest < 2 ? 0 : 11 - rest;
  return dv === Number(d[43]);
}

function mod10Digit(base: string): number {
  let sum = 0;
  let mult = 2;
  for (let i = base.length - 1; i >= 0; i--) {
    const product = Number(base[i]) * mult;
    sum += product > 9 ? product - 9 : product;
    mult = mult === 2 ? 1 : 2;
  }
  return (10 - (sum % 10)) % 10;
}

function boletoGeneralDigit(barcode43: string): number {
  let weight = 2;
  let sum = 0;
  for (let i = barcode43.length - 1; i >= 0; i--) {
    sum += Number(barcode43[i]) * weight;
    weight = weight === 9 ? 2 : weight + 1;
  }
  const dv = 11 - (sum % 11);
  return dv === 0 || dv === 10 || dv === 11 ? 1 : dv;
}

export interface BoletoInfo {
  linhaDigitavel: string;
  codigoBarras: string;
  valorCents: number;
  vencimento: string;
  banco: string;
  valid: boolean;
  problems: string[];
}

function fatorToDate(fator: number): string {
  if (fator === 0) return "";
  const oldCycle = new Date(Date.UTC(1997, 9, 7) + fator * 86_400_000);
  const newCycle = new Date(Date.UTC(2025, 1, 22) + (fator - 1000) * 86_400_000);
  const now = Date.now();
  const pick = Math.abs(newCycle.getTime() - now) < Math.abs(oldCycle.getTime() - now) ? newCycle : oldCycle;
  return pick.toISOString().slice(0, 10);
}

export function parseBoleto(input: string): BoletoInfo | null {
  const d = digits(input);
  if (d.length === 44) {
    const barcode = d;
    const campoLivre = barcode.slice(19);
    const linha = barcode.slice(0, 4) + campoLivre.slice(0, 5) +
      String(mod10Digit(barcode.slice(0, 4) + campoLivre.slice(0, 5))) +
      campoLivre.slice(5, 15) + String(mod10Digit(campoLivre.slice(5, 15))) +
      campoLivre.slice(15, 25) + String(mod10Digit(campoLivre.slice(15, 25))) +
      barcode[4] + barcode.slice(5, 19);
    return parseBoleto(linha);
  }
  if (d.length === 48 && d.startsWith("8")) {
    const problems: string[] = [];
    const tipoValor = d[2];
    for (let block = 0; block < 4; block++) {
      const part = d.slice(block * 12, block * 12 + 11);
      const dv = Number(d[block * 12 + 11]);
      const ok = tipoValor === "6" || tipoValor === "7"
        ? mod10Digit(part) === dv
        : boletoGeneralDigit(part) === dv || mod11Digit(part, [2, 3, 4, 5, 6, 7, 8, 9, 2, 3, 4]) === dv;
      if (!ok) problems.push(`bloco ${block + 1} com dígito verificador inválido`);
    }
    const raw = d.slice(0, 11) + d.slice(12, 23) + d.slice(24, 35) + d.slice(36, 47);
    return {
      linhaDigitavel: d, codigoBarras: raw,
      valorCents: Number(raw.slice(4, 15)), vencimento: "",
      banco: "", valid: problems.length === 0, problems,
    };
  }
  if (d.length !== 47) return null;
  const problems: string[] = [];
  const fields: Array<[string, string]> = [
    [d.slice(0, 9), d[9] ?? ""], [d.slice(10, 20), d[20] ?? ""], [d.slice(21, 31), d[31] ?? ""],
  ];
  fields.forEach(([base, dv], i) => {
    if (mod10Digit(base) !== Number(dv)) problems.push(`campo ${i + 1} com dígito verificador inválido`);
  });
  const campoLivre = d.slice(4, 9) + d.slice(10, 20) + d.slice(21, 31);
  const barcodeWithoutDv = d.slice(0, 4) + d.slice(33, 47) + campoLivre;
  const expected = boletoGeneralDigit(barcodeWithoutDv);
  if (expected !== Number(d[32])) problems.push("dígito verificador geral inválido");
  const barcode = d.slice(0, 4) + (d[32] ?? "") + d.slice(33, 47) + campoLivre;
  return {
    linhaDigitavel: d, codigoBarras: barcode,
    valorCents: Number(d.slice(37, 47)),
    vencimento: fatorToDate(Number(d.slice(33, 37))),
    banco: d.slice(0, 3), valid: problems.length === 0, problems,
  };
}

export function moneyToCents(raw: string): number | null {
  const cleaned = raw.replace(/[^\d.,]/g, "");
  if (!cleaned) return null;
  let normalized: string;
  if (/,\d{2}$/.test(cleaned)) normalized = cleaned.replace(/\./g, "").replace(",", ".");
  else if (/\.\d{2}$/.test(cleaned)) normalized = cleaned.replace(/,/g, "");
  else normalized = cleaned.replace(/[.,]/g, "");
  const value = Number(normalized);
  return Number.isFinite(value) ? Math.round(value * 100) : null;
}

export const centsToDecimal = (cents: number): string => (cents / 100).toFixed(2);

function validDate(y: number, m: number, day: number): string {
  const date = new Date(Date.UTC(y, m - 1, day));
  if (date.getUTCFullYear() !== y || date.getUTCMonth() !== m - 1 || date.getUTCDate() !== day) return "";
  return date.toISOString().slice(0, 10);
}

export function parseDate(raw: string): string {
  const iso = /(\d{4})-(\d{2})-(\d{2})/.exec(raw);
  if (iso) return validDate(Number(iso[1]), Number(iso[2]), Number(iso[3]));
  const br = /(\d{1,2})[/.](\d{1,2})[/.](\d{4})/.exec(raw);
  if (br) return validDate(Number(br[3]), Number(br[2]), Number(br[1]));
  const us = /(\d{1,2})\/(\d{1,2})\/(\d{4})/.exec(raw);
  if (us) return validDate(Number(us[3]), Number(us[1]), Number(us[2]));
  return "";
}

function make(key: FieldKey, value: string, confidence: number, origin: Origin, note = ""): ExtractedField {
  return { key, value: value.trim(), confidence, origin, note };
}

function tag(xml: string, name: string): string {
  const match = new RegExp(`<${name}(?:\\s[^>]*)?>([\\s\\S]*?)</${name}>`, "i").exec(xml);
  return match?.[1]?.replace(/<!\[CDATA\[|\]\]>/g, "").trim() ?? "";
}

function section(xml: string, name: string): string {
  return tag(xml, name);
}

export function extractXml(xmlRaw: string): Extraction | null {
  const xml = xmlRaw.replace(/<\/?[a-zA-Z0-9]+:/g, (m) => (m.startsWith("</") ? "</" : "<"));
  const isNfe = /<infNFe[\s>]/i.test(xml) || /<nfeProc[\s>]/i.test(xml) || /<NFe[\s>]/i.test(xml);
  const isNfse = /nfse/i.test(xml.slice(0, 4000)) && /<Prestador/i.test(xml);
  if (!isNfe && !isNfse) return null;
  const fields: ExtractedField[] = [];
  const push = (key: FieldKey, value: string, confidence = 0.99, note = ""): void => {
    if (value) fields.push(make(key, value, confidence, "xml", note));
  };
  if (isNfe) {
    push("tipo", "nfe");
    const ide = section(xml, "ide");
    const emit = section(xml, "emit");
    const dest = section(xml, "dest");
    const total = section(xml, "ICMSTot");
    push("emitente", tag(emit, "xNome"));
    const emitDoc = tag(emit, "CNPJ") || tag(emit, "CPF");
    if (emitDoc) {
      const ok = emitDoc.length === 14 ? validCnpj(emitDoc) : validCpf(emitDoc);
      push("documento_emitente", emitDoc, ok ? 0.99 : 0.45, ok ? "dígito verificador válido" : "dígito verificador inválido");
    }
    push("destinatario", tag(dest, "xNome"));
    const destDoc = tag(dest, "CNPJ") || tag(dest, "CPF");
    if (destDoc) push("documento_destinatario", destDoc, 0.99);
    push("numero", tag(ide, "nNF"));
    push("serie", tag(ide, "serie"));
    const chave = tag(xml, "chNFe") || (/Id="NFe(\d{44})"/.exec(xml)?.[1] ?? "");
    if (chave) {
      const ok = validChaveNfe(chave);
      push("chave_acesso", chave, ok ? 0.99 : 0.45, ok ? "dígito verificador válido" : "dígito verificador inválido");
    }
    const emissao = parseDate(tag(ide, "dhEmi") || tag(ide, "dEmi"));
    push("data_emissao", emissao);
    const venc = tag(section(xml, "dup"), "dVenc");
    push("data_vencimento", parseDate(venc));
    const vNf = moneyToCents(tag(total, "vNF"));
    if (vNf !== null) push("valor_total", centsToDecimal(vNf));
    const trib = moneyToCents(tag(total, "vTotTrib"));
    if (trib !== null) push("valor_impostos", centsToDecimal(trib));
    push("moeda", "BRL");
  } else {
    push("tipo", "nfse");
    const prestador = section(xml, "PrestadorServico") || section(xml, "Prestador");
    const tomador = section(xml, "TomadorServico") || section(xml, "Tomador");
    push("emitente", tag(prestador, "RazaoSocial") || tag(prestador, "xNome"));
    const doc = tag(prestador, "Cnpj") || tag(prestador, "CNPJ") || tag(prestador, "Cpf");
    if (doc) push("documento_emitente", doc, validCnpj(doc) || validCpf(doc) ? 0.99 : 0.45);
    push("destinatario", tag(tomador, "RazaoSocial") || tag(tomador, "xNome"));
    push("numero", tag(xml, "Numero"));
    push("data_emissao", parseDate(tag(xml, "DataEmissao")));
    const valor = moneyToCents(tag(xml, "ValorLiquidoNfse") || tag(xml, "ValorServicos"));
    if (valor !== null) push("valor_total", centsToDecimal(valor));
    const iss = moneyToCents(tag(xml, "ValorIss"));
    if (iss !== null) push("valor_impostos", centsToDecimal(iss));
    push("moeda", "BRL");
  }
  return finish(isNfe ? "nfe" : "nfse", fields, "Extraí do XML fiscal, campo a campo, sem modelo.");
}

function finish(docType: DocType, fields: ExtractedField[], summary: string): Extraction {
  const seen = new Set<string>();
  const unique = fields.filter((f) => {
    if (!f.value || seen.has(f.key)) return false;
    seen.add(f.key);
    return true;
  });
  return {
    docType, fields: unique, summary,
    needsReview: unique.some((f) => f.confidence < 0.85) || !unique.some((f) => f.key === "valor_total"),
  };
}

const LABELS: Array<{ key: FieldKey; pattern: RegExp; kind: "money" | "date" | "text" }> = [
  { key: "valor_total", kind: "money", pattern: /(?:valor\s+total|total\s+a\s+pagar|total\s+geral|amount\s+due|grand\s+total|total|importe\s+total)\s*[:-]?\s*(?:R\$|US\$|\$|€)?\s*([\d.,]+)/i },
  { key: "valor_impostos", kind: "money", pattern: /(?:impostos?|tributos?|tax(?:es)?|iva|iss|icms)\s*[:-]?\s*(?:R\$|US\$|\$|€)?\s*([\d.,]+)/i },
  { key: "data_vencimento", kind: "date", pattern: /(?:vencimento|vence\s+em|due\s+date|fecha\s+de\s+vencimiento)\s*[:-]?\s*([\d]{1,4}[-/.][\d]{1,2}[-/.][\d]{2,4})/i },
  { key: "data_emissao", kind: "date", pattern: /(?:emiss[aã]o|emitido\s+em|issue\s+date|fecha\s+de\s+emisi[oó]n|data)\s*[:-]?\s*([\d]{1,4}[-/.][\d]{1,2}[-/.][\d]{2,4})/i },
  { key: "numero", kind: "text", pattern: /(?:n[úu]mero|n[ºo]\.?|invoice\s*(?:no\.?|#)|recibo\s*n[ºo]?|factura\s*n[ºo]?)\s*[:\-#]?\s*([A-Za-z0-9][A-Za-z0-9\-/]{0,24})/i },
  { key: "emitente", kind: "text", pattern: /(?:emitente|fornecedor|supplier|from|proveedor|benefici[aá]rio|cedente)\s*[:-]\s*([^\n\r]{3,80})/i },
  { key: "destinatario", kind: "text", pattern: /(?:destinat[aá]rio|cliente|pagador|sacado|bill\s+to|customer)\s*[:-]\s*([^\n\r]{3,80})/i },
];

export function extractText(text: string, hintType: DocType = "outro"): Extraction {
  const fields: ExtractedField[] = [];
  const boletoMatch = /(\d[\d.\s]{45,80}\d)/g;
  let boleto: BoletoInfo | null = null;
  for (const match of text.matchAll(boletoMatch)) {
    const candidate = parseBoleto(match[1] ?? "");
    if (candidate && (candidate.valid || !boleto)) boleto = candidate;
    if (boleto?.valid) break;
  }
  const chaveMatch = /\b(\d{4}(?:[ ]\d{4}){10}[ ]\d{4})\b|\b(\d{44})\b/.exec(text);
  if (boleto) {
    const conf = boleto.valid ? 0.98 : 0.5;
    const note = boleto.valid ? "dígitos verificadores válidos" : boleto.problems.join("; ");
    fields.push(make("tipo", "boleto", conf, "boleto", note));
    fields.push(make("linha_digitavel", boleto.linhaDigitavel, conf, "boleto", note));
    fields.push(make("codigo_barras", boleto.codigoBarras, conf, "boleto", note));
    if (boleto.valorCents > 0) fields.push(make("valor_total", centsToDecimal(boleto.valorCents), conf, "boleto", "valor embutido na linha digitável"));
    if (boleto.vencimento) fields.push(make("data_vencimento", boleto.vencimento, conf, "boleto", "fator de vencimento da linha digitável"));
    fields.push(make("moeda", "BRL", conf, "boleto"));
  } else if (chaveMatch) {
    const chave = digits(chaveMatch[1] ?? chaveMatch[2] ?? "");
    if (chave.length === 44) {
      const ok = validChaveNfe(chave);
      fields.push(make("chave_acesso", chave, ok ? 0.95 : 0.45, "texto", ok ? "dígito verificador válido" : "dígito verificador inválido"));
    }
  }
  for (const label of LABELS) {
    if (fields.some((f) => f.key === label.key)) continue;
    const match = label.pattern.exec(text);
    const raw = match?.[1]?.trim();
    if (!raw) continue;
    if (label.kind === "money") {
      const cents = moneyToCents(raw);
      if (cents !== null && cents > 0) fields.push(make(label.key, centsToDecimal(cents), 0.9, "texto", "rótulo encontrado no documento"));
    } else if (label.kind === "date") {
      const date = parseDate(raw);
      if (date) fields.push(make(label.key, date, 0.9, "texto", "rótulo encontrado no documento"));
    } else {
      fields.push(make(label.key, raw.replace(/\s+/g, " "), 0.88, "texto", "rótulo encontrado no documento"));
    }
  }
  const cnpjMatch = /\b(\d{2}\.\d{3}\.\d{3}\/\d{4}-\d{2})\b/.exec(text);
  const cpfMatch = /\b(\d{3}\.\d{3}\.\d{3}-\d{2})\b/.exec(text);
  if (cnpjMatch?.[1] && !fields.some((f) => f.key === "documento_emitente")) {
    const ok = validCnpj(cnpjMatch[1]);
    fields.push(make("documento_emitente", digits(cnpjMatch[1]), ok ? 0.92 : 0.45, "texto",
      ok ? "CNPJ com dígito verificador válido" : "CNPJ com dígito verificador inválido"));
  } else if (cpfMatch?.[1] && !fields.some((f) => f.key === "documento_emitente")) {
    const ok = validCpf(cpfMatch[1]);
    fields.push(make("documento_emitente", digits(cpfMatch[1]), ok ? 0.92 : 0.45, "texto",
      ok ? "CPF com dígito verificador válido" : "CPF com dígito verificador inválido"));
  }
  if (!fields.some((f) => f.key === "moeda")) {
    if (/R\$|\bBRL\b/.test(text)) fields.push(make("moeda", "BRL", 0.85, "texto"));
    else if (/US\$|\bUSD\b/.test(text)) fields.push(make("moeda", "USD", 0.85, "texto"));
    else if (/€|\bEUR\b/.test(text)) fields.push(make("moeda", "EUR", 0.85, "texto"));
  }
  let docType: DocType = hintType;
  if (boleto) docType = "boleto";
  else if (docType === "outro") {
    if (/recibo|receipt|recib[ií]/i.test(text)) docType = "recibo";
    else if (/fatura|invoice|factura/i.test(text)) docType = "fatura";
  }
  if (!fields.some((f) => f.key === "tipo")) {
    fields.unshift(make("tipo", docType, docType === "outro" ? 0.5 : 0.88, "texto"));
  }
  return finish(docType, fields, boleto
    ? "Li a linha digitável e conferi os dígitos verificadores."
    : "Extraí do texto com regras e validação de dígito verificador.");
}
