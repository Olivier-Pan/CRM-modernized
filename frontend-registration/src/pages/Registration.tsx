import React, { useEffect, useState } from 'react';
import {
  clearExhibitorToken,
  fetchExhibitorBrochure,
  getExhibitorToken,
  NEW_CREDENTIALS_KEY,
  saveExhibitorBrochure,
  uploadExhibitorLogo,
} from '../api/exhibitor';
import { BrochureStepTwoForm, ContractStepForm } from '../components/BrochureForm';
import { BrochureLivePreview } from '../components/BrochureLivePreview';
import {
  BOOTH_LABELS,
  BrochureFormData,
  COMPANY_STATUS_LABELS,
  getBoothPriceLabel,
  getEffectiveCompanyName,
  isContractComplete,
} from '../types/brochure';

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

const CONTRACT_FIELDS: Array<{
  key: keyof BrochureFormData;
  shortLabel: string;
  label: string;
  targetId: string;
}> = [
  {
    key: 'company_status',
    shortLabel: "Statut de l'entreprise",
    label: "Veuillez sélectionner le statut de votre entreprise.",
    targetId: 'brochure_company_status',
  },
  {
    key: 'booth_size',
    shortLabel: 'Taille du stand souhaitée',
    label: 'Veuillez choisir une formule de stand.',
    targetId: 'brochure_booth_size',
  },
  {
    key: 'contract_contact_full_name',
    shortLabel: 'Nom et prénom du destinataire du contrat',
    label: 'Le nom et prénom du destinataire du contrat sont obligatoires.',
    targetId: 'contract_contact_full_name',
  },
  {
    key: 'contract_contact_role',
    shortLabel: 'Fonction / poste du destinataire du contrat',
    label: 'La fonction du destinataire du contrat est obligatoire.',
    targetId: 'contract_contact_role',
  },
  {
    key: 'contract_contact_email',
    shortLabel: 'Email du destinataire du contrat',
    label: "L'adresse mail du destinataire du contrat est obligatoire.",
    targetId: 'contract_contact_email',
  },
  {
    key: 'contract_contact_phone',
    shortLabel: 'Téléphone du destinataire du contrat',
    label: 'Le téléphone du destinataire du contrat est obligatoire.',
    targetId: 'contract_contact_phone',
  },
  {
    key: 'billing_legal_name',
    shortLabel: 'Raison sociale légale',
    label: 'La raison sociale légale est obligatoire.',
    targetId: 'billing_legal_name',
  },
  {
    key: 'billing_address',
    shortLabel: 'Adresse de facturation',
    label: "L'adresse de facturation est obligatoire.",
    targetId: 'billing_address',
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
  const [persistedData, setPersistedData] = useState<BrochureFormData>(EMPTY_FORM);
  const [activeStep, setActiveStep] = useState<1 | 2>(1);
  const [editingContract, setEditingContract] = useState<boolean>(true);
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
        const normalized: BrochureFormData = { ...EMPTY_FORM, ...brochure, speakers };
        setData(normalized);
        setPersistedData(normalized);

        if (isContractComplete(normalized)) {
          setEditingContract(false);
          setActiveStep(2);
        } else {
          setEditingContract(true);
          setActiveStep(1);
        }
      })
      .catch((err) => {
        setBannerFeedback({
          type: 'error',
          text: err instanceof Error ? err.message : 'Impossible de charger votre dossier.',
        });
      })
      .finally(() => setLoading(false));
  }, []);

  const contractValidated = isContractComplete(persistedData) && !editingContract;
  const canAccessStepTwo = isContractComplete(persistedData);
  const completedBeforeEventCount = BEFORE_EVENT_FIELDS.filter((f) => f.isFilled(data)).length;

  const validateContract = (): boolean => {
    const nextErrors: Partial<Record<keyof BrochureFormData, string>> = {};

    for (const { key, label } of CONTRACT_FIELDS) {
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

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const validateStepTwo = (): boolean => {
    const nextErrors: Partial<Record<keyof BrochureFormData, string>> = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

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

  const persistPayload = async (source: BrochureFormData): Promise<BrochureFormData> => {
    const cleanedSpeakers = source.speakers
      .map((s) => ({ full_name: s.full_name.trim(), role: s.role.trim() }))
      .filter((s) => s.full_name || s.role)
      .slice(0, 8);
    const saved = await saveExhibitorBrochure({ ...source, speakers: cleanedSpeakers });
    const nextData: BrochureFormData = {
      ...source,
      ...saved,
      speakers:
        Array.isArray(saved.speakers) && saved.speakers.length > 0
          ? saved.speakers
          : [{ full_name: '', role: '' }],
    };
    setData(nextData);
    setPersistedData(nextData);
    return nextData;
  };

  const handleSaveContract = async () => {
    setBannerFeedback(null);
    if (!validateContract()) {
      setBannerFeedback({
        type: 'error',
        text: 'Certaines informations du contrat sont manquantes ou invalides :',
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    const wasAlreadyValidated = isContractComplete(persistedData);
    setSaving(true);
    try {
      await persistPayload(data);
      setEditingContract(false);
      setErrors({});

      if (!wasAlreadyValidated) {
        setActiveStep(2);
        setBannerFeedback({
          type: 'success',
          text: 'Informations contrat validées ! Complétez maintenant votre fiche brochure ci-dessous (enregistrable en plusieurs fois).',
        });
      } else {
        setBannerFeedback({
          type: 'success',
          text: 'Vos modifications contrat ont bien été enregistrées et figées.',
        });
      }
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } catch (err) {
      setBannerFeedback({
        type: 'error',
        text: err instanceof Error ? err.message : "Erreur lors de l'enregistrement du contrat.",
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSaving(false);
    }
  };

  const handleSaveStepTwo = async () => {
    setBannerFeedback(null);
    if (!validateStepTwo()) {
      setBannerFeedback({
        type: 'error',
        text: "Le format de l'adresse mail du contact interne est invalide.",
      });
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSaving(true);
    try {
      const nextData = await persistPayload(data);
      const remainingBeforeEvent = BEFORE_EVENT_FIELDS.filter((f) => !f.isFilled(nextData)).map(
        ({ id, shortLabel, targetId }) => ({ id, shortLabel, targetId })
      );

      setBannerFeedback({
        type: 'success',
        text:
          remainingBeforeEvent.length === 0
            ? 'Votre fiche brochure a bien été enregistrée et votre dossier NovaTech est complet.'
            : 'Votre fiche brochure a bien été enregistrée et transmise à l’équipe Genius.',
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
      setPersistedData((prev) => ({ ...prev, logo_url: logoUrl }));
      setBannerFeedback({
        type: 'success',
        text: 'Logo importé avec succès. Pensez à enregistrer votre fiche brochure.',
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

  const missingContractTargets = CONTRACT_FIELDS.filter((f) => Boolean(errors[f.key]));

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
                  Vos informations contrat ont bien été enregistrées. Utilisez ces identifiants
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

        {/* BARRE DE NAVIGATION EN 2 ÉTAPES */}
        <nav className="stepper-bar" aria-label="Étapes du dossier exposant">
          <button
            type="button"
            onClick={() => {
              setBannerFeedback(null);
              setErrors({});
              setActiveStep(1);
            }}
            className={`stepper-tab ${activeStep === 1 ? 'stepper-tab--active' : ''} ${
              contractValidated ? 'stepper-tab--done' : ''
            }`}
          >
            <div className="stepper-tab__left">
              <span className="stepper-tab__num">{contractValidated ? '✓' : '1'}</span>
              <div>
                <span className="stepper-tab__title">Contrat & Stand</span>
                <span className="stepper-tab__sub">
                  {data.contract_locked
                    ? 'Contrat signé et verrouillé'
                    : contractValidated
                    ? 'Validé (modifiable avant signature)'
                    : 'À compléter en premier'}
                </span>
              </div>
            </div>
            <span
              className={`badge ${
                data.contract_locked
                  ? 'badge--success'
                  : contractValidated
                  ? 'badge--success'
                  : 'badge--warning'
              }`}
            >
              {data.contract_locked ? 'Signé' : contractValidated ? 'Validé' : 'Étape 1'}
            </span>
          </button>

          <button
            type="button"
            disabled={!canAccessStepTwo}
            onClick={() => {
              if (!canAccessStepTwo) return;
              setBannerFeedback(null);
              setErrors({});
              setActiveStep(2);
            }}
            className={`stepper-tab ${activeStep === 2 ? 'stepper-tab--active' : ''} ${
              !canAccessStepTwo ? 'stepper-tab--disabled' : ''
            }`}
          >
            <div className="stepper-tab__left">
              <span className="stepper-tab__num">2</span>
              <div>
                <span className="stepper-tab__title">Fiche Brochure & Jour J</span>
                <span className="stepper-tab__sub">
                  {canAccessStepTwo
                    ? 'Présentation, logo, offres et intervenants'
                    : "Validez d'abord l'étape 1"}
                </span>
              </div>
            </div>
            <span
              className={`badge tabular ${
                !canAccessStepTwo
                  ? 'badge--neutral'
                  : completedBeforeEventCount === BEFORE_EVENT_FIELDS.length
                  ? 'badge--success'
                  : 'badge--accent'
              }`}
            >
              {canAccessStepTwo
                ? `${completedBeforeEventCount} / ${BEFORE_EVENT_FIELDS.length}`
                : 'Verrouillé'}
            </span>
          </button>
        </nav>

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

            {bannerFeedback.type === 'error' &&
              activeStep === 1 &&
              missingContractTargets.length > 0 && (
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

        {/* =================================================================
            ÉTAPE 1 : CONTRAT & STAND (FIGÉ UNE FOIS VALIDÉ, MODIFIABLE AVANT SIGNATURE)
           ================================================================= */}
        {activeStep === 1 && (
          <div style={{ maxWidth: 820, margin: '0 auto' }}>
            {contractValidated ? (
              <div className="card">
                <div className="card-header">
                  <span className="section-index">✓</span>
                  <div>
                    <h2>Informations contrat & stand enregistrées</h2>
                    <p className="card-header__desc">
                      {data.contract_locked
                        ? 'Votre contrat a été signé et verrouillé par l’équipe Genius.'
                        : 'Ces informations sont enregistrées pour l’établissement de votre convention.'}
                    </p>
                  </div>
                </div>

                {data.contract_locked ? (
                  <div
                    style={{
                      marginBottom: 18,
                      padding: '11px 14px',
                      borderRadius: 8,
                      background: '#f0fdf4',
                      border: '1px solid #bbf7d0',
                      color: '#166534',
                      fontSize: '0.85rem',
                      lineHeight: 1.5,
                    }}
                  >
                    <strong>Contrat validé et signé (verrouillé) :</strong> les informations
                    ci-dessous ne sont plus modifiables en ligne. Pour toute demande
                    exceptionnelle, contactez{' '}
                    <a
                      href="mailto:olivier.pan@student-cs.fr"
                      style={{ fontWeight: 700, color: 'inherit', textDecoration: 'underline' }}
                    >
                      olivier.pan@student-cs.fr
                    </a>
                    .
                  </div>
                ) : (
                  <div
                    style={{
                      marginBottom: 18,
                      padding: '11px 14px',
                      borderRadius: 8,
                      background: 'var(--bg-subtle)',
                      border: '1px solid var(--border-subtle)',
                      color: 'var(--text-secondary)',
                      fontSize: '0.85rem',
                      lineHeight: 1.5,
                    }}
                  >
                    Vos données contrat sont figées afin de préserver la cohérence de votre
                    convention. En cas d'erreur avant la signature du contrat, vous pouvez encore
                    les corriger via le bouton ci-dessous.
                  </div>
                )}

                <div className="contract-summary-grid">
                  <div className="contract-summary-item">
                    <div className="contract-summary-item__label">Entreprise</div>
                    <div className="contract-summary-item__value">{data.crm_company_name}</div>
                  </div>

                  <div className="contract-summary-item">
                    <div className="contract-summary-item__label">Statut tarifaire</div>
                    <div className="contract-summary-item__value">
                      {data.company_status
                        ? COMPANY_STATUS_LABELS[data.company_status].title
                        : '—'}
                    </div>
                  </div>

                  <div className="contract-summary-item">
                    <div className="contract-summary-item__label">Formule de stand</div>
                    <div className="contract-summary-item__value">
                      {data.booth_size
                        ? `${BOOTH_LABELS[data.booth_size].title} (${getBoothPriceLabel(
                            data.booth_size,
                            data.company_status
                          )})`
                        : '—'}
                    </div>
                  </div>

                  <div className="contract-summary-item">
                    <div className="contract-summary-item__label">Zone de pitch (10 min)</div>
                    <div className="contract-summary-item__value">
                      {data.pitch_zone === null || data.pitch_zone === undefined
                        ? 'Non précisé'
                        : data.pitch_zone
                        ? 'Oui'
                        : 'Non'}
                    </div>
                  </div>

                  <div className="contract-summary-item">
                    <div className="contract-summary-item__label">Destinataire du contrat</div>
                    <div className="contract-summary-item__value">
                      {data.contract_contact_full_name} ({data.contract_contact_role})
                    </div>
                  </div>

                  <div className="contract-summary-item">
                    <div className="contract-summary-item__label">Coordonnées signataire</div>
                    <div className="contract-summary-item__value">
                      {data.contract_contact_email} · {data.contract_contact_phone}
                    </div>
                  </div>

                  <div className="contract-summary-item">
                    <div className="contract-summary-item__label">Raison sociale légale</div>
                    <div className="contract-summary-item__value">{data.billing_legal_name}</div>
                  </div>

                  <div className="contract-summary-item">
                    <div className="contract-summary-item__label">Adresse de facturation</div>
                    <div className="contract-summary-item__value">{data.billing_address}</div>
                  </div>
                </div>

                <div
                  style={{
                    marginTop: 22,
                    paddingTop: 16,
                    borderTop: '1px solid var(--border-subtle)',
                    display: 'flex',
                    justifyContent: 'space-between',
                    alignItems: 'center',
                    gap: 12,
                    flexWrap: 'wrap',
                  }}
                >
                  {!data.contract_locked && !data.is_locked ? (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setBannerFeedback(null);
                        setErrors({});
                        setEditingContract(true);
                      }}
                    >
                      Modifier les informations contrat
                    </button>
                  ) : (
                    <span />
                  )}

                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      setBannerFeedback(null);
                      setActiveStep(2);
                      window.scrollTo({ top: 0, behavior: 'smooth' });
                    }}
                  >
                    Continuer vers la fiche brochure (Étape 2) →
                  </button>
                </div>
              </div>
            ) : (
              <>
                <div
                  className="portal-banner"
                  style={{ flexDirection: 'column', alignItems: 'stretch', gap: 6 }}
                >
                  <strong style={{ fontSize: '0.98rem' }}>
                    Étape 1 · Renseignez les informations du contrat et du stand
                  </strong>
                  <p style={{ margin: 0, fontSize: '0.85rem', color: 'var(--text-secondary)' }}>
                    Complétez l'ensemble des champs ci-dessous pour valider votre dossier
                    contractuel et accéder à la création de votre fiche brochure.
                  </p>
                </div>

                <ContractStepForm
                  data={data}
                  onChange={setData}
                  onSaveContract={handleSaveContract}
                  onCancelEdit={
                    isContractComplete(persistedData)
                      ? () => {
                          setData(persistedData);
                          setErrors({});
                          setBannerFeedback(null);
                          setEditingContract(false);
                        }
                      : undefined
                  }
                  saving={saving}
                  errors={errors}
                  isReediting={isContractComplete(persistedData)}
                />
              </>
            )}
          </div>
        )}

        {/* =================================================================
            ÉTAPE 2 : FICHE BROCHURE & JOUR J (AVEC LÉGENDE PASTILLE AMBRE)
           ================================================================= */}
        {activeStep === 2 && (
          <>
            <div
              className={`portal-banner ${data.is_locked ? 'portal-banner--locked' : ''}`}
              style={{ flexDirection: 'column', alignItems: 'stretch', gap: 8 }}
            >
              <div
                style={{
                  display: 'flex',
                  justifyContent: 'space-between',
                  alignItems: 'center',
                  flexWrap: 'wrap',
                  gap: 10,
                }}
              >
                <div className="portal-banner__meta">
                  <span>
                    Dossier : <strong>{data.crm_company_name}</strong>
                  </span>
                </div>
                {data.is_locked && (
                  <span className="badge badge--warning">Saisie clôturée (lecture seule)</span>
                )}
              </div>

              <div
                style={{
                  fontSize: '0.85rem',
                  lineHeight: 1.55,
                  paddingTop: 8,
                  borderTop: '1px solid rgba(0, 0, 0, 0.08)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: 5,
                }}
              >
                <div>
                  <span
                    className="req-dot"
                    style={{ marginLeft: 0, marginRight: 8 }}
                    aria-hidden="true"
                  />
                  <strong>Pastille ambre :</strong> indique les questions{' '}
                  <strong>requises avant le NovaTech</strong> (nécessaires pour la brochure et
                  l'organisation du jour J). Elles n'empêchent pas d'enregistrer votre avancement
                  et de revenir compléter votre fiche plus tard.
                </div>
                <div style={{ color: 'var(--text-secondary)' }}>
                  Les autres champs (sans pastille) sont facultatifs, mais plus votre fiche est
                  complète, plus les étudiants disposeront d’informations précises pour préparer
                  leurs échanges avec votre équipe.
                </div>
              </div>
            </div>

            <div className="portal-grid">
              <BrochureStepTwoForm
                data={data}
                onChange={setData}
                onSave={handleSaveStepTwo}
                onUploadLogo={handleUploadLogo}
                onBackToContract={() => {
                  setBannerFeedback(null);
                  setActiveStep(1);
                  window.scrollTo({ top: 0, behavior: 'smooth' });
                }}
                saving={saving}
                errors={errors}
              />
              <BrochureLivePreview data={data} />
            </div>
          </>
        )}
      </main>
    </>
  );
};
