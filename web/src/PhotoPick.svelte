<script lang="ts">
  import { photoToDataUrl } from "./api";
  let { value = $bindable(""), label, addLabel, removeLabel, fallback }: {
    value?: string; label: string; addLabel: string; removeLabel: string; fallback: string;
  } = $props();
  let input: HTMLInputElement;
  async function onFile(event: Event): Promise<void> {
    const file = (event.currentTarget as HTMLInputElement).files?.[0];
    if (file) value = await photoToDataUrl(file);
  }
</script>

<div class="photo-pick">
  <span class="field-label">{label}</span>
  <div class="photo-row">
    {#if value}
      <img class="photo-thumb" src={value} alt={label} />
    {:else}
      <span class="photo-empty" aria-hidden="true">{fallback.slice(0, 2).toUpperCase()}</span>
    {/if}
    <button type="button" class="btn ghost" onclick={() => input.click()}>{addLabel}</button>
    {#if value}
      <button type="button" class="btn ghost danger" onclick={() => { value = ""; }}>{removeLabel}</button>
    {/if}
  </div>
  <input bind:this={input} class="visually-hidden" type="file" accept="image/png,image/jpeg,image/webp" onchange={onFile} />
</div>
