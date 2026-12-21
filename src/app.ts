import { existsSync, mkdirSync, readFileSync, statSync, writeFileSync } from "node:fs";
import { extname, join, normalize } from "node:path";
import { Hono, type Context } from "hono";
import { z } from "zod";
import type { Company, Db, User } from "./db.js";
import { DOC_TYPES, FIELD_KEYS, PLANS, fieldStatus, type Extraction } from "./domain.js";
import { extractLocal, type FetchFn, type VisionExtractor } from "./extract.js";
import type { Mailer } from "./mail.js";
import type { PaymentEnv } from "./payments.js";
import { registerBilling } from "./billing.js";
import { normalizeCorrection } from "./correction.js";
import { registerExport } from "./export.js";
import { HttpError, RateLimiter, canAccess, hashPassword, id, nowIso, sha256, slugify, token, verifyPassword } from "./util.js";
export interface AppDeps {
  db: Db; mailer: Mailer; vision: VisionExtractor; paymentEnv: PaymentEnv;
  fetchFn: FetchFn; staticDir?: string; dataDir: string; manualQueue?: boolean;
}
interface Session { user: User; company: Company; role: string }
interface DocRow {
  id: string; companyId: string; clientId: string | null; filename: string; mime: string;
  sizeBytes: number; hash: string; docType: string; status: string; error: string;
  summary: string; needsReview: number; reviewedAt: string | null; createdAt: string;
  archivedAt: string | null;
}
const USER_COLS = "id, name, email, password_hash AS passwordHash, avatar, locale, verified, created_at AS createdAt";
const COMPANY_COLS = "id, owner_id AS ownerId, name, slug, logo, photo, plan, created_at AS createdAt";
const DOC_COLS = `id, company_id AS companyId, client_id AS clientId, filename, mime,
  size_bytes AS sizeBytes, hash, doc_type AS docType, status, error, summary,
  needs_review AS needsReview, reviewed_at AS reviewedAt, created_at AS createdAt,
  archived_at AS archivedAt`;
const photoField = z.string().max(2_500_000).refine(
  (v) => v === "" || /^data:image\/(png|jpeg|webp);base64,/.test(v), "Foto inválida.");
