<script lang="ts">
  import ScanText from "@lucide/svelte/icons/scan-text";
  import { BRAND } from "../brand";
  let { word = true }: { word?: boolean } = $props();
</script>

<span class="logo"><ScanText class="logo-mark" aria-hidden="true" />{#if word}<span class="logo-word">{BRAND}</span>{/if}</span>
