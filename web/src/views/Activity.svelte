<script lang="ts">
  import { onMount } from "svelte";
  import { api, dateFmt, type AuditItem, type JobItem } from "../api";
  import { fmt } from "../i18n";
  import StateTag from "../ui/StateTag.svelte";
  import { app, dict } from "../state.svelte";
  const t = $derived(dict());
  let jobs = $state<JobItem[]>([]);
  let audit = $state<AuditItem[]>([]);
  onMount(() => {
    void api<{ jobs: JobItem[] }>("/api/jobs").then((d) => { jobs = d.jobs; }).catch(() => undefined);
    void api<{ audit: AuditItem[] }>("/api/audit").then((d) => { audit = d.audit; }).catch(() => undefined);
  });
  const jobState = (s: string): string => (s === "done" ? "done" : s === "waiting" ? "waiting_extractor" : s);
</script>

<div class="page">
  <header class="page-head"><h1>{t.activityTitle}</h1></header>
  <div class="two-col">
    <section class="panel"><h2>{t.queueTitle}</h2>
      {#each jobs as job (job.id)}
        <div class="list-row"><div class="grow"><b>{job.filename}</b>
          <div class="muted">{fmt(t.attempts, { n: job.attempts })} · {dateFmt(job.createdAt, app.locale)}</div>
          {#if job.error}<div class="warn-text" style="font-size:12px">{job.error}</div>{/if}</div>
          <StateTag status={jobState(job.status)} /></div>
      {:else}<p class="muted">{t.emptyActivity}</p>{/each}
    </section>
    <section class="panel"><h2>{t.auditTitle}</h2>
      {#each audit as entry (entry.createdAt + entry.action + entry.detail)}
        <div class="list-row"><div class="grow"><span class="mono">{entry.action}</span>
          <div class="muted">{entry.detail} {entry.userName ? `· ${entry.userName}` : ""} · {dateFmt(entry.createdAt, app.locale)}</div></div></div>
      {:else}<p class="muted">{t.emptyActivity}</p>{/each}
    </section>
  </div>
</div>
