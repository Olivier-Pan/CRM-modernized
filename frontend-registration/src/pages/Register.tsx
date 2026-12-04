import React, { useState } from 'react';
import { Link } from 'react-router-dom';
import { registerExhibitor } from '../api/exhibitor';
import {
  BOOTH_LABELS,
  BoothSize,
  COMPANY_STATUS_LABELS,
  CompanyStatus,
  getBoothPriceLabel,
} from '../types/brochure';

interface RegisterState {
  company_name: string;
  sector: string;
  website: string;
  company_status: CompanyStatus;
  booth_size: BoothSize;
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

const INITIAL_STATE: RegisterState = {
  company_name: '',
  sector: '',
  website: '',
  company_status: '',
  booth_size: '',
  pitch_zone: false,
  billing_legal_name: '',
  billing_address: '',
  contract_contact_full_name: '',
  contract_contact_role: '',
  contract_contact_email: '',
  contract_contact_phone: '',
  same_as_contract_contact: true,
  contact_full_name: '',
  contact_email: '',
  contact_phone: '',
  accepted_terms: false,
  website_confirm: '',
};

const FIELD_TARGETS: Array<{
  key: keyof RegisterState;
  label: string;
  targetId: string;
}> = [
  { key: 'company_name', label: "Nom de l'entreprise", targetId: 'reg_company_name' },
  { key: 'company_status', label: "Statut de l'entreprise", targetId: 'reg_company_status' },
  { key: 'booth_size', label: 'Formule de stand', targetId: 'reg_booth_size' },
  {
    key: 'contract_contact_full_name',
    label: 'Nom et prénom du destinataire du contrat',
    targetId: 'reg_contract_name',
  },
  {
    key: 'contract_contact_role',
    label: 'Fonction / poste du destinataire du contrat',
    targetId: 'reg_contract_role',
  },
  {
    key: 'contract_contact_email',
    label: 'Email du destinataire du contrat',
    targetId: 'reg_contract_email',
  },
  {
    key: 'contract_contact_phone',
    label: 'Téléphone du destinataire du contrat',
    targetId: 'reg_contract_phone',
  },
  {
    key: 'billing_legal_name',
    label: 'Raison sociale légale',
    targetId: 'reg_billing_name',
  },
  {
    key: 'billing_address',
    label: 'Adresse de facturation',
    targetId: 'reg_billing_address',
  },
  {
    key: 'accepted_terms',
    label: 'Confirmation de la demande de participation',
    targetId: 'reg_accepted_terms',
  },
];

export const Register: React.FC = () => {
  const [form, setForm] = useState<RegisterState>(INITIAL_STATE);
  const [errors, setErrors] = useState<Partial<Record<keyof RegisterState, string>>>({});
  const [bannerError, setBannerError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  const update = <K extends keyof RegisterState>(key: K, value: RegisterState[K]) => {
    setForm((prev) => ({ ...prev, [key]: value }));
  };

  const completedRequiredCount = FIELD_TARGETS.filter(({ key }) => {
    const val = form[key];
    if (typeof val === 'boolean') return val;
    return typeof val === 'string' && val.trim().length > 0;
  }).length;

  const validate = (): boolean => {
    const next: Partial<Record<keyof RegisterState, string>> = {};
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

    if (!form.company_name.trim()) next.company_name = "Le nom de l'entreprise est obligatoire.";
    if (!form.company_status) {
      next.company_status = 'Veuillez sélectionner le statut de votre entreprise.';
    }
    if (!form.booth_size) next.booth_size = 'Veuillez choisir une formule de stand.';

    if (!form.contract_contact_full_name.trim()) {
      next.contract_contact_full_name = 'Le nom et prénom du signataire sont obligatoires.';
    }
    if (!form.contract_contact_role.trim()) {
      next.contract_contact_role = 'La fonction du signataire est obligatoire.';
    }
    if (!form.contract_contact_email.trim()) {
      next.contract_contact_email = "L'email du signataire est obligatoire.";
    } else if (!emailRegex.test(form.contract_contact_email.trim())) {
      next.contract_contact_email = "Format d'email invalide.";
    }
    if (!form.contract_contact_phone.trim()) {
      next.contract_contact_phone = 'Le téléphone du signataire est obligatoire.';
    }
    if (!form.billing_legal_name.trim()) {
      next.billing_legal_name = 'La raison sociale légale est obligatoire.';
    }
    if (!form.billing_address.trim()) {
      next.billing_address = "L'adresse de facturation est obligatoire.";
    }

    if (
      !form.same_as_contract_contact &&
      form.contact_email.trim() &&
      !emailRegex.test(form.contact_email.trim())
    ) {
      next.contact_email = "Format d'email invalide.";
    }

    if (!form.accepted_terms) {
      next.accepted_terms = 'Veuillez confirmer votre demande de participation.';
    }

    setErrors(next);
    return Object.keys(next).length === 0;
  };

  const jumpToField = (targetId: string) => {
    const el = document.getElementById(targetId);
    if (!el) return;
    el.scrollIntoView({ behavior: 'smooth', block: 'center' });
    if ('focus' in el && typeof (el as HTMLElement).focus === 'function') {
      (el as HTMLElement).focus();
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setBannerError(null);

    if (!validate()) {
      setBannerError(
        'Veuillez compléter les champs requis pour enregistrer votre inscription :'
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
      return;
    }

    setSubmitting(true);
    try {
      await registerExhibitor({
        company_name: form.company_name.trim(),
        sector: form.sector.trim(),
        website: form.website.trim(),
        company_status: form.company_status as Exclude<CompanyStatus, ''>,
        booth_size: form.booth_size as Exclude<BoothSize, ''>,
        pitch_zone: form.pitch_zone,
        billing_legal_name: form.billing_legal_name.trim(),
        billing_address: form.billing_address.trim(),
        contract_contact_full_name: form.contract_contact_full_name.trim(),
        contract_contact_role: form.contract_contact_role.trim(),
        contract_contact_email: form.contract_contact_email.trim(),
        contract_contact_phone: form.contract_contact_phone.trim(),
        same_as_contract_contact: form.same_as_contract_contact,
        contact_full_name: form.same_as_contract_contact
          ? form.contract_contact_full_name.trim()
          : form.contact_full_name.trim(),
        contact_email: form.same_as_contract_contact
          ? form.contract_contact_email.trim()
          : form.contact_email.trim(),
        contact_phone: form.same_as_contract_contact
          ? form.contract_contact_phone.trim()
          : form.contact_phone.trim(),
        accepted_terms: form.accepted_terms,
        website_confirm: form.website_confirm,
      });

      window.location.href = '/registration';
    } catch (err) {
      setBannerError(
        err instanceof Error ? err.message : "Une erreur est survenue lors de l'inscription."
      );
      window.scrollTo({ top: 0, behavior: 'smooth' });
    } finally {
      setSubmitting(false);
    }
  };

  const missingTargets = FIELD_TARGETS.filter((t) => Boolean(errors[t.key]));

  return (
    <>
      <header className="portal-header">
        <div className="portal-header__inner">
          <div className="portal-brand">
            <span className="portal-brand__title">NovaTech · Inscription Exposant</span>
            <span className="portal-brand__subtitle">Genius CentraleSupélec</span>
          </div>

          <div className="portal-header__actions">
            <Link to="/login" className="btn btn-secondary btn-sm">
              Déjà inscrit ? Se connecter
            </Link>
          </div>
        </div>
      </header>

      <main className="portal-container" style={{ maxWidth: 820 }}>
        <div
          className="portal-banner"
          style={{ flexDirection: 'column', alignItems: 'stretch', gap: 10 }}
        >
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10 }}>
            <strong style={{ fontSize: '1.05rem' }}>
              Inscrire votre entreprise au NovaTech
            </strong>
            <span className="badge badge--accent tabular">
              {completedRequiredCount} / {FIELD_TARGETS.length} champs requis remplis
            </span>
          </div>
          <p style={{ margin: 0, fontSize: '0.88rem', color: 'var(--text-secondary)', lineHeight: 1.5 }}>
            Seuls les champs marqués <span className="required-pill">Requis pour enregistrer *</span> (nécessaires à l'établissement du contrat) bloquent la création de votre dossier. Les champs <span className="before-event-pill">Requis avant le NovaTech</span> pourront être complétés à tout moment sur votre espace exposant.
          </p>
        </div>

        {bannerError && (
          <div
            className="alert alert--error"
            style={{ marginBottom: 20, flexDirection: 'column', alignItems: 'flex-start', gap: 8 }}
            role="alert"
          >
            <strong>{bannerError}</strong>
            {missingTargets.length > 0 && (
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
                    → {item.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        )}

        <form className="portal-main" onSubmit={handleSubmit} noValidate>
          {/* Champ honeypot invisible anti-spam */}
          <div
            aria-hidden="true"
            style={{
              position: 'absolute',
              left: '-9999px',
              width: 1,
              height: 1,
              overflow: 'hidden',
              opacity: 0,
            }}
          >
            <label htmlFor="website_confirm">Ne pas remplir ce champ</label>
            <input
              id="website_confirm"
              type="text"
              tabIndex={-1}
              autoComplete="off"
              value={form.website_confirm}
              onChange={(e) => update('website_confirm', e.target.value)}
            />
          </div>

          {/* 01. VOTRE ENTREPRISE */}
          <section className="card">
            <div className="card-header">
              <span className="section-index">01</span>
              <div>
                <h2>Votre entreprise</h2>
                <p className="card-header__desc">
                  Identification et statut tarifaire de votre structure.
                </p>
              </div>
              <span className="section-badge--contract">Requis pour enregistrer</span>
            </div>

            <div className="form-stack">
              <div className="field-group">
                <label className="field-label" htmlFor="reg_company_name">
                  Nom de l'entreprise
                  <span className="required-pill">Requis pour enregistrer *</span>
                </label>
                <input
                  id="reg_company_name"
                  type="text"
                  className={`input ${errors.company_name ? 'input--error' : ''}`}
                  placeholder="Ex. Alan, Mistral AI, Sopra Steria..."
                  value={form.company_name}
                  disabled={submitting}
                  onChange={(e) => update('company_name', e.target.value)}
                />
                {errors.company_name && <span className="field-error">{errors.company_name}</span>}
              </div>

              <div className="field-group" id="reg_company_status" tabIndex={-1}>
                <label className="field-label">
                  Statut de l'entreprise
                  <span className="required-pill">Requis pour enregistrer *</span>
                </label>
                <div className="form-grid-2">
                  {(Object.keys(COMPANY_STATUS_LABELS) as Exclude<CompanyStatus, ''>[]).map(
                    (st) => {
                      const selected = form.company_status === st;
                      return (
                        <label
                          key={st}
                          className={`choice-pill ${selected ? 'choice-pill--active' : ''}`}
                        >
                          <input
                            type="radio"
                            name="company_status"
                            checked={selected}
                            disabled={submitting}
                            onChange={() => update('company_status', st)}
                          />
                          <div>
                            <strong>{COMPANY_STATUS_LABELS[st].title}</strong>
                            <span className="choice-pill__desc">
                              {COMPANY_STATUS_LABELS[st].details}
                            </span>
                          </div>
                        </label>
                      );
                    }
                  )}
                </div>
                {errors.company_status && (
                  <span className="field-error">{errors.company_status}</span>
                )}
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label className="field-label" htmlFor="reg_sector">
                    Secteur d'activité
                    <span className="before-event-pill">Requis avant le NovaTech</span>
                  </label>
                  <input
                    id="reg_sector"
                    type="text"
                    className="input"
                    placeholder="Ex. IA / DeepTech, Conseil, Finance..."
                    value={form.sector}
                    disabled={submitting}
                    onChange={(e) => update('sector', e.target.value)}
                  />
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="reg_website">
                    Site web
                    <span className="before-event-pill">Requis avant le NovaTech</span>
                  </label>
                  <input
                    id="reg_website"
                    type="url"
                    className="input"
                    placeholder="https://www.votre-entreprise.fr"
                    value={form.website}
                    disabled={submitting}
                    onChange={(e) => update('website', e.target.value)}
                  />
                </div>
              </div>
            </div>
          </section>

          {/* 02. FORMULE DE STAND & PITCH */}
          <section className="card">
            <div className="card-header">
              <span className="section-index">02</span>
              <div>
                <h2>Stand souhaité & Zone de pitch</h2>
                <p className="card-header__desc">
                  Tarifs indicatifs HT — confirmés lors de l'envoi de votre convention.
                </p>
              </div>
              <span className="section-badge--contract">Requis pour enregistrer</span>
            </div>

            <div className="form-stack">
              <div className="field-group" id="reg_booth_size" tabIndex={-1}>
                <label className="field-label">
                  Formule de stand
                  <span className="required-pill">Requis pour enregistrer *</span>
                </label>
                <div className="form-stack" style={{ gap: 10 }}>
                  {(Object.keys(BOOTH_LABELS) as Exclude<BoothSize, ''>[]).map((size) => {
                    const selected = form.booth_size === size;
                    const price = getBoothPriceLabel(size, form.company_status);
                    return (
                      <label
                        key={size}
                        className={`choice-pill ${selected ? 'choice-pill--active' : ''}`}
                        style={{ justifyContent: 'space-between', alignItems: 'center' }}
                      >
                        <div style={{ display: 'flex', alignItems: 'flex-start', gap: 10 }}>
                          <input
                            type="radio"
                            name="booth_size"
                            checked={selected}
                            disabled={submitting}
                            onChange={() => update('booth_size', size)}
                          />
                          <div>
                            <strong>{BOOTH_LABELS[size].title}</strong>
                            <span className="choice-pill__desc">{BOOTH_LABELS[size].details}</span>
                          </div>
                        </div>
                        <span className="badge badge--accent tabular" style={{ flexShrink: 0 }}>
                          {price}
                        </span>
                      </label>
                    );
                  })}
                </div>
                {errors.booth_size && <span className="field-error">{errors.booth_size}</span>}
              </div>

              <div className="field-group">
                <label className="field-label">
                  Souhaitez-vous participer à la zone de pitch (créneau de 10 min) ?
                </label>
                <span className="field-hint" style={{ display: 'block', marginBottom: 6 }}>
                  Sous réserve de disponibilité des créneaux le jour du NovaTech.
                </span>
                <div className="inline-radio-group">
                  {[
                    { label: 'Oui', val: true },
                    { label: 'Non', val: false },
                  ].map((opt) => (
                    <label
                      key={opt.label}
                      className={`choice-pill ${
                        form.pitch_zone === opt.val ? 'choice-pill--active' : ''
                      }`}
                    >
                      <input
                        type="radio"
                        name="pitch_zone"
                        checked={form.pitch_zone === opt.val}
                        disabled={submitting}
                        onChange={() => update('pitch_zone', opt.val)}
                      />
                      <span>{opt.label}</span>
                    </label>
                  ))}
                </div>
              </div>
            </div>
          </section>

          {/* 03. DESTINATAIRE DU CONTRAT & FACTURATION */}
          <section className="card">
            <div className="card-header">
              <span className="section-index">03</span>
              <div>
                <h2>Destinataire du contrat & Facturation</h2>
                <p className="card-header__desc">
                  Personne habilitée à recevoir et signer la convention de participation.
                </p>
              </div>
              <span className="section-badge--contract">Requis pour enregistrer</span>
            </div>

            <div className="form-stack">
              <div className="form-grid-2">
                <div className="field-group">
                  <label className="field-label" htmlFor="reg_contract_name">
                    Nom et Prénom
                    <span className="required-pill">Requis pour enregistrer *</span>
                  </label>
                  <input
                    id="reg_contract_name"
                    type="text"
                    className={`input ${errors.contract_contact_full_name ? 'input--error' : ''}`}
                    placeholder="Ex. Camille Martin"
                    value={form.contract_contact_full_name}
                    disabled={submitting}
                    onChange={(e) => update('contract_contact_full_name', e.target.value)}
                  />
                  {errors.contract_contact_full_name && (
                    <span className="field-error">{errors.contract_contact_full_name}</span>
                  )}
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="reg_contract_role">
                    Fonction / Poste
                    <span className="required-pill">Requis pour enregistrer *</span>
                  </label>
                  <input
                    id="reg_contract_role"
                    type="text"
                    className={`input ${errors.contract_contact_role ? 'input--error' : ''}`}
                    placeholder="Ex. Campus Manager, DRH, CEO..."
                    value={form.contract_contact_role}
                    disabled={submitting}
                    onChange={(e) => update('contract_contact_role', e.target.value)}
                  />
                  {errors.contract_contact_role && (
                    <span className="field-error">{errors.contract_contact_role}</span>
                  )}
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label className="field-label" htmlFor="reg_contract_email">
                    Email
                    <span className="required-pill">Requis pour enregistrer *</span>
                  </label>
                  <input
                    id="reg_contract_email"
                    type="email"
                    className={`input ${errors.contract_contact_email ? 'input--error' : ''}`}
                    placeholder="camille.martin@entreprise.fr"
                    value={form.contract_contact_email}
                    disabled={submitting}
                    onChange={(e) => update('contract_contact_email', e.target.value)}
                  />
                  {errors.contract_contact_email && (
                    <span className="field-error">{errors.contract_contact_email}</span>
                  )}
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="reg_contract_phone">
                    Téléphone
                    <span className="required-pill">Requis pour enregistrer *</span>
                  </label>
                  <input
                    id="reg_contract_phone"
                    type="tel"
                    className={`input ${errors.contract_contact_phone ? 'input--error' : ''}`}
                    placeholder="06 12 34 56 78"
                    value={form.contract_contact_phone}
                    disabled={submitting}
                    onChange={(e) => update('contract_contact_phone', e.target.value)}
                  />
                  {errors.contract_contact_phone && (
                    <span className="field-error">{errors.contract_contact_phone}</span>
                  )}
                </div>
              </div>

              <div className="form-grid-2">
                <div className="field-group">
                  <label className="field-label" htmlFor="reg_billing_name">
                    Raison sociale légale
                    <span className="required-pill">Requis pour enregistrer *</span>
                  </label>
                  <input
                    id="reg_billing_name"
                    type="text"
                    className={`input ${errors.billing_legal_name ? 'input--error' : ''}`}
                    placeholder="Ex. Entreprise SAS"
                    value={form.billing_legal_name}
                    disabled={submitting}
                    onChange={(e) => update('billing_legal_name', e.target.value)}
                  />
                  {errors.billing_legal_name && (
                    <span className="field-error">{errors.billing_legal_name}</span>
                  )}
                </div>

                <div className="field-group">
                  <label className="field-label" htmlFor="reg_billing_address">
                    Adresse de facturation
                    <span className="required-pill">Requis pour enregistrer *</span>
                  </label>
                  <input
                    id="reg_billing_address"
                    type="text"
                    className={`input ${errors.billing_address ? 'input--error' : ''}`}
                    placeholder="Ex. 12 avenue de l'Opéra, 75001 Paris"
                    value={form.billing_address}
                    disabled={submitting}
                    onChange={(e) => update('billing_address', e.target.value)}
                  />
                  {errors.billing_address && (
                    <span className="field-error">{errors.billing_address}</span>
                  )}
                </div>
              </div>
            </div>
          </section>

          {/* 04. CONTACT INTERNE DE COORDINATION */}
          <section className="card">
            <div className="card-header">
              <span className="section-index">04</span>
              <div>
                <h2>Contact interne de coordination</h2>
                <p className="card-header__desc">
                  Interlocuteur opérationnel avec l'équipe Genius CentraleSupélec.
                </p>
              </div>
              <span className="section-badge--before-event">À compléter avant le NovaTech</span>
            </div>

            <div className="form-stack">
              <label
                className={`choice-pill ${
                  form.same_as_contract_contact ? 'choice-pill--active' : ''
                }`}
              >
                <input
                  type="checkbox"
                  checked={form.same_as_contract_contact}
                  disabled={submitting}
                  onChange={(e) => update('same_as_contract_contact', e.target.checked)}
                />
                <span>Identique au destinataire du contrat</span>
              </label>

              {!form.same_as_contract_contact && (
                <>
                  <div className="field-group">
                    <label className="field-label" htmlFor="reg_internal_name">
                      Nom et Prénom
                      <span className="before-event-pill">Requis avant le NovaTech</span>
                    </label>
                    <input
                      id="reg_internal_name"
                      type="text"
                      className="input"
                      placeholder="Ex. Lucas Bernard"
                      value={form.contact_full_name}
                      disabled={submitting}
                      onChange={(e) => update('contact_full_name', e.target.value)}
                    />
                  </div>

                  <div className="form-grid-2">
                    <div className="field-group">
                      <label className="field-label" htmlFor="reg_internal_email">
                        Email
                        <span className="before-event-pill">Requis avant le NovaTech</span>
                      </label>
                      <input
                        id="reg_internal_email"
                        type="email"
                        className={`input ${errors.contact_email ? 'input--error' : ''}`}
                        placeholder="lucas.bernard@entreprise.fr"
                        value={form.contact_email}
                        disabled={submitting}
                        onChange={(e) => update('contact_email', e.target.value)}
                      />
                      {errors.contact_email && (
                        <span className="field-error">{errors.contact_email}</span>
                      )}
                    </div>

                    <div className="field-group">
                      <label className="field-label" htmlFor="reg_internal_phone">
                        Téléphone
                        <span className="before-event-pill">Requis avant le NovaTech</span>
                      </label>
                      <input
                        id="reg_internal_phone"
                        type="tel"
                        className="input"
                        placeholder="06 98 76 54 32"
                        value={form.contact_phone}
                        disabled={submitting}
                        onChange={(e) => update('contact_phone', e.target.value)}
                      />
                    </div>
                  </div>
                </>
              )}
            </div>
          </section>

          {/* VALIDATION */}
          <section className="card">
            <div className="form-stack">
              <label
                id="reg_accepted_terms"
                tabIndex={-1}
                className={`choice-pill ${form.accepted_terms ? 'choice-pill--active' : ''}`}
              >
                <input
                  type="checkbox"
                  checked={form.accepted_terms}
                  disabled={submitting}
                  onChange={(e) => update('accepted_terms', e.target.checked)}
                />
                <span>
                  Je confirme l'exactitude des informations et souhaite recevoir la convention de
                  participation au NovaTech.
                  <span className="required-pill">Requis pour enregistrer *</span>
                </span>
              </label>
              {errors.accepted_terms && (
                <span className="field-error">{errors.accepted_terms}</span>
              )}

              <div style={{ display: 'flex', justifyContent: 'flex-end', marginTop: 6 }}>
                <button type="submit" className="btn btn-primary" disabled={submitting}>
                  {submitting
                    ? 'Création de votre espace exposant...'
                    : 'Valider mon inscription et accéder à ma fiche'}
                </button>
              </div>
            </div>
          </section>
        </form>
      </main>
    </>
  );
};
