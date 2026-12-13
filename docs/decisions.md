# Decisions

- **Stack:** Svelte 5 + TypeScript + Vite on the front, Hono on Node with `node:sqlite` on the back. One process serves the API and the built UI.
- **Deterministic first:** XML and text never go to a model. NF-e/NFS-e XML, boleto lines, CNPJ/CPF and the NF-e access key are parsed and check-digit validated locally, so those fields carry high confidence with a named origin.
- **Vision behind env:** photos and PDFs go to OpenRouter vision (`OPENROUTER_API_KEY`, `OPENROUTER_VISION_MODEL`). Without them the document waits in `waiting_extractor`; the UI says so and no field is invented.
- **Confidence rule:** below 0.85 a field needs human review; an invalid check digit caps confidence at 0.45–0.50. The rule is one constant (`REVIEW_THRESHOLD`) and is shown in the UI popover.
- **Corrections win:** a human correction is stored with origin `humano`, confidence 1, and an audit row with old and new values. Reprocessing never overwrites a corrected field.
- **Duplicates:** SHA-256 of the file bytes per company; a repeat upload returns the existing document instead of a second copy.
- **Boleto due date:** the factor is resolved against both cycles (1997-10-07 and the 2025-02-22 restart), picking the date closest to today.
