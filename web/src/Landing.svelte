<script lang="ts">
  import type { Dict, Locale } from "./i18n";
  import { money } from "./api";
  let { t, locale, onLocale, onAuth }: {
    t: Dict; locale: Locale;
    onLocale: (locale: Locale) => void;
    onAuth: (mode: "register" | "login") => void;
  } = $props();
  const plans = [
    { key: "starter", name: "Starter", priceCents: 4900, docs: 100, seats: 2 },
    { key: "studio", name: "Studio", priceCents: 11900, docs: 500, seats: 8 },
    { key: "firm", name: "Firm", priceCents: 24900, docs: 2000, seats: 25 },
  ];
  const example = [
    { label: "Emitente", value: "Papelaria Central LTDA", conf: 99, origin: "xml" },
    { label: "CNPJ do emitente", value: "11.222.333/0001-81", conf: 99, origin: "xml" },
    { label: "Valor total", value: "R$ 1.284,90", conf: 98, origin: "boleto" },
    { label: "Vencimento", value: "15/01/2026", conf: 98, origin: "boleto" },
    { label: "Número", value: "004812", conf: 72, origin: "vision" },
    { label: "Impostos", value: "R$ 231,28", conf: 91, origin: "xml" },
  ];
  function originLabel(origin: string): string {
    if (origin === "xml") return t.originXml;
    if (origin === "boleto") return t.originBoleto;
    return t.originVision;
  }
</script>

<div class="landing">
  <header class="land-top">
    <div class="brand"><span class="brand-mark" aria-hidden="true">▦</span>Exvia</div>
    <div class="spacer"></div>
    <nav class="lang-row" aria-label={t.language}>
      {#each ["pt-BR", "en", "es"] as lang (lang)}
        <button type="button" class:active={locale === lang}
          onclick={() => onLocale(lang as Locale)}>{lang === "pt-BR" ? "PT" : lang.toUpperCase()}</button>
      {/each}
    </nav>
    <button type="button" class="btn ghost" onclick={() => onAuth("login")}>{t.heroLogin}</button>
  </header>

  <section class="hero">
    <p class="hero-note">{t.tagline}</p>
    <h1>{t.heroTitle}</h1>
    <p>{t.heroBody}</p>
    <div class="hero-actions">
      <button type="button" class="btn lime" onclick={() => onAuth("register")}>{t.heroCta}</button>
      <span class="hero-note">{t.heroNote}</span>
    </div>
  </section>

  <section class="sheet-wrap" aria-label={t.sheetExample}>
    <div class="sheet">
      <div class="sheet-head">
        <strong>{t.sheetExample}</strong>
        <span>NF-e + boleto · {t.confidence} {t.originXml.replace("origem: ", "")}</span>
      </div>
      <div class="marked-grid">
        {#each example as field (field.label)}
          <div class="marked" class:warn={field.conf < 85}>
            <small>{field.label}</small>
            <b>{field.value}</b>
            <span class="origin">{originLabel(field.origin)}</span>
            <div class="ruler" aria-hidden="true"><i style={`width:${field.conf}%`}></i></div>
            <div class="ruler-label">{t.confidence} {field.conf}%{field.conf < 85 ? ` · ${t.needsReviewField}` : ""}</div>
          </div>
        {/each}
      </div>
    </div>
  </section>

  <section class="land-section">
    <h2>{t.howTitle}</h2>
    <div class="steps">
      <div class="step"><b>1</b><p>{t.how1}</p></div>
      <div class="step"><b>2</b><p>{t.how2}</p></div>
      <div class="step"><b>3</b><p>{t.how3}</p></div>
    </div>
  </section>

  <section class="land-section">
    <h2>{t.plansTitle}</h2>
    <div class="plans">
      {#each plans as plan (plan.key)}
        <article class="plan">
          <h3>{plan.name}</h3>
          <div class="price">{money(String(plan.priceCents / 100), locale)}<small>{t.perMonth}</small></div>
          <ul>
            <li>{plan.docs} {t.docsMonth}</li>
            <li>{plan.seats} {t.seats}</li>
            <li>CSV · JSON · XML</li>
          </ul>
          <button type="button" class="btn lime" onclick={() => onAuth("register")}>{t.choosePlan}</button>
        </article>
      {/each}
    </div>
  </section>
  <footer class="land-footer">{t.footer}</footer>
</div>
