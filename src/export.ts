import type { Context, Hono } from "hono";
import type { Company, Db, User } from "./db.js";
import { FIELD_KEYS } from "./domain.js";
import { nowIso } from "./util.js";

interface SessionLike { user: User; company: Company; role: string }
interface DocLike { id: string; filename: string; status: string; docType: string; reviewedAt: string | null; client: string | null }
interface FieldLike { key: string; value: string; confidence: number }
interface Helpers {
  db: Db;
  session: (c: Context) => SessionLike;
  fieldsOf: (docId: string) => FieldLike[];
  audit: (companyId: string, userId: string | null, action: string, detail?: string) => void;
}

export function registerExport(app: Hono, helpers: Helpers): void {
  const { db, session, fieldsOf, audit } = helpers;
app.get("/api/jobs", (c) => {
  const s = session(c);
  return c.json({ jobs: db.all(
    `SELECT j.id, j.status, j.attempts, j.error, j.created_at AS createdAt, j.updated_at AS updatedAt,
      d.filename, d.id AS documentId
     FROM jobs j JOIN documents d ON d.id = j.document_id
     WHERE j.company_id = ? ORDER BY j.created_at DESC LIMIT 100`, s.company.id) });
});
app.get("/api/audit", (c) => {
  const s = session(c);
  return c.json({ audit: db.all(
    `SELECT a.action, a.detail, a.created_at AS createdAt, u.name AS userName
     FROM audit a LEFT JOIN users u ON u.id = a.user_id
     WHERE a.company_id = ? ORDER BY a.created_at DESC LIMIT 100`, s.company.id) });
});
app.get("/api/export", (c) => {
  const s = session(c);
  const format = c.req.query("format") ?? "csv";
  const status = c.req.query("status") ?? "";
  const clientId = c.req.query("clientId") ?? "";
  const type = c.req.query("type") ?? "";
  const docs = db.all<DocLike>(
    `SELECT d.id, d.filename, d.status, d.doc_type AS docType, d.reviewed_at AS reviewedAt, cl.name AS client
     FROM documents d LEFT JOIN clients cl ON cl.id = d.client_id
     WHERE d.company_id = ? AND d.archived_at IS NULL AND (? = '' OR d.status = ?)
       AND (? = '' OR d.client_id = ?) AND (? = '' OR d.doc_type = ?)
     ORDER BY d.created_at`, s.company.id, status, status, clientId, clientId, type, type);
  const records = docs.map((doc) => {
    const fields = Object.fromEntries(fieldsOf(doc.id).map((f) => [f.key, f.value]));
    const confidence = Object.fromEntries(fieldsOf(doc.id).map((f) => [f.key, f.confidence]));
    return {
      id: doc.id, arquivo: doc.filename, cliente: doc.client ?? "", status: doc.status, tipo: doc.docType,
      revisado_em: doc.reviewedAt ?? "", ...fields, confianca: confidence,
    };
  });
  audit(s.company.id, s.user.id, "export", `${format} ${records.length} documentos`);
  if (format === "json") {
    return new Response(JSON.stringify({ gerado_em: nowIso(), documentos: records }, null, 2), {
      headers: { "Content-Type": "application/json", "Content-Disposition": "attachment; filename=doketo-documentos.json" },
    });
  }
  if (format === "xml") {
    const esc = (v: string): string => v.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const body = records.map((r) => {
      const inner = Object.entries(r)
        .filter(([k, v]) => k !== "confianca" && typeof v === "string" && v !== "")
        .map(([k, v]) => `    <${k}>${esc(String(v))}</${k}>`).join("\n");
      return `  <documento>\n${inner}\n  </documento>`;
    }).join("\n");
    return new Response(`<?xml version="1.0" encoding="UTF-8"?>\n<doketo gerado_em="${nowIso()}">\n${body}\n</doketo>\n`, {
      headers: { "Content-Type": "application/xml", "Content-Disposition": "attachment; filename=doketo-documentos.xml" },
    });
  }
  const columns = ["id", "arquivo", "cliente", "status", "tipo", ...FIELD_KEYS, "revisado_em"];
  const cell = (v: unknown): string => {
    const text = String(v ?? "");
    return /[",\n;]/.test(text) ? `"${text.replace(/"/g, '""')}"` : text;
  };
  const lines = [columns.join(";")];
  for (const record of records) {
    const flat = record as Record<string, unknown>;
    lines.push(columns.map((col) => cell(flat[col])).join(";"));
  }
  return new Response(`\uFEFF${lines.join("\n")}\n`, {
    headers: { "Content-Type": "text/csv; charset=utf-8", "Content-Disposition": "attachment; filename=doketo-documentos.csv" },
  });
});
}
