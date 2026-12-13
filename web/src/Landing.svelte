<script lang="ts">
  import type { Dict, Locale } from "./i18n";
  import { money } from "./api";
  import LangSwitch from "./LangSwitch.svelte";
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
  const docs = [
    { name: "NF-e", fields: [
      { label: "Emitente", value: "Papelaria Central LTDA", conf: 99, origin: "xml" },
      { label: "CNPJ do emitente", value: "11.222.333/0001-81", conf: 99, origin: "xml" },
      { label: "Valor total", value: "R$ 1.284,90", conf: 99, origin: "xml" },
      { label: "Número", value: "004812", conf: 98, origin: "xml" },
      { label: "Impostos", value: "R$ 231,28", conf: 91, origin: "xml" },
    ]},
    { name: "Boleto", fields: [
      { label: "Beneficiário", value: "Papelaria Central LTDA", conf: 97, origin: "boleto" },
      { label: "Valor", value: "R$ 1.284,90", conf: 98, origin: "boleto" },
      { label: "Vencimento", value: "15/01/2026", conf: 98, origin: "boleto" },
      { label: "Linha digitável", value: "34191.79001 01043.510047", conf: 96, origin: "boleto" },
    ]},
    { name: "Recibo", fields: [
      { label: "Emitente", value: "Oficina do Bairro", conf: 88, origin: "vision" },
      { label: "Valor", value: "R$ 380,00", conf: 92, origin: "vision" },
      { label: "Data", value: "08/01/2026", conf: 72, origin: "vision" },
      { label: "Descrição", value: "Troca de óleo e filtro", conf: 85, origin: "vision" },
    ]},
  ];
  let doc = $state(0);
  function originLabel(origin: string): string {
    if (origin === "xml") return t.originXml;
    if (origin === "boleto") return t.originBoleto;
    return t.originVision;
  }
</script>

<div class="landing">
  <header class="land-top">
    <div class="brand"><span class="brand-mark" aria-hidden="true">Ex</span>Exvia</div>
    <div class="spacer"></div>
    <LangSwitch value={locale} label={t.language} onchange={(v) => onLocale(v as Locale)} />
    <button type="button" class="btn ghost" onclick={() => onAuth("login")}>{t.heroLogin}</button>
  </header>

  <section class="hero">
    <p class="hero-note">{t.tagline}</p>
    <h1>{t.heroTitle}</h1>
    <p>{t.heroBody}</p>
    <div class="hero-actions">
      <button type="button" class="btn" onclick={() => onAuth("register")}>{t.heroCta}</button>
      <span class="hero-note">{t.heroNote}</span>
    </div>
  </section>

  <section class="sheet-wrap" aria-label={t.sheetExample}>
    <div class="pile" role="tablist" aria-label={t.sheetExample}>
      {#each docs as d, i (d.name)}
        <button type="button" role="tab" aria-selected={doc === i}
          class="pile-doc" class:active={doc === i} onclick={() => (doc = i)}>{d.name}</button>
      {/each}
    </div>
    {#key doc}
    <div class="sheet">
      <div class="sheet-head">
        <strong>{t.sheetExample} · {docs[doc]!.name}</strong>
        <span>CSV · JSON · XML</span>
      </div>
      <div class="marked-grid">
        {#each docs[doc]!.fields as field (field.label)}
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
    {/key}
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
          <button type="button" class="btn" onclick={() => onAuth("register")}>{t.choosePlan}</button>
        </article>
      {/each}
    </div>
  </section>
  <footer class="land-footer">{t.footer}</footer>
</div>
