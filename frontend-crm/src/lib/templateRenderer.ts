import type { MessageTemplate, TemplateChannel } from '../api/templates';
import type { AuthUser, Company, Contact } from '../types';

export const CHANNEL_LABELS: Record<TemplateChannel, string> = {
  email: 'Email',
  linkedin: 'LinkedIn',
  website_form: 'Formulaire web',
  phone: 'Téléphone',
};

export const STEP_LABELS: Record<string, string> = {
  first_contact: '1er contact',
  follow_up_1: 'Relance #1',
  follow_up_2: 'Relance #2',
  proposal: 'Plaquette / Offre',
  invite_200: 'Invitation 200 car.',
  invite_300: 'Invitation 300 car.',
  voicemail: 'Message vocal',
};

export const TEMPLATE_VARIABLES: Array<{ token: string; label: string }> = [
  { token: '{Prénom}', label: 'Prénom du contact' },
  { token: '{Nom}', label: 'Nom du contact' },
  { token: '{Entreprise}', label: 'Nom de l’entreprise' },
  { token: '{Mon prénom}', label: 'Ton prénom' },
  { token: '{Mon nom}', label: 'Ton nom complet' },
  { token: '{Mon email}', label: 'Ton email' },
];

export interface RenderContext {
  company?: Company | null;
  contact?: Contact | null;
  me?: AuthUser | null;
}

export function renderTemplateText(raw: string, ctx: RenderContext): string {
  const firstName =
    ctx.contact?.contact_type === 'person' ? (ctx.contact.first_name || '').trim() : '';
  const lastName =
    ctx.contact?.contact_type === 'person' ? (ctx.contact.last_name || '').trim() : '';
  const companyName = (ctx.company?.name || '').trim();
  const fullSenderName = (ctx.me?.name || '').trim();
  const senderFirstName = fullSenderName.split(/\s+/)[0] || '';
  const senderEmail = (ctx.me?.email || '').trim();

  let out = raw;

  // Si {Prénom} est absent, transforme proprement "Bonjour {Prénom}," en "Bonjour,"
  if (!firstName) {
    out = out.replace(/Bonjour\s+\{Prénom\}\s*,/gi, 'Bonjour,');
    out = out.replace(/Bonjour\s+\{Prénom\}/gi, 'Bonjour');
  }

  const replacements: Array<[RegExp, string]> = [
    [/\{Prénom\}/gi, firstName || '[Prénom]'],
    [/\{Nom\}/gi, lastName || '[Nom]'],
    [/\{Entreprise\}/gi, companyName || '[Entreprise]'],
    [/\{Mon prénom\}/gi, senderFirstName || '[Mon prénom]'],
    [/\{Mon nom\}/gi, fullSenderName || '[Mon nom]'],
    [/\{Mon email\}/gi, senderEmail || '[Mon email]'],
  ];

  for (const [pattern, value] of replacements) {
    out = out.replace(pattern, value);
  }

  return out;
}

export function inferDefaultChannelForContact(contact?: Contact | null): TemplateChannel {
  if (!contact) return 'email';
  if (contact.contact_type === 'website_form') return 'website_form';
  if (contact.contact_type === 'company_linkedin') return 'linkedin';
  if (contact.linkedin_url && !contact.email) return 'linkedin';
  return 'email';
}

export function pickBestTemplateForContext(params: {
  templates: MessageTemplate[];
  channel: TemplateChannel;
  contact?: Contact | null;
  regularFollowUpCount: number;
  companyStatus?: string;
}): MessageTemplate | null {
  const { templates, channel, contact, regularFollowUpCount, companyStatus } = params;
  const byChannel = templates.filter((t) => t.channel === channel);
  if (byChannel.length === 0) return templates[0] ?? null;

  if (channel === 'email') {
    if (companyStatus === 'InDiscussion') {
      const prop = byChannel.find((t) => t.step === 'proposal');
      if (prop) return prop;
    }
    if (regularFollowUpCount >= 2) {
      const f2 = byChannel.find((t) => t.step === 'follow_up_2');
      if (f2) return f2;
    }
    if (regularFollowUpCount === 1) {
      const f1 = byChannel.find((t) => t.step === 'follow_up_1');
      if (f1) return f1;
    }
    if (contact?.contact_type === 'generic_email') {
      const gen = byChannel.find((t) => t.id === 'tpl-email-first-generic');
      if (gen) return gen;
    }
    return byChannel.find((t) => t.step === 'first_contact') ?? byChannel[0];
  }

  if (channel === 'linkedin') {
    if (regularFollowUpCount >= 1) {
      const f1 = byChannel.find((t) => t.step === 'follow_up_1');
      if (f1) return f1;
    }
    // Par défaut sur un nouveau contact LinkedIn : note d'invitation 200 car.
    return (
      byChannel.find((t) => t.step === 'invite_200') ??
      byChannel.find((t) => t.step === 'first_contact') ??
      byChannel[0]
    );
  }

  return byChannel[0];
}
