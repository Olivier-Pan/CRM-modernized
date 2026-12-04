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

const REQUIRED_FIELDS: Array<{ key: keyof BrochureFormData; label: string }> = [
  { key: 'sector', label: "Le secteur d'activité est obligatoire." },
  { key: 'website', label: 'Le site web est obligatoire.' },
  { key: 'headcount', label: "L'effectif est obligatoire." },
  { key: 'address', label: "L'adresse est obligatoire." },
  { key: 'presentation', label: "La présentation de l'entreprise est obligatoire." },
  {
    key: 'contract_contact_full_name',
    label: 'Le nom et prénom du destinataire du contrat sont obligatoires.',
  },
  {
    key: 'contract_contact_email',
    label: "L'adresse mail du destinataire du contrat est obligatoire.",
  },
  {
    key: 'contract_contact_phone',
    label: 'Le téléphone du destinataire du contrat est obligatoire.',
  },
  { key: 'contact_full_name', label: 'Le nom et prénom du contact interne sont obligatoires.' },
  { key: 'contact_email', label: "L'adresse mail du contact interne est obligatoire." },
  { key: 'contact_phone', label: 'Le téléphone du contact interne est obligatoire.' },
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

  const handleSave = async () => {
    setBannerFeedback(null);
    if (!validate()) {
      setBannerFeedback({
        type: 'error',
        text: 'Certains champs obligatoires (*) sont manquants ou invalides.',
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
            <a href="mailto:contact@genius-cs.fr" className="btn btn-ghost btn-sm">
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
                Champs obligatoires (<span style={{ color: '#ef4444', fontWeight: 700 }}>*</span>) :{' '}
                <strong>
                  {completedRequiredCount} / {REQUIRED_FIELDS.length}
                </strong>
              </span>
            </div>

            {data.is_locked ? (
              <span className="badge badge--warning">Saisie clôturée (lecture seule)</span>
            ) : completedRequiredCount === REQUIRED_FIELDS.length ? (
              <span className="badge badge--success">Dossier complet</span>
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
              <strong style={{ color: '#dc2626' }}>* Champs obligatoires :</strong> indispensables pour enregistrer votre dossier.
            </span>
            <span style={{ color: 'var(--text-secondary)' }}>
              Vous pouvez commencer par remplir uniquement les champs obligatoires, <strong>enregistrer votre fiche</strong>, puis revenir plus tard avec vos identifiants pour compléter ou modifier le reste.
            </span>
            <span style={{ color: 'var(--text-muted)' }}>
              Les autres champs sont <strong>facultatifs</strong>, mais il est préférable d’en remplir{' '}
              <strong>le plus possible</strong> afin de valoriser votre entreprise auprès des étudiants.
            </span>
          </div>
        </div>

        {bannerFeedback && (
          <div
            className={`alert ${
              bannerFeedback.type === 'error' ? 'alert--error' : 'alert--success'
            }`}
            style={{ marginBottom: 20 }}
            role="status"
          >
            <span>{bannerFeedback.text}</span>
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
