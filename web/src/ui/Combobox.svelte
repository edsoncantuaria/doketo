<script lang="ts">
  import ChevronDown from "@lucide/svelte/icons/chevron-down";
  import Check from "@lucide/svelte/icons/check";
  import { outside } from "./outside";
  interface Option { value: string; label: string }
  let { value = $bindable(""), options, label, onchange }: {
    value?: string; options: Option[]; label: string; onchange?: (value: string) => void;
  } = $props();
  let open = $state(false);
  let hi = $state(0);
  const listId = `cb-${Math.random().toString(36).slice(2, 8)}`;
  const current = $derived(options.find((o) => o.value === value) ?? options[0]);
  function pick(option: Option): void {
    value = option.value; open = false; onchange?.(option.value);
  }
  function toggle(): void {
    open = !open;
    hi = Math.max(0, options.findIndex((o) => o.value === value));
  }
  function onkeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") { open = false; return; }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      if (!open) { toggle(); return; }
      hi = (hi + (event.key === "ArrowDown" ? 1 : -1) + options.length) % options.length;
    } else if ((event.key === "Enter" || event.key === " ") && open) {
      event.preventDefault();
      const option = options[hi];
      if (option) pick(option);
    }
  }
</script>

<div class="field combo-wrap" use:outside={() => { open = false; }}>
  <span class="field-label" id={`${listId}-l`}>{label}</span>
  <button type="button" class="combo-btn" role="combobox" aria-haspopup="listbox" aria-expanded={open}
    aria-controls={listId} aria-labelledby={`${listId}-l`} onclick={toggle} {onkeydown}>
    <span>{current?.label ?? ""}</span><ChevronDown class="icon sm" />
  </button>
  {#if open}
    <div class="pop" role="listbox" id={listId} aria-labelledby={`${listId}-l`}>
      {#each options as option, i (option.value)}
        <button type="button" role="option" tabindex="-1" aria-selected={option.value === value}
          class:hi={i === hi} onmouseenter={() => { hi = i; }} onclick={() => pick(option)}>
          <span style="flex:1">{option.label}</span>
          {#if option.value === value}<Check class="icon sm" />{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>
