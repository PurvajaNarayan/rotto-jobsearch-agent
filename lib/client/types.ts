export type Filters = {
  roles: string[];
  engineers_only: boolean;
  seniorities: string[];
  cities: string[];
  skills: string[];
  company_types: string[];
  degrees: string[];
  schools: string[];
  open_to_work: boolean | null;
  min_years: number | null;
  max_years: number | null;
  unsupported: string[];
};

export type Vocabulary = {
  roles: string[];
  seniorities: string[];
  cities: string[];
  skills: string[];
  degrees: string[];
  schools: string[];
  companyTypes: string[];
};

export type CandidateSummary = {
  id: string;
  full_name: string;
  avatar_url: string | null;
  headline: string | null;
  current_title: string | null;
  current_company: string | null;
  current_company_logo_url: string | null;
  city: string | null;
  state: string | null;
  role: string | null; 
  seniority: string | null;
  years_experience: number | null;
  open_to_work: boolean | null;
  skills: string[];
};

export type SearchResult = {
  search_id: string;
  brief: string;
  filters: Filters;
  total: number;
  results: CandidateSummary[];
  searches_remaining?: number | null;
};

export type SavedBrief = { id: string; brief: string; filters: Filters; created_at: string };