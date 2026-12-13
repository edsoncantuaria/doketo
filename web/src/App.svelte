<script lang="ts">
  import Icon from "./Icon.svelte";
  import { onMount } from "svelte";
  import { dictionaries, type Locale } from "./i18n";
  import {
    ApiError, api, dateFmt, fileToBase64, money,
    type ClientItem, type DocDetail, type DocItem, type Me,
  } from "./api";
  import Landing from "./Landing.svelte";
  import Modal from "./Modal.svelte";
  import Panels from "./Panels.svelte";
  import Review from "./Review.svelte";
  import Select from "./Select.svelte";

  let locale = $state<Locale>("pt-BR");
  const t = $derived(dictionaries[locale]);
  let screen = $state<"landing" | "auth" | "app">("landing");
  let authMode = $state<"register" | "login" | "forgot" | "reset">("register");
  let me = $state<Me | null>(null);
  let documents = $state<DocItem[]>([]);
  let clients = $state<ClientItem[]>([]);
  let selectedId = $state("");
  let detail = $state<DocDetail | null>(null);
  let view = $state("stack");
  let statusFilter = $state("");
  let typeFilter = $state("");
  let query = $state("");
  let uploadClientId = $state("");
  let uploadModal = $state(false);
  let toast = $state("");
  let toastError = $state(false);
  let busy = $state(false);
  let fileInput: HTMLInputElement;

  let authName = $state("");
  let authEmail = $state("");
  let authPassword = $state("");
  let authOffice = $state("");
  let resetToken = $state("");

  function notify(message: string, error = false): void {
    toast = message;
    toastError = error;
    setTimeout(() => { toast = ""; }, 5200);
  }
  function setLocale(next: Locale): void {
    locale = next;
    document.documentElement.lang = next;
  }
  async function loadAll(): Promise<void> {
    me = await api<Me>("/api/me");
    setLocale((me.user.locale as Locale) || "pt-BR");
    await loadDocuments();
    const data = await api<{ clients: ClientItem[] }>("/api/clients");
    clients = data.clients;
    if (selectedId) await loadDetail(selectedId);
  }
  async function loadDocuments(): Promise<void> {
    const params = new URLSearchParams();
    if (statusFilter) params.set("status", statusFilter);
    if (typeFilter) params.set("type", typeFilter);
    if (query.trim()) params.set("q", query.trim());
    const data = await api<{ documents: DocItem[] }>(`/api/documents?${params.toString()}`);
    documents = data.documents;
  }
  async function loadDetail(id: string): Promise<void> {
    selectedId = id;
    try {
      detail = await api<DocDetail>(`/api/documents/${id}`);
    } catch {
      detail = null;
      selectedId = "";
    }
  }
  async function refresh(): Promise<void> {
    await loadAll();
    if (selectedId && !documents.some((d) => d.id === selectedId)) {
      detail = null;
      selectedId = "";
    }
  }
  async function pollProcessing(): Promise<void> {
    if (screen !== "app") return;
    if (documents.some((d) => d.status === "queued" || d.status === "processing")) {
      await loadDocuments().catch(() => undefined);
      if (selectedId) await loadDetail(selectedId);
    }
  }
  onMount(() => {
    const params = new URLSearchParams(location.search);
    const reset = params.get("reset");
    const verify = params.get("verify");
    if (reset) {
      resetToken = reset;
      authMode = "reset";
      screen = "auth";
    }
    if (verify) {
      api("/api/auth/verify", { method: "POST", body: JSON.stringify({ token: verify }) })
        .then(() => notify("E-mail confirmado."))
        .catch((err: unknown) => notify(err instanceof Error ? err.message : "Link inválido.", true));
    }
    api<Me>("/api/me")
      .then(async () => {
        screen = "app";
        await loadAll();
      })
      .catch(() => undefined);
    const timer = setInterval(() => { void pollProcessing(); }, 2500);
    return () => clearInterval(timer);
  });

  async function submitAuth(event: Event): Promise<void> {
    event.preventDefault();
    busy = true;
    try {
      if (authMode === "register") {
        await api("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            name: authName, email: authEmail, password: authPassword,
            companyName: authOffice, locale,
          }),
        });
      } else if (authMode === "login") {
        await api("/api/auth/login", {
          method: "POST", body: JSON.stringify({ email: authEmail, password: authPassword }),
        });
      } else if (authMode === "forgot") {
        await api("/api/auth/forgot", { method: "POST", body: JSON.stringify({ email: authEmail }) });
        notify(t.sendReset);
        authMode = "login";
        return;
      } else {
        await api("/api/auth/reset", {
          method: "POST", body: JSON.stringify({ token: resetToken, password: authPassword }),
        });
        authMode = "login";
        return;
      }
      screen = "app";
      await loadAll();
    } catch (err) {
      notify(err instanceof Error ? err.message : "Algo falhou.", true);
    } finally {
      busy = false;
    }
  }
  async function logout(): Promise<void> {
    await api("/api/auth/logout", { method: "POST", body: "{}" }).catch(() => undefined);
    me = null;
    documents = [];
    detail = null;
    screen = "landing";
  }
  function mimeFor(file: File): string {
    if (file.type) return file.type;
    const name = file.name.toLowerCase();
    if (name.endsWith(".xml")) return "application/xml";
    if (name.endsWith(".pdf")) return "application/pdf";
    if (name.endsWith(".png")) return "image/png";
    if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
    if (name.endsWith(".webp")) return "image/webp";
    return "text/plain";
  }
  async function onFiles(event: Event): Promise<void> {
    const files = Array.from((event.currentTarget as HTMLInputElement).files ?? []);
    busy = true;
    try {
      for (const file of files) {
        try {
          const data = await api<{ id: string }>("/api/documents", {
            method: "POST",
            body: JSON.stringify({
              filename: file.name, mime: mimeFor(file),
              base64: await fileToBase64(file),
              clientId: uploadClientId || null,
            }),
          });
          selectedId = data.id;
        } catch (err) {
          if (err instanceof ApiError && err.existingId) {
            selectedId = err.existingId;
            notify(err.message, true);
          } else {
            notify(err instanceof Error ? err.message : "Algo falhou.", true);
          }
        }
      }
      await loadAll();
      if (selectedId) await loadDetail(selectedId);
    } finally {
      busy = false;
      if (fileInput) fileInput.value = "";
    }
  }
  function statusLabel(status: string): string {
    const map: Record<string, string> = {
      review: t.review, done: t.done, waiting_extractor: t.waiting,
      queued: t.queued, processing: t.processing, error: t.error,
    };
    return map[status] ?? status;
  }
  const filters = $derived([
    { value: "", label: t.all },
    { value: "review", label: `${t.review}${me ? ` (${me.counts.review})` : ""}` },
    { value: "done", label: t.done },
    { value: "waiting_extractor", label: `${t.waiting}${me ? ` (${me.counts.waiting})` : ""}` },
    { value: "queued", label: t.queued },
    { value: "error", label: t.error },
  ]);
  const nav = $derived([
    { key: "stack", label: t.stack },
    { key: "clients", label: t.clients },
    { key: "export", label: t.export },
    { key: "queue", label: t.queue },
    { key: "billing", label: t.billing },
    { key: "settings", label: t.settings },
  ]);
