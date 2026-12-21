<script lang="ts">
  import CircleCheck from "@lucide/svelte/icons/circle-check";
  import TriangleAlert from "@lucide/svelte/icons/triangle-alert";
  import Clock from "@lucide/svelte/icons/clock";
  import Loader from "@lucide/svelte/icons/loader-circle";
  import CircleAlert from "@lucide/svelte/icons/circle-alert";
  import Archive from "@lucide/svelte/icons/archive";
  import Ban from "@lucide/svelte/icons/ban";
  import { dict } from "../state.svelte";
  let { status, archived = false }: { status: string; archived?: boolean } = $props();
  const t = $derived(dict());
  const key = $derived(archived ? "archived" : status);
  const labels = $derived<Record<string, string>>({
    review: t.stReview, done: t.stDone, waiting_extractor: t.stWaiting, queued: t.stQueued,
    processing: t.stProcessing, error: t.stError, archived: t.stArchived,
    pending: t.chPending, paid: t.chPaid, canceled: t.chCanceled,
  });
</script>

<span class={`state ${key}`}>
  {#if key === "done" || key === "paid"}<CircleCheck class="icon sm" />
  {:else if key === "review"}<TriangleAlert class="icon sm" />
  {:else if key === "waiting_extractor" || key === "queued" || key === "pending"}<Clock class="icon sm" />
  {:else if key === "processing"}<Loader class="icon sm spin" />
  {:else if key === "archived"}<Archive class="icon sm" />
  {:else if key === "canceled"}<Ban class="icon sm" />
  {:else}<CircleAlert class="icon sm" />{/if}
  {labels[key] ?? key}
</span>