const ALLOWED_MIME = ["image/png", "image/jpeg", "image/webp", "application/pdf", "application/xml", "text/xml", "text/plain", "text/csv"];
export function createApp(deps: AppDeps): Hono & { processQueue: () => Promise<number> } {
  const { db } = deps;
  const app = new Hono() as Hono & { processQueue: () => Promise<number> };
  const authLimit = new RateLimiter(30, 15 * 60_000);
  const uploadLimit = new RateLimiter(120, 60_000);
  mkdirSync(join(deps.dataDir, "files"), { recursive: true });
  app.onError((err, c) => {
    if (err instanceof HttpError) return c.json({ error: err.message }, err.status as 400);
    if (err instanceof z.ZodError) return c.json({ error: err.issues[0]?.message ?? "Dados inválidos." }, 400);
    return c.json({ error: "Algo falhou aqui dentro. Tente de novo." }, 500);
  });
  function audit(companyId: string, userId: string | null, action: string, detail = ""): void {
    db.run("INSERT INTO audit (id, company_id, user_id, action, detail, created_at) VALUES (?, ?, ?, ?, ?, ?)",
      id("aud"), companyId, userId, action, detail.slice(0, 300), nowIso());
  }
  function session(c: Context): Session {
    const match = /(?:^|;\s*)exvia_session=([^;]+)/.exec(c.req.header("cookie") ?? "");
    if (!match?.[1]) throw new HttpError(401, "Entre na sua conta para continuar.");
    const row = db.get<{ userId: string; companyId: string; expiresAt: string }>(
      "SELECT user_id AS userId, company_id AS companyId, expires_at AS expiresAt FROM sessions WHERE token_hash = ?",
      sha256(match[1]));
    if (!row || row.expiresAt < nowIso()) throw new HttpError(401, "Sua sessão expirou. Entre de novo.");
    const user = db.get<User>(`SELECT ${USER_COLS} FROM users WHERE id = ?`, row.userId);
    const company = db.get<Company>(`SELECT ${COMPANY_COLS} FROM companies WHERE id = ?`, row.companyId);
    const member = db.get<{ role: string }>(
      "SELECT role FROM members WHERE company_id = ? AND user_id = ?", row.companyId, row.userId);
    if (!user || !company || !member) throw new HttpError(401, "Entre na sua conta para continuar.");
    return { user, company, role: member.role };
  }
  function startSession(c: Context, userId: string, companyId: string): void {
    const plain = token("ses");
    db.run("INSERT INTO sessions (id, user_id, company_id, token_hash, expires_at) VALUES (?, ?, ?, ?, ?)",
      id("ssn"), userId, companyId, sha256(plain), new Date(Date.now() + 30 * 24 * 3600_000).toISOString());
    const secure = process.env.COOKIE_SECURE === "true" ? "; Secure" : "";
    c.header("Set-Cookie", `exvia_session=${plain}; HttpOnly; Path=/; SameSite=Lax; Max-Age=${30 * 24 * 3600}${secure}`);
  }
  function limitAuth(c: Context): void {
    if (!authLimit.check(c.req.header("x-forwarded-for") ?? "local")) {
      throw new HttpError(429, "Muitas tentativas. Espere alguns minutos e tente de novo.");
    }
  }
  function requireRole(s: Session, min: string): void {
    if (!canAccess(s.role, min)) throw new HttpError(403, "Seu papel nesta empresa não permite fazer isso.");
  }
  function publicUser(u: User) {
    return { id: u.id, name: u.name, email: u.email, avatar: u.avatar, locale: u.locale, verified: u.verified === 1 };
  }
  async function sendAuthMail(user: User, kind: "verify" | "reset"): Promise<void> {
    const plain = token(kind === "verify" ? "vrf" : "rst");
    db.run("INSERT INTO auth_tokens (id, user_id, kind, token_hash, expires_at, used_at) VALUES (?, ?, ?, ?, ?, NULL)",
      id("atk"), user.id, kind, sha256(plain), new Date(Date.now() + 3600_000).toISOString());
    const base = process.env.APP_URL ?? "http://localhost:4189";
    const subject = kind === "verify" ? "Confirme o seu e-mail na Doketo" : "Recuperar senha na Doketo";
    await deps.mailer.send(user.email, subject,
      `Olá, ${user.name}. Abra ${base}/?${kind}=${plain} em até 1 hora. Se não foi você, ignore este e-mail.`);
  }
  function docOr404(companyId: string, docId: string): DocRow {
    const doc = db.get<DocRow>(`SELECT ${DOC_COLS} FROM documents WHERE id = ? AND company_id = ?`, docId, companyId);
    if (!doc) throw new HttpError(404, "Documento não encontrado nesta caixa.");
    return doc;
  }
  function fieldsOf(docId: string) {
    return db.all<{ key: string; value: string; confidence: number; origin: string; note: string; corrected: number }>(
      `SELECT key, value, confidence, origin, note, corrected FROM doc_fields
       WHERE document_id = ? ORDER BY rowid`, docId)
      .map((f) => ({ ...f, corrected: f.corrected === 1, status: fieldStatus(f.confidence, f.corrected === 1) }));
  }
  function saveExtraction(doc: DocRow, extraction: Extraction): void {
    db.tx(() => {
      db.run("DELETE FROM doc_fields WHERE document_id = ? AND corrected = 0", doc.id);
      for (const f of extraction.fields) {
        db.run(`INSERT INTO doc_fields (id, document_id, company_id, key, value, confidence, origin, note, corrected, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
          ON CONFLICT(document_id, key) DO UPDATE SET value = excluded.value,
            confidence = excluded.confidence, origin = excluded.origin, note = excluded.note,
            updated_at = excluded.updated_at WHERE doc_fields.corrected = 0`,
          id("fld"), doc.id, doc.companyId, f.key, f.value, f.confidence, f.origin, f.note, nowIso());
      }
      db.run("UPDATE documents SET doc_type = ?, status = ?, summary = ?, needs_review = ?, error = '' WHERE id = ?",
        extraction.docType, extraction.needsReview ? "review" : "done", extraction.summary,
        extraction.needsReview ? 1 : 0, doc.id);
    });
  }

  async function processJob(jobId: string): Promise<void> {
    const job = db.get<{ id: string; documentId: string; attempts: number }>(
      "SELECT id, document_id AS documentId, attempts FROM jobs WHERE id = ?", jobId);
    if (!job) return;
    const doc = db.get<DocRow>(`SELECT ${DOC_COLS} FROM documents WHERE id = ?`, job.documentId);
    if (!doc) return;
    db.run("UPDATE jobs SET status = 'processing', attempts = attempts + 1, updated_at = ? WHERE id = ?", nowIso(), jobId);
    db.run("UPDATE documents SET status = 'processing' WHERE id = ?", doc.id);
    try {
      const bytes = readFileSync(join(deps.dataDir, "files", `${doc.hash}.bin`));
      const local = extractLocal(doc.filename, doc.mime, bytes.toString("utf8"));
      if (local) {
        saveExtraction(doc, local);
      } else if (!deps.vision.configured) {
        const message = "Aguardando extrator de visão: configure OPENROUTER_API_KEY e OPENROUTER_VISION_MODEL. Nenhum campo foi inventado.";
        db.run("UPDATE documents SET status = 'waiting_extractor', error = ? WHERE id = ?", message, doc.id);
        db.run("UPDATE jobs SET status = 'waiting', error = ?, updated_at = ? WHERE id = ?", message, nowIso(), jobId);
        return;
      } else {
        const extraction = await deps.vision.extract(doc.filename, doc.mime, bytes.toString("base64"));
        saveExtraction(doc, extraction);
      }
      db.run("UPDATE jobs SET status = 'done', error = '', updated_at = ? WHERE id = ?", nowIso(), jobId);
    } catch (err) {
      const message = err instanceof Error ? err.message : "Falha ao extrair este documento.";
      db.run("UPDATE documents SET status = 'error', error = ? WHERE id = ?", message, doc.id);
      db.run("UPDATE jobs SET status = 'error', error = ?, updated_at = ? WHERE id = ?", message, nowIso(), jobId);
    }
  }
  app.processQueue = async () => {
    const jobs = db.all<{ id: string }>(
      "SELECT id FROM jobs WHERE status IN ('queued', 'waiting') ORDER BY created_at LIMIT 20");
    for (const job of jobs) await processJob(job.id);
    return jobs.length;
  };
  if (!deps.manualQueue) {
    const timer = setInterval(() => { void app.processQueue(); }, 1500);
    timer.unref();
  }
  app.get("/api/health", (c) => c.json({
    ok: true, service: "doketo", visionConfigured: deps.vision.configured,
    visionModel: deps.vision.configured ? deps.vision.model : "",
  }));
  app.post("/api/auth/register", async (c) => {
    limitAuth(c);
    const body = z.object({
      name: z.string().min(2, "Informe o nome."), email: z.string().email("E-mail inválido."),
      password: z.string().min(8, "Use uma senha com pelo menos 8 caracteres."),
      companyName: z.string().min(2, "Informe o nome do escritório."),
      locale: z.enum(["pt-BR", "en", "es"]).default("pt-BR"),
    }).parse(await c.req.json());
    const email = body.email.toLowerCase();
    if (db.get("SELECT id FROM users WHERE email = ?", email)) {
      throw new HttpError(409, "Já existe uma conta com este e-mail. Entre nela.");
    }
    const userId = id("usr");
    let slug = slugify(body.companyName);
    if (db.get("SELECT id FROM companies WHERE slug = ?", slug)) slug = `${slug}-${userId.slice(4, 8)}`;
    const companyId = id("cmp");
    db.tx(() => {
      db.run("INSERT INTO users (id, name, email, password_hash, avatar, locale, verified, created_at) VALUES (?, ?, ?, ?, '', ?, ?, ?)",
        userId, body.name.trim(), email, hashPassword(body.password), body.locale,
        deps.mailer.configured ? 0 : 1, nowIso());
      db.run("INSERT INTO companies (id, owner_id, name, slug, logo, photo, plan, created_at) VALUES (?, ?, ?, ?, '', '', 'starter', ?)",
        companyId, userId, body.companyName.trim(), slug, nowIso());
      db.run("INSERT INTO members (company_id, user_id, role) VALUES (?, ?, 'owner')", companyId, userId);
    });
    const user = db.get<User>(`SELECT ${USER_COLS} FROM users WHERE id = ?`, userId);
    if (user && deps.mailer.configured) await sendAuthMail(user, "verify").catch(() => undefined);
    startSession(c, userId, companyId);
    audit(companyId, userId, "auth.register");
    return c.json({ ok: true }, 201);
  });
  app.post("/api/auth/login", async (c) => {
    limitAuth(c);
    const body = z.object({ email: z.string().email(), password: z.string().min(1) }).parse(await c.req.json());
    const user = db.get<User>(`SELECT ${USER_COLS} FROM users WHERE email = ?`, body.email.toLowerCase());
    if (!user || !verifyPassword(body.password, user.passwordHash)) {
      throw new HttpError(401, "E-mail ou senha não conferem.");
    }
    const member = db.get<{ companyId: string }>(
      "SELECT company_id AS companyId FROM members WHERE user_id = ? ORDER BY role = 'owner' DESC LIMIT 1", user.id);
    if (!member) throw new HttpError(403, "Sua conta não está ligada a um escritório.");
    startSession(c, user.id, member.companyId);
    return c.json({ ok: true });
  });
  app.post("/api/auth/logout", (c) => {
    const match = /(?:^|;\s*)exvia_session=([^;]+)/.exec(c.req.header("cookie") ?? "");
    if (match?.[1]) db.run("DELETE FROM sessions WHERE token_hash = ?", sha256(match[1]));
    c.header("Set-Cookie", "exvia_session=; HttpOnly; Path=/; SameSite=Lax; Max-Age=0");
    return c.json({ ok: true });
  });
  app.post("/api/auth/forgot", async (c) => {
    limitAuth(c);
    const body = z.object({ email: z.string().email() }).parse(await c.req.json());
    const user = db.get<User>(`SELECT ${USER_COLS} FROM users WHERE email = ?`, body.email.toLowerCase());
    if (user) await sendAuthMail(user, "reset");
    else if (!deps.mailer.configured) throw new HttpError(503, "E-mail (SMTP) não configurado.");
    return c.json({ ok: true });
  });
  app.post("/api/auth/reset", async (c) => {
    limitAuth(c);
    const body = z.object({ token: z.string().min(10), password: z.string().min(8) }).parse(await c.req.json());
    const row = db.get<{ id: string; userId: string; expiresAt: string; usedAt: string | null }>(
      `SELECT id, user_id AS userId, expires_at AS expiresAt, used_at AS usedAt
       FROM auth_tokens WHERE token_hash = ? AND kind = 'reset'`, sha256(body.token));
    if (!row || row.usedAt || row.expiresAt < nowIso()) throw new HttpError(400, "Este link expirou. Peça outro.");
    db.tx(() => {
      db.run("UPDATE users SET password_hash = ? WHERE id = ?", hashPassword(body.password), row.userId);
      db.run("UPDATE auth_tokens SET used_at = ? WHERE id = ?", nowIso(), row.id);
      db.run("DELETE FROM sessions WHERE user_id = ?", row.userId);
    });
    return c.json({ ok: true });
  });
  app.post("/api/auth/verify", async (c) => {
    const body = z.object({ token: z.string().min(10) }).parse(await c.req.json());
    const row = db.get<{ id: string; userId: string; expiresAt: string; usedAt: string | null }>(
      `SELECT id, user_id AS userId, expires_at AS expiresAt, used_at AS usedAt
       FROM auth_tokens WHERE token_hash = ? AND kind = 'verify'`, sha256(body.token));
    if (!row || row.usedAt || row.expiresAt < nowIso()) throw new HttpError(400, "Este link expirou. Peça outro.");
    db.tx(() => {
      db.run("UPDATE users SET verified = 1 WHERE id = ?", row.userId);
      db.run("UPDATE auth_tokens SET used_at = ? WHERE id = ?", nowIso(), row.id);
    });
    return c.json({ ok: true });
  });
  app.get("/api/me", (c) => {
    const s = session(c);
    const counts = db.get<{ total: number; review: number; waiting: number }>(
      `SELECT COUNT(*) AS total,
        COALESCE(SUM(CASE WHEN status = 'review' THEN 1 ELSE 0 END), 0) AS review,
        COALESCE(SUM(CASE WHEN status = 'waiting_extractor' THEN 1 ELSE 0 END), 0) AS waiting
       FROM documents WHERE company_id = ? AND archived_at IS NULL`, s.company.id);
    return c.json({
      user: publicUser(s.user), role: s.role,
      company: { id: s.company.id, name: s.company.name, slug: s.company.slug, logo: s.company.logo, photo: s.company.photo, plan: s.company.plan },
      plans: PLANS, counts: counts ?? { total: 0, review: 0, waiting: 0 },
      visionConfigured: deps.vision.configured,
    });
  });
  app.patch("/api/company", async (c) => {
    const s = session(c); requireRole(s, "admin");
    const body = z.object({
      name: z.string().min(2).optional(), logo: photoField.optional(), photo: photoField.optional(),
    }).parse(await c.req.json());
    db.run("UPDATE companies SET name = COALESCE(?, name), logo = COALESCE(?, logo), photo = COALESCE(?, photo) WHERE id = ?",
      body.name ?? null, body.logo ?? null, body.photo ?? null, s.company.id);
    audit(s.company.id, s.user.id, "company.update");
    return c.json({ ok: true });
  });
  app.patch("/api/profile", async (c) => {
    const s = session(c);
    const body = z.object({
      name: z.string().min(2).optional(), avatar: photoField.optional(),
      locale: z.enum(["pt-BR", "en", "es"]).optional(),
    }).parse(await c.req.json());
    db.run("UPDATE users SET name = COALESCE(?, name), avatar = COALESCE(?, avatar), locale = COALESCE(?, locale) WHERE id = ?",
      body.name ?? null, body.avatar ?? null, body.locale ?? null, s.user.id);
    return c.json({ ok: true });
  });
  app.get("/api/members", (c) => {
    const s = session(c);
    return c.json({ members: db.all(
      `SELECT u.id, u.name, u.email, u.avatar, m.role FROM members m
       JOIN users u ON u.id = m.user_id WHERE m.company_id = ? ORDER BY u.name`, s.company.id) });
  });
  app.post("/api/members", async (c) => {
    const s = session(c); requireRole(s, "admin");
    const body = z.object({
      email: z.string().email(), role: z.enum(["viewer", "editor", "admin"]),
    }).parse(await c.req.json());
    const user = db.get<User>(`SELECT ${USER_COLS} FROM users WHERE email = ?`, body.email.toLowerCase());
    if (!user) throw new HttpError(404, "Nenhuma conta com este e-mail foi encontrada. Peça para a pessoa criar a conta primeiro.");
    db.run("INSERT INTO members (company_id, user_id, role) VALUES (?, ?, ?) ON CONFLICT(company_id, user_id) DO UPDATE SET role = excluded.role",
      s.company.id, user.id, body.role);
    audit(s.company.id, s.user.id, "member.add", body.email);
    return c.json({ ok: true }, 201);
  });
  app.get("/api/clients", (c) => {
    const s = session(c);
    return c.json({ clients: db.all(
      `SELECT id, name, tax_id AS taxId, email, photo, created_at AS createdAt,
        (SELECT COUNT(*) FROM documents d WHERE d.client_id = clients.id) AS documents
       FROM clients WHERE company_id = ? ORDER BY name`, s.company.id) });
  });
  app.post("/api/clients", async (c) => {
    const s = session(c); requireRole(s, "editor");
    const body = z.object({
      name: z.string().min(2, "Informe o nome do cliente."), taxId: z.string().max(20).default(""),
      email: z.string().email().or(z.literal("")).default(""), photo: photoField.default(""),
    }).parse(await c.req.json());
    const clientId = id("cli");
    db.run("INSERT INTO clients (id, company_id, name, tax_id, email, photo, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)",
      clientId, s.company.id, body.name.trim(), body.taxId.replace(/\D/g, ""), body.email, body.photo, nowIso());
    audit(s.company.id, s.user.id, "client.create", body.name);
    return c.json({ id: clientId }, 201);
  });
  app.patch("/api/clients/:id", async (c) => {
    const s = session(c); requireRole(s, "editor");
    const body = z.object({
      name: z.string().min(2).optional(), taxId: z.string().max(20).optional(),
      email: z.string().email().or(z.literal("")).optional(), photo: photoField.optional(),
    }).parse(await c.req.json());
    const existing = db.get("SELECT id FROM clients WHERE id = ? AND company_id = ?", c.req.param("id"), s.company.id);
    if (!existing) throw new HttpError(404, "Cliente não encontrado.");
    db.run(`UPDATE clients SET name = COALESCE(?, name), tax_id = COALESCE(?, tax_id),
      email = COALESCE(?, email), photo = COALESCE(?, photo) WHERE id = ?`,
      body.name ?? null, body.taxId?.replace(/\D/g, "") ?? null, body.email ?? null, body.photo ?? null, c.req.param("id"));
    return c.json({ ok: true });
  });
  app.delete("/api/clients/:id", (c) => {
    const s = session(c); requireRole(s, "admin");
    db.tx(() => {
      db.run("UPDATE documents SET client_id = NULL WHERE client_id = ? AND company_id = ?", c.req.param("id"), s.company.id);
      db.run("DELETE FROM clients WHERE id = ? AND company_id = ?", c.req.param("id"), s.company.id);
    });
    return c.json({ ok: true });
  });
  app.post("/api/documents", async (c) => {
    const s = session(c); requireRole(s, "editor");
    if (!uploadLimit.check(s.company.id)) throw new HttpError(429, "Muitos envios de uma vez. Espere um minuto.");
    const body = z.object({
      filename: z.string().min(1).max(200), mime: z.string().min(3).max(80),
      base64: z.string().min(4).max(21_000_000), clientId: z.string().nullable().default(null),
      docType: z.enum(DOC_TYPES).optional(),
    }).parse(await c.req.json());
    if (!ALLOWED_MIME.includes(body.mime)) {
      throw new HttpError(400, "Formatos aceitos: foto (PNG, JPG, WebP), PDF, XML de nota e texto. Esse formato não é lido.");
    }
    const bytes = Buffer.from(body.base64, "base64");
    if (bytes.length === 0 || bytes.length > 15 * 1024 * 1024) {
      throw new HttpError(400, "O arquivo precisa ter até 15 MB.");
    }
    const plan = PLANS[s.company.plan as keyof typeof PLANS] ?? PLANS.starter;
    const monthStart = new Date(); monthStart.setUTCDate(1); monthStart.setUTCHours(0, 0, 0, 0);
    const used = db.get<{ total: number }>(
      "SELECT COUNT(*) AS total FROM documents WHERE company_id = ? AND created_at >= ?",
      s.company.id, monthStart.toISOString());
    if ((used?.total ?? 0) >= plan.docsPerMonth) {
      throw new HttpError(402, `Você atingiu os ${plan.docsPerMonth} documentos do mês do plano ${plan.name}. Troque de plano para seguir.`);
    }
    const hash = sha256(bytes.toString("base64"));
    const duplicate = db.get<DocRow>(`SELECT ${DOC_COLS} FROM documents WHERE company_id = ? AND hash = ?`, s.company.id, hash);
    if (duplicate) {
      return c.json({
        error: `Esse arquivo já está na sua caixa como "${duplicate.filename}". Nada foi duplicado.`,
        existingId: duplicate.id,
      }, 409);
    }
    if (body.clientId && !db.get("SELECT id FROM clients WHERE id = ? AND company_id = ?", body.clientId, s.company.id)) {
      throw new HttpError(404, "Cliente não encontrado.");
    }
    writeFileSync(join(deps.dataDir, "files", `${hash}.bin`), bytes);
    const docId = id("doc");
    db.tx(() => {
      db.run(`INSERT INTO documents (id, company_id, client_id, filename, mime, size_bytes, hash,
        doc_type, status, uploaded_by, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 'queued', ?, ?)`,
        docId, s.company.id, body.clientId, body.filename, body.mime, bytes.length, hash,
        body.docType ?? "outro", s.user.id, nowIso());
      db.run("INSERT INTO jobs (id, document_id, company_id, status, created_at, updated_at) VALUES (?, ?, ?, 'queued', ?, ?)",
        id("job"), docId, s.company.id, nowIso(), nowIso());
    });
    audit(s.company.id, s.user.id, "document.upload", body.filename);
    if (!deps.manualQueue) void app.processQueue();
    return c.json({ id: docId, status: "queued" }, 201);
  });
  app.get("/api/documents", (c) => {
    const s = session(c);
    const q = (c.req.query("q") ?? "").trim();
    const status = c.req.query("status") ?? "";
    const type = c.req.query("type") ?? "";
    const clientId = c.req.query("clientId") ?? "";
    const rows = db.all<DocRow & { clientName: string | null; total: string | null; emitente: string | null; reviewFields: number }>(
      `SELECT ${DOC_COLS.split(",").map((col) => `d.${col.trim()}`).join(", ")},
        cl.name AS clientName,
        (SELECT value FROM doc_fields f WHERE f.document_id = d.id AND f.key = 'valor_total') AS total,
        (SELECT value FROM doc_fields f WHERE f.document_id = d.id AND f.key = 'emitente') AS emitente,
        (SELECT COUNT(*) FROM doc_fields f WHERE f.document_id = d.id AND f.confidence < 0.85 AND f.corrected = 0) AS reviewFields
       FROM documents d LEFT JOIN clients cl ON cl.id = d.client_id
       WHERE d.company_id = ?
         AND ((? = 'archived' AND d.archived_at IS NOT NULL) OR (? <> 'archived' AND d.archived_at IS NULL))
         AND (? IN ('', 'archived') OR d.status = ?) AND (? = '' OR d.doc_type = ?)
         AND (? = '' OR d.client_id = ?)
         AND (? = '' OR d.filename LIKE ? OR EXISTS (
           SELECT 1 FROM doc_fields f WHERE f.document_id = d.id AND f.value LIKE ?))
       ORDER BY d.created_at DESC LIMIT 200`,
      s.company.id, status, status, status, status, type, type, clientId, clientId,
      q, `%${q}%`, `%${q}%`);
    return c.json({ documents: rows });
  });
  app.get("/api/documents/:id", (c) => {
    const s = session(c);
    const doc = docOr404(s.company.id, c.req.param("id"));
    const client = doc.clientId
      ? db.get("SELECT id, name, photo FROM clients WHERE id = ?", doc.clientId) : null;
    const corrections = db.all(
      `SELECT co.key, co.old_value AS oldValue, co.new_value AS newValue, co.created_at AS createdAt, u.name AS userName
       FROM corrections co JOIN users u ON u.id = co.user_id
       WHERE co.document_id = ? ORDER BY co.created_at DESC`, doc.id);
    return c.json({ document: doc, fields: fieldsOf(doc.id), client, corrections });
  });
  app.get("/api/documents/:id/file", (c) => {
    const s = session(c);
    const doc = docOr404(s.company.id, c.req.param("id"));
    const path = join(deps.dataDir, "files", `${doc.hash}.bin`);
    if (!existsSync(path)) throw new HttpError(404, "O arquivo original não está mais aqui.");
    return new Response(readFileSync(path), {
      headers: { "Content-Type": doc.mime, "Content-Disposition": `inline; filename="${doc.filename.replace(/"/g, "")}"` },
    });
  });
  app.post("/api/documents/:id/reprocess", async (c) => {
    const s = session(c); requireRole(s, "editor");
    const doc = docOr404(s.company.id, c.req.param("id"));
    db.run("INSERT INTO jobs (id, document_id, company_id, status, created_at, updated_at) VALUES (?, ?, ?, 'queued', ?, ?)",
      id("job"), doc.id, s.company.id, nowIso(), nowIso());
    db.run("UPDATE documents SET status = 'queued', error = '' WHERE id = ?", doc.id);
    await app.processQueue();
    return c.json({ document: docOr404(s.company.id, doc.id), fields: fieldsOf(doc.id) });
  });
  app.patch("/api/documents/:id/fields/:key", async (c) => {
    const s = session(c); requireRole(s, "editor");
    const doc = docOr404(s.company.id, c.req.param("id"));
    const key = c.req.param("key");
    if (!(FIELD_KEYS as readonly string[]).includes(key)) throw new HttpError(400, "Esse campo não existe na folha.");
    const raw = z.object({ value: z.string().min(1).max(300) }).parse(await c.req.json());
    const body = { value: normalizeCorrection(key, raw.value) };
    const existing = db.get<{ value: string }>(
      "SELECT value FROM doc_fields WHERE document_id = ? AND key = ?", doc.id, key);
    db.tx(() => {
      db.run(`INSERT INTO doc_fields (id, document_id, company_id, key, value, confidence, origin, note, corrected, updated_at)
        VALUES (?, ?, ?, ?, ?, 1, 'humano', 'corrigido na revisão', 1, ?)
        ON CONFLICT(document_id, key) DO UPDATE SET value = excluded.value, confidence = 1,
          origin = 'humano', note = excluded.note, corrected = 1, updated_at = excluded.updated_at`,
        id("fld"), doc.id, s.company.id, key, body.value.trim(), nowIso());
      db.run(`INSERT INTO corrections (id, document_id, company_id, user_id, key, old_value, new_value, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?)`,
        id("cor"), doc.id, s.company.id, s.user.id, key, existing?.value ?? "", body.value.trim(), nowIso());
    });
    audit(s.company.id, s.user.id, "document.correct", `${doc.filename} ${key}`);
    return c.json({ fields: fieldsOf(doc.id) });
  });
  app.post("/api/documents/:id/archive", (c) => {
    const s = session(c); requireRole(s, "editor");
    const doc = docOr404(s.company.id, c.req.param("id"));
    db.run("UPDATE documents SET archived_at = ? WHERE id = ?", nowIso(), doc.id);
    audit(s.company.id, s.user.id, "document.archive", doc.filename);
    return c.json({ ok: true });
  });
  app.post("/api/documents/:id/restore", (c) => {
    const s = session(c); requireRole(s, "editor");
    const doc = docOr404(s.company.id, c.req.param("id"));
    db.run("UPDATE documents SET archived_at = NULL WHERE id = ?", doc.id);
    audit(s.company.id, s.user.id, "document.restore", doc.filename);
    return c.json({ ok: true });
  });
  app.post("/api/documents/:id/fields/:key/confirm", (c) => {
    const s = session(c); requireRole(s, "editor");
    const doc = docOr404(s.company.id, c.req.param("id"));
    const key = c.req.param("key");
    const field = db.get<{ value: string; corrected: number }>(
      "SELECT value, corrected FROM doc_fields WHERE document_id = ? AND key = ?", doc.id, key);
    if (!field) throw new HttpError(404, "Esse campo não foi extraído deste documento.");
    if (field.corrected === 0) {
      db.tx(() => {
        db.run(`UPDATE doc_fields SET confidence = 1, origin = 'humano', note = 'confirmado na revisão',
          corrected = 1, updated_at = ? WHERE document_id = ? AND key = ?`, nowIso(), doc.id, key);
        db.run(`INSERT INTO corrections (id, document_id, company_id, user_id, key, old_value, new_value, created_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?)`, id("cor"), doc.id, s.company.id, s.user.id, key, field.value, field.value, nowIso());
      });
      audit(s.company.id, s.user.id, "document.field.confirm", `${doc.filename} ${key}`);
    }
    return c.json({ fields: fieldsOf(doc.id) });
  });
  app.post("/api/documents/:id/confirm", (c) => {
    const s = session(c); requireRole(s, "editor");
    const doc = docOr404(s.company.id, c.req.param("id"));
    const pending = fieldsOf(doc.id).filter((f) => f.status === "review");
    if (pending.length > 0) {
      throw new HttpError(409, `Ainda há ${pending.length} campo(s) incerto(s). Corrija ou confirme campo a campo antes de fechar.`);
    }
    db.run("UPDATE documents SET status = 'done', needs_review = 0, reviewed_at = ? WHERE id = ?", nowIso(), doc.id);
    audit(s.company.id, s.user.id, "document.confirm", doc.filename);
    return c.json({ document: docOr404(s.company.id, doc.id) });
  });
  app.delete("/api/documents/:id", (c) => {
    const s = session(c); requireRole(s, "admin");
    const doc = docOr404(s.company.id, c.req.param("id"));
    db.tx(() => {
      db.run("DELETE FROM doc_fields WHERE document_id = ?", doc.id);
      db.run("DELETE FROM corrections WHERE document_id = ?", doc.id);
      db.run("DELETE FROM jobs WHERE document_id = ?", doc.id);
      db.run("DELETE FROM documents WHERE id = ?", doc.id);
    });
    audit(s.company.id, s.user.id, "document.delete", doc.filename);
    return c.json({ ok: true });
  });
  registerExport(app, { db, session, fieldsOf, audit });

  registerBilling(app, deps, { session, requireRole, audit });

  if (deps.staticDir) {
    app.get("*", (c) => {
      const path = normalize(join(deps.staticDir ?? "", c.req.path === "/" ? "index.html" : c.req.path));
      if (path.startsWith(deps.staticDir ?? "") && existsSync(path) && statSync(path).isFile()) {
        const types: Record<string, string> = {
          ".html": "text/html", ".js": "text/javascript", ".css": "text/css",
          ".svg": "image/svg+xml", ".png": "image/png", ".woff2": "font/woff2", ".woff": "font/woff",
          ".webmanifest": "application/manifest+json", ".ico": "image/x-icon",
        };
        return new Response(readFileSync(path), {
          headers: { "Content-Type": types[extname(path)] ?? "application/octet-stream" },
        });
      }
      return new Response(readFileSync(join(deps.staticDir ?? "", "index.html")), {
        headers: { "Content-Type": "text/html" },
      });
    });
  }
  return app;
}
