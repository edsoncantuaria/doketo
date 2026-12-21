<script lang="ts">
  let { value, tone }: { value: number; tone: "ok" | "warn" | "bad" | "human" } = $props();
  const lit = $derived(Math.max(0, Math.min(10, Math.round(value * 10))));
</script>

<span class={`meter ${tone === "ok" ? "" : tone}`} role="img" aria-label={`${Math.round(value * 100)}%`}>
  {#each Array(10) as _, i (i)}<i class:on={i < lit} style={`transition-delay:${i * 28}ms`}></i>{/each}
</span>
