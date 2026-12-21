# Doketo

Tax document box for accounting. Invoices, payment slips and receipts come in as photo, PDF, NF-e/NFS-e XML or text; every field comes out with **confidence** and **origin**, review is side by side and export goes out as CSV, JSON or XML.

![Reading tray](capturas/bandeja-revisao-1440.png)

[Português](README.pt-BR.md) · [Español](README.es.md)

## What it does

- **Deterministic reading**: NF-e/NFS-e XML field by field, payment slip line (check digit, amount, due date), company/personal tax IDs and access key with check digits, labeled text in pt/en/es.
- **Photo and PDF** through a vision extractor (OpenRouter) configured by environment. Without a key the document waits in `waiting_extractor`, flagged on screen; no field is invented.
- **Side-by-side review**: original with the read values marked, fields with confidence meter and origin; below 85% a field asks for review.
- **Audited correction** (old and new value), field-by-field confirmation, archive with undo, reprocessing that never overwrites corrections, SHA-256 duplicate guard.
- **Clients** with photo/logo, **export** as CSV/JSON/XML by client, type and state, **team** with viewer/editor/admin/owner roles, per-company isolation.
- **Plan billing** by Pix, Mercado Pago or Stripe, partial amounts, 1–12 installments, cycle balance, receipt for what was paid and cancellation that preserves the paid amount; signed, idempotent webhooks.
- Account with email confirmation and SMTP password recovery; UI in pt-BR, en and es.

## Declared limits

Not a replacement for the official XML or for a human check of uncertain fields. Photo and PDF depend on the vision key. Refunds are done directly with the provider. Domain, trademark search and deployment are out of scope.

## Screens

| Tray and review | Correction | Billing |
|---|---|---|
| ![](capturas/bandeja-revisao-1440.png) | ![](capturas/correcao-1440.png) | ![](capturas/cobranca-1440.png) |

| Landing with live proof | Mobile |
|---|---|
| ![](capturas/landing-leitura-1440.png) | ![](capturas/sistema-390.png) |

## Run

```bash
npm install
cp .env.example .env   # fill only what you use
npm run build && npm start   # http://localhost:4189
```

Variables are listed in `.env.example`: `OPENROUTER_API_KEY` and `OPENROUTER_VISION_MODEL` (vision), `SMTP_*` (email), `PIX_KEY` and `PIX_WEBHOOK_SECRET`, `STRIPE_SECRET_KEY` and `STRIPE_WEBHOOK_SECRET`, `MERCADOPAGO_ACCESS_TOKEN` and `MERCADOPAGO_WEBHOOK_SECRET`, `COOKIE_SECURE=true` behind HTTPS, `EXVIA_DATA`/`EXVIA_DB` (data folder and SQLite file; backup is copying that folder). Without keys the feature fails visibly and honestly.

## Validation

```bash
npm run check      # server + web types and eslint
npm test           # parsers, API, isolation, billing, correction
npm run test:e2e   # full browser journey
npm run evals      # extraction fixtures
npm run screenshots
```

## Credits

Icons: [Lucide](https://lucide.dev) (ISC). Flags: flag-icons (MIT). Fonts: Schibsted Grotesk and Fragment Mono (OFL) via @fontsource.
