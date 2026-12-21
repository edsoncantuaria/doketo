# Doketo

Caixa de documentos fiscais para a contabilidade. Nota fiscal, boleto e recibo entram por foto, PDF, XML de NF-e/NFS-e ou texto; cada campo sai com **confiança** e **origem**, a revisão é lado a lado e a exportação sai em CSV, JSON ou XML.

![Bandeja de leitura](capturas/bandeja-revisao-1440.png)

[English](README.md) · [Español](README.es.md)

## O que faz

- **Leitura determinística**: XML de NF-e/NFS-e campo a campo, linha digitável de boleto (DV, valor, vencimento), CNPJ/CPF e chave de acesso com dígito verificador, texto rotulado em pt/en/es.
- **Foto e PDF** pelo extrator de visão (OpenRouter) via variáveis de ambiente. Sem chave, o documento fica em `waiting_extractor`, avisado na tela; nenhum campo é inventado.
- **Revisão lado a lado**: original com os valores marcados, campos com régua de confiança e origem; abaixo de 85% o campo pede revisão.
- **Correção auditada** (valor antigo e novo), confirmação campo a campo, arquivar com desfazer, reprocessar sem sobrescrever o corrigido, duplicado barrado por SHA-256.
- **Clientes** com foto/logo, **exportação** CSV/JSON/XML por cliente, tipo e estado, **equipe** com papéis leitor/editor/administrador/titular, isolamento por empresa.
- **Cobrança do plano** por Pix, Mercado Pago ou Stripe, valor parcial, 1 a 12 parcelas, saldo do ciclo, recibo do pago e cancelamento que preserva o pago; webhooks assinados e idempotentes.
- Conta com confirmação de e-mail e recuperação de senha por SMTP; interface em pt-BR, en e es.

## Limites declarados

Não substitui o XML oficial nem a conferência humana do campo incerto. Foto e PDF dependem da chave de visão. Estorno é feito direto no provedor. Domínio, INPI e deploy não fazem parte desta entrega.

## Telas

| Bandeja e revisão | Correção | Cobrança |
|---|---|---|
| ![](capturas/bandeja-revisao-1440.png) | ![](capturas/correcao-1440.png) | ![](capturas/cobranca-1440.png) |

| Landing com prova interativa | Celular |
|---|---|
| ![](capturas/landing-leitura-1440.png) | ![](capturas/sistema-390.png) |

## Como rodar

```bash
npm install
cp .env.example .env   # preencher só o que for usar
npm run build && npm start   # http://localhost:4189
```

Variáveis em `.env.example`: `OPENROUTER_API_KEY` e `OPENROUTER_VISION_MODEL` (visão), `SMTP_*` (e-mail), `PIX_KEY` e `PIX_WEBHOOK_SECRET`, `STRIPE_SECRET_KEY` e `STRIPE_WEBHOOK_SECRET`, `MERCADOPAGO_ACCESS_TOKEN` e `MERCADOPAGO_WEBHOOK_SECRET`, `COOKIE_SECURE=true` atrás de HTTPS, `EXVIA_DATA`/`EXVIA_DB` (dados e banco SQLite; o backup é copiar essa pasta). Sem as chaves, o recurso falha de forma visível e honesta.

## Validação

```bash
npm run check      # tipos do servidor e da web + eslint
npm test           # parsers, API, isolamento, cobrança, correção
npm run test:e2e   # jornada completa no navegador
npm run evals      # fixtures de extração
npm run screenshots
```

## Créditos

Ícones: [Lucide](https://lucide.dev) (ISC). Bandeiras: flag-icons (MIT). Fontes: Schibsted Grotesk e Fragment Mono (OFL) via @fontsource.
