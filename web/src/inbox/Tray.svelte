<script lang="ts">
  import Plus from "@lucide/svelte/icons/plus";
  import Search from "@lucide/svelte/icons/search";
  import { dateFmt, money } from "../api";
  import StateTag from "../ui/StateTag.svelte";
  import FilterMenu from "./FilterMenu.svelte";
  import { app, canEdit, dict, loadDetail, loadDocuments } from "../state.svelte";
  let { onupload }: { onupload: () => void } = $props();
  const t = $derived(dict());
  const typeLabel = (type: string): string => (t as Record<string, string>)[type] ?? type;
  let timer: ReturnType<typeof setTimeout> | undefined;
  function onSearch(): void { clearTimeout(timer); timer = setTimeout(() => { void loadDocuments(); }, 220); }
  const filtered = $derived(Boolean(app.filters.q || app.filters.types.length || app.filters.states.length || app.filters.clientId));
</script>

<section class="tray" aria-label={t.trayTitle}>
  <div class="tray-head">
    <label class="search">
      <Search class="icon sm" />
      <span class="visually-hidden">{t.searchPh}</span>
      <input type="search" placeholder={t.searchPh} bind:value={app.filters.q} oninput={onSearch} />
    </label>
    <div class="tray-tools">
      <FilterMenu />
      {#if canEdit()}<button type="button" class="btn" onclick={onupload}><Plus class="icon sm" />{t.sendDoc}</button>{/if}
    </div>
  </div>
  <div class="rows">
    {#each app.documents as doc (doc.id)}
      <button type="button" class={`row st-${doc.archivedAt ? "archived" : doc.status}`} class:selected={doc.id === app.selectedId}
        onclick={() => loadDetail(doc.id)} aria-current={doc.id === app.selectedId}>
        <span class="row-top">
          <b class="row-title">{doc.emitente ?? doc.filename}</b>
          {#if doc.total}<span class="num">{money(doc.total, app.locale)}</span>{/if}
        </span>
        <span class="row-sub">{typeLabel(doc.docType)} · {doc.filename}{doc.clientName ? ` · ${doc.clientName}` : ""}</span>
        <span class="row-foot"><StateTag status={doc.status} archived={Boolean(doc.archivedAt)} />
          <span class="muted">{dateFmt(doc.createdAt, app.locale)}</span></span>
      </button>
    {/each}
    {#if app.documents.length === 0}
      <div class="empty">
        {#if filtered}
          <p>{t.emptyFiltered}</p>
        {:else}
          <h3>{t.emptyInboxTitle}</h3>
          <p class="muted">{t.emptyInboxBody}</p>
          {#if canEdit()}<button type="button" class="btn" onclick={onupload}><Plus class="icon sm" />{t.sendDoc}</button>{/if}
        {/if}
      </div>
    {/if}
  </div>
</section>
