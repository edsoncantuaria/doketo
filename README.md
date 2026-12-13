# Exvia

[Português](README.pt-BR.md) · [Español](README.es.md)

Tax document box for accounting. An invoice, a payment slip (boleto) or a receipt — photo, PDF, NF-e/NFS-e XML or text — goes in and Exvia extracts each field with **confidence and origin**. What is uncertain stays flagged for side-by-side review with the document, correction (audited) and CSV, JSON or XML export for accounting.

![Review sheet: document next to marked fields with a confidence ruler](capturas/revisao-1440.png)
![Landing with the review sheet as a table](capturas/landing-1440.png)
![Export to CSV, JSON and XML](capturas/exportar-1440.png)

## How extraction works

- **Deterministic first.** NF-e/NFS-e XML is parsed field by field. Boleto payment lines are decoded and check-digit validated (amount and due-date factor included). CNPJ, CPF and the NF-e access key are validated by their check digits. Text documents are read with labeled rules in pt-BR, English and Spanish.
- **Vision for photos and PDFs.** Images go to an OpenRouter vision model chosen by environment (`OPENROUTER_API_KEY`, `OPENROUTER_VISION_MODEL`). Returned fields are re-validated locally; an invalid check digit drops confidence.
- **No invented fields.** What the extractor cannot read stays out. Without a vision key, photos and PDFs wait in a clear `waiting_extractor` state. Confidence below 85% flags the field for review.
- **Queue, duplicates, search.** Uploads enter a local processing queue, repeats are caught by SHA-256 hash, with search by issuer, number, key or filename.

## Product

- Clients with photo/logo, company logo and photo, member roles (viewer/editor/admin/owner).
- Side-by-side review: original document next to marked fields, confidence ruler and origin per field; corrections keep old and new values.
- Export CSV (spreadsheet/import), JSON (with per-field confidence) and XML.
- Billing by Pix, Mercado Pago and Stripe, with partial payment (pay part now) and 1–12 installments; signed webhooks.
- Account with email confirmation and password recovery through SMTP.
- UI in pt-BR, English and Spanish, no first person, own components only (no native dialogs or selects).

## Run it

Requires Node 22.5+.

```bash
npm ci
cp .env.example .env   # fill what you use; everything is optional to start
npm run build
npm start              # http://localhost:4189
```

Without `OPENROUTER_API_KEY`/`OPENROUTER_VISION_MODEL`, XML and text extraction work fully; photos and PDFs wait for the extractor. Without SMTP, password recovery fails visibly instead of pretending.

## Verify

```bash
npm run check     # typecheck (server + Svelte) and lint
npm test          # parsers, check digits, full flow, billing webhook
npm run evals     # gold-fixture extraction evals
npm run test:e2e  # Playwright: landing → register → extract → correct → export, 4 widths
npm run screenshots
```

## Stack

Svelte 5 + TypeScript + Vite · Hono on Node · `node:sqlite` · Vitest · Playwright. One process serves API and UI; files live under `EXVIA_DATA`.

## Limits

Exvia reads documents for accounting; it does not replace the official NF-e XML, does not file taxes, and never promises accuracy it cannot show — uncertain fields are flagged, not hidden.

MIT © Edson Cantuaria A. Neto
