<script lang="ts">
  import CalendarIcon from "@lucide/svelte/icons/calendar";
  import ChevronLeft from "@lucide/svelte/icons/chevron-left";
  import ChevronRight from "@lucide/svelte/icons/chevron-right";
  import { outside } from "./outside";
  let { value = $bindable(""), label, locale }: { value?: string; label: string; locale: string } = $props();
  let open = $state(false);
  const start = (): Date => (value ? new Date(`${value}T12:00:00`) : new Date());
  let view = $state(start());
  const monthLabel = $derived(view.toLocaleDateString(locale, { month: "long", year: "numeric" }));
  const weekdays = $derived(Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 7 + i).toLocaleDateString(locale, { weekday: "narrow" })));
  const cells = $derived.by(() => {
    const first = new Date(view.getFullYear(), view.getMonth(), 1);
    const from = new Date(first); from.setDate(1 - first.getDay());
    return Array.from({ length: 42 }, (_, i) => {
      const day = new Date(from); day.setDate(from.getDate() + i);
      const iso = `${day.getFullYear()}-${String(day.getMonth() + 1).padStart(2, "0")}-${String(day.getDate()).padStart(2, "0")}`;
      return { iso, n: day.getDate(), out: day.getMonth() !== view.getMonth() };
    });
  });
  function shift(delta: number): void { view = new Date(view.getFullYear(), view.getMonth() + delta, 1); }
  const shown = $derived(value ? new Date(`${value}T12:00:00`).toLocaleDateString(locale) : "");
</script>

<div class="field combo-wrap" use:outside={() => { open = false; }}>
  <span class="field-label">{label}</span>
  <button type="button" class="combo-btn" aria-haspopup="dialog" aria-expanded={open}
    onclick={() => { open = !open; view = start(); }}>
    <span class="num">{shown || "—"}</span><CalendarIcon class="icon sm" />
  </button>
  {#if open}
    <div class="pop cal" role="dialog" aria-label={label}>
      <div class="cal-head">
        <button type="button" class="icon-btn" style="width:36px;height:36px" aria-label="←" onclick={() => shift(-1)}><ChevronLeft class="icon sm" /></button>
        <span>{monthLabel}</span>
        <button type="button" class="icon-btn" style="width:36px;height:36px" aria-label="→" onclick={() => shift(1)}><ChevronRight class="icon sm" /></button>
      </div>
      <div class="cal-grid">
        {#each weekdays as d, i (i)}<span aria-hidden="true">{d}</span>{/each}
        {#each cells as cell (cell.iso)}
          <button type="button" class:sel={cell.iso === value} class:out={cell.out}
            onclick={() => { value = cell.iso; open = false; }}>{cell.n}</button>
        {/each}
      </div>
    </div>
  {/if}
</div>
