<script lang="ts">
  import { untrack } from "svelte";
  import { api, validTaxId, type DocField } from "../api";
  import DatePick from "../ui/DatePick.svelte";
  import Modal from "../ui/Modal.svelte";
  import { notify } from "../ui/toast.svelte";
  import { app, dict, fail } from "../state.svelte";
  let { docId, field: fieldProp, ondone, onclose }: {
    docId: string; field: DocField; ondone: () => Promise<void>; onclose: () => void;
  } = $props();
  // O modal nasce por campo: o valor inicial é fixo para a vida dele.
  const field = untrack(() => fieldProp);
  const t = $derived(dict());
  let value = $state(field.value);
  let busy = $state(false);
  let shake = $state(false);
  const label = $derived((t as Record<string, string>)[`f_${field.key}`] ?? field.key);
  const isDate = field.key.startsWith("data_");
  const isTax = field.key.startsWith("documento_");
  const taxBad = $derived(isTax && value.trim() !== "" && !validTaxId(value));
  const same = $derived(value.trim() === field.value);
  async function submit(event: Event): Promise<void> {
    event.preventDefault();
    if (!value.trim() || shake) return;
    if (taxBad) { shake = true; return; }
    busy = true;
    try {
      await api(`/api/documents/${docId}/fields/${field.key}`, { method: "PATCH", body: JSON.stringify({ value: value.trim() }) });
      await ondone();
      notify(t.correctionSaved);
      onclose();
    } catch (err) { shake = true; fail(err); } finally { busy = false; }
  }
</script>

<Modal title={`${t.correctTitle}: ${label}`} closeLabel={t.close} {onclose}>
  <form class="dialog-body" onsubmit={submit}>
    {#if isDate}
      <DatePick label={label} bind:value locale={app.locale} />
    {:else}
      <div class="field">
        <label class="field-label" for="corr-value">{label}</label>
        <input id="corr-value" class="text-input mono" class:shake={shake} onanimationend={() => (shake = false)} data-autofocus bind:value aria-invalid={taxBad}
          inputmode={field.key.startsWith("valor") ? "decimal" : "text"} autocomplete="off" />
        {#if taxBad}<span class="field-error">{t.taxIdInvalid}</span>{/if}
      </div>
    {/if}
    <p class="field-hint">{t.before}: <span class="mono">{field.value}</span></p>
    <div class="actions" style="margin-top:0">
      <button type="submit" class="btn" disabled={busy || !value.trim() || same}>{t.saveCorrection}</button>
      <button type="button" class="btn quiet" onclick={onclose}>{t.cancel}</button>
    </div>
  </form>
</Modal>
