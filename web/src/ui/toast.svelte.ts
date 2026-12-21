export interface ToastItem { id: number; text: string; error: boolean; action?: { label: string; run: () => void } }

export const toasts = $state<{ list: ToastItem[] }>({ list: [] });
let counter = 0;

export function notify(text: string, error = false, action?: ToastItem["action"]): void {
  const item: ToastItem = { id: ++counter, text, error, action };
  toasts.list = [...toasts.list, item];
  setTimeout(() => dismiss(item.id), action ? 8000 : 5200);
}
export function dismiss(id: number): void {
  toasts.list = toasts.list.filter((t) => t.id !== id);
}
