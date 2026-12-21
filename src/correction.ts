import { centsToDecimal, moneyToCents, parseDate, validChaveNfe, validCnpj, validCpf } from "./parsers.js";
import { HttpError } from "./util.js";

/** Normaliza o valor digitado na revisão para o mesmo formato que a extração grava. */
export function normalizeCorrection(key: string, raw: string): string {
  const value = raw.trim();
  if (key === "valor_total" || key === "valor_impostos") {
    const cents = moneyToCents(value);
    if (cents === null) throw new HttpError(400, "Valor inválido. Usar números, por exemplo 1284,90.");
    return centsToDecimal(cents);
  }
  if (key === "data_emissao" || key === "data_vencimento") {
    const date = parseDate(value);
    if (!date) throw new HttpError(400, "Data inválida. Usar dia/mês/ano ou AAAA-MM-DD.");
    return date;
  }
  if (key === "documento_emitente" || key === "documento_destinatario") {
    const digits = value.replace(/\D/g, "");
    if (!(digits.length === 14 ? validCnpj(digits) : validCpf(digits))) {
      throw new HttpError(400, "CNPJ ou CPF com dígito verificador inválido.");
    }
    return digits;
  }
  if (key === "chave_acesso") {
    const digits = value.replace(/\D/g, "");
    if (!validChaveNfe(digits)) throw new HttpError(400, "Chave de acesso com dígito verificador inválido.");
    return digits;
  }
  return value;
}
