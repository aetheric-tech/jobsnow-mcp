export const BASE_URL = "https://www.jobs.now";
export const CHARACTER_LIMIT = 50000;

export const CATEGORIES = [
  "software-engineering",
  "data-science",
  "engineering",
  "finance",
  "accounting",
  "it-sys-admin",
  "product-project-management",
  "design",
  "strategy-consulting",
  "marketing",
  "biotech",
  "other",
  "sales",
  "law",
  "medicine",
  "general-management",
  "teaching",
  "manufacturing",
] as const;

export type Category = typeof CATEGORIES[number];

export const JOB_TYPES = ["full-time", "part-time", "contract", "internship", "apply-by-mail"] as const;
export type JobType = typeof JOB_TYPES[number];

export const POSTED_AT_OPTIONS = ["24h", "3d", "7d", "14d", "30d"] as const;
export type PostedAt = typeof POSTED_AT_OPTIONS[number];

export const POSTED_AT_MAP: Record<PostedAt, string> = {
  "24h": "last_24_hours",
  "3d": "last_3_days",
  "7d": "last_7_days",
  "14d": "last_14_days",
  "30d": "last_30_days",
};

export const SORT_OPTIONS = ["relevance", "date"] as const;
export type SortOption = typeof SORT_OPTIONS[number];
