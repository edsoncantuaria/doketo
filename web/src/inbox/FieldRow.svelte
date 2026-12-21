<script lang="ts">
  import Check from "@lucide/svelte/icons/check";
  import Meter from "../ui/Meter.svelte";
  import { dateFmt, money, type DocField } from "../api";
  import { app, canEdit, dict } from "../state.svelte";
  let { field, active, index, onconfirm, oncorrect, onfocus }: {
    field: DocField; active: boolean; index: number;
    onconfirm: () => void; oncorrect: () => void; onfocus: () => void;
  } = $props();
  const t = $derived(dict());
  const label = $derived((t as Record<string, string>)[`f_${field.key}`] ?? field.key);
  const origin = $derived(({ xml: t.originXml, boleto: t.originBoleto, visao: t.originVision, humano: t.originHuman } as Record<string, string>)[field.origin] ?? t.originText);
  const shown = $derived.by(() => {
    if (field.key === "valor_total" || field.key === "valor_impostos") return money(field.value, app.locale);
    if (field.key.startsWith("data_")) return dateFmt(field.value, app.locale);
    if (field.key === "tipo") return (t as Record<string, string>)[field.value] ?? field.value;
    return field.value;
  });
  const tone = $derived(field.corrected ? "human" : field.status === "review" ? (field.confidence < 0.6 ? "bad" : "warn") : "ok");
  const statusLabel = $derived(field.corrected ? t.fCorrected : field.status === "review" ? t.fReview : t.fOk);
</script>

<div class="frow" class:review={field.status === "review"} class:active data-key={field.key}
  style={`--i:${index}`} role="group" aria-label={label} onmouseenter={onfocus} onfocusin={onfocus}>
  <div class="frow-top"><span class="flabel">{label}</span><span class={`fstatus ${tone}`}>
    {#if field.corrected}<span class="check-draw go" aria-hidden="true"><Check /></span>{/if}
    {statusLabel}</span></div>
  <div class="fvalue-row">
    <div class="fvalue mono">{shown}</div>
    {#if canEdit()}
      <div class="frow-actions">
        {#if field.status === "review" && !field.corrected}<button type="button" class="btn quiet sm" onclick={onconfirm}>{t.confirmField}</button>{/if}
        <button type="button" class="btn quiet sm" onclick={oncorrect}>{t.correct}</button>
      </div>
    {/if}
  </div>
  <div class="fmeta">
    <Meter value={field.confidence} {tone} />
    <span class="num">{Math.round(field.confidence * 100)}%</span>
    <span class="muted">{origin}</span>
  </div>
  {#if field.note}<div class="fnote">{field.note}</div>{/if}
</div>
