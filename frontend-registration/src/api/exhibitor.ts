import { BoothSize, BrochureFormData, CompanyStatus } from '../types/brochure';

const TOKEN_KEY = 'novatech_exhibitor_token';
export const NEW_CREDENTIALS_KEY = 'novatech_new_credentials';

export function getExhibitorToken(): string | null {
  return localStorage.getItem(TOKEN_KEY);
}

export function setExhibitorToken(token: string): void {
  localStorage.setItem(TOKEN_KEY, token);
}

export function clearExhibitorToken(): void {
  localStorage.removeItem(TOKEN_KEY);
}

async function request<T>(url: string, options: RequestInit = {}): Promise<T> {
  const token = getExhibitorToken();
  const headers = new Headers(options.headers);
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }
  if (!(options.body instanceof FormData) && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }

  const res = await fetch(url, { ...options, headers });
  if (res.status === 401) {
    clearExhibitorToken();
    window.location.href = '/login';
    throw new Error('Session expirée');
  }
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || `Erreur HTTP ${res.status}`);
  }
  return res.json();
}

export async function loginExhibitor(companyName: string, password: string): Promise<string> {
  const res = await fetch('/api/exhibitor/login', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify({ company_name: companyName, password }),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || 'Identifiants incorrects.');
  }
  const data = (await res.json()) as { token: string };
  setExhibitorToken(data.token);
  return data.token;
}

export interface RegisterExhibitorPayload {
  company_name: string;
  sector: string;
  website: string;
  company_status: Exclude<CompanyStatus, ''>;
  booth_size: Exclude<BoothSize, ''>;
  pitch_zone: boolean;
  billing_legal_name: string;
  billing_address: string;
  contract_contact_full_name: string;
  contract_contact_role: string;
  contract_contact_email: string;
  contract_contact_phone: string;
  same_as_contract_contact: boolean;
  contact_full_name: string;
  contact_email: string;
  contact_phone: string;
  accepted_terms: boolean;
  website_confirm: string;
}

export interface RegisterExhibitorResponse {
  token: string;
  company_id: string;
  company_name: string;
  company_password: string;
}

export async function registerExhibitor(
  payload: RegisterExhibitorPayload
): Promise<RegisterExhibitorResponse> {
  const res = await fetch('/api/exhibitor/register', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(payload),
  });
  if (!res.ok) {
    const text = await res.text();
    throw new Error(text || "Erreur lors de l'inscription.");
  }
  const data = (await res.json()) as RegisterExhibitorResponse;
  setExhibitorToken(data.token);
  sessionStorage.setItem(
    NEW_CREDENTIALS_KEY,
    JSON.stringify({
      company_name: data.company_name,
      company_password: data.company_password,
    })
  );
  return data;
}

export function fetchExhibitorBrochure(): Promise<BrochureFormData> {
  return request<BrochureFormData>('/api/exhibitor/brochure');
}

export function saveExhibitorBrochure(payload: BrochureFormData): Promise<BrochureFormData> {
  return request<BrochureFormData>('/api/exhibitor/brochure', {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function uploadExhibitorLogo(file: File): Promise<string> {
  const formData = new FormData();
  formData.append('logo', file);
  const res = await request<{ logo_url: string }>('/api/exhibitor/logo', {
    method: 'POST',
    body: formData,
  });
  return res.logo_url;
}
