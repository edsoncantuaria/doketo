export interface Segment { text: string; key?: string }

/** Variantes de escrita de um valor: o XML traz 1284.90, a nota impressa traz 1.284,90. */
function variants(key: string, value: string): string[] {
  const list = [value];
  if (key === "valor_total" || key === "valor_impostos") {
    const [int = "", dec = ""] = value.split(".");
    list.push(`${int.replace(/\B(?=(\d{3})+(?!\d))/g, ".")},${dec}`, `${int},${dec}`);
  }
  if (key.startsWith("data_")) {
    const [y = "", m = "", d = ""] = value.split("-");
    list.push(`${d}/${m}/${y}`);
  }
  return list.filter((v) => v.length >= 3);
}

/** Corta o texto original em trechos, marcando onde cada campo lido aparece. */
export function highlight(text: string, fields: Array<{ key: string; value: string }>): Segment[] {
  const spans: Array<{ from: number; to: number; key: string }> = [];
  for (const field of fields) {
    for (const needle of variants(field.key, field.value)) {
      const at = text.indexOf(needle);
      if (at < 0) continue;
      const to = at + needle.length;
      if (!spans.some((s) => at < s.to && to > s.from)) spans.push({ from: at, to, key: field.key });
      break;
    }
  }
  spans.sort((a, b) => a.from - b.from);
  const out: Segment[] = [];
  let cursor = 0;
  for (const span of spans) {
    if (span.from > cursor) out.push({ text: text.slice(cursor, span.from) });
    out.push({ text: text.slice(span.from, span.to), key: span.key });
    cursor = span.to;
  }
  if (cursor < text.length) out.push({ text: text.slice(cursor) });
  return out;
}
