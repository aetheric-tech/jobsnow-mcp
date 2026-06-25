import type { Job, JobDetail, Company, CompanyDetail } from "../types.js";
import { CHARACTER_LIMIT } from "../constants.js";

export function formatJob(job: Job): string {
  const lines = [
    `## ${job.title}`,
    `**Company:** ${job.company}`,
    `**Location:** ${job.location}${job.remote ? " (Remote)" : ""}`,
    job.salary ? `**Salary:** ${job.salary}` : null,
    `**Category:** ${job.category}`,
    job.job_type ? `**Type:** ${job.job_type}` : null,
    `**Posted:** ${job.posted_at}`,
    `**URL:** ${job.url}`,
    `**Apply:** ${job.apply_url}`,
  ].filter(Boolean);
  return lines.join("\n");
}

export function formatJobDetail(job: JobDetail): string {
  const base = formatJob(job);
  const desc = job.description.length > 3000 ? job.description.substring(0, 3000) + "\n...[truncated]" : job.description;
  return `${base}\n\n### Description\n${desc}`;
}

export function formatCompany(c: Company): string {
  return `## ${c.name}\n**Jobs:** ${c.job_count}\n**URL:** ${c.url}`;
}

export function formatCompanyDetail(c: CompanyDetail): string {
  const base = formatCompany(c);
  const jobsList = c.jobs.slice(0, 20).map(j => `- [${j.title}](${j.url}) — ${j.location} ${j.salary ? `| ${j.salary}` : ""}`).join("\n");
  return `${base}\n\n### Jobs\n${jobsList}`;
}

export function formatJobList(jobs: Job[], page: number, total_pages: number): string {
  if (!jobs.length) return "No jobs found.";
  const list = jobs.map(j =>
    `- **${j.title}** @ ${j.company} | ${j.location}${j.remote ? " (Remote)" : ""} | ${j.salary ?? "salary n/a"} | ${j.posted_at}\n  ${j.url}`
  ).join("\n");
  const result = `${list}\n\n*Page ${page} of ${total_pages}*`;
  return result.length > CHARACTER_LIMIT ? result.substring(0, CHARACTER_LIMIT) + "\n...[truncated]" : result;
}

export function formatCompanyList(companies: Company[], page: number, total_pages: number): string {
  if (!companies.length) return "No companies found.";
  const list = companies.map(c => `- **${c.name}** — ${c.job_count} jobs | ${c.url}`).join("\n");
  return `${list}\n\n*Page ${page} of ${total_pages}*`;
}
