import { apiFetch } from './client';

export type TemplateChannel = 'email' | 'linkedin' | 'website_form' | 'phone';

export interface MessageTemplate {
  id: string;
  channel: TemplateChannel;
  step: string;
  title: string;
  subject: string;
  body: string;
  max_chars: number | null;
  sort_order: number;
  updated_at?: string | null;
  personal_subject?: string | null;
  personal_body?: string | null;
  personal_updated_at?: string | null;
  has_personal_override: boolean;
}

export interface UpsertCommonTemplatePayload {
  channel: TemplateChannel;
  step: string;
  title: string;
  subject: string;
  body: string;
  max_chars: number | null;
}

export async function listTemplates(): Promise<MessageTemplate[]> {
  return apiFetch<MessageTemplate[]>('/templates');
}

export async function createCommonTemplate(
  payload: UpsertCommonTemplatePayload
): Promise<MessageTemplate> {
  return apiFetch<MessageTemplate>('/templates', {
    method: 'POST',
    body: JSON.stringify(payload),
  });
}

export async function updateCommonTemplate(
  id: string,
  payload: UpsertCommonTemplatePayload
): Promise<MessageTemplate> {
  return apiFetch<MessageTemplate>(`/templates/${id}`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function deleteCommonTemplate(id: string): Promise<void> {
  return apiFetch<void>(`/templates/${id}`, {
    method: 'DELETE',
  });
}

export async function saveMyTemplateOverride(
  id: string,
  payload: { subject: string; body: string }
): Promise<MessageTemplate> {
  return apiFetch<MessageTemplate>(`/templates/${id}/override`, {
    method: 'PUT',
    body: JSON.stringify(payload),
  });
}

export async function resetMyTemplateOverride(id: string): Promise<MessageTemplate> {
  return apiFetch<MessageTemplate>(`/templates/${id}/override`, {
    method: 'DELETE',
  });
}
