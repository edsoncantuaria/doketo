export interface UserInfo { id: string; name: string; email: string; avatar: string; locale: string; verified: boolean }
export interface CompanyInfo { id: string; name: string; slug: string; logo: string; photo: string; plan: string }
export interface PlanInfo { name: string; priceCents: number; docsPerMonth: number; seats: number }
export interface Me {
  user: UserInfo; role: string; company: CompanyInfo;
  plans: Record<string, PlanInfo>;
  counts: { total: number; review: number; waiting: number };
  visionConfigured: boolean;
}
export interface DocItem {
  id: string; clientId: string | null; filename: string; mime: string; sizeBytes: number;
  docType: string; status: string; error: string; summary: string; needsReview: number;
  reviewedAt: string | null; createdAt: string; clientName: string | null;
  total: string | null; emitente: string | null; reviewFields: number;
}
export interface DocField {
  key: string; value: string; confidence: number; origin: string; note: string;
  corrected: boolean; status: string;
}
export interface DocDetail {
  document: DocItem;
  fields: DocField[];
  client: { id: string; name: string; photo: string } | null;
  corrections: Array<{ key: string; oldValue: string; newValue: string; createdAt: string; userName: string }>;
}
export interface ClientItem {
  id: string; name: string; taxId: string; email: string; photo: string;
  createdAt: string; documents: number;
}

export class ApiError extends Error {
  constructor(public status: number, message: string, public existingId?: string) { super(message); }
}

export async function api<T>(path: string, init: RequestInit = {}): Promise<T> {
  const res = await fetch(path, {
    ...init,
    headers: { "Content-Type": "application/json", ...(init.headers ?? {}) },
  });
  const data = (await res.json().catch(() => ({}))) as { error?: string; existingId?: string } & T;
  if (!res.ok) throw new ApiError(res.status, data.error ?? "Algo falhou. Tente de novo.", data.existingId);
  return data;
}

export function fileToBase64(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result ?? "");
      resolve(result.includes(",") ? result.slice(result.indexOf(",") + 1) : result);
    };
    reader.onerror = () => reject(new Error("Não foi possível ler esse arquivo."));
    reader.readAsDataURL(file);
  });
}

export function photoToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result ?? ""));
    reader.onerror = () => reject(new Error("Não foi possível ler essa foto."));
    reader.readAsDataURL(file);
  });
}

export const money = (value: string | null, locale: string): string => {
  if (!value) return "—";
  const num = Number(value);
  if (!Number.isFinite(num)) return value;
  return num.toLocaleString(locale, { style: "currency", currency: "BRL" });
};
export const dateFmt = (value: string, locale: string): string => {
  const date = new Date(`${value.slice(0, 10)}T12:00:00`);
  return Number.isNaN(date.getTime()) ? value : date.toLocaleDateString(locale);
};
