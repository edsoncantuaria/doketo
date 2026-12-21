<script lang="ts">
  import ArrowLeft from "@lucide/svelte/icons/arrow-left";
  import Archive from "@lucide/svelte/icons/archive";
  import Download from "@lucide/svelte/icons/download";
  import PanelRightClose from "@lucide/svelte/icons/panel-right-close";
  import PanelRightOpen from "@lucide/svelte/icons/panel-right-open";
  import RotateCcw from "@lucide/svelte/icons/rotate-ccw";
  import Trash2 from "@lucide/svelte/icons/trash-2";
  import Undo2 from "@lucide/svelte/icons/undo-2";
  import { api, dateFmt, type DocField } from "../api";
  import { fmt } from "../i18n";
  import Confirm from "../ui/Confirm.svelte";
  import Menu from "../ui/Menu.svelte";
  import StateTag from "../ui/StateTag.svelte";
  import Tip from "../ui/Tip.svelte";
  import { notify } from "../ui/toast.svelte";
  import { app, canAdmin, canEdit, dict, fail, refresh, toggleFields } from "../state.svelte";
  import CorrectModal from "./CorrectModal.svelte";
  import DocView from "./DocView.svelte";
  import FieldRow from "./FieldRow.svelte";
  let { onback }: { onback: () => void } = $props();
  const t = $derived(dict());
  const detail = $derived(app.detail);
  let editing = $state<DocField | null>(null);
  let removing = $state(false);
  let busy = $state(false);
  let activeKey = $state("");
  let history = $state(false);
  const doc = $derived(detail?.document);
  const fields = $derived(detail?.fields ?? []);
  const pending = $derived(fields.filter((f) => f.status === "review"));
  const archived = $derived(Boolean(doc?.archivedAt));
  const typeLabel = $derived(doc ? ((t as Record<string, string>)[doc.docType] ?? doc.docType) : "");

  function saveFile(url: string, name: string): void {
    const link = document.createElement("a");
    link.href = url; link.download = name;
    document.body.append(link); link.click(); link.remove();
  }
  async function act(action: () => Promise<unknown>, after?: () => void): Promise<void> {
    busy = true;
    try { await action(); await refresh(); after?.(); } catch (err) { fail(err); } finally { busy = false; }
  }
  async function confirmField(key: string): Promise<void> {
    if (!doc) return;
    await act(() => api(`/api/documents/${doc.id}/fields/${key}/confirm`, { method: "POST", body: "{}" }), () => notify(t.fieldConfirmed));
  }
  async function finish(): Promise<void> {
    if (!doc) return;
    await act(() => api(`/api/documents/${doc.id}/confirm`, { method: "POST", body: "{}" }), () => notify(t.finishedReview));
  }
  async function archive(): Promise<void> {
    if (!doc) return;
    const id = doc.id;
    await act(() => api(`/api/documents/${id}/archive`, { method: "POST", body: "{}" }), () => {
      notify(t.archivedToast, false, { label: t.undo, run: () => { void act(() => api(`/api/documents/${id}/restore`, { method: "POST", body: "{}" })); } });
    });
    onback();
  }
  async function restore(): Promise<void> {
    if (!doc) return;
    await act(() => api(`/api/documents/${doc.id}/restore`, { method: "POST", body: "{}" }), () => notify(t.restoredToast));
  }
  async function reprocess(): Promise<void> {
    if (!doc) return;
    await act(() => api(`/api/documents/${doc.id}/reprocess`, { method: "POST", body: "{}" }), () => notify(t.reprocessed));
  }
  async function remove(): Promise<void> {
    if (!doc) return;
    await act(() => api(`/api/documents/${doc.id}`, { method: "DELETE" }), () => { removing = false; notify(t.deletedToast); });
    onback();
  }
  function jumpToReview(): void {
    const first = pending[0];
    if (!first) return;
    activeKey = first.key;
    document.querySelector(`[data-key="${first.key}"]`)?.scrollIntoView({ block: "center", behavior: "smooth" });
  }
  const menuItems = $derived(doc ? [
    { label: t.downloadOriginal, icon: Download, run: () => { saveFile(`/api/documents/${doc.id}/file`, doc.filename); } },
    ...(canEdit() ? [{ label: t.reprocess, icon: RotateCcw, run: () => { void reprocess(); } }] : []),
    ...(canEdit() ? [archived ? { label: t.restore, icon: Undo2, run: () => { void restore(); } } : { label: t.archive, icon: Archive, run: () => { void archive(); } }] : []),
    ...(canAdmin() ? [{ label: t.deleteForever, icon: Trash2, danger: true, separatorBefore: true, run: () => { removing = true; } }] : []),
  ] : []);
