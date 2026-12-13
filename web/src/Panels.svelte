<script lang="ts">
  import type { Dict, Locale } from "./i18n";
  import { api, dateFmt, money, type ClientItem, type Me } from "./api";
  import Modal from "./Modal.svelte";
  import PhotoPick from "./PhotoPick.svelte";
  import Select from "./Select.svelte";
  import LangSwitch from "./LangSwitch.svelte";

  let { t, locale, view, me, clients, onChanged, notify }: {
    t: Dict; locale: Locale; view: string; me: Me; clients: ClientItem[];
    onChanged: () => Promise<void>;
    notify: (message: string, error?: boolean) => void;
  } = $props();

  let clientModal = $state(false);
  let editingClient = $state<ClientItem | null>(null);
  let clientName = $state("");
  let clientTaxId = $state("");
  let clientEmail = $state("");
  let clientPhoto = $state("");
  let exportScope = $state("");
  let exportFormat = $state("csv");
  let jobs = $state<Array<Record<string, string | number>>>([]);
  let audit = $state<Array<Record<string, string>>>([]);
  let members = $state<Array<Record<string, string>>>([]);
  let subscriptions = $state<Array<Record<string, string | number>>>([]);
  let plan = $state(me.company.plan);
  let provider = $state("pix");
  let amountMode = $state("full");
  let installments = $state("1");
  let pixCode = $state("");
  let checkoutUrl = $state("");
  let companyName = $state(me.company.name);
  let companyLogo = $state(me.company.logo);
  let companyPhoto = $state(me.company.photo);
  let myName = $state(me.user.name);
  let myPhoto = $state(me.user.avatar);
  let myLocale = $state<string>(me.user.locale);
  let memberEmail = $state("");
  let memberRole = $state("editor");
  let busy = $state(false);

  $effect(() => {
    if (view === "queue") {
      api<{ jobs: Array<Record<string, string | number>> }>("/api/jobs").then((d) => { jobs = d.jobs; }).catch(() => undefined);
      api<{ audit: Array<Record<string, string>> }>("/api/audit").then((d) => { audit = d.audit; }).catch(() => undefined);
    }
    if (view === "settings") {
      api<{ members: Array<Record<string, string>> }>("/api/members").then((d) => { members = d.members; }).catch(() => undefined);
    }
    if (view === "billing") {
      api<{ subscriptions: Array<Record<string, string | number>> }>("/api/billing")
        .then((d) => { subscriptions = d.subscriptions; }).catch(() => undefined);
    }
  });

  async function run(action: () => Promise<unknown>): Promise<void> {
    busy = true;
    try {
      await action();
      await onChanged();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Algo falhou.", true);
    } finally {
      busy = false;
    }
  }
  function openClient(client: ClientItem | null): void {
    editingClient = client;
    clientName = client?.name ?? "";
    clientTaxId = client?.taxId ?? "";
    clientEmail = client?.email ?? "";
    clientPhoto = client?.photo ?? "";
    clientModal = true;
  }
  async function saveClient(): Promise<void> {
    await run(async () => {
      const body = JSON.stringify({ name: clientName, taxId: clientTaxId, email: clientEmail, photo: clientPhoto });
      if (editingClient) await api(`/api/clients/${editingClient.id}`, { method: "PATCH", body });
      else await api("/api/clients", { method: "POST", body });
      clientModal = false;
    });
  }
  async function checkout(): Promise<void> {
    const price = me.plans[plan]?.priceCents ?? 4900;
    const amountCents = amountMode === "half" ? Math.round(price / 2) : price;
    await run(async () => {
      const data = await api<{ subscription: { pixCode: string; checkoutUrl: string } }>("/api/billing/checkout", {
        method: "POST",
        body: JSON.stringify({ plan, provider, amountCents, installments: Number(installments) }),
      });
      pixCode = data.subscription.pixCode;
      checkoutUrl = data.subscription.checkoutUrl;
    });
  }
  async function saveSettings(): Promise<void> {
    await run(async () => {
      await api("/api/company", {
        method: "PATCH",
        body: JSON.stringify({ name: companyName, logo: companyLogo, photo: companyPhoto }),
      });
      await api("/api/profile", {
        method: "PATCH",
        body: JSON.stringify({ name: myName, avatar: myPhoto, locale: myLocale }),
      });
    });
  }
