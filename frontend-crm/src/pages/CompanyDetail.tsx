import { useState, useEffect } from 'react';
import { useParams, useNavigate } from 'react-router-dom';
import {
  getCompany,
  updateCompany,
  regenerateCompanyPassword,
  deleteCompany,
} from '../api/companies';
import { listCompanyContacts, deleteContact } from '../api/contacts';
import { listSharks, deleteShark } from '../api/sharks';
import { listFollowUps, deleteFollowUp, type FollowUp } from '../api/follow_ups';
import { getMe } from '../api/auth';
import { listMembers } from '../api/members';
import { listEditions } from '../api/editions';
import CompanyIdentityCard from '../components/company-detail/CompanyIdentityCard';
import CompanyContactsSection from '../components/company-detail/CompanyContactsSection';
import InternalRemarkCard from '../components/company-detail/InternalRemarkCard';
import ExhibitorAccessCard from '../components/exhibitor/ExhibitorAccessCard';
import { BrochureReadOnlyPanel } from '../components/exhibitor/BrochureReadOnlyPanel';
import { isExhibitorPortalEligible } from '../lib/status';
import { formatDateCET } from '../lib/dates';
import ConfirmModal from '../components/ui/ConfirmModal';
import Spinner from '../components/ui/Spinner';
import type {
  Company,
  Shark,
  SharkStatus,
  AuthUser,
  Member,
  Edition,
  Contact,
} from '../types';

