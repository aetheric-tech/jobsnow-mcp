import { McpServer } from "@modelcontextprotocol/sdk/server/mcp.js";
import { StdioServerTransport } from "@modelcontextprotocol/sdk/server/stdio.js";
import { StreamableHTTPServerTransport } from "@modelcontextprotocol/sdk/server/streamableHttp.js";
import express from "express";
import { z } from "zod";
import { CATEGORIES, JOB_TYPES, POSTED_AT_OPTIONS, SORT_OPTIONS } from "./constants.js";
import {
  searchJobs,
  getJobDetail,
  listCompanies,
  getCompanyDetail,
  getJobsByCategory,
} from "./services/scraper.js";
import {
  formatJobList,
  formatJobDetail,
  formatCompanyList,
  formatCompanyDetail,
} from "./services/formatters.js";

const server = new McpServer({
  name: "jobs-now-mcp-server",
  version: "1.0.0",
});

// ─── Tool: search_jobs ───────────────────────────────────────────────────────
server.registerTool(
  "jobs_now_search",
  {
    title: "Search Jobs on jobs.now",
    description: `Search job listings on jobs.now — a hidden job market board featuring H1B PERM sponsorship roles from major US companies (exclusive jobs not typically on LinkedIn/Indeed).

Supports keyword search, category, location, job type, remote filter, date filter, and sorting.

Args:
  - q (string, optional): Keyword search (job title, skills, company)
  - category (string, optional): One of: ${CATEGORIES.join(", ")}
  - job_type (string, optional): One of: ${JOB_TYPES.join(", ")}
  - posted_at (string, optional): One of: ${POSTED_AT_OPTIONS.join(", ")} (24h=last 24 hrs, 3d=3 days, etc.)
  - location (string, optional): City, state, or "Remote"
  - search_radius (number, optional): Miles radius around location (5/10/15/25/50/100)
  - remote_only (boolean, optional): Filter to remote jobs only
  - order (string, optional): "relevance" or "date" (default: relevance)
  - page (number, optional): Page number (default: 1)

Returns: Markdown list of jobs with title, company, location, salary, posted date, URL. Includes pagination info.
Note: \`apply_url\` is jobs.now's application-log form. Actual application method is in each job's description.`,
    inputSchema: z.object({
      q: z.string().optional().describe("Keyword search"),
      category: z.enum(CATEGORIES).optional().describe("Job category"),
      job_type: z.enum(JOB_TYPES).optional().describe("Employment type"),
      posted_at: z.enum(POSTED_AT_OPTIONS).optional().describe("Time filter"),
      location: z.string().optional().describe("City or state"),
      search_radius: z.number().int().optional().describe("Miles radius"),
      remote_only: z.boolean().optional().describe("Remote jobs only"),
      order: z.enum(SORT_OPTIONS).optional().describe("Sort order"),
      page: z.number().int().min(1).optional().describe("Page number"),
    }).strict(),
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async (params) => {
    try {
      const result = await searchJobs(params);
      const text = formatJobList(result.jobs, result.current_page, result.total_pages);
      return {
        content: [{ type: "text", text }],
        structuredContent: result as unknown as Record<string, unknown>,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error searching jobs: ${msg}` }], isError: true };
    }
  }
);

// ─── Tool: get_job_detail ─────────────────────────────────────────────────────
server.registerTool(
  "jobs_now_get_job",
  {
    title: "Get Job Details from jobs.now",
    description: `Fetch full details for a specific job listing on jobs.now by job ID or slug.

Args:
  - job_id (string): Full slug from the job URL or from the \`url\` field in search results. Must include the title portion — bare numeric IDs (e.g. "495367555") return 404. Example: "495367555-sr-software-engineer-ref-6070"

Returns: Full job details including title, company, location, salary, and description.
Note: \`apply_url\` is jobs.now's application-log form, not the employer ATS. The actual application method (email, employer site, mail) is in the job description.`,
    inputSchema: z.object({
      job_id: z.string().describe("Job ID or slug (from job URL path)"),
    }).strict(),
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async ({ job_id }) => {
    try {
      const job = await getJobDetail(job_id);
      return {
        content: [{ type: "text", text: formatJobDetail(job) }],
        structuredContent: job as unknown as Record<string, unknown>,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error fetching job ${job_id}: ${msg}` }], isError: true };
    }
  }
);

// ─── Tool: browse_by_category ─────────────────────────────────────────────────
server.registerTool(
  "jobs_now_browse_category",
  {
    title: "Browse Jobs by Category on jobs.now",
    description: `Browse job listings filtered to a specific category on jobs.now.

Args:
  - category (string): One of: ${CATEGORIES.join(", ")}
  - page (number, optional): Page number (default: 1)

Returns: Paginated list of jobs in that category.`,
    inputSchema: z.object({
      category: z.enum(CATEGORIES).describe("Job category"),
      page: z.number().int().min(1).optional().default(1),
    }).strict(),
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async ({ category, page }) => {
    try {
      const result = await getJobsByCategory(category, page);
      const text = formatJobList(result.jobs, result.current_page, result.total_pages);
      return {
        content: [{ type: "text", text }],
        structuredContent: result as unknown as Record<string, unknown>,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error browsing ${category}: ${msg}` }], isError: true };
    }
  }
);

// ─── Tool: list_companies ─────────────────────────────────────────────────────
server.registerTool(
  "jobs_now_list_companies",
  {
    title: "List Companies on jobs.now",
    description: `List companies that have job postings on jobs.now.

Args:
  - q (string, optional): Filter by company name
  - page (number, optional): Page number (default: 1)

Returns: Paginated list of companies with name, job count, and URL.`,
    inputSchema: z.object({
      q: z.string().optional().describe("Company name filter"),
      page: z.number().int().min(1).optional().default(1),
    }).strict(),
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async ({ q, page }) => {
    try {
      const result = await listCompanies({ q, page });
      const text = formatCompanyList(result.companies, result.current_page, result.total_pages);
      return {
        content: [{ type: "text", text }],
        structuredContent: result as unknown as Record<string, unknown>,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error listing companies: ${msg}` }], isError: true };
    }
  }
);

// ─── Tool: get_company ────────────────────────────────────────────────────────
server.registerTool(
  "jobs_now_get_company",
  {
    title: "Get Company Details from jobs.now",
    description: `Fetch details and job listings for a specific company on jobs.now.

Args:
  - company_slug (string): Company slug from URL. Example: "meta-platforms-inc-3784090" from https://www.jobs.now/companies/meta-platforms-inc-3784090

Returns: Company name, job count, and list of current job openings.`,
    inputSchema: z.object({
      company_slug: z.string().describe("Company slug from URL (e.g. 'amazon-5175650')"),
    }).strict(),
    annotations: {
      readOnlyHint: true,
      destructiveHint: false,
      idempotentHint: true,
      openWorldHint: true,
    },
  },
  async ({ company_slug }) => {
    try {
      const company = await getCompanyDetail(company_slug);
      return {
        content: [{ type: "text", text: formatCompanyDetail(company) }],
        structuredContent: company as unknown as Record<string, unknown>,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      return { content: [{ type: "text", text: `Error fetching company ${company_slug}: ${msg}` }], isError: true };
    }
  }
);

// ─── Transport ────────────────────────────────────────────────────────────────
async function runStdio(): Promise<void> {
  const transport = new StdioServerTransport();
  await server.connect(transport);
  console.error("jobs-now MCP server running (stdio)");
}

async function runHTTP(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.post("/mcp", async (req, res) => {
    const transport = new StreamableHTTPServerTransport({
      sessionIdGenerator: undefined,
      enableJsonResponse: true,
    });
    res.on("close", () => transport.close());
    await server.connect(transport);
    await transport.handleRequest(req, res, req.body);
  });

  const port = parseInt(process.env.PORT ?? "3000");
  app.listen(port, () => console.error(`jobs-now MCP server running on http://localhost:${port}/mcp`));
}

const transport = process.env.TRANSPORT ?? "stdio";
if (transport === "http") {
  runHTTP().catch(e => { console.error(e); process.exit(1); });
} else {
  runStdio().catch(e => { console.error(e); process.exit(1); });
}
