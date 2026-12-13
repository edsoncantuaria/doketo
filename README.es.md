# Exvia

[English](README.md) · [Português](README.pt-BR.md)

Caja de documentos fiscales para contabilidad. Factura, boleto y recibo — foto, PDF, XML de NF-e/NFS-e o texto — entran y Exvia extrae cada campo con **confianza y origen**. Lo incierto queda para revisión lado a lado con el documento, corrección (con auditoría) y exportación en CSV, JSON o XML para contabilidad.

![Hoja de revisión: documento junto a los campos marcados con regla de confianza](capturas/revisao-1440.png)
![Landing con la hoja de revisión en tabla](capturas/landing-1440.png)
![Exportación en CSV, JSON y XML](capturas/exportar-1440.png)

## Cómo funciona la extracción

- **Determinístico primero.** El XML de NF-e/NFS-e se lee campo a campo. La línea de pago del boleto se decodifica y se verifica por dígitos verificadores (valor y factor de vencimiento incluidos). CNPJ, CPF y clave de acceso NF-e se validan por su dígito. El texto se lee con reglas rotuladas en pt-BR, inglés y español.
- **Visión para foto y PDF.** Las imágenes van a un modelo de visión de OpenRouter elegido por entorno (`OPENROUTER_API_KEY`, `OPENROUTER_VISION_MODEL`). Los campos devueltos se revalidan aquí; un dígito inválido baja la confianza.
- **Sin campo inventado.** Lo que el extractor no lee queda fuera. Sin clave de visión, foto y PDF esperan en un estado claro (`waiting_extractor`). Confianza debajo de 85% marca el campo para revisión.
- **Fila, duplicados, búsqueda.** Los envíos entran en una fila local, los repetidos se detectan por hash SHA-256, con búsqueda por emisor, número, clave o archivo.

## Producto

- Clientes con foto/logo, logo y foto de la oficina, roles de miembro (viewer/editor/admin/owner).
- Revisión lado a lado: documento original junto a campos marcados, regla de confianza y origen por campo; las correcciones guardan valor viejo y nuevo.
- Exportación CSV (planilla/importación), JSON (con confianza por campo) y XML.
- Cobro por Pix, Mercado Pago y Stripe, con pago parcial (parte del valor ahora) y 1–12 cuotas; webhooks firmados.
- Cuenta con confirmación de correo y recuperación de contraseña por SMTP.
- Interfaz en pt-BR, inglés y español, sin primera persona, solo componentes propios.

## Ejecutar

Necesita Node 22.5+.

```bash
npm ci
cp .env.example .env
npm run build
npm start              # http://localhost:4189
```

## Verificar

```bash
npm run check
npm test
npm run evals
npm run test:e2e
npm run screenshots
```

## Stack

Svelte 5 + TypeScript + Vite · Hono en Node · `node:sqlite` · Vitest · Playwright.

## Límites

Exvia lee documentos para contabilidad; no reemplaza el XML oficial de la NF-e ni promete una precisión que no muestra: el campo incierto se marca, no se esconde.

MIT © Edson Cantuaria A. Neto