export default function CompanyDetail() {
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();

  // --- ÉTATS GLOBAUX ---
  const [company, setCompany] = useState<Company | null>(null);
  const [contacts, setContacts] = useState<Contact[]>([]);
  const [sharks, setSharks] = useState<Shark[]>([]);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [me, setMe] = useState<AuthUser | null>(null);
  const [members, setMembers] = useState<Member[]>([]);
  const [editions, setEditions] = useState<Edition[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');


  // --- MODALE DE CONFIRMATION ---
  const [confirmDialog, setConfirmDialog] = useState<{
    title: string;
    message: string;
    confirmLabel: string;
    onConfirm: () => Promise<void>;
  } | null>(null);
  const [confirmLoading, setConfirmLoading] = useState(false);

  useEffect(() => {
    if (!id) return;
    setLoading(true);
    Promise.all([
      getCompany(id),
      listCompanyContacts(id),
      listSharks(id),
      listFollowUps(id),
      getMe(),
      listMembers(),
      listEditions().catch(() => [] as Edition[]),
    ])
      .then(([companyRes, contactsRes, sharksRes, followUpsRes, meRes, membersRes, editionsRes]) => {
        setCompany(companyRes);
        setContacts(contactsRes);
        setSharks(sharksRes);
        setFollowUps(followUpsRes);
        setMe(meRes as AuthUser);
        setMembers(membersRes);
        setEditions(editionsRes);
      })
      .catch((err) => setError(err.message))
      .finally(() => setLoading(false));
  }, [id]);

  async function refreshCompanyActivity() {
    if (!id) return;
    try {
      const fresh = await getCompany(id);
      setCompany(fresh);
    } catch {
      // Ignore les erreurs silencieuses de rafraîchissement
    }
  }

  async function handleGlobalStatusChange(
    newStatus: SharkStatus,
    options?: { skipActivityBump?: boolean }
  ) {
    if (!id || !company) return;
    if (newStatus === 'InDiscussion' && contacts.length === 0) {
      alert("L'entreprise passe en discussion : veuillez d'abord ajouter un contact !");
      return;
    }
    try {
      const updated = await updateCompany(id, {
        global_status: newStatus,
        ...(options?.skipActivityBump ? { skip_activity_bump: true } : {}),
      });
      setCompany(updated);
    } catch (err) {
      alert(err instanceof Error ? err.message : 'Erreur');
    }
  }

  function handleDeleteCompany() {
    if (!id || !company) return;
    setConfirmDialog({
      title: "Supprimer l'entreprise",
      message: `Êtes-vous sûr de vouloir supprimer définitivement « ${company.name} » ainsi que tous ses contacts et relances ? Cette action est irréversible.`,
      confirmLabel: 'Supprimer définitivement',
      onConfirm: async () => {
        await deleteCompany(id);
        navigate('/companies', { replace: true });
      },
    });
  }

  function handleRequestDeleteContact(contactId: string) {
    setConfirmDialog({
      title: 'Supprimer le contact',
      message: 'Êtes-vous sûr de vouloir supprimer définitivement ce contact ?',
      confirmLabel: 'Supprimer',
      onConfirm: async () => {
        await deleteContact(contactId);
        setContacts((prev) => prev.filter((c) => c.id !== contactId));
        setSharks((prev) => prev.filter((s) => s.contact_id !== contactId));
        setFollowUps((prev) => prev.filter((f) => f.contact_id !== contactId));
        await refreshCompanyActivity();
      },
    });
  }

  function handleRequestUnassignShark(sharkId: string) {
    setConfirmDialog({
      title: 'Se désassigner',
      message: 'Voulez-vous vraiment vous désassigner de ce contact ?',
      confirmLabel: 'Se désassigner',
      onConfirm: async () => {
        await deleteShark(sharkId);
        setSharks((prev) => prev.filter((s) => s.id !== sharkId));
        await refreshCompanyActivity();
      },
    });
  }

  function handleRequestDeleteFollowUp(fupId: string) {
    if (!id) return;
    setConfirmDialog({
      title: "Supprimer l'entrée",
      message: 'Êtes-vous sûr de vouloir supprimer cette entrée de suivi ?',
      confirmLabel: 'Supprimer',
      onConfirm: async () => {
        await deleteFollowUp(id, fupId);
        setFollowUps((prev) => prev.filter((f) => f.id !== fupId));
        await refreshCompanyActivity();
      },
    });
  }

  if (loading) {
    return (
      <div className="crm-page" style={{ maxWidth: 1140 }}>
        <div style={{ paddingTop: 20 }}>
          <Spinner label="Chargement de la fiche entreprise…" />
        </div>
      </div>
    );
  }

  if (error || !company) {
    return (
      <div className="crm-page" style={{ maxWidth: 1140 }}>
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
          <strong>Erreur :</strong> {error || 'Entreprise introuvable'}
        </div>
      </div>
    );
  }

  return (
    <div className="crm-page" style={{ maxWidth: 1140 }}>
      {/* Conservé temporairement jusqu'à la migration complète des sous-composants (Étape 4.3B) */}

      <div style={{ marginBottom: 14 }}>
        <button
          type="button"
          onClick={() => navigate(-1)}
          className="crm-btn crm-btn-ghost crm-btn-sm"
          style={{ paddingLeft: 6, paddingRight: 10 }}
        >
          <span aria-hidden="true">&larr;</span>
          <span>Entreprises</span>
        </button>
      </div>

      <div style={{ marginBottom: 22 }}>
        <CompanyIdentityCard
          company={company}
          onCompanyUpdated={setCompany}
          onStatusChange={handleGlobalStatusChange}
          onDeleteClick={handleDeleteCompany}
        />
      </div>

        {/* 2. GRILLE ASYMÉTRIQUE (Flux principal à gauche / Contexte sticky à droite) */}
        <div className="crm-detail-grid">
          {/* Colonne principale : Contacts, Suivi & Brochure */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 24, minWidth: 0 }}>
            <CompanyContactsSection
              companyId={company.id}
              companyStatus={company.global_status}
              contacts={contacts}
              sharks={sharks}
              followUps={followUps}
              me={me}
              members={members}
              onContactCreated={(created) => {
                setContacts((prev) => [...prev, created]);
                void refreshCompanyActivity();
              }}
              onContactUpdated={(updated) => {
                setContacts((prev) => prev.map((c) => (c.id === updated.id ? updated : c)));
                void refreshCompanyActivity();
              }}
              onContactsReplaced={(updatedList) => {
                setContacts(updatedList);
                void refreshCompanyActivity();
              }}
              onRequestDeleteContact={handleRequestDeleteContact}
              onSharkAssigned={(shark) => {
                setSharks((prev) => [...prev, shark]);
                void refreshCompanyActivity();
              }}
              onRequestUnassignShark={handleRequestUnassignShark}
              onFollowUpAdded={(fup) => {
                setFollowUps((prev) => [...prev, fup]);
                void refreshCompanyActivity();
              }}
              onFollowUpUpdated={(fup) =>
                setFollowUps((prev) => prev.map((f) => (f.id === fup.id ? fup : f)))
              }
              onFollowUpRemoved={(fupId) => {
                setFollowUps((prev) => prev.filter((f) => f.id !== fupId));
                void refreshCompanyActivity();
              }}
              onRequestDeleteFollowUp={handleRequestDeleteFollowUp}
              onStatusChange={handleGlobalStatusChange}
            />

            {isExhibitorPortalEligible(company.global_status) && (
              <BrochureReadOnlyPanel companyId={company.id} isAdmin={me?.role?.toLowerCase() === 'admin' || Boolean(me?.is_admin)} />
            )}
          </div>

          {/* Colonne latérale sticky : Remarque interne & Accès exposant */}
          <aside
            style={{
              position: 'sticky',
              top: 72,
              display: 'flex',
              flexDirection: 'column',
              gap: 18,
            }}
          >
            <InternalRemarkCard
              company={company}
              onCompanyUpdated={setCompany}
            />

            {isExhibitorPortalEligible(company.global_status) && (
              <ExhibitorAccessCard
                company={company}
                contactEmail={
                  contacts.find((c) => c.is_primary && c.email)?.email ||
                  contacts.find((c) => c.email)?.email
                }
                editionName={editions.find((e) => e.id === company.edition_id)?.name}
                editionEventDate={editions.find((e) => e.id === company.edition_id)?.event_date}
                senderName={me?.name}
                senderEmail={me?.email}
                isAdmin={me?.role?.toLowerCase() === 'admin' || Boolean(me?.is_admin)}
                onRegenerate={async () => {
                  const res = await regenerateCompanyPassword(company.id);
                  setCompany({ ...company, company_password: res.company_password });
                  return true;
                }}
              />
            )}
          </aside>
        </div>

          <footer
          style={{
            marginTop: 28,
            paddingTop: 14,
            borderTop: '1px solid var(--border-subtle)',
            fontSize: 12,
            color: 'var(--text-tertiary)',
          }}
        >
          {company.created_by
            ? `Fiche créée par ${company.created_by} le ${formatDateCET(company.created_at)}`
            : `Fiche créée le ${formatDateCET(company.created_at)}`}
        </footer>

        {/* MODALE DE CONFIRMATION */}
        <ConfirmModal
          open={confirmDialog !== null}
          title={confirmDialog?.title ?? ''}
          message={confirmDialog?.message ?? ''}
          confirmLabel={confirmDialog?.confirmLabel}
          loading={confirmLoading}
          onCancel={() => setConfirmDialog(null)}
          onConfirm={async () => {
            if (!confirmDialog) return;
            setConfirmLoading(true);
            try {
              await confirmDialog.onConfirm();
              setConfirmDialog(null);
            } catch (err) {
              alert(err instanceof Error ? err.message : 'Erreur');
            } finally {
              setConfirmLoading(false);
            }
          }}
        />
      </div>
  );
}