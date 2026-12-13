# Security

- Passwords are hashed with scrypt; sessions are httpOnly cookies with hashed tokens.
- Password recovery and email confirmation send real mail through SMTP. Without SMTP the flow fails visibly; no token is returned to the browser.
- Payment webhooks (Stripe, Mercado Pago, Pix) verify signatures before marking a subscription paid.
- Uploads are capped at 15 MB, deduplicated by SHA-256 per company, and stored outside the repository.
- Report a vulnerability privately to the repository owner instead of opening a public issue.
