import React, { useEffect, useState } from 'react';
import {
  clearExhibitorToken,
  fetchExhibitorBrochure,
  getExhibitorToken,
  NEW_CREDENTIALS_KEY,
  saveExhibitorBrochure,
  uploadExhibitorLogo,
} from '../api/exhibitor';
import { BrochureForm } from '../components/BrochureForm';
import { BrochureLivePreview } from '../components/BrochureLivePreview';
import { BrochureFormData, getEffectiveCompanyName } from '../types/brochure';

const EMPTY_FORM: BrochureFormData = {
  crm_company_name: '',
  custom_company_name: '',
  sector: '',
  website: '',
  founded_year: '',
  headcount: '',
  address: '',
  revenue: '',
  starting_salary: '',
  public_email: '',
  public_phone: '',
  linkedin_url: '',
  instagram_url: '',
  logo_url: '',
  presentation: '',
  sought_profiles: '',
  recruitment_process: '',
  roles_offered: '',
  career_progression: '',
  abroad_positions: null,
  contract_types: [],
  other_contract_type: '',
  locations: '',
  company_status: '',
  billing_legal_name: '',
  billing_address: '',
  contract_contact_full_name: '',
  contract_contact_role: '',
  contract_contact_email: '',
  contract_contact_phone: '',
  contact_full_name: '',
  contact_email: '',
  contact_phone: '',
  booth_size: '',
  pitch_zone: null,
  speakers: [{ full_name: '', role: '' }],
};

// Champs bloquants pour enregistrer la fiche (Contrat & Stand uniquement)
const CONTRACT_REQUIRED_FIELDS: Array<{
  key: keyof BrochureFormData;
  shortLabel: string;
  label: string;
  targetId: string;
}> = [
  {
    key: 'company_status',
    shortLabel: "Statut de l'entreprise",
    label: "Le statut de l'entreprise est requis pour enregistrer.",
    targetId: 'brochure_company_status',
  },
  {
    key: 'contract_contact_full_name',
    shortLabel: 'Nom et prénom du destinataire du contrat',
    label: 'Le nom et prénom du destinataire du contrat sont requis pour enregistrer.',
    targetId: 'contract_contact_full_name',
  },
  {
    key: 'contract_contact_role',
    shortLabel: 'Fonction / poste du destinataire du contrat',
    label: 'La fonction du destinataire du contrat est requise pour enregistrer.',
    targetId: 'contract_contact_role',
  },
  {
    key: 'contract_contact_email',
    shortLabel: 'Email du destinataire du contrat',
    label: "L'adresse mail du destinataire du contrat est requise pour enregistrer.",
    targetId: 'contract_contact_email',
  },
  {
    key: 'contract_contact_phone',
    shortLabel: 'Téléphone du destinataire du contrat',
    label: 'Le téléphone du destinataire du contrat est requis pour enregistrer.',
    targetId: 'contract_contact_phone',
  },
  {
    key: 'billing_legal_name',
    shortLabel: 'Raison sociale légale',
    label: 'La raison sociale légale est requise pour enregistrer.',
    targetId: 'billing_legal_name',
  },
  {
    key: 'billing_address',
    shortLabel: 'Adresse de facturation',
    label: "L'adresse de facturation est requise pour enregistrer.",
    targetId: 'billing_address',
  },
  {
    key: 'booth_size',
    shortLabel: 'Taille du stand souhaitée',
    label: 'La taille du stand souhaitée est requise pour enregistrer.',
    targetId: 'brochure_booth_size',
  },
];

