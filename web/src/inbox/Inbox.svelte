<script lang="ts">
  import FileSearch from "@lucide/svelte/icons/file-search";
  import { app, dict } from "../state.svelte";
  import Reader from "./Reader.svelte";
  import Tray from "./Tray.svelte";
  import UploadModal from "./UploadModal.svelte";
  const t = $derived(dict());
  let upload = $state(false);
  let mobileReader = $state(false);
  $effect(() => { if (app.selectedId) mobileReader = true; });
  function back(): void { mobileReader = false; app.selectedId = ""; app.detail = null; }
</script>

{#if app.me && !app.me.visionConfigured}
  <div class="banner" role="status">
    <span>{t.visionOffBanner}</span>
    <button type="button" class="link-btn" onclick={() => { app.view = "account"; }}>{t.visionOffAction}</button>
  </div>
{/if}
<div class="inbox" class:reading={mobileReader && app.detail}>
  <Tray onupload={() => { upload = true; }} />
  <div class="reader-wrap">
    {#if app.detail}
      <Reader onback={back} />
    {:else}
      <div class="reader-empty"><FileSearch class="icon big" /><p class="muted">{t.pickDoc}</p></div>
    {/if}
  </div>
</div>
{#if upload}<UploadModal onclose={() => { upload = false; }} />{/if}
