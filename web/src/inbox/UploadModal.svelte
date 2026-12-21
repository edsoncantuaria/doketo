<script lang="ts">
  import { ApiError, api, fileToBase64 } from "../api";
  import Combobox from "../ui/Combobox.svelte";
  import Dropzone from "../ui/Dropzone.svelte";
  import Modal from "../ui/Modal.svelte";
  import { notify } from "../ui/toast.svelte";
  import { app, dict, fail, loadDetail, refresh } from "../state.svelte";
  let { onclose }: { onclose: () => void } = $props();
  const t = $derived(dict());
  let clientId = $state(app.filters.clientId);
  let busy = $state(false);
  const MAX = 15 * 1024 * 1024;
  const ACCEPT = "image/png,image/jpeg,image/webp,application/pdf,application/xml,text/xml,text/plain,.xml,.txt,.pdf";

  function mimeFor(file: File): string {
    if (file.type) return file.type;
    const name = file.name.toLowerCase();
    if (name.endsWith(".xml")) return "application/xml";
    if (name.endsWith(".pdf")) return "application/pdf";
    if (name.endsWith(".png")) return "image/png";
    if (name.endsWith(".jpg") || name.endsWith(".jpeg")) return "image/jpeg";
    if (name.endsWith(".webp")) return "image/webp";
    return "text/plain";
  }
  async function send(files: File[]): Promise<void> {
    if (files.length === 0) return;
    busy = true;
    let last = ""; let sent = 0; let duplicated = false;
    try {
      for (const file of files) {
        if (file.size > MAX) { notify(`${file.name}: ${t.fileTooBig}`, true); continue; }
        try {
          const data = await api<{ id: string }>("/api/documents", {
            method: "POST",
            body: JSON.stringify({ filename: file.name, mime: mimeFor(file), base64: await fileToBase64(file), clientId: clientId || null }),
          });
          last = data.id; sent += 1;
        } catch (err) {
          if (err instanceof ApiError && err.existingId) { last = err.existingId; duplicated = true; }
          else notify(`${file.name}: ${err instanceof Error ? err.message : t.fileRejected}`, true);
        }
      }
      await refresh();
      if (last) await loadDetail(last);
      if (duplicated) notify(t.duplicateToast);
      if (sent > 0) notify(t.uploadedToast);
      if (last) onclose();
    } catch (err) { fail(err); } finally { busy = false; }
  }
</script>

<Modal title={t.uploadTitle} closeLabel={t.close} {onclose}>
  <Combobox label={t.linkClient} bind:value={clientId} options={[
    { value: "", label: t.noClient }, ...app.clients.map((c) => ({ value: c.id, label: c.name })),
  ]} />
  <Dropzone title={t.dropHere} orLabel={t.orChoose} buttonLabel={t.chooseFiles} hint={t.acceptedHint}
    accept={ACCEPT} {busy} onfiles={send} />
</Modal>
