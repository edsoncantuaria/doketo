<script lang="ts">
  import type { DocDetail } from "../api";
  import { highlight } from "../highlight";
  import { dict } from "../state.svelte";
  let { detail, activeKey }: { detail: DocDetail; activeKey: string } = $props();
  const t = $derived(dict());
  const doc = $derived(detail.document);
  const isImage = $derived(doc.mime.startsWith("image/"));
  const isPdf = $derived(doc.mime === "application/pdf");
  let text = $state("");
  let failed = $state(false);
  $effect(() => {
    text = ""; failed = false;
    if (isImage || isPdf) return;
    fetch(`/api/documents/${doc.id}/file`).then((res) => res.text()).then((body) => { text = body.slice(0, 30000); }).catch(() => { failed = true; });
  });
  const segments = $derived(highlight(text, detail.fields));
</script>

<div class="docview" aria-label={t.original}>
  <div class="docview-bar"><span class="mono">{doc.filename}</span><span class="muted">{Math.max(1, Math.round(doc.sizeBytes / 1024))} KB</span></div>
  <div class="docview-body">
    <span class="scan" aria-hidden="true"></span>
    {#if isImage}
      <img src={`/api/documents/${doc.id}/file`} alt={doc.filename} />
    {:else if isPdf}
      <iframe src={`/api/documents/${doc.id}/file`} title={doc.filename}></iframe>
    {:else if failed}
      <p class="muted">{t.textUnavailable}</p>
    {:else}
      <pre class="mono">{#each segments as seg, i (i)}{#if seg.key}<mark class:on={seg.key === activeKey} data-for={seg.key}>{seg.text}</mark>{:else}{seg.text}{/if}{/each}</pre>
    {/if}
  </div>
</div>