// Champs requis avant le NovaTech (non bloquants pour enregistrer)
const BEFORE_EVENT_FIELDS: Array<{
  id: string;
  shortLabel: string;
  targetId: string;
  isFilled: (d: BrochureFormData) => boolean;
}> = [
  {
    id: 'sector',
    shortLabel: "Secteur d'activité",
    targetId: 'sector',
    isFilled: (d) => d.sector.trim().length > 0,
  },
  {
    id: 'website',
    shortLabel: 'Site web',
    targetId: 'website',
    isFilled: (d) => d.website.trim().length > 0,
  },
  {
    id: 'headcount',
    shortLabel: 'Effectif',
    targetId: 'headcount',
    isFilled: (d) => d.headcount.trim().length > 0,
  },
  {
    id: 'address',
    shortLabel: 'Adresse',
    targetId: 'address',
    isFilled: (d) => d.address.trim().length > 0,
  },
  {
    id: 'logo_url',
    shortLabel: 'Logo haute définition',
    targetId: 'logo_upload_zone',
    isFilled: (d) => d.logo_url.trim().length > 0,
  },
  {
    id: 'presentation',
    shortLabel: "Présentation de l'entreprise",
    targetId: 'presentation',
    isFilled: (d) => d.presentation.trim().length > 0,
  },
  {
    id: 'contract_types',
    shortLabel: 'Types de contrat proposés',
    targetId: 'contract_types_group',
    isFilled: (d) =>
      d.contract_types.length > 0 || d.other_contract_type.trim().length > 0,
  },
  {
    id: 'roles_offered',
    shortLabel: 'Métiers proposés',
    targetId: 'roles_offered',
    isFilled: (d) => d.roles_offered.trim().length > 0,
  },
  {
    id: 'sought_profiles',
    shortLabel: 'Profils recherchés',
    targetId: 'sought_profiles',
    isFilled: (d) => d.sought_profiles.trim().length > 0,
  },
  {
    id: 'contact_full_name',
    shortLabel: 'Nom et prénom du contact interne',
    targetId: 'contact_full_name',
    isFilled: (d) => d.contact_full_name.trim().length > 0,
  },
  {
    id: 'contact_email',
    shortLabel: 'Mail du contact interne',
    targetId: 'contact_email',
    isFilled: (d) => d.contact_email.trim().length > 0,
  },
  {
    id: 'contact_phone',
    shortLabel: 'Téléphone du contact interne',
    targetId: 'contact_phone',
    isFilled: (d) => d.contact_phone.trim().length > 0,
  },
  {
    id: 'speakers',
    shortLabel: 'Au moins 1 intervenant le jour du NovaTech',
    targetId: 'speaker_name_0',
    isFilled: (d) => d.speakers.some((s) => s.full_name.trim().length > 0),
  },
];

