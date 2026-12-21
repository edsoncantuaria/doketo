<script lang="ts">
  import { highlight } from "../highlight";
  import { dict } from "../state.svelte";
  import Meter from "../ui/Meter.svelte";
  import Segmented from "../ui/Segmented.svelte";
  import { SAMPLES, applyFix, exportSnippet, needsReview, tone, type ProofField, type Sample } from "./proof";
  const t = $derived(dict());
  let key = $state<Sample["key"]>("nfe");
  let phase = $state<"idle" | "reading" | "read">("idle");
  let shown = $state(0);
  let fields = $state<ProofField[]>([]);
  let typed = $state("");
  let error = $state("");
  let fixed = $state(false);
  let format = $state<"csv" | "json" | "xml">("csv");
  let timer: ReturnType<typeof setInterval> | undefined;
  const sample = $derived(SAMPLES[key]);
  const flagged = $derived(fields.find((f) => f.id === sample.flagged));
  const docText = $derived(fixed && flagged ? sample.text.replace(sample.fields.find((f) => f.id === sample.flagged)?.value ?? "", flagged.value) : sample.text);
  const segments = $derived(highlight(docText, fields.map((f) => ({ key: f.id, value: f.value.replace(/^R\$\s?/, "") }))));
  const originName = (o: string): string => ({ xml: t.originXml, boleto: t.originBoleto, visao: t.originVision, humano: t.originHuman } as Record<string, string>)[o] ?? o;
  const step = $derived(fixed ? "export" : phase === "read" ? "fix" : "read");
  const reduced = (): boolean => typeof matchMedia !== "undefined" && matchMedia("(prefers-reduced-motion: reduce)").matches;

  function reset(next: Sample["key"] = key): void {
    clearInterval(timer);
    key = next; phase = "idle"; shown = 0; typed = ""; error = ""; fixed = false;
    fields = SAMPLES[next].fields.map((f) => ({ ...f }));
  }
  function read(): void {
    reset(key);
    if (reduced()) { phase = "read"; shown = fields.length; return; }
    phase = "reading";
    timer = setInterval(() => {
      shown += 1;
      if (shown >= fields.length) { clearInterval(timer); phase = "read"; }
    }, 230);
  }
  function fix(event: Event): void {
    event.preventDefault();
    const result = applyFix(sample, fields, sample.flagged, typed);
    error = result.error;
    if (result.error) return;
    fields = result.fields; fixed = true;
  }
  const errorText = $derived(error === "tax" ? t.taxIdInvalid : error ? t.genericError : "");
  reset("nfe");
</script>

<section class="proof" aria-label={t.proofLabel}>
  <div class="proof-bar">
    <Segmented label={t.proofSample} value={key} onchange={(v) => reset(v as Sample["key"])} options={Object.values(SAMPLES).map((s) => ({ value: s.key, label: s.title }))} />
    <ol class="steps" aria-label={t.proofLabel}>
      <li class:on={step === "read"}>{t.proofStepRead}</li><li class:on={step === "fix"}>{t.proofStepFix}</li><li class:on={step === "export"}>{t.proofStepExport}</li>
    </ol>
    <span class="proof-note">{t.proofSample}</span>
  </div>
  <div class="proof-grid">
    <div class="proof-doc" class:scanning={phase === "reading"}>
      <span class="scan" aria-hidden="true"></span>
      <pre class="mono">{#each segments as seg, i (i)}{#if seg.key}<mark class:on={fields.findIndex((f) => f.id === seg.key) < shown} class:flag={seg.key === sample.flagged && !fixed && phase === "read"}>{seg.text}</mark>{:else}{seg.text}{/if}{/each}</pre>
    </div>
    <div class="proof-fields">
      <div class="proof-fhead"><h3>{t.proofFieldsTitle}</h3>
        {#if phase === "idle"}<button type="button" class="btn" onclick={read}>{t.proofRead}</button>
        {:else}<button type="button" class="btn quiet sm" onclick={() => reset(key)}>{t.proofReset}</button>{/if}
      </div>
      {#if phase === "idle"}<p class="muted">{t.proofIdle}</p>{/if}
      {#each fields.slice(0, shown) as f (f.id)}
        <div class="pfield" class:review={needsReview(f)}>
          <span class="flabel">{f.label}</span>
          <span class="mono pvalue">{f.value}</span>
          <span class="pmeta"><Meter value={f.confidence} tone={tone(f)} /><span class="num">{Math.round(f.confidence * 100)}%</span><span class="muted">{originName(f.origin)}</span></span>
        </div>
      {/each}
      {#if phase === "read" && !fixed && flagged}
        <form class="fixbox" onsubmit={fix}>
          <p>{t.proofFixHint}</p>
          <div class="fixrow">
            <input class="text-input mono" bind:value={typed} placeholder={t.proofCnpjPh} aria-label={flagged.label} aria-invalid={Boolean(error)} autocomplete="off" />
            <button type="submit" class="btn">{t.proofApply}</button>
          </div>
          {#if errorText}<span class="field-error">{errorText}</span>{/if}
          <button type="button" class="link-btn" onclick={() => { typed = sample.fix; }}>{sample.fix}</button>
        </form>
      {/if}
      {#if fixed}
        <div class="exportbox">
          <p class="state done">{t.proofFixed}</p>
          <Segmented label={t.format} bind:value={format} options={[{ value: "csv", label: "CSV" }, { value: "json", label: "JSON" }, { value: "xml", label: "XML" }]} />
          <pre class="snippet mono">{exportSnippet(sample, fields, format)}</pre>
        </div>
      {/if}
    </div>
  </div>
  <p class="proof-foot">{t.proofFictional}</p>
</section>
