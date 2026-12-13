# Changelog

## 1.0.0 — 2026-12-12

- Document box for accounting: photo, PDF, NF-e/NFS-e XML and text uploads with a local processing queue.
- Deterministic parsers for NF-e/NFS-e XML, boleto payment lines (check digits, amount, due date factor), CNPJ/CPF and access-key validation.
- Vision extraction through OpenRouter (key and model by environment); without a key, images wait with a clear state and no invented fields.
- Side-by-side review with confidence ruler and origin per field; human corrections are audited.
- Clients with photo/logo, company logo/photo, duplicate detection by hash, search and filters.
- Export to CSV, JSON (with per-field confidence) and XML.
- Billing by Pix, Mercado Pago and Stripe with partial payment and 1–12 installments; signed webhooks.
- pt-BR, English and Spanish UI; extraction evals with gold fixtures.
