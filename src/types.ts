export interface Job {
  id: string;
  title: string;
  company: string;
  company_url: string;
  location: string;
  salary?: string;
  category: string;
  job_type?: string;
  posted_at: string;
  url: string;
  apply_url: string;
  remote: boolean;
}

export interface JobDetail extends Job {
  description: string;
  apply_instructions?: string;
}

export interface Company {
  id: string;
  name: string;
  job_count: number;
  url: string;
  logo_url?: string;
}

export interface CompanyDetail extends Company {
  jobs: Job[];
}

export interface SearchResult {
  jobs: Job[];
  total_pages: number;
  current_page: number;
  has_more: boolean;
}

export interface CompanySearchResult {
  companies: Company[];
  total_pages: number;
  current_page: number;
  has_more: boolean;
}
