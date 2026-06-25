import { parse, HTMLElement } from "node-html-parser";
import { BASE_URL, POSTED_AT_MAP } from "../constants.js";
import type { Job, JobDetail, Company, CompanyDetail, SearchResult, CompanySearchResult } from "../types.js";

const HEADERS = {
  "User-Agent": "Mozilla/5.0 (compatible; jobs-now-mcp/1.0)",
  "Accept": "text/html,application/xhtml+xml",
  "Accept-Language": "en-US,en;q=0.9",
};

async function fetchHtml(url: string): Promise<HTMLElement> {
  const response = await fetch(url, { headers: HEADERS });
  if (!response.ok) {
    throw new Error(`HTTP ${response.status} fetching ${url}`);
  }
  const html = await response.text();
  return parse(html);
}

function extractText(el: HTMLElement | null): string {
  return el?.text.trim() ?? "";
}

function parseJobCards(root: HTMLElement): Job[] {
  const jobs: Job[] = [];
  for (const card of root.querySelectorAll("[data-jobId]")) {
    const job = parseJob(card);
    if (job && !jobs.find(j => j.id === job.id)) jobs.push(job);
  }
  return jobs;
}

function maxPage(root: HTMLElement): number {
  let total = 1;
  for (const pl of root.querySelectorAll("a[href*='page=']")) {
    const m = pl.getAttribute("href")?.match(/page=(\d+)/);
    if (m) { const n = parseInt(m[1]); if (n > total) total = n; }
  }
  return total;
}

function parseJob(card: HTMLElement): Job | null {
  try {
    const linkEl = card.querySelector("a.job-details-link");
    if (!linkEl) return null;

    const title = extractText(linkEl.querySelector("h3"));
    const href = linkEl.getAttribute("href") ?? "";
    const url = href.startsWith("http") ? href : `${BASE_URL}${href}`;
    const id = card.getAttribute("data-jobId") ?? href.match(/\/jobs\/(\d+)/)?.[1] ?? href;

    const applyEl = card.querySelector('a[href*="/apply"]');
    const applyHref = applyEl?.getAttribute("href") ?? "";
    const apply_url = applyHref.startsWith("http") ? applyHref : `${BASE_URL}${applyHref}`;

    const companyEl = card.querySelector('a[href*="/companies/"]');
    const company = extractText(companyEl);
    const companyHref = companyEl?.getAttribute("href") ?? "";
    const company_url = companyHref.startsWith("http") ? companyHref : `${BASE_URL}${companyHref}`;

    const fullText = card.text;

    const salaryMatch = fullText.match(/\$([\d,.]+[k]?\s*-\s*\$[\d,.]+[k]?(?:\s*\/\s*year)?|\d[\d,.]+[k]?\+?(?:\s*\/\s*year)?)/i);
    const salary = salaryMatch ? `$${salaryMatch[1]}` : undefined;

    // Location: first meta span that isn't salary or a time string
    const metaSpans = card.querySelectorAll(".job-details span:not(.info-items-divider)");
    const location = metaSpans.find(s => {
      const t = s.text.trim();
      return t && !t.includes("$") && !/^\d+[wdhmhour]/i.test(t) && t !== "just now";
    })?.text.trim() ?? "";
    const remote = location.toLowerCase().includes("remote");

    const postedMatch = fullText.match(/(\d+[wdh] ago|just now)/i);
    const posted_at = postedMatch?.[1] ?? "";

    const catHref = card.querySelector("a.job-tag")?.getAttribute("href") ?? "";
    const category = catHref.match(/\/jobs\/([^/?]+)/)?.[1] ?? "";

    return { id, title, company, company_url, location, salary, category, posted_at, url, apply_url, remote };
  } catch {
    return null;
  }
}

export async function searchJobs(params: {
  q?: string;
  category?: string;
  job_type?: string;
  posted_at?: string;
  location?: string;
  search_radius?: number;
  remote_only?: boolean;
  order?: string;
  page?: number;
}): Promise<SearchResult> {
  const url = new URL(`${BASE_URL}/jobs`);

  if (params.q) url.searchParams.set("q", params.q);
  if (params.category) url.searchParams.set("category", params.category);
  if (params.job_type) url.searchParams.set("job_type", params.job_type);
  if (params.posted_at) url.searchParams.set("posted_at", POSTED_AT_MAP[params.posted_at as keyof typeof POSTED_AT_MAP]);
  if (params.location) url.searchParams.set("location", params.location);
  if (params.search_radius) url.searchParams.set("search_radius", String(params.search_radius));
  if (params.remote_only) url.searchParams.set("filters[29997]", "1");
  if (params.order) url.searchParams.set("order", params.order);
  if (params.page && params.page > 1) url.searchParams.set("page", String(params.page));

  const root = await fetchHtml(url.toString());
  const jobs = parseJobCards(root);
  const total_pages = maxPage(root);
  const current_page = params.page ?? 1;
  return { jobs, total_pages, current_page, has_more: current_page < total_pages };
}

