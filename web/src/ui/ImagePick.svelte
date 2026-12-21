<script lang="ts">
  import { photoToDataUrl } from "../api";
  let { value = $bindable(""), label, addLabel, replaceLabel, removeLabel, fallback, tooBig, onerror }: {
    value?: string; label: string; addLabel: string; replaceLabel: string; removeLabel: string;
    fallback: string; tooBig: string; onerror: (message: string) => void;
  } = $props();
  let input: HTMLInputElement;
  async function onFile(event: Event): Promise<void> {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    (event.currentTarget as HTMLInputElement).value = "";
    if (!file) return;
    if (file.size > 1_800_000) { onerror(tooBig); return; }
    value = await photoToDataUrl(file);
  }
</script>

<div class="field">
  <span class="field-label">{label}</span>
  <div class="image-pick">
    {#if value}<img src={value} alt={label} />{:else}<span class="image-empty" aria-hidden="true">{fallback.slice(0, 2).toUpperCase()}</span>{/if}
    <button type="button" class="btn quiet sm" onclick={() => input.click()}>{value ? replaceLabel : addLabel}</button>
    {#if value}<button type="button" class="btn quiet sm" onclick={() => { value = ""; }}>{removeLabel}</button>{/if}
  </div>
  <input bind:this={input} class="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp"
    tabindex="-1" aria-hidden="true" onchange={onFile} />
</div>
