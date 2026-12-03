import { useState } from 'react';
import { copyText } from '../../lib/clipboard';
import { REGISTRATION_URL } from '../../lib/exhibitorEmail';
import type { Company } from '../../types';
import { BrochureReadOnlyPanel } from './BrochureReadOnlyPanel';
import styles from './ExhibitorWorkspace.module.css';

interface ExhibitorWorkspaceProps {
  company: Company;
  isAdmin: boolean;
  onOpenMailDrawer: () => void;
  onRegenerate: () => Promise<boolean>;
}

export default function ExhibitorWorkspace({
  company,
  isAdmin,
  onOpenMailDrawer,
  onRegenerate,
}: ExhibitorWorkspaceProps) {
  const [copied, setCopied] = useState<'login' | 'password' | 'both' | null>(null);
  const [confirmRegen, setConfirmRegen] = useState(false);
  const [regenerating, setRegenerating] = useState(false);

  const password = (company.company_password || '').trim();
  const hasPassword = password.length > 0;

  async function handleCopy(kind: 'login' | 'password' | 'both', text: string) {
    const ok = await copyText(text);
    if (!ok) return;
    setCopied(kind);
    window.setTimeout(() => setCopied((prev) => (prev === kind ? null : prev)), 1800);
  }

  async function handleRegenerate() {
    setRegenerating(true);
    const ok = await onRegenerate();
    setRegenerating(false);
    if (ok) {
      setConfirmRegen(false);
      setCopied(null);
    }
  }

  return (
    <div className={styles.stack}>
      <div className={`crm-card ${styles.accessCard}`}>
        <div className={styles.accessHeader}>
          <div>
            <h2 className={styles.title}>Portail Exposant</h2>
            <p className={styles.subtitle}>
              Espace entreprise :{' '}
              <a
                href={REGISTRATION_URL}
                target="_blank"
                rel="noopener noreferrer"
                className={styles.portalLink}
              >
                entreprise.genius-cs.fr &#8599;
              </a>
            </p>
          </div>

          <div className={styles.headerActions}>
            {hasPassword && (
              <button
                type="button"
                onClick={() =>
                  handleCopy(
                    'both',
                    `Portail : ${REGISTRATION_URL}\nIdentifiant : ${company.name}\nMot de passe : ${password}`
                  )
                }
                className="crm-btn crm-btn-secondary crm-btn-sm"
              >
                {copied === 'both' ? 'Accès copiés ✓' : 'Copier les accès'}
              </button>
            )}

            <button
              type="button"
              onClick={onOpenMailDrawer}
              className="crm-btn crm-btn-primary crm-btn-sm"
            >
              Envoyer les accès par mail
            </button>
          </div>
        </div>

        <div className={styles.credGrid}>
          <div className={styles.credBox}>
            <div className={styles.credMeta}>
              <span className={styles.microLabel}>Identifiant</span>
              <code className={styles.code}>{company.name}</code>
            </div>
            <button
              type="button"
              onClick={() => handleCopy('login', company.name)}
              className="crm-btn crm-btn-ghost crm-btn-sm"
            >
              {copied === 'login' ? 'Copié' : 'Copier'}
            </button>
          </div>

          <div className={styles.credBox}>
            <div className={styles.credMeta}>
              <span className={styles.microLabel}>Mot de passe</span>
              {hasPassword ? (
                <code className={styles.code}>{password}</code>
              ) : (
                <span className={styles.missingText}>
                  {isAdmin ? 'Aucun mot de passe généré' : 'Demander à un admin'}
                </span>
              )}
            </div>
            {hasPassword && (
              <button
                type="button"
                onClick={() => handleCopy('password', password)}
                className="crm-btn crm-btn-ghost crm-btn-sm"
              >
                {copied === 'password' ? 'Copié' : 'Copier'}
              </button>
            )}
          </div>
        </div>

        {isAdmin && (
          <div className={styles.adminRow}>
            {!confirmRegen ? (
              <button
                type="button"
                onClick={() => setConfirmRegen(true)}
                className="crm-btn crm-btn-ghost-danger crm-btn-sm"
              >
                Régénérer le mot de passe
              </button>
            ) : (
              <div className={styles.regenConfirm}>
                <span>Remplacer le mot de passe actuel ?</span>
                <button
                  type="button"
                  disabled={regenerating}
                  onClick={handleRegenerate}
                  className="crm-btn crm-btn-danger crm-btn-sm"
                >
                  {regenerating ? 'Régénération…' : 'Confirmer'}
                </button>
                <button
                  type="button"
                  disabled={regenerating}
                  onClick={() => setConfirmRegen(false)}
                  className="crm-btn crm-btn-secondary crm-btn-sm"
                >
                  Annuler
                </button>
              </div>
            )}
          </div>
        )}
      </div>

      <BrochureReadOnlyPanel companyId={company.id} />
    </div>
  );
}
