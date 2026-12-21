<script lang="ts">
  import { onMount } from "svelte";
  import { api, type Member } from "../api";
  import Combobox from "../ui/Combobox.svelte";
  import FlagSwitch from "../ui/FlagSwitch.svelte";
  import ImagePick from "../ui/ImagePick.svelte";
  import { notify } from "../ui/toast.svelte";
  import { app, canAdmin, chooseLocale, dict, fail, refresh } from "../state.svelte";
  const t = $derived(dict());
  const me = $derived(app.me);
  let companyName = $state(app.me?.company.name ?? "");
  let logo = $state(app.me?.company.logo ?? "");
  let photo = $state(app.me?.company.photo ?? "");
  let myName = $state(app.me?.user.name ?? "");
  let myPhoto = $state(app.me?.user.avatar ?? "");
  let members = $state<Member[]>([]);
  let memberEmail = $state(""); let memberRole = $state("editor");
  let busy = $state(false);
  onMount(() => { void api<{ members: Member[] }>("/api/members").then((d) => { members = d.members; }).catch(() => undefined); });
  const roleName = (r: string): string => ({ viewer: t.roleViewer, editor: t.roleEditor, admin: t.roleAdmin, owner: t.roleOwner } as Record<string, string>)[r] ?? r;
  async function save(event: Event): Promise<void> {
    event.preventDefault();
    busy = true;
    try {
      if (canAdmin()) await api("/api/company", { method: "PATCH", body: JSON.stringify({ name: companyName, logo, photo }) });
      await api("/api/profile", { method: "PATCH", body: JSON.stringify({ name: myName, avatar: myPhoto, locale: app.locale }) });
      await refresh();
      notify(t.settingsSaved);
    } catch (err) { fail(err); } finally { busy = false; }
  }
  async function addMember(): Promise<void> {
    busy = true;
    try {
      await api("/api/members", { method: "POST", body: JSON.stringify({ email: memberEmail, role: memberRole }) });
      members = (await api<{ members: Member[] }>("/api/members")).members;
      memberEmail = "";
    } catch (err) { fail(err); } finally { busy = false; }
  }
</script>

<div class="page narrow">
  <header class="page-head"><h1>{t.accountTitle}</h1></header>
  {#if !canAdmin()}<p class="muted">{t.readOnlyRole}</p>{/if}
  <form class="panel stack" onsubmit={save}>
    <div class="form-grid">
      <div class="field"><label class="field-label" for="a-company">{t.companyName}</label>
        <input id="a-company" class="text-input" bind:value={companyName} disabled={!canAdmin()} /></div>
      <div class="field"><label class="field-label" for="a-name">{t.myName}</label>
        <input id="a-name" class="text-input" bind:value={myName} /></div>
    </div>
    <div class="form-grid">
      {#if canAdmin()}
        <ImagePick label={t.logo} bind:value={logo} addLabel={t.addPhoto} replaceLabel={t.replacePhoto} removeLabel={t.removePhoto} fallback={companyName} tooBig={t.photoTooBig} onerror={(m) => notify(m, true)} />
        <ImagePick label={t.companyPhoto} bind:value={photo} addLabel={t.addPhoto} replaceLabel={t.replacePhoto} removeLabel={t.removePhoto} fallback={companyName} tooBig={t.photoTooBig} onerror={(m) => notify(m, true)} />
      {/if}
      <ImagePick label={t.myPhoto} bind:value={myPhoto} addLabel={t.addPhoto} replaceLabel={t.replacePhoto} removeLabel={t.removePhoto} fallback={myName} tooBig={t.photoTooBig} onerror={(m) => notify(m, true)} />
    </div>
    <div class="field"><span class="field-label">{t.language}</span><FlagSwitch value={app.locale} label={t.language} onchange={chooseLocale} /></div>
    <div class="actions" style="margin-top:0"><button type="submit" class="btn" disabled={busy}>{t.saveSettings}</button></div>
  </form>
  <section class="panel stack"><h2>{t.visionTitle}</h2>
    <p><span class={`state ${me?.visionConfigured ? "done" : "waiting_extractor"}`}>{me?.visionConfigured ? t.visionOn : t.visionOff}</span></p>
    {#if !me?.visionConfigured}<p class="muted">{t.visionHow}</p>{/if}
  </section>
  <section class="panel stack"><h2>{t.members}</h2>
    {#each members as member (member.id)}
      <div class="list-row">
        {#if member.avatar}<img class="avatar" src={member.avatar} alt="" />{:else}<span class="avatar ph" aria-hidden="true">{member.name.slice(0, 2).toUpperCase()}</span>{/if}
        <div class="grow"><b>{member.name}</b><div class="muted">{member.email}</div></div>
        <span class="muted">{roleName(member.role)}</span>
      </div>
    {/each}
    {#if canAdmin()}
      <div class="form-grid">
        <div class="field"><label class="field-label" for="m-mail">{t.email}</label>
          <input id="m-mail" class="text-input" type="text" inputmode="email" bind:value={memberEmail} autocomplete="off" /></div>
        <Combobox label={t.role} bind:value={memberRole} options={[
          { value: "viewer", label: t.roleViewer }, { value: "editor", label: t.roleEditor }, { value: "admin", label: t.roleAdmin }]} />
      </div>
      <div class="actions" style="margin-top:0"><button type="button" class="btn quiet" disabled={busy || !memberEmail} onclick={addMember}>{t.addMember}</button></div>
    {/if}
  </section>
</div>
