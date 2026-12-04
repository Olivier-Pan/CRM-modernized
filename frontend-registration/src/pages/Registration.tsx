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

const REQUIRED_FIELDS: Array<{
  key: keyof BrochureFormData;
  shortLabel: string;
  label: string;
  targetId: string;
}> = [
  {
    key: 'company_status',
    shortLabel: "Statut de l'entreprise",
    label: "Le statut de l'entreprise est obligatoire.",
    targetId: 'brochure_company_status',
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
    key: 'booth_size',
    shortLabel: 'Taille du stand souhaitée',
    label: 'La taille du stand souhaitée est obligatoire.',
    targetId: 'brochure_booth_size',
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

  const completedRequiredCount = REQUIRED_FIELDS.filter(({ key }) => {
    const val = data[key];
    return typeof val === 'string' && val.trim().length > 0;
  }).length;

  const validate = (): boolean => {
    const nextErrors: Partial<Record<keyof BrochureFormData, string>> = {};

    for (const { key, label } of REQUIRED_FIELDS) {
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
        text: 'Certains champs obligatoires pour le contrat sont manquants ou invalides :',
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
      setData((prev) => ({
        ...prev,
        ...saved,
        speakers:
          Array.isArray(saved.speakers) && saved.speakers.length > 0
            ? saved.speakers
            : [{ full_name: '', role: '' }],
      }));
      setBannerFeedback({
        type: 'success',
        text: 'Vos informations ont bien été enregistrées et transmises à l’équipe Genius.',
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

  const missingTargets = REQUIRED_FIELDS.filter((f) => Boolean(errors[f.key]));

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
                  pour revenir compléter ou modifier votre fiche brochure plus tard.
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
              <span>
                Champs obligatoires (contrat) :{' '}
                <strong>
                  {completedRequiredCount} / {REQUIRED_FIELDS.length}
                </strong>
              </span>
            </div>

            {data.is_locked ? (
              <span className="badge badge--warning">Saisie clôturée (lecture seule)</span>
            ) : completedRequiredCount === REQUIRED_FIELDS.length ? (
              <span className="badge badge--success">Infos contrat complètes</span>
            ) : (
              <span className="badge badge--neutral">En cours de rédaction</span>
            )}
          </div>

          <div
            style={{
              fontSize: '0.84rem',
              lineHeight: 1.5,
              paddingTop: 10,
              borderTop: '1px solid rgba(0, 0, 0, 0.08)',
              display: 'flex',
              flexWrap: 'wrap',
              gap: '6px 16px',
              alignItems: 'center',
            }}
          >
            <span>
              <span className="required-pill" style={{ marginLeft: 0 }}>Obligatoire *</span>{' '}
              Seuls les champs nécessaires au contrat (sections <strong>03</strong> et <strong>05</strong>) sont requis pour enregistrer votre fiche.
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>
              Tous les autres champs sont <strong>facultatifs</strong> : remplissez-en le plus possible pour valoriser votre entreprise auprès des étudiants, ou revenez plus tard avec vos identifiants.
            </span>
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
              gap: 8,
            }}
            role="status"
          >
            <strong>{bannerFeedback.text}</strong>
            {bannerFeedback.type === 'error' && missingTargets.length > 0 && (
              <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {missingTargets.map((item) => (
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
