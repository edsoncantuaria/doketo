import { ApiError, api, type ClientItem, type DocDetail, type DocItem, type Me } from "./api";
import { dictionaries, type Locale } from "./i18n";
import { notify } from "./ui/toast.svelte";

export type View = "inbox" | "clients" | "export" | "billing" | "activity" | "account";
export interface Filters { q: string; types: string[]; states: string[]; clientId: string }

export const app = $state({
  locale: "pt-BR" as Locale,
  me: null as Me | null,
  documents: [] as DocItem[],
  clients: [] as ClientItem[],
  selectedId: "",
  detail: null as DocDetail | null,
  view: "inbox" as View,
  filters: { q: "", types: [], states: [], clientId: "" } as Filters,
  railCollapsed: typeof localStorage !== "undefined" && localStorage.getItem("rail") === "1",
  fieldsCollapsed: typeof localStorage !== "undefined" && localStorage.getItem("fields") === "1",
});

export const dict = () => dictionaries[app.locale];

export function setLocale(next: Locale): void {
  app.locale = next;
  document.documentElement.lang = next;
}
export function toggleRail(): void {
  app.railCollapsed = !app.railCollapsed;
  localStorage.setItem("rail", app.railCollapsed ? "1" : "0");
}
export function toggleFields(): void {
  app.fieldsCollapsed = !app.fieldsCollapsed;
  localStorage.setItem("fields", app.fieldsCollapsed ? "1" : "0");
}

export function errorText(err: unknown): string {
  return err instanceof Error ? err.message : dict().genericError;
}
export function fail(err: unknown): void {
  notify(errorText(err), true);
}

export async function loadDocuments(): Promise<void> {
  const f = app.filters;
  const params = new URLSearchParams();
  if (f.q.trim()) params.set("q", f.q.trim());
  if (f.clientId) params.set("clientId", f.clientId);
  const archivedOnly = f.states.includes("archived");
  if (archivedOnly) params.set("status", "archived");
  let docs = (await api<{ documents: DocItem[] }>(`/api/documents?${params.toString()}`)).documents;
  // Tipo e estado aceitam vários chips; o servidor filtra um por vez, então o recorte múltiplo fecha aqui.
  const realStates = f.states.filter((s) => s !== "archived");
  if (realStates.length > 0 && !archivedOnly) docs = docs.filter((d) => realStates.includes(d.status));
  if (f.types.length > 0) docs = docs.filter((d) => f.types.includes(d.docType));
  app.documents = docs;
}
export async function loadDetail(id: string): Promise<void> {
  app.selectedId = id;
  try {
    app.detail = await api<DocDetail>(`/api/documents/${id}`);
  } catch {
    app.detail = null;
    app.selectedId = "";
  }
}
export async function loadMe(): Promise<void> {
  app.me = await api<Me>("/api/me");
  if (!localStorage.getItem("locale-chosen")) setLocale((app.me.user.locale as Locale) || "pt-BR");
}
export async function refresh(): Promise<void> {
  await loadMe();
  await loadDocuments();
  app.clients = (await api<{ clients: ClientItem[] }>("/api/clients")).clients;
  if (app.selectedId) {
    if (app.documents.some((d) => d.id === app.selectedId)) await loadDetail(app.selectedId);
    else { app.detail = null; app.selectedId = ""; }
  }
}

export function chooseLocale(next: Locale): void {
  localStorage.setItem("locale-chosen", "1");
  setLocale(next);
}
export function canEdit(): boolean {
  const role = app.me?.role;
  return role === "editor" || role === "admin" || role === "owner";
}
export function canAdmin(): boolean {
  return app.me?.role === "admin" || app.me?.role === "owner";
}
export function isDuplicate(err: unknown): err is ApiError {
  return err instanceof ApiError && Boolean(err.existingId);
}
