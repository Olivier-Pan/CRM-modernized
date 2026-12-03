import React, { useEffect, useMemo, useState } from 'react';
import { getMe } from '../api/auth';
import {
  createCommonTemplate,
  deleteCommonTemplate,
  listTemplates,
  resetMyTemplateOverride,
  saveMyTemplateOverride,
  updateCommonTemplate,
  type MessageTemplate,
  type TemplateChannel,
} from '../api/templates';
import { copyText } from '../lib/clipboard';
import {
  CHANNEL_LABELS,
  STEP_LABELS,
  TEMPLATE_VARIABLES,
} from '../lib/templateRenderer';
import type { AuthUser } from '../types';
import ConfirmModal from '../components/ui/ConfirmModal';
import Spinner from '../components/ui/Spinner';
import { IconCheck, IconPlus } from '../components/ui/Icons';
import styles from './Templates.module.css';

type FilterChannel = 'all' | TemplateChannel;

const CHANNEL_FILTERS: Array<{ id: FilterChannel; label: string }> = [
  { id: 'all', label: 'Tous' },
  { id: 'email', label: 'Email' },
  { id: 'linkedin', label: 'LinkedIn' },
  { id: 'website_form', label: 'Formulaire' },
  { id: 'phone', label: 'Téléphone' },
];

function renderHighlightedVariables(text: string): React.ReactNode {
  const parts = text.split(/(\{(?:Prénom|Nom|Entreprise|Mon prénom|Mon nom|Mon email)\})/gi);
  return parts.map((part, idx) =>
    /^\{.+\}$/.test(part) ? (
      <span key={idx} className={styles.varToken}>
        {part}
      </span>
    ) : (
      <React.Fragment key={idx}>{part}</React.Fragment>
    )
  );
}

