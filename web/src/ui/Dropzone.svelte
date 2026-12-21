<script lang="ts">
  import Upload from "@lucide/svelte/icons/upload";
  let { title, hint, orLabel, buttonLabel, accept, onfiles, busy = false }: {
    title: string; hint: string; orLabel: string; buttonLabel: string; accept: string;
    onfiles: (files: File[]) => void; busy?: boolean;
  } = $props();
  let over = $state(false);
  let input: HTMLInputElement;
</script>

<div class="drop" class:over role="group" aria-label={title}
  ondragover={(e) => { e.preventDefault(); over = true; }} ondragleave={() => { over = false; }}
  ondrop={(e) => { e.preventDefault(); over = false; onfiles(Array.from(e.dataTransfer?.files ?? [])); }}>
  <Upload class="icon" />
  <strong>{title}</strong>
  <span class="muted">{orLabel}</span>
  <button type="button" class="btn sm" disabled={busy} onclick={() => input.click()}>{buttonLabel}</button>
  <span class="field-hint">{hint}</span>
  <input bind:this={input} class="visually-hidden" type="file" multiple {accept} tabindex="-1" aria-hidden="true"
    onchange={(e) => { onfiles(Array.from(e.currentTarget.files ?? [])); e.currentTarget.value = ""; }} />
</div>
