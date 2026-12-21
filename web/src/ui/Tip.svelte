<script lang="ts">
  import type { Snippet } from "svelte";
  let { text, side = false, children }: { text: string; side?: boolean; children: Snippet } = $props();
</script>

<span class="tip" class:side>
  {@render children()}
  <span class="tip-bubble" role="tooltip">{text}</span>
</span>
