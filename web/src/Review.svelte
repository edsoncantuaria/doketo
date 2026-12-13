<script lang="ts">
  import type { Dict, Locale } from "./i18n";
  import { api, dateFmt, money, type DocDetail, type DocField } from "./api";
  import Info from "./Info.svelte";
  import Modal from "./Modal.svelte";

  let { t, locale, detail, onChanged, notify }: {
    t: Dict; locale: Locale; detail: DocDetail;
    onChanged: () => Promise<void>;
    notify: (message: string, error?: boolean) => void;
  } = $props();

  let editing = $state<DocField | null>(null);
  let editValue = $state("");
  let confirmDelete = $state(false);
  let textPreview = $state("");
  let busy = $state(false);
  let showOriginal = $state(false);
  let showActions = $state(false);
  let showCorrections = $state(false);

  const doc = $derived(detail.document);
  const isImage = $derived(doc.mime.startsWith("image/"));
  const isPdf = $derived(doc.mime === "application/pdf");

  $effect(() => {
    textPreview = "";
    if (!isImage && !isPdf) {
      fetch(`/api/documents/${doc.id}/file`)
        .then((res) => res.text())
        .then((text) => { textPreview = text.slice(0, 20000); })
        .catch(() => { textPreview = ""; });
    }
  });

  function fieldLabel(key: string): string {
    return (t as Record<string, string>)[`f_${key}`] ?? key;
  }
  function originLabel(origin: string): string {
    if (origin === "xml") return t.originXml;
    if (origin === "boleto") return t.originBoleto;
    if (origin === "visao") return t.originVision;
    if (origin === "humano") return t.originHuman;
    return t.originText;
  }
  function displayValue(field: DocField): string {
    if (field.key === "valor_total" || field.key === "valor_impostos") return money(field.value, locale);
    if (field.key.startsWith("data_")) return dateFmt(field.value, locale);
    if (field.key === "tipo") return (t as Record<string, string>)[field.value] ?? field.value;
    return field.value;
  }
  async function run(action: () => Promise<unknown>): Promise<void> {
    busy = true;
    try {
      await action();
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Algo falhou.", true);
    } finally {
      busy = false;
    }
  }
  function startEdit(field: DocField): void {
    editing = field;
    editValue = field.value;
  }
  async function saveEdit(): Promise<void> {
    if (!editing) return;
    const key = editing.key;
    await run(async () => {
      await api(`/api/documents/${doc.id}/fields/${key}`, {
        method: "PATCH", body: JSON.stringify({ value: editValue }),
      });
      editing = null;
    });
  }
</script>