export const Registration: React.FC = () => {
  const [data, setData] = useState<BrochureFormData>(EMPTY_FORM);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [errors, setErrors] = useState<Partial<Record<keyof BrochureFormData, string>>>({});
  const [bannerFeedback, setBannerFeedback] = useState<{
    type: 'success' | 'error';
    text: string;
    remainingBeforeEvent?: Array<{ id: string; shortLabel: string; targetId: string }>;
  } | null>(null);

  const [newCredentials, setNewCredentials] = useState<{
    company_name: string;
    company_password: string;
  } | null>(() => {
    try {
      const raw = sessionStorage.getItem(NEW_CREDENTIALS_KEY);
      return raw ? JSON.parse(raw) : null;
    } catch {
      return null;
    }
  });
  const [copiedPwd, setCopiedPwd] = useState(false);

  useEffect(() => {
    if (!getExhibitorToken()) {
      window.location.href = '/login';
      return;
    }

    fetchExhibitorBrochure()
      .then((brochure) => {
        const speakers =
          Array.isArray(brochure.speakers) && brochure.speakers.length > 0
            ? brochure.speakers
            : [{ full_name: '', role: '' }];
        setData({ ...EMPTY_FORM, ...brochure, speakers });
      })
      .catch((err) => {
        setBannerFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Impossible de charger votre dossier.',
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const completedContractCount = CONTRACT_REQUIRED_FIELDS.filter(({ key }) => {
    const val = data[key];
    return typeof val === 'string' && val.trim().length > 0;
  }).length;

  const completedBeforeEventCount = BEFORE_EVENT_FIELDS.filter((f) => f.isFilled(data)).length;

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof BrochureFormData, string>> = {};

    for (const { key, label } of CONTRACT_REQUIRED_FIELDS) {
      const value = data[key];
      if (typeof value !== 'string' || !value.trim()) {
        nextErrors[key] = label;
      }
    }

    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (
      data.contract_contact_email.trim() &&
      !emailRegex.test(data.contract_contact_email.trim())
    ) {
      nextErrors.contract_contact_email = 'Format d’adresse mail invalide.';
    }

    if (data.contact_email.trim() && !emailRegex.test(data.contact_email.trim())) {
      nextErrors.contact_email = 'Format d’adresse mail invalide.';
    }

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const jumpToField = (targetId: string) => {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if ('focus' in el && typeof (el as HTMLElement).focus === 'function') {
      (el as HTMLElement).focus();
    }
  };

  const handleSave = async () => {
    setBannerFeedback(null);
    if (!validate()) {
      setBannerFeedback({
        type: 'error',
        text: 'Certains champs requis pour enregistrer la fiche (contrat) sont manquants ou invalides :',
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSaving(true);
    try {
      const cleanedSpeakers = data.speakers
        .map((s) => ({ full_name: s.full_name.trim(), role: s.role.trim() }))
        .filter((s) => s.full_name || s.role)
        .slice(0, 8);
      const saved = await saveExhibitorBrochure({ ...data, speakers: cleanedSpeakers });
      const nextData: BrochureFormData = {
        ...data,
        ...saved,
        speakers:
          Array.isArray(saved.speakers) && saved.speakers.length > 0
            ? saved.speakers
            : [{ full_name: '', role: '' }],
      };
      setData(nextData);

      const remainingBeforeEvent = BEFORE_EVENT_FIELDS.filter((f) => !f.isFilled(nextData)).map(
        ({ id, shortLabel, targetId }) => ({ id, shortLabel, targetId })
      );

      setBannerFeedback({
        type: 'success',
        text:
          remainingBeforeEvent.length === 0
            ? 'Vos informations ont bien été enregistrées et votre dossier NovaTech est complet.'
            : 'Vos informations ont bien été enregistrées et transmises à l’équipe Genius.',
        remainingBeforeEvent,
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setBannerFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : "Erreur lors de l'enregistrement.",
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  const handleUploadLogo = async (file: File) => {
    if (file.size > 5 * 1024 * 1024) {
      setBannerFeedback({
        type: 'error',
        text: 'Le fichier logo dépasse la taille maximale autorisée de 5 Mo.',
      });
      return;
    }

    setBannerFeedback(null);
    try {
      const logoUrl = await uploadExhibitorLogo(file);
      setData((prev) => ({ ...prev, logo_url: logoUrl }));
      setBannerFeedback({
        type: 'success',
        text: 'Logo importé avec succès. Pensez à enregistrer votre fiche.',
      });
    } catch (err) {
      setBannerFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : "Échec de l'import du logo.",
      });
    }
  };

  const handleLogout = () => {
    clearExhibitorToken();
    sessionStorage.removeItem(NEW_CREDENTIALS_KEY);
    window.location.href = '/login';
  };

  const dismissCredentials = () => {
    sessionStorage.removeItem(NEW_CREDENTIALS_KEY);
    setNewCredentials(null);
  };

  if (loading) {
    return (
      <main className="portal-container">
        <p style={{ color: 'var(--text-muted)' }}>Chargement de votre espace exposant...</p>
      </main>
    );
  }

  const missingContractTargets = CONTRACT_REQUIRED_FIELDS.filter((f) => Boolean(errors[f.key]));

  return (
    <>
      <header className="portal-header">
        <div className="portal-header__inner">
          <div className="portal-brand">
            <span className="portal-brand__title">NovaTech · Espace Exposant</span>
            <span className="portal-brand__subtitle">
              {getEffectiveCompanyName(data) || 'Genius CentraleSupélec'}
            </span>
          </div>

          <div className="portal-header__actions">
            {data.updated_at && (
              <span className="save-indicator">
                Enregistré le{' '}
                {new Date(
                  data.updated_at.endsWith('Z')
                    ? data.updated_at
                    : `${data.updated_at.replace(' ', 'T')}Z`
                ).toLocaleString('fr-FR', { timeZone: 'Europe/Paris' })}
              </span>
            )}
            <a href="mailto:olivier.pan@student-cs.fr" className="btn btn-ghost btn-sm">
              Aide
            </a>
            <button type="button" className="btn btn-secondary btn-sm" onClick={handleLogout}>
              Déconnexion
            </button>
          </div>
        </div>
      </header>

      <main className="portal-container">
        {newCredentials && (
          <div
            className="card"
            style={{
              marginBottom: 20,
              borderColor: 'var(--accent)',
              background: 'var(--bg-surface)',
            }}
          >
            <div
              style={{
                display: 'flex',
                justifyContent: 'space-between',
                alignItems: 'flex-start',
                gap: 12,
                flexWrap: 'wrap',
              }}
            >
              <div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 8, marginBottom: 4 }}>
                  <span className="badge badge--success">Inscription confirmée</span>
                  <strong style={{ fontSize: '0.98rem' }}>
                    Conservez vos identifiants d'accès
                  </strong>
                </div>
                <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                  Votre demande a bien été transmise à l'équipe Genius. Utilisez ces identifiants
                  pour revenir compléter ou modifier votre fiche brochure avant le NovaTech.
                </p>
              </div>
              <button
                type="button"
                className="btn btn-ghost btn-sm"
                onClick={dismissCredentials}
              >
                Fermer
              </button>
            </div>

            <div
              style={{
                marginTop: 12,
                padding: '10px 14px',
                borderRadius: 8,
                background: 'var(--bg-subtle)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                flexWrap: 'wrap',
                gap: 12,
                fontSize: '0.88rem',
              }}
            >
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px 24px' }}>
                <span>
                  Entreprise : <strong>{newCredentials.company_name}</strong>
                </span>
                <span>
                  Mot de passe :{' '}
                  <code
                    style={{
                      padding: '2px 7px',
                      borderRadius: 5,
                      background: '#fff',
                      border: '1px solid var(--border-subtle)',
                      fontWeight: 700,
                      letterSpacing: '0.04em',
                    }}
                  >
                    {newCredentials.company_password}
                  </code>
                </span>
              </div>

              <button
                type="button"
                className="btn btn-secondary btn-sm"
                onClick={() => {
                  void navigator.clipboard?.writeText(
                    `Entreprise : ${newCredentials.company_name}\nMot de passe : ${newCredentials.company_password}`
                  );
                  setCopiedPwd(true);
                  window.setTimeout(() => setCopiedPwd(false), 2000);
                }}
              >
                {copiedPwd ? 'Identifiants copiés ✓' : 'Copier mes identifiants'}
              </button>
            </div>
          </div>
        )}

        <div
          className={`portal-banner ${data.is_locked ? 'portal-banner--locked' : ''}`}
          style={{ flexDirection: 'column', alignItems: 'stretch', gap: 12 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 12 }}>
            <div className="portal-banner__meta">
              <span>
                Dossier : <strong>{data.crm_company_name}</strong>
              </span>
            </div>

            <div style={{ display: 'flex', flexWrap: 'wrap', gap: 8, alignItems: 'center' }}>
              <span
                className={`badge tabular ${
                  completedContractCount === CONTRACT_REQUIRED_FIELDS.length
                    ? 'badge--success'
                    : 'badge--warning'
                }`}
              >
                Contrat (pour enregistrer) : {completedContractCount} /{' '}
                {CONTRACT_REQUIRED_FIELDS.length}
              </span>

              <span
                className={`badge tabular ${
                  completedBeforeEventCount === BEFORE_EVENT_FIELDS.length
                    ? 'badge--success'
                    : 'badge--neutral'
                }`}
              >
                Dossier NovaTech : {completedBeforeEventCount} / {BEFORE_EVENT_FIELDS.length}
              </span>

              {data.is_locked && (
                <span className="badge badge--warning">Saisie clôturée (lecture seule)</span>
              )}
            </div>
          </div>

          <div
            style={{
              fontSize: '0.84rem',
              lineHeight: 1.55,
              paddingTop: 10,
              borderTop: '1px solid rgba(0, 0, 0, 0.08)',
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div>
              <span className="required-pill" style={{ marginLeft: 0 }}>
                Requis pour enregistrer *
              </span>{' '}
              Seules les informations du contrat (sections <strong>03</strong> et{' '}
              <strong>05</strong>) sont indispensables pour sauvegarder votre fiche dès maintenant.
            </div>
            <div>
              <span className="before-event-pill" style={{ marginLeft: 0 }}>
                Requis avant le NovaTech
              </span>{' '}
              Ces informations sont nécessaires pour la brochure et l'organisation du jour J, mais{' '}
              <strong>n'empêchent pas d'enregistrer votre fiche</strong> et de revenir la
              compléter plus tard.
            </div>
            <div style={{ color: 'var(--text-secondary)' }}>
              Les autres champs (sans badge) sont facultatifs, mais plus votre fiche est
              complète, plus les étudiants disposeront d’informations précises pour préparer
              leurs échanges avec votre équipe.
            </div>
          </div>
        </div>

        {bannerFeedback && (
          <div
            className={`alert ${
              bannerFeedback.type === 'error' ? 'alert--error' : 'alert--success'
            }`}
            style={{
              marginBottom: 20,
              flexDirection: 'column',
              alignItems: 'flex-start',
              gap: 10,
            }}
            role="status"
          >
            <strong>{bannerFeedback.text}</strong>

            {bannerFeedback.type === 'error' && missingContractTargets.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {missingContractTargets.map((item) => (
                  <button
                    key={item.key}
                    type="button"
                    onClick={() => jumpToField(item.targetId)}
                    style={{
                      border: '1px solid #fca5a5',
                      background: '#fff',
                      color: '#b91c1c',
                      borderRadius: 6,
                      padding: '3px 9px',
                      fontSize: '0.78rem',
                      fontWeight: 600,
                      cursor: 'pointer',
                    }}
                  >
                    → {item.shortLabel}
                  </button>
                ))}
              </div>
            )}

            {bannerFeedback.type === 'success' &&
              bannerFeedback.remainingBeforeEvent &&
              bannerFeedback.remainingBeforeEvent.length > 0 && (
                <div
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 8,
                    background: '#fffbeb',
                    border: '1px solid #fde68a',
                    color: '#92400e',
                    fontSize: '0.82rem',
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 8,
                  }}
                >
                  <span>
                    Il reste{' '}
                    <strong>{bannerFeedback.remainingBeforeEvent.length} élément(s)</strong> à
                    compléter avant le NovaTech :
                  </span>
                  <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                    {bannerFeedback.remainingBeforeEvent.map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => jumpToField(item.targetId)}
                        style={{
                          border: '1px solid #fcd34d',
                          background: '#fff',
                          color: '#b45309',
                          borderRadius: 6,
                          padding: '3px 9px',
                          fontSize: '0.77rem',
                          fontWeight: 600,
                          cursor: 'pointer',
                        }}
                      >
                        → {item.shortLabel}
                      </button>
                    ))}
                  </div>
                </div>
              )}
          </div>
        )}

        <div className="portal-grid">
          <BrochureForm
            data={data}
            onChange={setData}
            onSave={handleSave}
            onUploadLogo={handleUploadLogo}
            saving={saving}
            errors={errors}
          />
          <BrochureLivePreview data={data} />
        </div>
      </main>
    </>
  );
};
