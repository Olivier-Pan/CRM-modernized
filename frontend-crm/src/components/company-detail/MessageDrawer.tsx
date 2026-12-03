import { useEffect, useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  listTemplates,
  type MessageTemplate,
  type TemplateChannel,
} from '../../api/templates';
import type { FollowUp } from '../../api/follow_ups';
import { copyText } from '../../lib/clipboard';
import { defaultDeadline } from '../../lib/exhibitorEmail';
import { MAIL_TEMPLATES } from '../../lib/mailTemplates';
import {
  CHANNEL_LABELS,
  inferDefaultChannelForContact,
  pickBestTemplateForContext,
  renderTemplateText,
} from '../../lib/templateRenderer';
import type { AuthUser, Company, Contact } from '../../types';
import CustomSelect, { type CustomSelectOption } from '../ui/CustomSelect';
import { IconCheck, IconClose } from '../ui/Icons';
import { getContactDisplayName } from './CompanyContactsSection';
import type { FollowUpChannel } from './ContactFollowUpTimeline';
import styles from './MessageDrawer.module.css';

export type MessageDrawerMode = 'outreach' | 'exhibitor';

interface MessageDrawerProps {
  open: boolean;
  mode: MessageDrawerMode;
  onModeChange: (mode: MessageDrawerMode) => void;
  onClose: () => void;
  company: Company;
  selectedContact: Contact | null;
  followUps: FollowUp[];
  me: AuthUser | null;
  editionName?: string;
  editionEventDate?: string;
  lastContactDate?: string;
  onQuickLogInteraction: (
    contactId: string,
    notes?: string,
    options?: { method?: FollowUpChannel; date?: string }
  ) => Promise<void>;
}

const CHANNEL_ORDER: TemplateChannel[] = ['linkedin', 'email', 'website_form', 'phone'];

function externalHref(url: string): string {
  return /^https?:\/\//i.test(url) ? url : `https://${url}`;
}

