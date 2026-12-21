<script lang="ts">
  import Copy from "@lucide/svelte/icons/copy";
  import Receipt from "@lucide/svelte/icons/receipt-text";
  import Ban from "@lucide/svelte/icons/ban";
  import ExternalLink from "@lucide/svelte/icons/external-link";
  import { onMount } from "svelte";
  import { api, brl, dateFmt, type Charge, type Cycle, type Receipt as ReceiptData } from "../api";
  import Combobox from "../ui/Combobox.svelte";
  import Confirm from "../ui/Confirm.svelte";
  import Menu from "../ui/Menu.svelte";
  import Modal from "../ui/Modal.svelte";
  import Segmented from "../ui/Segmented.svelte";
  import StateTag from "../ui/StateTag.svelte";
  import { notify } from "../ui/toast.svelte";
  import { app, canAdmin, dict, fail, refresh } from "../state.svelte";
  const t = $derived(dict());
  let charges = $state<Charge[]>([]);
  let cycle = $state<Record<string, Cycle>>({});
  let plan = $state(app.me?.company.plan ?? "starter");
  let provider = $state("pix");
  let portion = $state("full");
  let installments = $state("1");
  let busy = $state(false);
  let lastCharge = $state<Charge | null>(null);
  let canceling = $state<Charge | null>(null);
  let receipt = $state<ReceiptData | null>(null);
  const plans = $derived(app.me?.plans ?? {});
  const balance = $derived(cycle[plan]);
  const amount = $derived(balance ? (portion === "half" ? Math.max(100, Math.round(balance.balanceCents / 2)) : balance.balanceCents) : 0);

  async function load(): Promise<void> {
    const data = await api<{ cycle: Record<string, Cycle>; subscriptions: Charge[] }>("/api/billing");
    cycle = data.cycle; charges = data.subscriptions;
  }
  onMount(() => { void refresh().then(() => { plan = app.me?.company.plan ?? plan; return load(); }).catch(fail); });
  async function create(): Promise<void> {
    busy = true;
    try {
      const data = await api<{ subscription: Charge }>("/api/billing/checkout", {
        method: "POST", body: JSON.stringify({ plan, provider, amountCents: amount, installments: Number(installments) }),
      });
      lastCharge = data.subscription;
      await load();
      notify(t.chargeCreated);
    } catch (err) { fail(err); } finally { busy = false; }
  }
  async function cancel(): Promise<void> {
    if (!canceling) return;
    busy = true;
    try {
      await api(`/api/billing/${canceling.id}/cancel`, { method: "POST", body: "{}" });
      if (lastCharge?.id === canceling.id) lastCharge = null;
      canceling = null;
      await load(); await refresh();
      notify(t.chargeCanceled);
    } catch (err) { fail(err); } finally { busy = false; }
  }
  async function openReceipt(charge: Charge): Promise<void> {
    try { receipt = (await api<{ receipt: ReceiptData }>(`/api/billing/${charge.id}/receipt`)).receipt; } catch (err) { fail(err); }
  }
  async function copyCode(code: string): Promise<void> {
    await navigator.clipboard.writeText(code).catch(() => undefined);
    notify(t.copied);
  }
  const providerName = (p: string): string => (p === "mercadopago" ? "Mercado Pago" : p === "stripe" ? "Stripe" : "Pix");
</script>