</script>

{#if view === "clients"}
  <section class="panel">
    <h2>{t.clients}</h2>
    <button type="button" class="btn" onclick={() => openClient(null)}>{t.newClient}</button>
    {#each clients as client (client.id)}
      <div class="client-row">
        {#if client.photo}<img class="photo-thumb" src={client.photo} alt={client.name} />
        {:else}<span class="photo-empty" aria-hidden="true">{client.name.slice(0, 2).toUpperCase()}</span>{/if}
        <div class="grow">
          <strong>{client.name}</strong>
          <div class="muted">{client.taxId || "—"} · {client.documents} {t.documentsWord}</div>
        </div>
        <button type="button" class="btn ghost" onclick={() => openClient(client)}>{t.edit}</button>
      </div>
    {/each}
    {#if clients.length === 0}
      <div class="empty">
        <p>{t.emptyClients}</p>
        <button type="button" class="btn" onclick={() => openClient(null)}>{t.newClient}</button>
      </div>
    {/if}
  </section>
{/if}

{#if view === "export"}
  <section class="panel">
    <h2>{t.exportTitle}</h2>
    <p class="muted">{t.exportBody}</p>
    <Select label={t.export} bind:value={exportScope} options={[
      { value: "", label: t.exportAll },
      { value: "done", label: t.exportDone },
      { value: "review", label: t.review },
    ]} />
    <div class="form-grid">
      <Select label={t.format} bind:value={exportFormat} options={[
        { value: "csv", label: "CSV" },
        { value: "json", label: "JSON" },
        { value: "xml", label: "XML" },
      ]} />
    </div>
    <div class="row-actions">
      <a class="btn" href={`/api/export?format=${exportFormat}${exportScope ? `&status=${exportScope}` : ""}`}
        download>{t.download}</a>
      <span class="muted">exvia-documentos.{exportFormat}</span>
    </div>
  </section>
{/if}

{#if view === "queue"}
  <section class="panel">
    <h2>{t.queueTitle}</h2>
    {#each jobs as job (String(job.id))}
      <div class="job-row">
        <div class="grow">
          <strong>{job.filename}</strong>
          <div class="muted">{job.status} · {job.attempts} {t.attempts} · {dateFmt(String(job.createdAt), locale)}</div>
          {#if job.error}<div class="muted">{job.error}</div>{/if}
        </div>
      </div>
    {/each}
    {#if jobs.length === 0}<p class="empty">{t.emptyStack}</p>{/if}
    <h2 style="margin-top:26px">{t.auditTitle}</h2>
    {#each audit as entry (entry.createdAt + entry.action)}
      <div class="job-row">
        <div class="grow"><strong>{entry.action}</strong>
          <div class="muted">{entry.detail} · {entry.userName ?? ""} · {dateFmt(entry.createdAt, locale)}</div>
        </div>
      </div>
    {/each}
  </section>
{/if}

{#if view === "billing"}
  <section class="panel">
    <h2>{t.billing}: {me.plans[me.company.plan]?.name ?? me.company.plan}</h2>
    <div class="form-grid">
      <Select label={t.billingTitle} bind:value={plan} options={
        Object.entries(me.plans).map(([key, info]) => ({
          value: key, label: `${info.name} · ${money(String(info.priceCents / 100), locale)}${t.perMonth} · ${info.docsPerMonth} ${t.docsMonth}`,
        }))} />
      <Select label={t.provider} bind:value={provider} options={[
        { value: "pix", label: "Pix" },
        { value: "mercadopago", label: "Mercado Pago" },
        { value: "stripe", label: "Stripe" },
      ]} />
      <Select label={t.payPart} bind:value={amountMode} options={[
        { value: "full", label: t.payFull },
        { value: "half", label: t.payHalf },
      ]} />
      <Select label={t.installments} bind:value={installments} options={
        Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` }))} />
    </div>
    <div class="row-actions">
      <button type="button" class="btn" disabled={busy} onclick={checkout}>{t.checkout}</button>
    </div>
    {#if pixCode}
      <p><strong>{t.pixCode}</strong></p>
      <div class="pix-code num">{pixCode}</div>
    {/if}
    {#if checkoutUrl}
      <div class="row-actions"><a class="btn" href={checkoutUrl} target="_blank" rel="noreferrer">{t.openCheckout}</a></div>
    {/if}
    {#each subscriptions as sub (String(sub.id))}
      <div class="job-row">
        <div class="grow"><strong>{sub.plan}</strong> · {sub.provider}
          <div class="muted">{sub.status} · {money(String(Number(sub.amountCents) / 100), locale)} · {sub.installments}x · {dateFmt(String(sub.createdAt), locale)}</div>
        </div>
      </div>
    {/each}
  </section>
{/if}

{#if view === "settings"}
  <section class="panel">
    <h2>{t.settingsTitle}</h2>
    <div class="form-grid">
      <div>
        <label class="field-label" for="company-name">{t.companyName}</label>
        <input id="company-name" class="text-input" bind:value={companyName} />
      </div>
      <div>
        <label class="field-label" for="my-name">{t.myName}</label>
        <input id="my-name" class="text-input" bind:value={myName} />
      </div>
      <PhotoPick label={t.logo} bind:value={companyLogo} addLabel={t.addPhoto} removeLabel={t.removePhoto} fallback={companyName} />
      <PhotoPick label={t.companyPhoto} bind:value={companyPhoto} addLabel={t.addPhoto} removeLabel={t.removePhoto} fallback={companyName} />
      <PhotoPick label={t.myPhoto} bind:value={myPhoto} addLabel={t.addPhoto} removeLabel={t.removePhoto} fallback={myName} />
      <LangSwitch label={t.language} bind:value={myLocale} wide />
    </div>
    <div class="row-actions">
      <button type="button" class="btn" disabled={busy} onclick={saveSettings}>{t.saveSettings}</button>
    </div>
    <h2 style="margin-top:26px">{t.members}</h2>
    {#each members as member (member.id)}
      <div class="member-row">
        {#if member.avatar}<img class="photo-thumb" src={member.avatar} alt={member.name} />
        {:else}<span class="photo-empty" aria-hidden="true">{member.name.slice(0, 2).toUpperCase()}</span>{/if}
        <div class="grow"><strong>{member.name}</strong><div class="muted">{member.email} · {member.role}</div></div>
      </div>
    {/each}
    <div class="form-grid" style="margin-top:14px">
      <div>
        <label class="field-label" for="member-email">{t.email}</label>
        <input id="member-email" class="text-input" type="email" bind:value={memberEmail} />
      </div>
      <Select label={t.role} bind:value={memberRole} options={[
        { value: "viewer", label: "viewer" },
        { value: "editor", label: "editor" },
        { value: "admin", label: "admin" },
      ]} />
    </div>
    <div class="row-actions">
      <button type="button" class="btn ghost" disabled={busy || !memberEmail}
        onclick={() => run(() => api("/api/members", {
          method: "POST", body: JSON.stringify({ email: memberEmail, role: memberRole }),
        }))}>{t.addMember}</button>
    </div>
  </section>
{/if}

{#if clientModal}
  <Modal title={editingClient ? editingClient.name : t.newClient} onclose={() => { clientModal = false; }}>
    <div class="form-grid">
      <div>
        <label class="field-label" for="client-name">{t.clientName}</label>
        <input id="client-name" class="text-input" bind:value={clientName} />
      </div>
      <div>
        <label class="field-label" for="client-tax">{t.taxId}</label>
        <input id="client-tax" class="text-input num" bind:value={clientTaxId} />
      </div>
      <div>
        <label class="field-label" for="client-email">{t.email}</label>
        <input id="client-email" class="text-input" type="email" bind:value={clientEmail} />
      </div>
      <PhotoPick label={t.photo} bind:value={clientPhoto} addLabel={t.addPhoto} removeLabel={t.removePhoto} fallback={clientName || "?"} />
    </div>
    <div class="row-actions">
      <button type="button" class="btn" disabled={busy || clientName.trim().length < 2} onclick={saveClient}>{t.saveClient}</button>
      <button type="button" class="btn ghost" onclick={() => { clientModal = false; }}>{t.cancel}</button>
    </div>
  </Modal>
{/if}
