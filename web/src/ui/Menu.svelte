<script lang="ts">
  import Ellipsis from "@lucide/svelte/icons/ellipsis";
  import type { Component } from "svelte";
  import { outside } from "./outside";
  export interface MenuItem {
    label: string; run: () => void; icon?: Component; danger?: boolean; disabled?: boolean; separatorBefore?: boolean;
  }
  let { items, label }: { items: MenuItem[]; label: string } = $props();
  let open = $state(false);
  function onkeydown(event: KeyboardEvent): void { if (event.key === "Escape") open = false; }
</script>

<div class="anchor" use:outside={() => { open = false; }} {onkeydown} role="presentation">
  <button type="button" class="icon-btn" aria-haspopup="menu" aria-expanded={open} aria-label={label}
    onclick={() => { open = !open; }}><Ellipsis class="icon" /></button>
  {#if open}
    <div class="pop" role="menu" style="right:0;top:calc(100% + 4px)">
      {#each items as item (item.label)}
        {#if item.separatorBefore}<hr />{/if}
        <button type="button" role="menuitem" class:danger={item.danger} disabled={item.disabled}
          onclick={() => { open = false; item.run(); }}>
          {#if item.icon}<item.icon class="icon sm" />{/if}{item.label}
        </button>
      {/each}
    </div>
  {/if}
</div>
