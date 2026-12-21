<script lang="ts">
  import Download from "@lucide/svelte/icons/download";
  import { fmt } from "../i18n";
  import Combobox from "../ui/Combobox.svelte";
  import Segmented from "../ui/Segmented.svelte";
  import { notify } from "../ui/toast.svelte";
  import { app, dict } from "../state.svelte";
  const t = $derived(dict());
  let scope = $state(""); let clientId = $state(""); let type = $state(""); let format = $state("csv");
  const matching = $derived(app.documents.filter((d) =>
    (!scope || d.status === scope) && (!clientId || d.clientId === clientId) && (!type || d.docType === type)));
  const inReview = $derived(matching.filter((d) => d.status === "review").length);
  const url = $derived(`/api/export?format=${format}${scope ? `&status=${scope}` : ""}${clientId ? `&clientId=${clientId}` : ""}${type ? `&type=${type}` : ""}`);
</script>

<div class="page narrow">
  <header class="page-head"><h1>{t.exportTitle}</h1></header>
  <p class="muted">{t.exportBody}</p>
  <div class="panel stack">
    <div class="form-grid">
      <Combobox label={t.exportScope} bind:value={scope} options={[
        { value: "", label: t.scopeAll }, { value: "done", label: t.scopeDone }, { value: "review", label: t.scopeReview },
      ]} />
      <Combobox label={t.filterClient} bind:value={clientId} options={[
        { value: "", label: t.allClients }, ...app.clients.map((c) => ({ value: c.id, label: c.name })),
      ]} />
      <Combobox label={t.filterType} bind:value={type} options={[
        { value: "", label: t.allTypes }, { value: "nfe", label: t.nfe }, { value: "nfse", label: t.nfse },
        { value: "boleto", label: t.boleto }, { value: "recibo", label: t.recibo }, { value: "fatura", label: t.fatura },
      ]} />
    </div>
    <div class="field"><span class="field-label">{t.format}</span>
      <Segmented label={t.format} bind:value={format} options={[{ value: "csv", label: "CSV" }, { value: "json", label: "JSON" }, { value: "xml", label: "XML" }]} /></div>
    <p class="muted">{matching.length === 0 ? t.exportEmpty : fmt(matching.length === 1 ? t.exportCountOne : t.exportCount, { n: matching.length })}
      {#if inReview > 0}<b class="warn-text"> {fmt(inReview === 1 ? t.exportWarnReviewOne : t.exportWarnReview, { n: inReview })}</b>{/if}</p>
    <div class="actions" style="margin-top:0">
      <a class="btn" href={url} download aria-disabled={matching.length === 0} onclick={() => notify(t.exportedToast)}><Download class="icon sm" />{t.download}</a>
      <span class="muted mono">doketo-documentos.{format}</span>
    </div>
  </div>
</div>
