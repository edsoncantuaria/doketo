<script lang="ts">
  import Activity from "@lucide/svelte/icons/activity";
  import Download from "@lucide/svelte/icons/download";
  import Inbox from "@lucide/svelte/icons/inbox";
  import LogOut from "@lucide/svelte/icons/log-out";
  import PanelLeftClose from "@lucide/svelte/icons/panel-left-close";
  import PanelLeftOpen from "@lucide/svelte/icons/panel-left-open";
  import Settings from "@lucide/svelte/icons/settings";
  import Users from "@lucide/svelte/icons/users";
  import Wallet from "@lucide/svelte/icons/wallet";
  import type { Component } from "svelte";
  import Inbox_ from "./inbox/Inbox.svelte";
  import Account from "./views/Account.svelte";
  import ActivityView from "./views/Activity.svelte";
  import Billing from "./views/Billing.svelte";
  import Clients from "./views/Clients.svelte";
  import ExportView from "./views/ExportView.svelte";
  import FlagSwitch from "./ui/FlagSwitch.svelte";
  import Logo from "./ui/Logo.svelte";
  import Tip from "./ui/Tip.svelte";
  import { api } from "./api";
  import { app, canAdmin, chooseLocale, dict, toggleRail, type View } from "./state.svelte";
  let { onlogout }: { onlogout: () => void } = $props();
  const t = $derived(dict());
  interface NavItem { key: View; label: string; icon: Component }
  const items = $derived<NavItem[]>([
    { key: "inbox", label: t.navInbox, icon: Inbox },
    { key: "clients", label: t.navClients, icon: Users },
    { key: "export", label: t.navExport, icon: Download },
    ...(canAdmin() ? [{ key: "billing" as View, label: t.navBilling, icon: Wallet }] : []),
    { key: "activity", label: t.navActivity, icon: Activity },
    { key: "account", label: t.navAccount, icon: Settings },
  ]);
  const review = $derived(app.me?.counts.review ?? 0);
  async function logout(): Promise<void> {
    await api("/api/auth/logout", { method: "POST", body: "{}" }).catch(() => undefined);
    onlogout();
  }
</script>

<div class="shell" class:collapsed={app.railCollapsed}>
  <nav class="rail" aria-label={t.brand}>
    <div class="rail-top"><Logo word={!app.railCollapsed} /></div>
    <ul class="rail-nav">
      {#each items as item (item.key)}
        <li>
          {#if app.railCollapsed}
            <Tip text={item.label} side>
              <button type="button" class="nav-item" class:active={app.view === item.key} aria-label={item.label}
                aria-current={app.view === item.key ? "page" : undefined} onclick={() => { app.view = item.key; }}>
                <item.icon class="icon" />{#if item.key === "inbox" && review > 0}<i class="dot" aria-hidden="true"></i>{/if}
              </button>
            </Tip>
          {:else}
            <button type="button" class="nav-item" class:active={app.view === item.key}
              aria-current={app.view === item.key ? "page" : undefined} onclick={() => { app.view = item.key; }}>
              <item.icon class="icon" /><span>{item.label}</span>{#if item.key === "inbox" && review > 0}<i class="dot" aria-hidden="true"></i>{/if}
            </button>
          {/if}
        </li>
      {/each}
    </ul>
    <div class="rail-bottom">
      {#if !app.railCollapsed}<FlagSwitch value={app.locale} label={t.language} onchange={chooseLocale} />{/if}
      <div class="who">
        {#if app.me?.user.avatar}<img class="avatar" src={app.me.user.avatar} alt="" />{:else}<span class="avatar ph" aria-hidden="true">{(app.me?.user.name ?? "").slice(0, 2).toUpperCase()}</span>{/if}
        {#if !app.railCollapsed}<span class="who-name">{app.me?.user.name}</span>{/if}
      </div>
      <Tip text={t.logout} side={app.railCollapsed}><button type="button" class="nav-item" aria-label={t.logout} onclick={logout}><LogOut class="icon" />{#if !app.railCollapsed}<span>{t.logout}</span>{/if}</button></Tip>
      <button type="button" class="nav-item collapse" aria-label={app.railCollapsed ? t.navExpand : t.navCollapse} aria-pressed={app.railCollapsed} onclick={toggleRail}>
        {#if app.railCollapsed}<PanelLeftOpen class="icon" />{:else}<PanelLeftClose class="icon" /><span>{t.navCollapse}</span>{/if}
      </button>
    </div>
  </nav>
  <main class="workspace" id="main">
    {#if app.view === "inbox"}<Inbox_ />
    {:else if app.view === "clients"}<Clients />
    {:else if app.view === "export"}<ExportView />
    {:else if app.view === "billing"}<Billing />
    {:else if app.view === "activity"}<ActivityView />
    {:else}<Account />{/if}
  </main>
  <nav class="bottombar" aria-label={t.brand}>
    {#each items as item (item.key)}
      <button type="button" class:active={app.view === item.key} aria-current={app.view === item.key ? "page" : undefined}
        onclick={() => { app.view = item.key; }}><item.icon class="icon" /><span>{item.label}</span></button>
    {/each}
  </nav>
</div>
