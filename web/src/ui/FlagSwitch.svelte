<script lang="ts">
  import flagBr from "../assets/flags/br.svg";
  import flagUs from "../assets/flags/us.svg";
  import flagEs from "../assets/flags/es.svg";
  import type { Locale } from "../i18n";

  let { value, label, onchange }: { value: Locale; label: string; onchange: (value: Locale) => void } = $props();
  const options: Array<{ code: Locale; short: string; aria: string; flag: string }> = [
    { code: "pt-BR", short: "PT", aria: "Português (Brasil)", flag: flagBr },
    { code: "en", short: "EN", aria: "English (United States)", flag: flagUs },
    { code: "es", short: "ES", aria: "Español (España)", flag: flagEs },
  ];
</script>

<div class="seg flags" role="radiogroup" aria-label={label}>
  {#each options as option (option.code)}
    <button type="button" role="radio" aria-checked={option.code === value} aria-label={option.aria}
      onclick={() => onchange(option.code)}>
      <img src={option.flag} alt="" width="20" height="15" /><span>{option.short}</span>
    </button>
  {/each}
</div>