export default function Templates() {
  const [me, setMe] = useState<AuthUser | null>(null);
  const [templates, setTemplates] = useState<MessageTemplate[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  const [channelFilter, setChannelFilter] = useState<FilterChannel>('all');
  const [selectedId, setSelectedId] = useState<string>('');
  const [viewMode, setViewMode] = useState<'personal' | 'common'>('personal');
  const [copiedKind, setCopiedKind] = useState<'body' | 'subject' | null>(null);

  // Mode édition personnelle (tout membre)
  const [editingPersonal, setEditingPersonal] = useState(false);
  const [personalSubjectDraft, setPersonalSubjectDraft] = useState('');
  const [personalBodyDraft, setPersonalBodyDraft] = useState('');
  const [savingPersonal, setSavingPersonal] = useState(false);

  // Mode création / édition modèle commun (Admin uniquement)
  const [adminMode, setAdminMode] = useState<'create' | 'edit' | null>(null);
  const [adminChannel, setAdminChannel] = useState<TemplateChannel>('email');
  const [adminStep, setAdminStep] = useState('first_contact');
  const [adminTitle, setAdminTitle] = useState('');
  const [adminSubject, setAdminSubject] = useState('');
  const [adminBody, setAdminBody] = useState('');
  const [adminMaxChars, setAdminMaxChars] = useState('');
  const [savingAdmin, setSavingAdmin] = useState(false);

  const [confirmDeleteOpen, setConfirmDeleteOpen] = useState(false);
  const [deleting, setDeleting] = useState(false);

  const isAdmin = me?.role?.toLowerCase() === 'admin' || Boolean(me?.is_admin);

  useEffect(() => {
    setLoading(true);
    Promise.all([listTemplates(), getMe()])
      .then(([tpls, user]) => {
        setTemplates(tpls);
        setMe(user);
        if (tpls.length > 0) {
          setSelectedId(tpls[0].id);
          setViewMode(tpls[0].has_personal_override ? 'personal' : 'common');
        }
      })
      .catch((err) => setError(err instanceof Error ? err.message : 'Erreur de chargement'))
      .finally(() => setLoading(false));
  }, []);

  const filteredTemplates = useMemo(() => {
    if (channelFilter === 'all') return templates;
    return templates.filter((t) => t.channel === channelFilter);
  }, [templates, channelFilter]);

  const selectedTemplate = useMemo(
    () =>
      filteredTemplates.find((t) => t.id === selectedId) ??
      templates.find((t) => t.id === selectedId) ??
      filteredTemplates[0] ??
      null,
    [filteredTemplates, templates, selectedId]
  );

  function selectTemplate(tpl: MessageTemplate) {
    setSelectedId(tpl.id);
    setViewMode(tpl.has_personal_override ? 'personal' : 'common');
    setEditingPersonal(false);
    setAdminMode(null);
    setCopiedKind(null);
  }

  async function handleCopy(kind: 'body' | 'subject', text: string) {
    const ok = await copyText(text);
    if (!ok) {
      alert('Copie impossible.');
      return;
    }
    setCopiedKind(kind);
    window.setTimeout(() => setCopiedKind(null), 1800);
  }

  function startPersonalEdit(tpl: MessageTemplate) {
    setAdminMode(null);
    setEditingPersonal(true);
    setPersonalSubjectDraft(
      tpl.has_personal_override ? tpl.personal_subject ?? '' : tpl.subject
    );
    setPersonalBodyDraft(
      tpl.has_personal_override ? tpl.personal_body ?? tpl.body : tpl.body
    );
  }

  async function handleSavePersonal(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTemplate) return;
    setSavingPersonal(true);
    try {
      const updated = await saveMyTemplateOverride(selectedTemplate.id, {
        subject: personalSubjectDraft,
        body: personalBodyDraft,
      });
      setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setEditingPersonal(false);
      setViewMode('personal');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde');
    } finally {
      setSavingPersonal(false);
    }
  }

  async function handleResetPersonal() {
    if (!selectedTemplate) return;
    setSavingPersonal(true);
    try {
      const updated = await resetMyTemplateOverride(selectedTemplate.id);
      setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      setEditingPersonal(false);
      setViewMode('common');
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erreur lors de la réinitialisation');
    } finally {
      setSavingPersonal(false);
    }
  }

  function openAdminCreate() {
    setEditingPersonal(false);
    setAdminMode('create');
    setAdminChannel(channelFilter === 'all' ? 'email' : channelFilter);
    setAdminStep('first_contact');
    setAdminTitle('');
    setAdminSubject('');
    setAdminBody('');
    setAdminMaxChars('');
  }

  function openAdminEdit(tpl: MessageTemplate) {
    setEditingPersonal(false);
    setAdminMode('edit');
    setAdminChannel(tpl.channel);
    setAdminStep(tpl.step);
    setAdminTitle(tpl.title);
    setAdminSubject(tpl.subject);
    setAdminBody(tpl.body);
    setAdminMaxChars(tpl.max_chars ? String(tpl.max_chars) : '');
  }

  async function handleSaveAdmin(e: React.FormEvent) {
    e.preventDefault();
    setSavingAdmin(true);
    try {
      const parsedMax = adminMaxChars.trim() ? Number(adminMaxChars.trim()) : null;
      const payload = {
        channel: adminChannel,
        step: adminStep,
        title: adminTitle,
        subject: adminSubject,
        body: adminBody,
        max_chars: parsedMax && Number.isFinite(parsedMax) ? parsedMax : null,
      };

      if (adminMode === 'create') {
        const created = await createCommonTemplate(payload);
        setTemplates((prev) => [...prev, created]);
        setSelectedId(created.id);
        setViewMode('common');
      } else if (adminMode === 'edit' && selectedTemplate) {
        const updated = await updateCommonTemplate(selectedTemplate.id, payload);
        setTemplates((prev) => prev.map((t) => (t.id === updated.id ? updated : t)));
      }
      setAdminMode(null);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erreur lors de la sauvegarde');
    } finally {
      setSavingAdmin(false);
    }
  }

  if (loading) {
    return (
      <div className="crm-page">
        <Spinner label="Chargement des modèles de messages…" />
      </div>
    );
  }

  if (error) {
    return (
      <div className="crm-page">
        <div
          style={{
            padding: '12px 16px',
            borderRadius: 8,
            background: 'var(--status-danger-bg)',
            border: '1px solid var(--status-danger-border)',
            color: 'var(--status-danger-text)',
            fontSize: 13.5,
          }}
        >
          <strong>Erreur :</strong> {error}
        </div>
      </div>
    );
  }

  const showingPersonal =
    Boolean(selectedTemplate?.has_personal_override) && viewMode === 'personal';
  const displayedSubject = selectedTemplate
    ? showingPersonal
      ? selectedTemplate.personal_subject ?? ''
      : selectedTemplate.subject
    : '';
  const displayedBody = selectedTemplate
    ? showingPersonal
      ? selectedTemplate.personal_body ?? selectedTemplate.body
      : selectedTemplate.body
    : '';

  return (
    <div className="crm-page">
      <div className={styles.header}>
        <div>
          <h1 className={styles.title}>Templates de prospection</h1>
          <p className={styles.subtitle}>
            Modèles communs à l'équipe par canal — personnalise librement ta propre version privée
            sans modifier l'original.
          </p>
        </div>

        {isAdmin && (
          <button
            type="button"
            onClick={openAdminCreate}
            className="crm-btn crm-btn-primary crm-btn-sm"
          >
            <IconPlus size={13} />
            <span>Nouveau modèle commun</span>
          </button>
        )}
      </div>

      <div className={styles.grid}>
        {/* Colonne gauche : Filtres + Catalogue */}
        <div className={styles.sidebar}>
          <div className={styles.filterRow}>
            {CHANNEL_FILTERS.map((f) => (
              <button
                key={f.id}
                type="button"
                onClick={() => setChannelFilter(f.id)}
                className={`${styles.filterPill} ${
                  channelFilter === f.id ? styles.filterPillActive : ''
                }`}
              >
                {f.label}
              </button>
            ))}
          </div>

          <div className={styles.list}>
            {filteredTemplates.map((tpl) => {
              const active = selectedTemplate?.id === tpl.id && adminMode !== 'create';
              return (
                <button
                  key={tpl.id}
                  type="button"
                  onClick={() => selectTemplate(tpl)}
                  className={`${styles.itemBtn} ${active ? styles.itemBtnActive : ''}`}
                >
                  <div className={styles.itemTop}>
                    <span className={styles.channelTag}>
                      {CHANNEL_LABELS[tpl.channel] || tpl.channel}
                    </span>
                    {tpl.has_personal_override && (
                      <span className={styles.customBadge}>Ma version</span>
                    )}
                  </div>
                  <div className={styles.itemTitle}>{tpl.title}</div>
                  <div className={styles.itemMeta}>
                    {STEP_LABELS[tpl.step] || tpl.step}
                    {tpl.max_chars ? ` · max ${tpl.max_chars} car.` : ''}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        {/* Panneau droit : Éditeur Admin OU Détail / Édition personnelle */}
        {adminMode ? (
          <form onSubmit={handleSaveAdmin} className={`crm-card ${styles.detailCard}`}>
            <div className={styles.detailTop}>
              <h2 className={styles.detailTitle}>
                {adminMode === 'create'
                  ? 'Publier un nouveau modèle commun'
                  : 'Modifier le modèle commun'}
              </h2>
            </div>

            <div className={styles.editorStack}>
              <div className={styles.editorGrid}>
                <label className={styles.fieldLabel}>
                  Canal *
                  <select
                    className="crm-select"
                    value={adminChannel}
                    onChange={(e) => setAdminChannel(e.target.value as TemplateChannel)}
                  >
                    {Object.entries(CHANNEL_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>

                <label className={styles.fieldLabel}>
                  Étape *
                  <select
                    className="crm-select"
                    value={adminStep}
                    onChange={(e) => setAdminStep(e.target.value)}
                  >
                    {Object.entries(STEP_LABELS).map(([k, v]) => (
                      <option key={k} value={k}>
                        {v}
                      </option>
                    ))}
                  </select>
                </label>

                <label className={styles.fieldLabel}>
                  Limite caractères (optionnel)
                  <input
                    type="number"
                    min={50}
                    max={5000}
                    className="crm-input"
                    placeholder="Ex. 200 ou 300"
                    value={adminMaxChars}
                    onChange={(e) => setAdminMaxChars(e.target.value)}
                  />
                </label>
              </div>

              <label className={styles.fieldLabel}>
                Titre du modèle *
                <input
                  required
                  className="crm-input"
                  placeholder="Ex. 1er contact — Interlocuteur identifié"
                  value={adminTitle}
                  onChange={(e) => setAdminTitle(e.target.value)}
                />
              </label>

              {(adminChannel === 'email' || adminChannel === 'website_form') && (
                <label className={styles.fieldLabel}>
                  Objet (optionnel)
                  <input
                    className="crm-input"
                    placeholder="Ex. Partenariat Forum NovaTech — {Entreprise}"
                    value={adminSubject}
                    onChange={(e) => setAdminSubject(e.target.value)}
                  />
                </label>
              )}

              <div className={styles.variablesBar}>
                <span>Insérer :</span>
                {TEMPLATE_VARIABLES.map((v) => (
                  <button
                    key={v.token}
                    type="button"
                    title={v.label}
                    onClick={() =>
                      setAdminBody((prev) =>
                        prev ? `${prev}${prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' '}${v.token}` : v.token
                      )
                    }
                    className={styles.varChipBtn}
                  >
                    {v.token}
                  </button>
                ))}
              </div>

              <label className={styles.fieldLabel}>
                Message commun *
                <textarea
                  required
                  className={`crm-input ${styles.textarea}`}
                  value={adminBody}
                  onChange={(e) => setAdminBody(e.target.value)}
                />
              </label>
            </div>

            <div className={styles.actionsBar}>
              <div className={styles.actionsLeft}>
                <button
                  type="submit"
                  disabled={savingAdmin}
                  className="crm-btn crm-btn-primary crm-btn-sm"
                >
                  {savingAdmin ? 'Publication…' : 'Publier pour toute l’équipe'}
                </button>
                <button
                  type="button"
                  onClick={() => setAdminMode(null)}
                  className="crm-btn crm-btn-ghost crm-btn-sm"
                >
                  Annuler
                </button>
              </div>
            </div>
          </form>
        ) : selectedTemplate ? (
          <div className={`crm-card ${styles.detailCard}`}>
            <div className={styles.detailTop}>
              <div>
                <div className={styles.detailBadges}>
                  <span className={styles.pillNeutral}>
                    {CHANNEL_LABELS[selectedTemplate.channel] || selectedTemplate.channel}
                  </span>
                  <span className={styles.pillNeutral}>
                    {STEP_LABELS[selectedTemplate.step] || selectedTemplate.step}
                  </span>
                  {selectedTemplate.max_chars && (
                    <span className={`${styles.pillLimit} tabular-nums`}>
                      Limite : {selectedTemplate.max_chars} car.
                    </span>
                  )}
                </div>
                <h2 className={styles.detailTitle}>{selectedTemplate.title}</h2>
              </div>

              {selectedTemplate.has_personal_override && !editingPersonal && (
                <div className={styles.versionSwitch} role="group" aria-label="Version affichée">
                  <button
                    type="button"
                    onClick={() => setViewMode('personal')}
                    className={`${styles.versionTab} ${
                      viewMode === 'personal' ? styles.versionTabActive : ''
                    }`}
                  >
                    Ma version
                  </button>
                  <button
                    type="button"
                    onClick={() => setViewMode('common')}
                    className={`${styles.versionTab} ${
                      viewMode === 'common' ? styles.versionTabActive : ''
                    }`}
                  >
                    Version commune
                  </button>
                </div>
              )}
            </div>

            {editingPersonal ? (
              <form onSubmit={handleSavePersonal} className={styles.editorStack}>
                {(selectedTemplate.channel === 'email' ||
                  selectedTemplate.channel === 'website_form') && (
                  <label className={styles.fieldLabel}>
                    Mon objet personnalisé
                    <input
                      className="crm-input"
                      value={personalSubjectDraft}
                      onChange={(e) => setPersonalSubjectDraft(e.target.value)}
                    />
                  </label>
                )}

                <div className={styles.variablesBar}>
                  <span>Variables disponibles :</span>
                  {TEMPLATE_VARIABLES.map((v) => (
                    <button
                      key={v.token}
                      type="button"
                      title={v.label}
                      onClick={() =>
                        setPersonalBodyDraft((prev) =>
                          prev
                            ? `${prev}${prev.endsWith(' ') || prev.endsWith('\n') ? '' : ' '}${v.token}`
                            : v.token
                        )
                      }
                      className={styles.varChipBtn}
                    >
                      {v.token}
                    </button>
                  ))}
                </div>

                <label className={styles.fieldLabel}>
                  Ma version personnelle (visible uniquement par toi)
                  <textarea
                    required
                    className={`crm-input ${styles.textarea}`}
                    value={personalBodyDraft}
                    onChange={(e) => setPersonalBodyDraft(e.target.value)}
                  />
                </label>

                <div className={styles.actionsBar}>
                  <div className={styles.actionsLeft}>
                    <button
                      type="submit"
                      disabled={savingPersonal}
                      className="crm-btn crm-btn-primary crm-btn-sm"
                    >
                      {savingPersonal ? 'Enregistrement…' : 'Enregistrer ma version'}
                    </button>
                    <button
                      type="button"
                      onClick={() => setEditingPersonal(false)}
                      className="crm-btn crm-btn-ghost crm-btn-sm"
                    >
                      Annuler
                    </button>
                  </div>

                  {selectedTemplate.has_personal_override && (
                    <button
                      type="button"
                      disabled={savingPersonal}
                      onClick={handleResetPersonal}
                      className="crm-btn crm-btn-ghost-danger crm-btn-sm"
                    >
                      Rétablir la version commune
                    </button>
                  )}
                </div>
              </form>
            ) : (
              <>
                {displayedSubject && (
                  <div className={styles.subjectBox}>
                    <div className={styles.subjectText}>
                      <span className={styles.subjectLabel}>Objet :</span>
                      {renderHighlightedVariables(displayedSubject)}
                    </div>
                    <button
                      type="button"
                      onClick={() => handleCopy('subject', displayedSubject)}
                      className="crm-btn crm-btn-ghost crm-btn-sm"
                    >
                      {copiedKind === 'subject' ? 'Copié' : 'Copier'}
                    </button>
                  </div>
                )}

                <div className={styles.bodyBox}>{renderHighlightedVariables(displayedBody)}</div>

                <div className={styles.actionsBar}>
                  <div className={styles.actionsLeft}>
                    <button
                      type="button"
                      onClick={() => handleCopy('body', displayedBody)}
                      className="crm-btn crm-btn-primary crm-btn-sm"
                    >
                      <IconCheck size={13} />
                      <span>{copiedKind === 'body' ? 'Modèle copié' : 'Copier le modèle'}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => startPersonalEdit(selectedTemplate)}
                      className="crm-btn crm-btn-secondary crm-btn-sm"
                    >
                      {selectedTemplate.has_personal_override
                        ? 'Modifier ma version'
                        : 'Personnaliser pour moi'}
                    </button>

                    {selectedTemplate.has_personal_override && (
                      <button
                        type="button"
                        disabled={savingPersonal}
                        onClick={handleResetPersonal}
                        className="crm-btn crm-btn-ghost crm-btn-sm"
                      >
                        Rétablir défaut
                      </button>
                    )}

                    {copiedKind && (
                      <span className={styles.copiedStatus}>
                        {copiedKind === 'body' ? 'Copié dans le presse-papiers' : 'Objet copié'}
                      </span>
                    )}
                  </div>

                  <div className={styles.actionsRight}>
                    <span
                      className={`${styles.charCount} tabular-nums ${
                        selectedTemplate.max_chars &&
                        displayedBody.length > selectedTemplate.max_chars
                          ? styles.charCountOver
                          : ''
                      }`}
                    >
                      {displayedBody.length}
                      {selectedTemplate.max_chars ? ` / ${selectedTemplate.max_chars}` : ''} car.
                    </span>

                    {isAdmin && (
                      <>
                        <button
                          type="button"
                          onClick={() => openAdminEdit(selectedTemplate)}
                          className="crm-btn crm-btn-ghost crm-btn-sm"
                        >
                          Éditer (Admin)
                        </button>
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteOpen(true)}
                          className="crm-btn crm-btn-ghost-danger crm-btn-sm"
                        >
                          Supprimer
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </>
            )}
          </div>
        ) : null}
      </div>

      <ConfirmModal
        open={confirmDeleteOpen}
        title="Supprimer ce modèle commun"
        message={`Voulez-vous supprimer définitivement « ${selectedTemplate?.title ?? ''} » pour toute l'équipe ?`}
        confirmLabel="Supprimer"
        loading={deleting}
        onCancel={() => setConfirmDeleteOpen(false)}
        onConfirm={async () => {
          if (!selectedTemplate) return;
          setDeleting(true);
          try {
            await deleteCommonTemplate(selectedTemplate.id);
            const next = templates.filter((t) => t.id !== selectedTemplate.id);
            setTemplates(next);
            setSelectedId(next[0]?.id ?? '');
            setConfirmDeleteOpen(false);
          } catch (err) {
            alert(err instanceof Error ? err.message : 'Erreur de suppression');
          } finally {
            setDeleting(false);
          }
        }}
      />
    </div>
  );
}
