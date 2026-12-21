<script lang="ts">
  import X from "@lucide/svelte/icons/x";
  import { onMount, type Snippet } from "svelte";
  let { title, closeLabel, onclose, wide = false, children }: {
    title: string; closeLabel: string; onclose: () => void; wide?: boolean; children: Snippet;
  } = $props();
  let box: HTMLDivElement;
  const titleId = `dlg-${Math.random().toString(36).slice(2, 8)}`;
  onMount(() => {
    const previous = document.activeElement as HTMLElement | null;
    const focusables = (): HTMLElement[] => Array.from(box.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])'));
    (box.querySelector<HTMLElement>("[data-autofocus]") ?? focusables()[1] ?? focusables()[0])?.focus();
    return () => previous?.focus();
  });
  function onkeydown(event: KeyboardEvent): void {
    if (event.key === "Escape") { event.stopPropagation(); onclose(); return; }
    if (event.key !== "Tab") return;
    const items = Array.from(box.querySelectorAll<HTMLElement>(
      'button:not([disabled]), [href], input:not([disabled]), textarea, [tabindex]:not([tabindex="-1"])'));
    const first = items[0]; const last = items[items.length - 1];
    if (!first || !last) return;
    if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
    else if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
  }
</script>

<div class="scrim" role="presentation" onmousedown={(e) => { if (e.target === e.currentTarget) onclose(); }}>
  <div class="dialog" class:wide bind:this={box} role="dialog" aria-modal="true" aria-labelledby={titleId}
    tabindex="-1" {onkeydown}>
    <div class="dialog-head">
      <h2 id={titleId}>{title}</h2>
      <button type="button" class="icon-btn" aria-label={closeLabel} onclick={onclose}><X class="icon" /></button>
    </div>
    <div class="dialog-body">{@render children()}</div>
  </div>
</div>
