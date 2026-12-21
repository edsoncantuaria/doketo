<script lang="ts">
  import Modal from "./Modal.svelte";
  let { title, body, confirmLabel, cancelLabel, closeLabel, danger = false, busy = false, onconfirm, oncancel }: {
    title: string; body: string; confirmLabel: string; cancelLabel: string; closeLabel: string;
    danger?: boolean; busy?: boolean; onconfirm: () => void; oncancel: () => void;
  } = $props();
</script>

<Modal {title} {closeLabel} onclose={oncancel}>
  <p class="muted">{body}</p>
  <div class="actions" style="margin-top:4px">
    <button type="button" class="btn" class:danger disabled={busy} onclick={onconfirm}>{confirmLabel}</button>
    <button type="button" class="btn quiet" data-autofocus onclick={oncancel}>{cancelLabel}</button>
  </div>
</Modal>