<div class="page">
  <header class="page-head"><h1>{t.billingTitle}</h1></header>
  <p class="muted">{t.billingBody}</p>
  {#if canAdmin()}
    <div class="panel stack">
      <div class="form-grid">
        <Combobox label={t.planPick} bind:value={plan} onchange={() => { lastCharge = null; }} options={Object.entries(plans).map(([key, info]) => ({
          value: key, label: `${info.name} · ${brl(info.priceCents, app.locale)}${t.perMonth}${key === app.me?.company.plan ? ` · ${t.planCurrent}` : ""}` }))} />
        <Combobox label={t.provider} bind:value={provider} options={[
          { value: "pix", label: "Pix" }, { value: "mercadopago", label: "Mercado Pago" }, { value: "stripe", label: "Stripe" }]} />
        <Combobox label={t.installments} bind:value={installments} options={Array.from({ length: 12 }, (_, i) => ({ value: String(i + 1), label: `${i + 1}x` }))} />
      </div>
      {#if balance}
        <div class="balance">
          <div><span class="muted">{t.cyclePaid}</span><b class="num">{brl(balance.paidCents, app.locale)}</b></div>
          <div><span class="muted">{t.cycleLeft}</span><b class="num">{brl(balance.balanceCents, app.locale)}</b></div>
          <div><span class="muted">{t.chargeAmount}</span><b class="num">{brl(amount, app.locale)}</b></div>
        </div>
        {#if balance.balanceCents > 0}
          <div class="field"><span class="field-label">{t.chargeAmount}</span>
            <Segmented label={t.chargeAmount} bind:value={portion} options={[{ value: "full", label: t.amountFull }, { value: "half", label: t.amountHalf }]} /></div>
        {:else}<p class="state done">{t.cycleSettled}</p>{/if}
      {/if}
      <div class="actions" style="margin-top:0">
        <button type="button" class="btn" disabled={busy || !balance || balance.balanceCents <= 0} onclick={create}>{t.createCharge}</button>
      </div>
      {#if lastCharge && lastCharge.status === "pending"}
        <div class="charge-out">
          {#if lastCharge.pixCode}
            <span class="field-label">{t.pixCode}</span>
            <code class="pix mono">{lastCharge.pixCode}</code>
            <button type="button" class="btn quiet sm" onclick={() => copyCode(lastCharge?.pixCode ?? "")}><Copy class="icon sm" />{t.copy}</button>
          {/if}
          {#if lastCharge.checkoutUrl}
            <a class="btn quiet sm" href={lastCharge.checkoutUrl} target="_blank" rel="noreferrer"><ExternalLink class="icon sm" />{t.openCheckout}</a>
          {/if}
        </div>
      {/if}
    </div>
  {/if}
  <section class="panel"><h2>{t.chargesTitle}</h2>
    {#each charges as charge (charge.id)}
      <div class="list-row">
        <div class="grow"><b>{plans[charge.plan]?.name ?? charge.plan}</b> · {providerName(charge.provider)} · {charge.installments}x
          <div class="muted"><span class="num">{brl(charge.amountCents, app.locale)}</span> · {dateFmt(charge.createdAt, app.locale)}</div></div>
        <StateTag status={charge.status} />
        {#if charge.status === "paid"}
          <button type="button" class="btn quiet sm" onclick={() => openReceipt(charge)}><Receipt class="icon sm" />{t.receipt}</button>
        {:else if charge.status === "pending" && canAdmin()}
          <Menu label={t.moreActions} items={[{ label: t.cancelCharge, icon: Ban, danger: true, run: () => { canceling = charge; } }]} />
        {/if}
      </div>
    {:else}
      <div class="empty"><h3>{t.emptyChargesTitle}</h3><p class="muted">{t.emptyChargesBody}</p></div>
    {/each}
  </section>
</div>

{#if canceling}
  <Confirm danger title={t.cancelChargeTitle} body={t.cancelChargeBody} confirmLabel={t.cancelCharge} cancelLabel={t.cancel}
    closeLabel={t.close} {busy} onconfirm={cancel} oncancel={() => { canceling = null; }} />
{/if}
{#if receipt}
  <Modal title={t.receiptTitle} closeLabel={t.close} onclose={() => { receipt = null; }}>
    <dl class="receipt">
      <div><dt>{t.receiptNumber}</dt><dd class="mono">{receipt.number}</dd></div>
      <div><dt>{t.companyName}</dt><dd>{receipt.company}</dd></div>
      <div><dt>{t.planPick}</dt><dd>{plans[receipt.plan]?.name ?? receipt.plan} · {providerName(receipt.provider)} · {receipt.installments}x</dd></div>
      <div><dt>{t.cyclePaid}</dt><dd class="num big">{brl(receipt.paidCents, app.locale)}</dd></div>
      <div><dt>{t.receiptPaidOn}</dt><dd>{receipt.paidAt ? dateFmt(receipt.paidAt, app.locale) : "—"}</dd></div>
      <div><dt>{t.receiptBalance}</dt><dd class="num">{brl(receipt.balanceCents, app.locale)}</dd></div>
    </dl>
    <p class="field-hint">{t.receiptNoRefund}</p>
  </Modal>
{/if}