export async function getJobDetail(job_id: string): Promise<JobDetail> {
  const url = `${BASE_URL}/jobs/${job_id}`;
  const root = await fetchHtml(url);

  const titleEl = root.querySelector("h1");
  const title = extractText(titleEl);

  const companyEl = root.querySelector('a[href*="/companies/"]');
  const company = extractText(companyEl);
  const companyHref = companyEl?.getAttribute("href") ?? "";
  const company_url = companyHref.startsWith("http") ? companyHref : `${BASE_URL}${companyHref}`;

  // Description: largest text block
  const bodyText = root.text;
  const descEl = root.querySelector(".job-description, .description, [class*='description'], main p");
  const description = descEl ? descEl.text.trim() : bodyText.substring(0, 2000);

  const applyEl = root.querySelector('a[href*="/apply"]');
  const applyHref = applyEl?.getAttribute("href") ?? "";
  const apply_url = applyHref.startsWith("http") ? applyHref : `${BASE_URL}${applyHref}`;

  const remote = bodyText.toLowerCase().includes("remote");

  const salaryMatch = bodyText.match(/\$([\d,.]+[k]?\s*-\s*\$[\d,.]+[k]?(?:\s*\/\s*year)?|\d[\d,.]+[k]?\+?(?:\s*\/\s*year)?)/i);
  const salary = salaryMatch ? `$${salaryMatch[1]}` : undefined;

  const locationMatch = bodyText.match(/•\s*([^•$]+?)\s*•/);
  const location = locationMatch?.[1]?.trim() ?? "";

  const postedMatch = bodyText.match(/(\d+[wdh] ago|just now)/i);
  const posted_at = postedMatch?.[1] ?? "";

  return {
    id: job_id,
    title,
    company,
    company_url,
    location,
    salary,
    category: "",
    posted_at,
    url,
    apply_url,
    remote,
    description,
  };
}

export async function listCompanies(params: {
  q?: string;
  page?: number;
}): Promise<CompanySearchResult> {
  const url = new URL(`${BASE_URL}/companies`);
  if (params.q) url.searchParams.set("q", params.q);
  if (params.page && params.page > 1) url.searchParams.set("page", String(params.page));

  const root = await fetchHtml(url.toString());

  const companies: Company[] = [];
  const companyLinks = root.querySelectorAll('a[href*="/companies/"]');
  const seen = new Set<string>();

  for (const link of companyLinks) {
    const href = link.getAttribute("href") ?? "";
    if (!href.includes("/companies/") || href === `${BASE_URL}/companies`) continue;
    const idMatch = href.match(/\/companies\/([^?#]+)/);
    const id = idMatch?.[1] ?? href;
    if (seen.has(id)) continue;
    seen.add(id);

    const nameEl = link.querySelector("h3");
    const name = nameEl ? extractText(nameEl) : extractText(link);
    if (!name) continue;

    const countMatch = link.text.match(/(\d+)\s+jobs?/i);
    const job_count = countMatch ? parseInt(countMatch[1]) : 0;

    const logoEl = link.querySelector("img");
    const logo_url = logoEl?.getAttribute("src") ?? undefined;

    const comp_url = href.startsWith("http") ? href : `${BASE_URL}${href}`;

    companies.push({ id, name, job_count, url: comp_url, logo_url });
  }

  const total_pages = maxPage(root);
  const current_page = params.page ?? 1;
  return { companies, total_pages, current_page, has_more: current_page < total_pages };
}

export async function getCompanyDetail(company_slug: string): Promise<CompanyDetail> {
  const url = `${BASE_URL}/companies/${company_slug}`;
  const root = await fetchHtml(url);

  const nameEl = root.querySelector("h1");
  const name = extractText(nameEl);
  const bodyText = root.text;
  const countMatch = bodyText.match(/(\d+)\s+jobs?/i);
  const job_count = countMatch ? parseInt(countMatch[1]) : 0;
  const logoEl = root.querySelector("img[src*='cloudfront'], img[src*='logos']");
  const logo_url = logoEl?.getAttribute("src") ?? undefined;

  const jobs = parseJobCards(root);

  return {
    id: company_slug,
    name,
    job_count,
    url,
    logo_url,
    jobs,
  };
}

export async function getJobsByCategory(category: string, page = 1): Promise<SearchResult> {
  const url = new URL(`${BASE_URL}/jobs/${category}`);
  if (page > 1) url.searchParams.set("page", String(page));

  const root = await fetchHtml(url.toString());
  const jobs = parseJobCards(root);
  const total_pages = maxPage(root);
  return { jobs, total_pages, current_page: page, has_more: page < total_pages };
}
