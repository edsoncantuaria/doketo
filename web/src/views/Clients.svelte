<script lang="ts">
  import Plus from "@lucide/svelte/icons/plus";
  import Pencil from "@lucide/svelte/icons/pencil";
  import Trash2 from "@lucide/svelte/icons/trash-2";
  import FileText from "@lucide/svelte/icons/file-text";
  import { api, validTaxId, type ClientItem } from "../api";
  import { fmt } from "../i18n";
  import Confirm from "../ui/Confirm.svelte";
  import ImagePick from "../ui/ImagePick.svelte";
  import Menu from "../ui/Menu.svelte";
  import Modal from "../ui/Modal.svelte";
  import { notify } from "../ui/toast.svelte";
  import { app, canAdmin, canEdit, dict, fail, loadDocuments, refresh } from "../state.svelte";
  const t = $derived(dict());
  let editing = $state<ClientItem | null>(null);
  let open = $state(false);
  let name = $state(""); let taxId = $state(""); let email = $state(""); let photo = $state("");
  let removing = $state<ClientItem | null>(null);
  let busy = $state(false);
  const taxBad = $derived(taxId.trim() !== "" && !validTaxId(taxId));
  const mailBad = $derived(email.trim() !== "" && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email));
  function openForm(client: ClientItem | null): void {
    editing = client; name = client?.name ?? ""; taxId = client?.taxId ?? ""; email = client?.email ?? ""; photo = client?.photo ?? "";
    open = true;
  }
  async function submit(event: Event): Promise<void> {
    event.preventDefault();
    busy = true;
    try {
      const body = JSON.stringify({ name, taxId, email, photo });
      if (editing) await api(`/api/clients/${editing.id}`, { method: "PATCH", body });
      else await api("/api/clients", { method: "POST", body });
      await refresh();
      open = false;
      notify(t.clientSaved);
    } catch (err) { fail(err); } finally { busy = false; }
  }
  async function remove(): Promise<void> {
    if (!removing) return;
    busy = true;
    try {
      await api(`/api/clients/${removing.id}`, { method: "DELETE" });
      removing = null;
      await refresh();
      notify(t.clientDeleted);
    } catch (err) { fail(err); } finally { busy = false; }
  }
  function viewDocs(client: ClientItem): void {
    app.filters.clientId = client.id; app.filters.types = []; app.filters.states = []; app.filters.q = "";
    app.view = "inbox"; void loadDocuments();
  }
</script>

<div class="page">
  <header class="page-head">
    <h1>{t.clientsTitle}</h1>
    {#if canEdit()}<button type="button" class="btn" onclick={() => openForm(null)}><Plus class="icon sm" />{t.newClient}</button>{/if}
  </header>
  {#if app.clients.length === 0}
    <div class="empty panel"><h3>{t.emptyClientsTitle}</h3><p class="muted">{t.emptyClientsBody}</p>
      {#if canEdit()}<button type="button" class="btn" onclick={() => openForm(null)}><Plus class="icon sm" />{t.newClient}</button>{/if}</div>
  {:else}
    <div class="panel list">
      {#each app.clients as client (client.id)}
        <div class="list-row">
          {#if client.photo}<img class="avatar" src={client.photo} alt="" />{:else}<span class="avatar ph" aria-hidden="true">{client.name.slice(0, 2).toUpperCase()}</span>{/if}
          <div class="grow"><b>{client.name}</b><div class="muted"><span class="mono">{client.taxId || "—"}</span> · {fmt(t.clientDocs, { n: client.documents })}</div></div>
          <button type="button" class="btn quiet sm" onclick={() => viewDocs(client)}><FileText class="icon sm" />{t.viewDocs}</button>
          {#if canEdit()}
            <Menu label={t.moreActions} items={[
              { label: t.editClient, icon: Pencil, run: () => openForm(client) },
              ...(canAdmin() ? [{ label: t.deleteClient, icon: Trash2, danger: true, separatorBefore: true, run: () => { removing = client; } }] : []),
            ]} />
          {/if}
        </div>
      {/each}
    </div>
  {/if}
</div>

{#if open}
  <Modal title={editing ? t.editClient : t.newClient} closeLabel={t.close} onclose={() => { open = false; }}>
    <form class="dialog-body" onsubmit={submit}>
      <div class="field"><label class="field-label" for="c-name">{t.clientName}</label>
        <input id="c-name" class="text-input" data-autofocus bind:value={name} required minlength="2" autocomplete="off" /></div>
      <div class="form-grid">
        <div class="field"><label class="field-label" for="c-tax">{t.taxId}</label>
          <input id="c-tax" class="text-input mono" bind:value={taxId} aria-invalid={taxBad} inputmode="numeric" autocomplete="off" />
          {#if taxBad}<span class="field-error">{t.taxIdInvalid}</span>{/if}</div>
        <div class="field"><label class="field-label" for="c-mail">{t.email}</label>
          <input id="c-mail" class="text-input" type="text" inputmode="email" bind:value={email} aria-invalid={mailBad} autocomplete="off" />
          {#if mailBad}<span class="field-error">{t.emailInvalid}</span>{/if}</div>
      </div>
      <ImagePick label={t.photo} bind:value={photo} addLabel={t.addPhoto} replaceLabel={t.replacePhoto} removeLabel={t.removePhoto}
        fallback={name || "?"} tooBig={t.photoTooBig} onerror={(m) => notify(m, true)} />
      <div class="actions" style="margin-top:0">
        <button type="submit" class="btn" disabled={busy || name.trim().length < 2 || taxBad || mailBad}>{t.saveClient}</button>
        <button type="button" class="btn quiet" onclick={() => { open = false; }}>{t.cancel}</button>
      </div>
    </form>
  </Modal>
{/if}
{#if removing}
  <Confirm danger title={t.deleteClientTitle} body={t.deleteClientBody} confirmLabel={t.deleteClient} cancelLabel={t.cancel}
    closeLabel={t.close} {busy} onconfirm={remove} oncancel={() => { removing = null; }} />
{/if}