</script>

{#if screen === "landing"}
  <Landing {t} {locale} onLocale={setLocale}
    onAuth={(mode) => { authMode = mode; screen = "auth"; }} />
{:else if screen === "auth"}
  <div class="auth-wrap">
    <div class="auth-card">
      <div class="brand"><span class="brand-mark" aria-hidden="true">Ex</span>Exvia</div>
      <h1>{authMode === "register" ? t.register : authMode === "login" ? t.login : authMode === "forgot" ? t.forgot : t.resetTitle}</h1>
      <p class="muted">{t.tagline}</p>
      <form onsubmit={submitAuth}>
        {#if authMode === "register"}
          <div>
            <label class="field-label" for="auth-name">{t.name}</label>
            <input id="auth-name" class="text-input" bind:value={authName} required autocomplete="name" />
          </div>
          <div>
            <label class="field-label" for="auth-office">{t.office}</label>
            <input id="auth-office" class="text-input" bind:value={authOffice} required autocomplete="organization" />
          </div>
        {/if}
        {#if authMode !== "reset"}
          <div>
            <label class="field-label" for="auth-email">{t.email}</label>
            <input id="auth-email" class="text-input" type="email" bind:value={authEmail} required autocomplete="email" />
          </div>
        {/if}
        {#if authMode !== "forgot"}
          <div>
            <label class="field-label" for="auth-password">{t.password}</label>
            <input id="auth-password" class="text-input" type="password" bind:value={authPassword} required
              minlength="8" autocomplete={authMode === "login" ? "current-password" : "new-password"} />
          </div>
        {/if}
        <button type="submit" class="btn" disabled={busy}>
          {authMode === "register" ? t.register : authMode === "login" ? t.login : authMode === "forgot" ? t.sendReset : t.resetTitle}
        </button>
      </form>
      <div class="row-actions">
        {#if authMode === "register"}
          <button type="button" class="link-btn" onclick={() => { authMode = "login"; }}>{t.heroLogin}</button>
        {:else if authMode === "login"}
          <button type="button" class="link-btn" onclick={() => { authMode = "register"; }}>{t.register}</button>
          <button type="button" class="link-btn" onclick={() => { authMode = "forgot"; }}>{t.forgot}</button>
        {/if}
        <button type="button" class="link-btn" onclick={() => { screen = "landing"; }}>{t.back}</button>
      </div>
    </div>
  </div>
{:else if me}
  <div class="app-shell">
    <header class="app-top">
      <div class="brand"><span class="brand-mark" aria-hidden="true">Ex</span>Exvia</div>
      <div class="company">
        {#if me.company.logo}<img class="avatar" src={me.company.logo} alt={me.company.name} />{/if}
        <span>{me.company.name} · {me.plans[me.company.plan]?.name ?? me.company.plan}</span>
      </div>
      <div class="spacer"></div>
      {#if !me.visionConfigured}
        <button type="button" class="vision-badge" title={t.visionOff}
          onclick={() => { view = "settings"; }}>{t.visionOffBadge}</button>
      {/if}
      {#if me.user.avatar}<img class="avatar" src={me.user.avatar} alt={me.user.name} />{/if}
      <span>{me.user.name}</span>
      <button type="button" class="btn ghost" onclick={logout}>{t.logout}</button>
    </header>

    {#if view === "stack"}
      <div class="app-body">
        <aside class="stack-col" aria-label={t.stack}>
          <button type="button" class="upload-box" disabled={busy} onclick={() => { uploadModal = true; }}>
            <strong><Icon name="upload" /> {t.upload}</strong>
            <span>{t.uploadHint}</span>
          </button>
          <input bind:this={fileInput} class="visually-hidden" type="file" multiple
            accept="image/png,image/jpeg,image/webp,application/pdf,application/xml,text/xml,text/plain,.xml,.txt"
            onchange={onFiles} />
          <input class="search-input" type="search" placeholder={t.search} bind:value={query}
            oninput={() => { void loadDocuments(); }} aria-label={t.search} />
          <Select label={t.status} bind:value={statusFilter} onchange={() => { void loadDocuments(); }} options={filters} />
          <div class="type-chips" role="group" aria-label={t.type}>
            {#each [["", t.all], ["nfe", t.nfe], ["nfse", t.nfse], ["boleto", t.boleto], ["recibo", t.recibo], ["fatura", t.fatura], ["outro", t.outro]] as [value, label] (value)}
              <button type="button" class="chip" class:active={typeFilter === value}
                aria-pressed={typeFilter === value}
                onclick={() => { typeFilter = value; void loadDocuments(); }}>{label}</button>
            {/each}
          </div>
          <div class="doc-stack" style="margin-top:14px">
            {#each documents as doc (doc.id)}
              <button type="button" class="doc-item" class:selected={doc.id === selectedId}
                onclick={() => loadDetail(doc.id)}>
                <span class="doc-name">{doc.emitente ?? doc.filename}</span>
                <span class="doc-meta">
                  <span class={`status ${doc.status}`}>{statusLabel(doc.status)}</span>
                  <span>{(t as Record<string, string>)[doc.docType] ?? doc.docType}</span>
                  {#if doc.total}<span class="num">{money(doc.total, locale)}</span>{/if}
                  {#if doc.reviewFields > 0}<span>! {doc.reviewFields}</span>{/if}
                  <span>{dateFmt(doc.createdAt, locale)}</span>
                </span>
                <span class="doc-meta">{doc.filename}{doc.clientName ? ` · ${doc.clientName}` : ""}</span>
              </button>
            {/each}
            {#if documents.length === 0}<p class="empty">{t.emptyStack}</p><button type="button" class="btn" onclick={() => { uploadModal = true; }}>{t.upload}</button>{/if}
          </div>
        </aside>
        <main class="main-col">
          {#if detail}
            <Review {t} {locale} {detail} onChanged={refresh} {notify} />
          {:else}
            <div class="empty">
              <p>{t.selectDoc}</p>
              <button type="button" class="btn" onclick={() => { uploadModal = true; }}>{t.upload}</button>
            </div>
          {/if}
        </main>
      </div>
    {:else}
      <main class="main-col">
        <Panels {t} {locale} {view} {me} {clients} onChanged={refresh} {notify} />
      </main>
    {/if}

    <nav class="bottom-bar" aria-label="Exvia">
      {#each nav as item (item.key)}
        <button type="button" class:active={view === item.key}
          onclick={() => { view = item.key; }}><Icon name={item.key} />{item.label}</button>
      {/each}
    </nav>
  </div>
{/if}

{#if uploadModal}
  <Modal title={t.upload} onclose={() => { uploadModal = false; }}>
    <p class="muted">{t.uploadHint}</p>
    <Select label={t.client} bind:value={uploadClientId} options={[
      { value: "", label: t.noClient },
      ...clients.map((client) => ({ value: client.id, label: client.name })),
    ]} />
    <div class="row-actions">
      <button type="button" class="btn" disabled={busy}
        onclick={() => { uploadModal = false; fileInput.click(); }}>{t.chooseFiles}</button>
      <button type="button" class="btn ghost" onclick={() => { uploadModal = false; }}>{t.cancel}</button>
    </div>
  </Modal>
{/if}

{#if toast}
  <div class="toast" class:error={toastError} role="status">{toast}</div>
{/if}
