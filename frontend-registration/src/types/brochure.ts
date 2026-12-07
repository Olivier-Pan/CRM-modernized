export type ContractOption =
  | 'stage_cesure'
  | 'stage_execution'
  | 'stage_fin_etude'
  | 'alternance'
  | 'premier_emploi'
  | 'cdi';

export type CompanyStatus = 'pme' | 'large' | '';

export type BoothSize = 'standard' | 'premium' | 'premium_tv' | 'custom' | '';

export interface BrochureSpeaker {
  full_name: string;
  role: string;
}

export const MAX_SPEAKERS = 8;

export interface BrochureFormData {
  // 01. Votre entreprise (partagé élèves)
  crm_company_name: string;
  custom_company_name: string;
  sector: string;
  website: string;
  founded_year: string;
  headcount: string;
  address: string;
  revenue: string;
  starting_salary: string;
  public_email: string;
  public_phone: string;
  linkedin_url: string;
  instagram_url: string;
  logo_url: string;

  // 02. Description de l'offre proposée (partagé élèves)
  presentation: string;
  sought_profiles: string;
  recruitment_process: string;
  roles_offered: string;
  career_progression: string;
  abroad_positions: boolean | null;
  contract_types: ContractOption[];
  other_contract_type: string;
  locations: string;

  // 03. Destinataire du contrat & facturation (interne Genius uniquement)
  company_status: CompanyStatus;
  billing_legal_name: string;
  billing_address: string;
  contract_contact_full_name: string;
  contract_contact_role: string;
  contract_contact_email: string;
  contract_contact_phone: string;

  // 04. Contact interne (interne Genius uniquement)
  contact_full_name: string;
  contact_email: string;
  contact_phone: string;

  // 05. Stand & Zone de pitch (interne Genius uniquement)
  booth_size: BoothSize;
  pitch_zone: boolean | null;

  // 06. Intervenants présents le jour du NovaTech (interne Genius uniquement)
  speakers: BrochureSpeaker[];

  // Métadonnées backend
  contract_locked?: boolean;
  is_locked?: boolean;
  updated_at?: string;
}

export const CONTRACT_LABELS: Record<ContractOption, string> = {
  stage_cesure: 'Stage de césure',
  stage_execution: "Stage d'exécution",
  stage_fin_etude: "Stage de fin d'étude",
  alternance: 'Alternance',
  premier_emploi: 'Premier emploi',
  cdi: 'CDI',
};

export const COMPANY_STATUS_LABELS: Record<Exclude<CompanyStatus, ''>, { title: string; details: string }> = {
  pme: {
    title: 'Startup / PME',
    details: 'Tarif préférentiel sur le stand standard (450 €)',
  },
  large: {
    title: 'Grand Groupe / ETI',
    details: 'Tarif standard (700 €)',
  },
};

export const BOOTH_LABELS: Record<Exclude<BoothSize, ''>, { title: string; details: string }> = {
  standard: {
    title: 'Stand Standard',
    details: '1 table, 2 chaises',
  },
  premium: {
    title: 'Stand Premium',
    details: '2 tables, 4 chaises, emplacement privilégié (sans écran)',
  },
  premium_tv: {
    title: 'Stand Premium + Écran TV 55"',
    details: '2 tables, 4 chaises, écran 55 pouces inclus, emplacement privilégié',
  },
  custom: {
    title: 'Stand personnalisé',
    details: 'Nous contacter à contact@genius-cs.fr pour discuter des modalités',
  },
};

export function getBoothPriceLabel(
  size: Exclude<BoothSize, ''>,
  companyStatus: CompanyStatus
): string {
  if (size === 'standard') {
    if (companyStatus === 'pme') return '450 €';
    if (companyStatus === 'large') return '700 €';
    return '450 € (Startup/PME) · 700 € (Grand Groupe)';
  }
  if (size === 'premium') return '1 200 €';
  if (size === 'premium_tv') return '1 600 €';
  return 'Sur devis';
}

export function getEffectiveCompanyName(data: BrochureFormData): string {
  return data.custom_company_name.trim() || data.crm_company_name.trim();
}

export function isContractComplete(data: BrochureFormData): boolean {
  return Boolean(
    data.company_status.trim() &&
      data.booth_size.trim() &&
      data.contract_contact_full_name.trim() &&
      data.contract_contact_role.trim() &&
      data.contract_contact_email.trim() &&
      data.contract_contact_phone.trim() &&
      data.billing_legal_name.trim() &&
      data.billing_address.trim()
  );
}
