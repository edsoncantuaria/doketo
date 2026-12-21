# Doketo

Caja de documentos fiscales para la contabilidad. Factura, boleto y recibo entran por foto, PDF, XML de NF-e/NFS-e o texto; cada campo sale con **confianza** y **origen**, la revisión es lado a lado y la exportación sale en CSV, JSON o XML.

![Bandeja de lectura](capturas/bandeja-revisao-1440.png)

[Português](README.pt-BR.md) · [English](README.md)

## Qué hace

- **Lectura determinística**: XML de NF-e/NFS-e campo a campo, línea digitable de boleto (DV, valor, vencimiento), CNPJ/CPF y clave de acceso con dígito verificador, texto rotulado en pt/en/es.
- **Foto y PDF** por el extractor de visión (OpenRouter) configurado por entorno. Sin clave, el documento queda en `waiting_extractor`, avisado en pantalla; ningún campo se inventa.
- **Revisión lado a lado**: original con los valores marcados, campos con regla de confianza y origen; por debajo de 85% el campo pide revisión.
- **Corrección auditada** (valor antiguo y nuevo), confirmación campo a campo, archivar con deshacer, reprocesar sin sobrescribir lo corregido, duplicado bloqueado por SHA-256.
- **Clientes** con foto/logo, **exportación** CSV/JSON/XML por cliente, tipo y estado, **equipo** con roles lector/editor/administrador/titular, aislamiento por empresa.
- **Cobro del plan** por Pix, Mercado Pago o Stripe, valor parcial, 1 a 12 cuotas, saldo del ciclo, recibo de lo pagado y cancelación que preserva lo pagado; webhooks firmados e idempotentes.
- Cuenta con confirmación de correo y recuperación de contraseña por SMTP; interfaz en pt-BR, en y es.

## Límites declarados

No sustituye al XML oficial ni la verificación humana del campo incierto. Foto y PDF dependen de la clave de visión. El reembolso se hace directo con el proveedor. Dominio, búsqueda de marca y despliegue quedan fuera de esta entrega.

## Pantallas

| Bandeja y revisión | Corrección | Cobro |
|---|---|---|
| ![](capturas/bandeja-revisao-1440.png) | ![](capturas/correcao-1440.png) | ![](capturas/cobranca-1440.png) |

| Landing con prueba en vivo | Móvil |
|---|---|
| ![](capturas/landing-leitura-1440.png) | ![](capturas/sistema-390.png) |

## Ejecutar

```bash
npm install
cp .env.example .env   # completar solo lo que se use
npm run build && npm start   # http://localhost:4189
```

Variables en `.env.example`: `OPENROUTER_API_KEY` y `OPENROUTER_VISION_MODEL` (visión), `SMTP_*` (correo), `PIX_KEY` y `PIX_WEBHOOK_SECRET`, `STRIPE_SECRET_KEY` y `STRIPE_WEBHOOK_SECRET`, `MERCADOPAGO_ACCESS_TOKEN` y `MERCADOPAGO_WEBHOOK_SECRET`, `COOKIE_SECURE=true` detrás de HTTPS, `EXVIA_DATA`/`EXVIA_DB` (carpeta de datos y SQLite; el respaldo es copiar esa carpeta). Sin claves, el recurso falla de forma visible y honesta.

## Validación

```bash
npm run check      # tipos de servidor y web + eslint
npm test           # parsers, API, aislamiento, cobro, corrección
npm run test:e2e   # recorrido completo en el navegador
npm run evals      # fixtures de extracción
npm run screenshots
```

## Créditos

Íconos: [Lucide](https://lucide.dev) (ISC). Banderas: flag-icons (MIT). Fuentes: Schibsted Grotesk y Fragment Mono (OFL) vía @fontsource.
