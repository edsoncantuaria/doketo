# Changelog

## 1.1.0 — 2026-12-21

- New identity: cool blue-grey reading tray (#E7EBEF), deep ink sidebar (#12222F) collapsible to icons, steel-cyan accent (#0F6E8C); Schibsted Grotesk + Fragment Mono (tabular values, keys and payment lines); ScanText mark on favicon, landing, login, manifest and OG.
- Reading tray in three panels — queue with state spine, original with read values marked in place, fields with segmented confidence ruler and origin; fields panel collapses when width matters.
- Billing with cycle balance: partial payment issues a receipt for what was paid and leaves the rest open; the cycle closes only when payments cover the price; paid charges cannot be canceled (the paid amount stays), pending ones cancel.
- Archive with undo (out of tray and export, restorable); deletion is admin-only with confirmation.
- Field-by-field confirmation; corrections are validated server-side (value, date, CNPJ/CPF and access key check digits) before being accepted.
- Client filter in exports; landing rebuilt around an interactive proof of the reading rule (invalid check digit drops confidence) instead of a stock photo.
- Motion refinements adapted from transitions.dev free snippets (inspected before applying, retokened): validation shake on invalid check digits in the correction modal and a drawn check when a field is confirmed.
- Static hosting fixes: .woff, .webmanifest and .ico content types; theme-color, OG/Twitter meta, apple-touch-icon and web manifest wired.

## 1.0.0 — 2026-12-12

- Document box for accounting: photo, PDF, NF-e/NFS-e XML and text uploads with a local processing queue.
- Deterministic parsers for NF-e/NFS-e XML, boleto payment lines (check digits, amount, due date factor), CNPJ/CPF and access-key validation.
- Vision extraction through OpenRouter (key and model by environment); without a key, images wait with a clear state and no invented fields.
- Side-by-side review with confidence ruler and origin per field; human corrections are audited.
- Clients with photo/logo, company logo/photo, duplicate detection by hash, search and filters.
- Export to CSV, JSON (with per-field confidence) and XML.
- Billing by Pix, Mercado Pago and Stripe with partial payment and 1–12 installments; signed webhooks.
- pt-BR, English and Spanish UI; extraction evals with gold fixtures.