</script>

{#if detail && doc}
  {#key doc.id}
  <section class="reader" class:fields-collapsed={app.fieldsCollapsed} aria-label={doc.filename}>
    <header class="reader-head">
      <button type="button" class="icon-btn back-btn" aria-label={t.backToTray} onclick={onback}><ArrowLeft class="icon" /></button>
      <div class="reader-title">
        <h1>{fields.find((f) => f.key === "emitente")?.value ?? doc.filename}</h1>
        <p class="muted">{typeLabel} · {doc.filename} · {dateFmt(doc.createdAt, app.locale)}</p>
      </div>
      {#if detail.client}
        <span class="client-chip">
          {#if detail.client.photo}<img src={detail.client.photo} alt="" />{:else}<i aria-hidden="true">{detail.client.name.slice(0, 2).toUpperCase()}</i>{/if}
          {detail.client.name}
        </span>
      {/if}
      <StateTag status={doc.status} {archived} />
      {#if canEdit() && !archived && doc.status !== "waiting_extractor" && doc.status !== "queued" && doc.status !== "processing"}
        {#if pending.length > 0}
          <button type="button" class="btn" onclick={jumpToReview}>{pending.length === 1 ? t.reviewOne : fmt(t.reviewN, { n: pending.length })}</button>
        {:else if doc.status !== "done"}
          <button type="button" class="btn" disabled={busy} onclick={finish}>{t.finishReview}</button>
        {/if}
      {/if}
      <Menu items={menuItems} label={t.moreActions} />
      <Tip text={app.fieldsCollapsed ? t.fieldsExpand : t.fieldsCollapse}>
        <button type="button" class="icon-btn fields-toggle" aria-label={app.fieldsCollapsed ? t.fieldsExpand : t.fieldsCollapse}
          aria-pressed={app.fieldsCollapsed} onclick={toggleFields}>
          {#if app.fieldsCollapsed}<PanelRightOpen class="icon" />{:else}<PanelRightClose class="icon" />{/if}
        </button>
      </Tip>
    </header>
    <div class="reader-body">
      <DocView {detail} {activeKey} />
      {#if !app.fieldsCollapsed}
        <aside class="fields" aria-label={t.fieldsTitle}>
          <div class="fields-head">
            <h2>{t.fieldsTitle}</h2>
            <span class="muted" style="font-size:12px">{t.confidenceHelp}</span>
          </div>
          {#if doc.error}<div class="notice" role="alert">{doc.status === "waiting_extractor" ? t.waitingNote : doc.error}</div>{/if}
          {#if doc.summary && !doc.error}<p class="muted fsummary">{doc.summary}</p>{/if}
          {#each fields as field, i (field.key)}
            <FieldRow {field} index={i} active={activeKey === field.key} onfocus={() => { activeKey = field.key; }}
              onconfirm={() => confirmField(field.key)} oncorrect={() => { editing = field; }} />
          {/each}
          {#if detail.corrections.length > 0}
            <button type="button" class="link-btn" aria-expanded={history} onclick={() => { history = !history; }}>{t.history} ({detail.corrections.length})</button>
            {#if history}
              <ul class="history">
                {#each detail.corrections as c (c.createdAt + c.key)}
                  <li><b>{(t as Record<string, string>)[`f_${c.key}`] ?? c.key}</b>
                    <span class="mono">{c.oldValue || "—"}</span> → <span class="mono">{c.newValue}</span>
                    <span class="muted">{c.userName} · {dateFmt(c.createdAt, app.locale)}</span></li>
                {/each}
              </ul>
            {/if}
          {/if}
        </aside>
      {/if}
    </div>
  </section>
  {/key}
  {#if editing}
    <CorrectModal docId={doc.id} field={editing} ondone={refresh} onclose={() => { editing = null; }} />
  {/if}
  {#if removing}
    <Confirm danger title={t.deleteTitle} body={t.deleteBody} confirmLabel={t.deleteForever} cancelLabel={t.cancel}
      closeLabel={t.close} {busy} onconfirm={remove} oncancel={() => { removing = false; }} />
  {/if}
{/if}
