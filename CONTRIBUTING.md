# Contributing

1. Use Node 22.5 or newer. Run `npm ci`.
2. Keep every production file at or below 500 lines, with no `any`, no TODO and no `console.log` in `src/`.
3. Run `npm run check`, `npm test`, `npm run evals` and `npm run test:e2e` before opening a change.
4. Extraction changes need a gold fixture in `evals/fixtures/` — a field the extractor cannot read stays out; never invent a value.
5. UI text is first person and ships in pt-BR, English and Spanish together.
