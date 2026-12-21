<script lang="ts">
  import { dismiss, toasts } from "./toast.svelte";
</script>

<div class="toasts" aria-live="polite">
  {#each toasts.list as item (item.id)}
    <div class="toast" class:error={item.error} role={item.error ? "alert" : "status"}>
      <span>{item.text}</span>
      {#if item.action}
        <button type="button" onclick={() => { item.action?.run(); dismiss(item.id); }}>{item.action.label}</button>
      {/if}
    </div>
  {/each}
</div>
