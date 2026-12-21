<script lang="ts">
  import ListFilter from "@lucide/svelte/icons/list-filter";
  import Check from "@lucide/svelte/icons/check";
  import X from "@lucide/svelte/icons/x";
  import { app, dict, loadDocuments } from "../state.svelte";
  import { outside } from "../ui/outside";
  const t = $derived(dict());
  let open = $state(false);
  const types = $derived([["nfe", t.nfe], ["nfse", t.nfse], ["boleto", t.boleto], ["recibo", t.recibo], ["fatura", t.fatura], ["outro", t.outro]]);
  const states = $derived([["review", t.stReview], ["done", t.stDone], ["waiting_extractor", t.stWaiting], ["queued", t.stQueued], ["error", t.stError], ["archived", t.stArchived]]);
  function flip(list: string[], value: string): string[] {
    return list.includes(value) ? list.filter((v) => v !== value) : [...list, value];
  }
  function toggleType(v: string): void { app.filters.types = flip(app.filters.types, v); void loadDocuments(); }
  function toggleState(v: string): void { app.filters.states = flip(app.filters.states, v); void loadDocuments(); }
  function setClient(id: string): void { app.filters.clientId = app.filters.clientId === id ? "" : id; void loadDocuments(); }
  const chips = $derived([
    ...app.filters.types.map((v) => ({ kind: "type", value: v, label: types.find((x) => x[0] === v)?.[1] ?? v })),
    ...app.filters.states.map((v) => ({ kind: "state", value: v, label: states.find((x) => x[0] === v)?.[1] ?? v })),
    ...(app.filters.clientId ? [{ kind: "client", value: app.filters.clientId, label: app.clients.find((c) => c.id === app.filters.clientId)?.name ?? "" }] : []),
  ]);
  function remove(chip: { kind: string; value: string }): void {
    if (chip.kind === "type") toggleType(chip.value);
    else if (chip.kind === "state") toggleState(chip.value);
    else setClient(chip.value);
  }
  function clearAll(): void { app.filters.types = []; app.filters.states = []; app.filters.clientId = ""; void loadDocuments(); }
</script>

<div class="anchor" use:outside={() => { open = false; }} role="presentation" onkeydown={(e) => { if (e.key === "Escape") open = false; }}>
  <button type="button" class="btn quiet" aria-haspopup="menu" aria-expanded={open} onclick={() => { open = !open; }}>
    <ListFilter class="icon sm" />{t.filter}
  </button>
  {#if open}
    <div class="pop filter-pop" role="menu" style="left:0;top:calc(100% + 4px)">
      <div class="group">{t.filterType}</div>
      {#each types as [value, label] (value)}
        <button type="button" role="menuitemcheckbox" aria-checked={app.filters.types.includes(value)} onclick={() => toggleType(value)}>
          <span style="flex:1">{label}</span>{#if app.filters.types.includes(value)}<Check class="icon sm" />{/if}
        </button>
      {/each}
      <hr /><div class="group">{t.filterState}</div>
      {#each states as [value, label] (value)}
        <button type="button" role="menuitemcheckbox" aria-checked={app.filters.states.includes(value)} onclick={() => toggleState(value)}>
          <span style="flex:1">{label}</span>{#if app.filters.states.includes(value)}<Check class="icon sm" />{/if}
        </button>
      {/each}
      {#if app.clients.length > 0}
        <hr /><div class="group">{t.filterClient}</div>
        {#each app.clients as client (client.id)}
          <button type="button" role="menuitemcheckbox" aria-checked={app.filters.clientId === client.id} onclick={() => setClient(client.id)}>
            <span style="flex:1">{client.name}</span>{#if app.filters.clientId === client.id}<Check class="icon sm" />{/if}
          </button>
        {/each}
      {/if}
    </div>
  {/if}
</div>
{#if chips.length > 0}
  <div class="chips">
    {#each chips as chip (chip.kind + chip.value)}
      <span class="chip">{chip.label}<button type="button" aria-label={`${t.removeFilter}: ${chip.label}`} onclick={() => remove(chip)}><X class="icon sm" /></button></span>
    {/each}
    <button type="button" class="link-btn" onclick={clearAll}>{t.clearFilters}</button>
  </div>
{/if}
