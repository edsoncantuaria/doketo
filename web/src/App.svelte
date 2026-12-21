<script lang="ts">
  import { onMount } from "svelte";
  import { api } from "./api";
  import Auth from "./Auth.svelte";
  import Landing from "./landing/Landing.svelte";
  import Shell from "./Shell.svelte";
  import Toasts from "./ui/Toasts.svelte";
  import { notify } from "./ui/toast.svelte";
  import { app, loadDetail, loadDocuments, refresh, setLocale, dict } from "./state.svelte";
  import type { Locale } from "./i18n";

  let screen = $state<"landing" | "auth" | "app">("landing");
  let mode = $state<"register" | "login" | "forgot" | "reset">("register");
  let resetToken = $state("");
  const t = $derived(dict());

  async function enter(): Promise<void> {
    screen = "app";
    await refresh();
  }
  function leave(): void {
    app.me = null; app.documents = []; app.clients = []; app.detail = null; app.selectedId = "";
    app.view = "inbox"; screen = "landing";
  }
  function open(next: typeof mode): void { mode = next; screen = "auth"; }
  async function poll(): Promise<void> {
    if (screen !== "app" || !app.documents.some((d) => d.status === "queued" || d.status === "processing")) return;
    await loadDocuments().catch(() => undefined);
    if (app.selectedId) await loadDetail(app.selectedId);
    await api("/api/me").then((me) => { app.me = me as typeof app.me; }).catch(() => undefined);
  }
  onMount(() => {
    const saved = localStorage.getItem("locale-chosen") ? (localStorage.getItem("locale") as Locale | null) : null;
    if (saved) setLocale(saved);
    else if (navigator.language.startsWith("es")) setLocale("es");
    else if (navigator.language.startsWith("en")) setLocale("en");
    const params = new URLSearchParams(location.search);
    if (params.get("reset")) { resetToken = params.get("reset") ?? ""; open("reset"); }
    if (params.get("verify")) {
      api("/api/auth/verify", { method: "POST", body: JSON.stringify({ token: params.get("verify") }) })
        .then(() => notify(t.emailVerified)).catch((e: unknown) => notify(e instanceof Error ? e.message : t.genericError, true));
    }
    api("/api/me").then(enter).catch(() => undefined);
    const timer = setInterval(() => { void poll(); }, 2500);
    return () => clearInterval(timer);
  });
  $effect(() => { localStorage.setItem("locale", app.locale); });
</script>

{#if screen === "landing"}
  <Landing onauth={open} />
{:else if screen === "auth"}
  <Auth {mode} {resetToken} onmode={(m) => { mode = m; }} onback={() => { screen = "landing"; }} onsignedin={enter} />
{:else}
  <Shell onlogout={leave} />
{/if}
<Toasts />
