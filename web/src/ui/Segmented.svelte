<script lang="ts">
  interface Option { value: string; label: string }
  let { value = $bindable(""), options, label, onchange }: {
    value?: string; options: Option[]; label: string; onchange?: (value: string) => void;
  } = $props();
</script>

<div class="seg" role="radiogroup" aria-label={label}>
  {#each options as option (option.value)}
    <button type="button" role="radio" aria-checked={option.value === value}
      onclick={() => { value = option.value; onchange?.(option.value); }}>{option.label}</button>
  {/each}
</div>
