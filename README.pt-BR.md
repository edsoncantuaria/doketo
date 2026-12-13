# Exvia

[English](README.md) · [Español](README.es.md)

Minha caixa de documentos fiscais para contabilidade. Jogo nota, boleto e recibo — foto, PDF, XML de NF-e/NFS-e ou texto — e a Exvia extrai cada campo com **confiança e origem**. O que está incerto, reviso lado a lado com o documento, corrijo (com auditoria) e exporto CSV, JSON ou XML para a contabilidade.

![Folha de conferência: documento ao lado dos campos marcados com régua de confiança](capturas/revisao-1440.png)
![Landing em verde-mata profundo com a folha de conferência](capturas/landing-1440.png)
![Exportação em CSV, JSON e XML](capturas/exportar-1440.png)

## Como a extração funciona

- **Determinístico primeiro.** XML de NF-e/NFS-e é lido campo a campo. A linha digitável do boleto é decodificada e conferida pelos dígitos verificadores (valor e fator de vencimento inclusos). CNPJ, CPF e chave de acesso da NF-e são validados pelo DV. Texto é lido com regras rotuladas em pt-BR, inglês e espanhol.
- **Visão para foto e PDF.** Imagens vão para um modelo de visão da OpenRouter escolhido por ambiente (`OPENROUTER_API_KEY`, `OPENROUTER_VISION_MODEL`). Os campos retornados são revalidados aqui; DV inválido derruba a confiança.
- **Sem campo inventado.** O que o extrator não lê fica fora. Sem chave de visão, foto e PDF aguardam em estado claro (`waiting_extractor`). Confiança abaixo de 85% marca o campo para a minha revisão.
- **Fila, duplicidade, busca.** Envios entram numa fila local, repetidos são pegos pelo hash SHA-256 e busco por emitente, número, chave ou arquivo.

## Produto

- Clientes com foto/logo, logo e foto do escritório, papéis de membro (viewer/editor/admin/owner).
- Revisão lado a lado: documento original ao lado dos campos marcados, régua de confiança e origem por campo; correções guardam valor antigo e novo.
- Exportação CSV (planilha/importação), JSON (com confiança por campo) e XML.
- Cobrança por Pix, Mercado Pago e Stripe, com pagamento parcial (pago uma parte agora) e 1–12 parcelas; webhooks assinados.
- Conta com confirmação de e-mail e recuperação de senha por SMTP.
- Interface em pt-BR, inglês e espanhol, primeira pessoa, só componente próprio (nada de diálogo ou seletor nativo).

## Rodar

Precisa de Node 22.5+.

```bash
npm ci
cp .env.example .env   # preencha o que for usar; tudo é opcional para começar
npm run build
npm start              # http://localhost:4189
```

Sem `OPENROUTER_API_KEY`/`OPENROUTER_VISION_MODEL`, XML e texto extraem por completo; foto e PDF aguardam o extrator. Sem SMTP, a recuperação de senha falha de forma visível em vez de fingir.

## Conferir

```bash
npm run check     # typecheck (servidor + Svelte) e lint
npm test          # parsers, dígitos verificadores, fluxo completo, webhook de cobrança
npm run evals     # evals de extração com fixtures ouro
npm run test:e2e  # Playwright: landing → cadastro → extração → correção → exportação, 4 larguras
npm run screenshots
```

## Stack

Svelte 5 + TypeScript + Vite · Hono no Node · `node:sqlite` · Vitest · Playwright. Um processo serve API e interface; arquivos ficam em `EXVIA_DATA`.

## Limites

A Exvia lê documentos para a contabilidade; não substitui o XML oficial da NF-e, não entrega obrigação fiscal e nunca promete acurácia que não mostra — campo incerto é marcado, não escondido.

MIT © Edson Cantuaria A. Neto