<div class="review-grid">
  <section class="doc-preview" aria-label={t.original}>
    <div class="sheet-head">
      <strong>{doc.filename}</strong>
      <span>{(t as Record<string, string>)[doc.docType] ?? doc.docType} · {Math.max(1, Math.round(doc.sizeBytes / 1024))} KB</span>
    </div>
    {#if detail.client}
      <p class="muted">{t.client}: <strong>{detail.client.name}</strong></p>
    {/if}
    {#if isImage}
      <img src={`/api/documents/${doc.id}/file`} alt={doc.filename} />
    {:else if isPdf}
      <iframe src={`/api/documents/${doc.id}/file`} title={doc.filename}></iframe>
    {:else if showOriginal}
      <pre>{textPreview}</pre>
    {/if}
    <div class="row-actions">
      {#if !isImage && !isPdf}
        <button type="button" class="btn ghost" aria-expanded={showOriginal} onclick={() => { showOriginal = !showOriginal; }}>{showOriginal ? t.hideOriginal : t.viewOriginal}</button>
      {/if}
      <span class="menu-wrap">
        <button type="button" class="btn ghost" aria-haspopup="menu" aria-expanded={showActions} aria-label="…" onclick={() => { showActions = !showActions; }}>…</button>
        {#if showActions}
          <span class="menu-pop" role="menu">
            <a role="menuitem" href={`/api/documents/${doc.id}/file`} download={doc.filename}>{t.downloadOriginal}</a>
            <button type="button" role="menuitem" disabled={busy}
              onclick={() => run(() => api(`/api/documents/${doc.id}/reprocess`, { method: "POST", body: "{}" }))}>{t.reprocess}</button>
            <button type="button" role="menuitem" class="danger" onclick={() => { confirmDelete = true; }}>{t.deleteDoc}</button>
          </span>
        {/if}
      </span>
    </div>
  </section>

  <section class="fields-sheet" aria-label={t.fields}>
    <h2>{t.fields}
      <Info text={t.infoConfidence} label={t.confidence} />
      <Info text={t.infoOrigin} label={t.originXml} />
    </h2>
    {#if doc.summary}<p class="summary">{doc.summary}</p>{/if}
    {#if doc.error}<div class="notice" role="alert">{doc.error}</div>{/if}
    {#if detail.fields.length === 0}
      <p class="empty">{t.noFields}</p>
    {:else}
      {#each detail.fields as field (field.key)}
        <div class="field-row" class:warn={field.status === "review"} class:corrected={field.corrected}>
          <div class="field-head">
            <small>{fieldLabel(field.key)}</small>
            {#if field.corrected}
              <span class="tag corrected">✓ {t.corrected}</span>
            {:else if field.status === "review"}
              <span class="tag warn">! {t.needsReviewField}</span>
            {:else}
              <span class="tag ok">✓ {t.okField}</span>
            {/if}
          </div>
          <div class="value">{displayValue(field)}
            <button type="button" class="link-btn field-fix" onclick={() => startEdit(field)}>{t.correct}</button>
          </div>
          <div class="origin">{originLabel(field.origin)}{field.note ? ` · ${field.note}` : ""} · {t.confidence} {Math.round(field.confidence * 100)}%</div>
          <div class="ruler" aria-hidden="true"><i style={`width:${Math.round(field.confidence * 100)}%`}></i></div>
        </div>
      {/each}
    {/if}
    <div class="row-actions">
      <button type="button" class="btn" disabled={busy || detail.fields.length === 0}
        onclick={() => run(() => api(`/api/documents/${doc.id}/confirm`, { method: "POST", body: "{}" }))}>
        {t.confirmDoc}
      </button>
    </div>
    {#if detail.corrections.length > 0}
      <div class="corrections">
        <button type="button" class="link-btn corrections-toggle" aria-expanded={showCorrections}
          onclick={() => { showCorrections = !showCorrections; }}>
          {t.corrections} ({detail.corrections.length}) {showCorrections ? "▾" : "▸"}
        </button>
        {#if showCorrections}
        <ul>
          {#each detail.corrections as correction (correction.createdAt + correction.key)}
            <li>{fieldLabel(correction.key)}: “{correction.oldValue || "—"}” → “{correction.newValue}”
              · {correction.userName} · {dateFmt(correction.createdAt, locale)}</li>
          {/each}
        </ul>
        {/if}
      </div>
    {/if}
  </section>
</div>

{#if editing}
  <Modal title={`${t.correct}: ${fieldLabel(editing.key)}`} onclose={() => { editing = null; }}>
    <label class="field-label" for="edit-value">{fieldLabel(editing.key)}</label>
    <input id="edit-value" class="text-input" bind:value={editValue} />
    <p class="muted">{originLabel(editing.origin)} · {t.confidence} {Math.round(editing.confidence * 100)}%</p>
    <div class="row-actions">
      <button type="button" class="btn" disabled={busy || !editValue.trim()} onclick={saveEdit}>{t.save}</button>
      <button type="button" class="btn ghost" onclick={() => { editing = null; }}>{t.cancel}</button>
    </div>
  </Modal>
{/if}

{#if confirmDelete}
  <Modal title={t.deleteDoc} onclose={() => { confirmDelete = false; }}>
    <p>{doc.filename}</p>
    <div class="row-actions">
      <button type="button" class="btn danger" disabled={busy}
        onclick={() => run(async () => {
          await api(`/api/documents/${doc.id}`, { method: "DELETE" });
          confirmDelete = false;
        })}>{t.deleteDoc}</button>
      <button type="button" class="btn ghost" onclick={() => { confirmDelete = false; }}>{t.cancel}</button>
    </div>
  </Modal>
{/if}
