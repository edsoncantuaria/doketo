<script lang="ts">
  import Icon from "./Icon.svelte";
  interface Option { value: string; label: string }
  let { value = $bindable(""), options, label, onchange }: {
    value?: string; options: Option[]; label: string;
    onchange?: (value: string) => void;
  } = $props();
  let open = $state(false);
  const current = $derived(options.find((o) => o.value === value) ?? options[0]);
  function pick(option: Option): void {
    value = option.value;
    open = false;
    onchange?.(option.value);
  }
</script>

<div class="select-wrap">
  <span class="field-label">{label}</span>
  <button type="button" class="select-btn" aria-haspopup="listbox" aria-expanded={open}
    onclick={() => { open = !open; }}>
    <span>{current?.label ?? ""}</span><Icon name="chevron" />
  </button>
  {#if open}
    <div class="select-menu" role="listbox" aria-label={label}>
      {#each options as option (option.value)}
        <button type="button" role="option" aria-selected={option.value === value}
          class:active={option.value === value} onclick={() => pick(option)}>{option.label}</button>
      {/each}
    </div>
  {/if}
</div>
