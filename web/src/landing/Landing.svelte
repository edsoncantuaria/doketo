<script lang="ts">
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import ShieldAlert from "@lucide/svelte/icons/shield-alert";
  import { brl } from "../api";
  import FlagSwitch from "../ui/FlagSwitch.svelte";
  import Logo from "../ui/Logo.svelte";
  import { app, chooseLocale, dict } from "../state.svelte";
  import Proof from "./Proof.svelte";
  let { onauth }: { onauth: (mode: "register" | "login") => void } = $props();
  const t = $derived(dict());
  const plans = [
    { name: "Starter", cents: 4900, docs: 100, seats: 2 },
    { name: "Studio", cents: 11900, docs: 500, seats: 8 },
    { name: "Firm", cents: 24900, docs: 2000, seats: 25 },
  ];
  const matrix = $derived([
    [t.originXml, t.mXml, t.mXmlC], [t.originBoleto, t.mBoleto, t.mBoletoC], [t.originText, t.mText, t.mTextC],
    [t.originVision, t.mVision, t.mVisionC], [t.originHuman, t.mHuman, t.mHumanC],
  ]);
  const faq = $derived([[t.faq1q, t.faq1a], [t.faq2q, t.faq2a], [t.faq3q, t.faq3a], [t.faq4q, t.faq4a]]);
  let openFaq = $state(-1);
  let seen = $state<Record<string, boolean>>({});
  function reveal(node: HTMLElement, id: string) {
    if (typeof IntersectionObserver === "undefined" || matchMedia("(prefers-reduced-motion: reduce)").matches) { seen[id] = true; return {}; }
    const io = new IntersectionObserver((entries) => { if (entries.some((e) => e.isIntersecting)) { seen[id] = true; io.disconnect(); } }, { threshold: 0.15 });
    io.observe(node);
    return { destroy: () => io.disconnect() };
  }
</script>

<div class="land">
  <header class="land-top">
    <Logo />
    <span class="spacer"></span>
    <FlagSwitch value={app.locale} label={t.language} onchange={chooseLocale} />
    <button type="button" class="btn quiet" onclick={() => onauth("login")}>{t.heroLogin}</button>
  </header>

  <section class="land-hero">
    <p class="eyebrow">{t.tagline}</p>
    <h1>{t.heroTitle}</h1>
    <div class="hero-row">
      <p class="lead">{t.heroBody}</p>
      <div class="hero-cta">
        <button type="button" class="btn big" onclick={() => onauth("register")}>{t.heroCta}</button>
        <span class="field-hint">{t.heroNote}</span>
      </div>
    </div>
  </section>

  <Proof />

  <section class="land-sec" use:reveal={"origin"} class:in={seen["origin"]}>
    <div class="sec-intro"><h2>{t.originMatrixTitle}</h2><p class="muted">{t.originMatrixBody}</p></div>
    <table class="matrix">
      <thead><tr><th>{t.mOrigin}</th><th>{t.mHow}</th><th>{t.mConfidence}</th></tr></thead>
      <tbody>{#each matrix as row (row[0])}<tr><th scope="row">{row[0]}</th><td>{row[1]}</td><td>{row[2]}</td></tr>{/each}</tbody>
    </table>
  </section>

  <section class="land-sec" use:reveal={"limits"} class:in={seen["limits"]}>
    <div class="sec-intro"><h2>{t.limitsTitle}</h2></div>
    <ul class="limits">{#each [t.limit1, t.limit2, t.limit3] as line (line)}<li><ShieldAlert class="icon sm" />{line}</li>{/each}</ul>
  </section>

  <section class="land-sec" use:reveal={"plans"} class:in={seen["plans"]}>
    <div class="sec-intro"><h2>{t.plansTitle}</h2><p class="muted">{t.plansBody}</p></div>
    <table class="matrix plans">
      <thead><tr><th>{t.planCol}</th><th>{t.docsCol}</th><th>{t.seatsCol}</th><th>{t.priceCol}</th></tr></thead>
      <tbody>{#each plans as plan (plan.name)}<tr><th scope="row">{plan.name}</th><td class="num">{plan.docs}</td><td class="num">{plan.seats}</td><td class="num">{brl(plan.cents, app.locale)}{t.perMonth}</td></tr>{/each}</tbody>
    </table>
  </section>

  <section class="land-sec" use:reveal={"faq"} class:in={seen["faq"]}>
    <div class="sec-intro"><h2>{t.faqTitle}</h2></div>
    <div class="faq">
      {#each faq as [q, a], i (q)}
        <div class="faq-item">
          <button type="button" aria-expanded={openFaq === i} aria-controls={`faq-${i}`} onclick={() => { openFaq = openFaq === i ? -1 : i; }}>
            <span>{q}</span><ChevronDown class="icon" />
          </button>
          <div id={`faq-${i}`} class="faq-body" class:open={openFaq === i} role="region" aria-label={q}><p class="muted">{a}</p></div>
        </div>
      {/each}
    </div>
  </section>

  <section class="land-end">
    <h2>{t.ctaFinal}</h2>
    <button type="button" class="btn big" onclick={() => onauth("register")}>{t.heroCta}</button>
  </section>
  <footer class="land-foot">{t.footer}</footer>
</div>