export default function MessageDrawer({
  open,
  mode,
  onModeChange,
  onClose,
  company,
  selectedContact,
  followUps,
  me,
  editionName,
  editionEventDate,
  lastContactDate,
  onQuickLogInteraction,
}: MessageDrawerProps) {
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [channel, setChannel] = useState<TemplateChannel>('linkedin');
  const [templateId, setTemplateId] = useState<string>('');
  const [useCommonFallback, setUseCommonFallback] = useState(false);

  const [exhibitorTemplateId, setExhibitorTemplateId] = useState(MAIL_TEMPLATES[0].id);
  const [deadline, setDeadline] = useState(() => defaultDeadline(editionEventDate));

  const [subjectDraft, setSubjectDraft] = useState('');
  const [bodyDraft, setBodyDraft] = useState('');
  const [copied, setCopied] = useState<'body' | 'subject' | null>(null);
  const [promptQuickLog, setPromptQuickLog] = useState(false);
  const [quickLogging, setQuickLogging] = useState(false);
  const [quickLogDone, setQuickLogDone] = useState(false);
  const [logError, setLogError] = useState<string | null>(null);

  useEffect(() => {
    listTemplates()
      .then(setTemplates)
      .catch(() => setTemplates([]));
  }, []);

  useEffect(() => {
    if (!open) return;
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, [open, onClose]);

  useEffect(() => {
    if (selectedContact) {
      setChannel(inferDefaultChannelForContact(selectedContact));
    }
    setPromptQuickLog(false);
    setQuickLogDone(false);
    setLogError(null);
  }, [selectedContact?.id, open]);

  const contactFollowUpCount = useMemo(() => {
    if (!selectedContact) return 0;
    return followUps.filter((f) => f.contact_id === selectedContact.id).length;
  }, [followUps, selectedContact]);

  const channelTemplates = useMemo(
    () => templates.filter((t) => t.channel === channel),
    [templates, channel]
  );

  const outreachOptions: CustomSelectOption[] = useMemo(
    () => channelTemplates.map((t) => ({ value: t.id, label: t.title })),
    [channelTemplates]
  );

  const exhibitorOptions: CustomSelectOption[] = useMemo(
    () => MAIL_TEMPLATES.map((t) => ({ value: t.id, label: t.label })),
    []
  );

  useEffect(() => {
    if (templates.length === 0) return;
    const best = pickBestTemplateForContext({
      templates,
      channel,
      contact: selectedContact,
      regularFollowUpCount: contactFollowUpCount,
      companyStatus: company.global_status,
    });
    if (best) {
      setTemplateId(best.id);
      setUseCommonFallback(false);
    }
  }, [templates, channel, selectedContact?.id, contactFollowUpCount, company.global_status]);

  const activeOutreachTemplate = useMemo(
    () =>
      channelTemplates.find((t) => t.id === templateId) ??
      channelTemplates[0] ??
      null,
    [channelTemplates, templateId]
  );

  const activeExhibitorTemplate = useMemo(
    () =>
      MAIL_TEMPLATES.find((t) => t.id === exhibitorTemplateId) ?? MAIL_TEMPLATES[0],
    [exhibitorTemplateId]
  );

  const exhibitorMail = useMemo(
    () =>
      activeExhibitorTemplate.build({
        company,
        contactEmail: selectedContact?.email,
        editionName,
        editionEventDate,
        senderName: me?.name,
        senderEmail: me?.email,
        deadline,
        lastContactDate,
      }),
    [
      activeExhibitorTemplate,
      company,
      selectedContact?.email,
      editionName,
      editionEventDate,
      me?.name,
      me?.email,
      deadline,
      lastContactDate,
    ]
  );

  useEffect(() => {
    if (mode === 'outreach') {
      if (!activeOutreachTemplate) return;
      const usePersonal =
        activeOutreachTemplate.has_personal_override && !useCommonFallback;
      const rawSubject = usePersonal
        ? activeOutreachTemplate.personal_subject ?? ''
        : activeOutreachTemplate.subject;
      const rawBody = usePersonal
        ? activeOutreachTemplate.personal_body ?? activeOutreachTemplate.body
        : activeOutreachTemplate.body;

      setSubjectDraft(
        renderTemplateText(rawSubject, { company, contact: selectedContact, me })
      );
      setBodyDraft(
        renderTemplateText(rawBody, { company, contact: selectedContact, me })
      );
    } else {
      setSubjectDraft(exhibitorMail.subject);
      setBodyDraft(exhibitorMail.body.replace(/\r\n/g, '\n'));
    }
  }, [
    mode,
    activeOutreachTemplate,
    useCommonFallback,
    company,
    selectedContact,
    me,
    exhibitorMail,
  ]);

  if (!open) return null;

  async function handleCopy(kind: 'body' | 'subject', text: string) {
    const ok = await copyText(text);
    if (!ok) return;
    setCopied(kind);
    window.setTimeout(() => setCopied(null), 1800);
    if (kind === 'body' && mode === 'outreach' && selectedContact) {
      setQuickLogDone(false);
      setLogError(null);
      setPromptQuickLog(true);
    }
  }

  async function handleConfirmQuickLog() {
    if (!selectedContact || quickLogging) return;
    setQuickLogging(true);
    setLogError(null);
    try {
      const method: FollowUpChannel =
        channel === 'linkedin'
          ? 'LinkedIn'
          : channel === 'phone'
          ? 'Appel'
          : 'Email';
      await onQuickLogInteraction(selectedContact.id, undefined, { method });
      setPromptQuickLog(false);
      setQuickLogDone(true);
    } catch (err) {
      setLogError(
        err instanceof Error ? err.message : "Impossible d'enregistrer l'échange."
      );
    } finally {
      setQuickLogging(false);
    }
  }

  const maxChars = mode === 'outreach' ? activeOutreachTemplate?.max_chars ?? null : null;
  const isOverLimit = Boolean(maxChars && bodyDraft.length > maxChars);

  const directLinkedinUrl =
    selectedContact?.linkedin_url && (mode === 'outreach' && (channel === 'linkedin' || channel === 'website_form'))
      ? externalHref(selectedContact.linkedin_url)
      : null;

  const directMailtoHref =
    selectedContact?.email && (mode === 'exhibitor' || channel === 'email')
      ? `mailto:${encodeURIComponent(selectedContact.email)}?subject=${encodeURIComponent(
          subjectDraft
        )}&body=${encodeURIComponent(bodyDraft)}`
      : null;

  return (
    <aside className={styles.drawer} aria-label="Préparer un message">
      <div className={styles.header}>
        <div className={styles.headerInfo}>
          <h2 className={styles.title}>Préparer un message</h2>
          <div className={styles.subtitle}>
            {selectedContact
              ? `Destinataire : ${getContactDisplayName(selectedContact)}`
              : company.name}
          </div>
        </div>

        <div className={styles.headerActions}>
          {directLinkedinUrl && (
            <a
              href={directLinkedinUrl}
              target="_blank"
              rel="noreferrer"
              className="crm-btn crm-btn-secondary crm-btn-sm"
            >
              {selectedContact?.contact_type === 'website_form' ? 'Formulaire' : 'LinkedIn'} &#8599;
            </a>
          )}

          {directMailtoHref && (
            <a href={directMailtoHref} className="crm-btn crm-btn-secondary crm-btn-sm">
              Ouvrir mail &#8599;
            </a>
          )}

          <button
            type="button"
            onClick={onClose}
            className="crm-icon-btn"
            aria-label="Fermer"
          >
            <IconClose size={15} />
          </button>
        </div>
      </div>

      <div className={styles.modeTabs} role="tablist">
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'outreach'}
          onClick={() => onModeChange('outreach')}
          className={`${styles.modeTab} ${
            mode === 'outreach' ? styles.modeTabActive : ''
          }`}
        >
          Prospection
        </button>
        <button
          type="button"
          role="tab"
          aria-selected={mode === 'exhibitor'}
          onClick={() => onModeChange('exhibitor')}
          className={`${styles.modeTab} ${
            mode === 'exhibitor' ? styles.modeTabActive : ''
          }`}
        >
          Accès Exposant
        </button>
      </div>

      <div className={styles.body}>
        {mode === 'outreach' ? (
          <>
            <div className={styles.channelTabs} role="group" aria-label="Canal">
              {CHANNEL_ORDER.map((ch) => (
                <button
                  key={ch}
                  type="button"
                  onClick={() => setChannel(ch)}
                  className={`${styles.channelTab} ${
                    channel === ch ? styles.channelTabActive : ''
                  }`}
                >
                  {ch === 'website_form' ? 'Formulaire' : CHANNEL_LABELS[ch]}
                </button>
              ))}
            </div>

            <div className={styles.fieldRow}>
              <div className={styles.labelRow}>
                <span className={styles.microLabel}>Modèle</span>
                <Link to="/templates" className={styles.manageLink}>
                  Gérer mes templates
                </Link>
              </div>

              <CustomSelect
                fullWidth
                ariaLabel="Choisir un modèle de message"
                value={activeOutreachTemplate?.id || ''}
                options={outreachOptions}
                placeholder="Aucun modèle disponible"
                onChange={(val) => {
                  setTemplateId(val);
                  setUseCommonFallback(false);
                }}
              />
            </div>

            {activeOutreachTemplate?.has_personal_override && (
              <div className={styles.variantRow}>
                <span>
                  Version :{' '}
                  <strong>{useCommonFallback ? 'Commune' : 'Ma version'}</strong>
                </span>
                <button
                  type="button"
                  onClick={() => setUseCommonFallback((v) => !v)}
                  className={styles.linkBtn}
                >
                  {useCommonFallback
                    ? 'Basculer sur ma version'
                    : 'Basculer sur la version commune'}
                </button>
              </div>
            )}
          </>
        ) : (
          <>
            <div className={styles.fieldRow}>
              <span className={styles.microLabel}>Modèle exposant</span>
              <CustomSelect
                fullWidth
                ariaLabel="Choisir un modèle exposant"
                value={exhibitorTemplateId}
                options={exhibitorOptions}
                onChange={setExhibitorTemplateId}
              />
            </div>

            <div className={styles.fieldRow}>
              <span className={styles.microLabel}>Date limite annoncée</span>
              <input
                type="date"
                className="crm-input"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
              />
            </div>

            {exhibitorMail.missing.length > 0 && (
              <div className={styles.warnBox}>
                À compléter avant envoi : {exhibitorMail.missing.join(', ')}.
              </div>
            )}
          </>
        )}

        {subjectDraft && (
          <div className={styles.subjectBox}>
            <div className={styles.subjectText} title={subjectDraft}>
              <strong>Objet :</strong> {subjectDraft}
            </div>
            <button
              type="button"
              onClick={() => handleCopy('subject', subjectDraft)}
              className="crm-btn crm-btn-ghost crm-btn-sm"
            >
              {copied === 'subject' ? 'Copié' : 'Copier'}
            </button>
          </div>
        )}

        <textarea
          className={`crm-input ${styles.textarea}`}
          value={bodyDraft}
          onChange={(e) => setBodyDraft(e.target.value)}
        />

        {logError && <div className={styles.errorBox}>{logError}</div>}

        {promptQuickLog && selectedContact && (
          <div className={styles.logBanner}>
            <span className={styles.logBannerText}>Message copié.</span>
            <button
              type="button"
              disabled={quickLogging}
              onClick={handleConfirmQuickLog}
              className="crm-btn crm-btn-primary crm-btn-sm"
            >
              {quickLogging
                ? 'Enregistrement…'
                : contactFollowUpCount === 0
                ? '+ Logger 1er contact'
                : `+ Logger Relance #${contactFollowUpCount}`}
            </button>
          </div>
        )}

        {quickLogDone && (
          <div className={styles.logBannerDone}>Enregistré dans l’historique ✓</div>
        )}
      </div>

      <div className={styles.footer}>
        <span
          className={`${styles.counter} tabular-nums ${
            isOverLimit ? styles.counterOver : ''
          }`}
        >
          {bodyDraft.length}
          {maxChars ? ` / ${maxChars} car.` : ' car.'}
        </span>

        <div className={styles.footerButtons}>
          <button
            type="button"
            onClick={() => handleCopy('body', bodyDraft)}
            className="crm-btn crm-btn-primary crm-btn-sm"
          >
            <IconCheck size={13} />
            <span>{copied === 'body' ? 'Message copié' : 'Copier le message'}</span>
          </button>
        </div>
      </div>
    </aside>
  );
}
