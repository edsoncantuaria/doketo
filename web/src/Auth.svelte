<script lang="ts">
  import Check from "@lucide/svelte/icons/check";
  import FlagSwitch from "./ui/FlagSwitch.svelte";
  import Logo from "./ui/Logo.svelte";
  import { api } from "./api";
  import { notify } from "./ui/toast.svelte";
  import { app, chooseLocale, dict, fail } from "./state.svelte";
  let { mode, resetToken = "", onmode, onback, onsignedin }: {
    mode: "register" | "login" | "forgot" | "reset"; resetToken?: string;
    onmode: (mode: "register" | "login" | "forgot" | "reset") => void; onback: () => void; onsignedin: () => Promise<void>;
  } = $props();
  const t = $derived(dict());
  let name = $state(""); let office = $state(""); let email = $state(""); let password = $state("");
  let busy = $state(false);
  const title = $derived(mode === "register" ? t.register : mode === "login" ? t.login : mode === "forgot" ? t.forgot : t.resetTitle);
  async function submit(event: Event): Promise<void> {
    event.preventDefault();
    busy = true;
    try {
      if (mode === "register") {
        await api("/api/auth/register", { method: "POST", body: JSON.stringify({ name, email, password, companyName: office, locale: app.locale }) });
      } else if (mode === "login") {
        await api("/api/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
      } else if (mode === "forgot") {
        await api("/api/auth/forgot", { method: "POST", body: JSON.stringify({ email }) });
        notify(t.resetSent); onmode("login"); return;
      } else {
        await api("/api/auth/reset", { method: "POST", body: JSON.stringify({ token: resetToken, password }) });
        notify(t.resetDone); onmode("login"); return;
      }
      await onsignedin();
    } catch (err) { fail(err); } finally { busy = false; }
  }
</script>

<div class="auth">
  <aside class="auth-side">
    <Logo />
    <h1>{t.heroTitle}</h1>
    <ul>
      {#each [t.authSide1, t.authSide2, t.authSide3, t.authSide4] as line (line)}<li><Check class="icon sm" />{line}</li>{/each}
    </ul>
  </aside>
  <main class="auth-main">
    <div class="auth-top">
      <button type="button" class="link-btn" onclick={onback}>{t.back}</button>
      <FlagSwitch value={app.locale} label={t.language} onchange={chooseLocale} />
    </div>
    <form class="auth-form" onsubmit={submit}>
      <h2>{title}</h2>
      {#if mode === "register"}
        <div class="field"><label class="field-label" for="a-name">{t.name}</label>
          <input id="a-name" class="text-input" bind:value={name} required autocomplete="name" /></div>
        <div class="field"><label class="field-label" for="a-office">{t.office}</label>
          <input id="a-office" class="text-input" bind:value={office} required autocomplete="organization" /></div>
      {/if}
      {#if mode !== "reset"}
        <div class="field"><label class="field-label" for="a-email">{t.email}</label>
          <input id="a-email" class="text-input" type="text" inputmode="email" bind:value={email} required autocomplete="email" /></div>
      {/if}
      {#if mode !== "forgot"}
        <div class="field"><label class="field-label" for="a-pass">{t.password}</label>
          <input id="a-pass" class="text-input" type="password" bind:value={password} required minlength="8"
            autocomplete={mode === "login" ? "current-password" : "new-password"} />
          {#if mode !== "login"}<span class="field-hint">{t.passwordHint}</span>{/if}</div>
      {/if}
      <button type="submit" class="btn" disabled={busy}>{mode === "forgot" ? t.sendReset : title}</button>
      <div class="auth-links">
        {#if mode === "register"}<button type="button" class="link-btn" onclick={() => onmode("login")}>{t.haveAccount}</button>
        {:else if mode === "login"}
          <button type="button" class="link-btn" onclick={() => onmode("register")}>{t.noAccount}</button>
          <button type="button" class="link-btn" onclick={() => onmode("forgot")}>{t.forgot}</button>
        {/if}
      </div>
    </form>
  </main>
</div>
