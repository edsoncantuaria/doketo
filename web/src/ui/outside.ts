/** Ação: chama o callback quando o clique ou o foco cai fora do elemento. */
export function outside(node: HTMLElement, callback: () => void) {
  const handle = (event: Event): void => {
    if (!node.contains(event.target as Node)) callback();
  };
  document.addEventListener("mousedown", handle, true);
  return { destroy: () => document.removeEventListener("mousedown", handle, true) };
}
