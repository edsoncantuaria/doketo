<script lang="ts">
  import flagBr from "./assets/flags/br.svg";
  import flagUs from "./assets/flags/us.svg";
  import flagEs from "./assets/flags/es.svg";

  let { value = $bindable("pt-BR"), label = "Idioma", wide = false, onchange }: {
    value?: string; label?: string; wide?: boolean;
    onchange?: (value: string) => void;
  } = $props();
  let open = $state(false);
  const options = [
    { code: "pt-BR", short: "PT", name: "Português", aria: "Português (Brasil)", flag: flagBr },
    { code: "en", short: "EN", name: "English", aria: "English (United States)", flag: flagUs },
    { code: "es", short: "ES", name: "Español", aria: "Español (España)", flag: flagEs },
  ];
  const current = $derived(options.find((o) => o.code === value) ?? options[0]);
  function pick(code: string): void {
    value = code;
    open = false;
    onchange?.(code);
  }
</script>

<div class="lang-switch" class:wide onkeydown={(e) => { if (e.key === "Escape") open = false; }} role="presentation">
  {#if wide}<span class="field-label">{label}</span>{/if}
  <button type="button" class="lang-botao" aria-haspopup="listbox" aria-expanded={open}
    aria-label={`${label}: ${current.aria}`} onclick={() => { open = !open; }}>
    <img class="lang-flag" src={current.flag} alt="" aria-hidden="true" width="20" height="15" />
    <span>{wide ? current.name : current.short}</span>
    {#if wide}<span class="lang-codigo">{current.short}</span>{/if}
    <span class="lang-seta" aria-hidden="true">▾</span>
  </button>
  {#if open}
    <div class="lang-fundo" aria-hidden="true" onclick={() => { open = false; }} role="presentation"></div>
    <div class="lang-lista" role="listbox" aria-label={label}>
      {#each options as option (option.code)}
        <button type="button" role="option" aria-selected={option.code === value}
          aria-label={option.aria} onclick={() => pick(option.code)}>
          <img class="lang-flag" src={option.flag} alt="" aria-hidden="true" width="20" height="15" />
          <span class="lang-nome">{option.name}</span>
          <span class="lang-codigo">{option.short}</span>
          {#if option.code === value}<span class="lang-ativo" aria-hidden="true">✓</span>{/if}
        </button>
      {/each}
    </div>
  {/if}
</div>
