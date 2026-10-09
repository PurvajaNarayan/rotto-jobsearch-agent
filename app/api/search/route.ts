import { z } from 'zod';
import { requireRecruiter } from '@/lib/server/auth';
import { errorResponse, HttpError } from '@/lib/server/http';
import { sql } from '@/lib/server/db';
import { briefToFilters, normalize } from '@/lib/server/llm';
import { runSearch } from '@/lib/server/search';
import { consumeSearch, refundSearch } from '@/lib/server/plan';
import { filtersSchema, type Filters } from '@/lib/server/filters';
import { getVocabulary } from '@/lib/server/vocabulary';


const Body = z.object({
  brief: z.string().trim().min(1).max(500),
  filters: z.unknown().optional(), // edited filters from the UI; validated below
});

export async function POST(req: Request) {
  try {
    const { companyId } = await requireRecruiter(req);

    const body = Body.safeParse(await req.json().catch(() => null));
    if (!body.success) {
      throw new HttpError(400, 'Send { "brief": string } with 1–500 characters.');
    }
    const { brief } = body.data;

    // Validate edited filters BEFORE using up a search.
    let edited: Filters | null = null;
    if (body.data.filters !== undefined) {
      const parsed = filtersSchema(await getVocabulary()).safeParse(body.data.filters);
      if (!parsed.success) throw new HttpError(400, 'Those filters are not valid.');
      edited = parsed.data;
    }

    const { searches_remaining } = await consumeSearch(companyId); // 402 if none left

    let filters: Filters;
    try {
      filters = edited ? normalize(edited) : await briefToFilters(brief);
    } catch (e) {
      await refundSearch(companyId);
      console.error(e);
      throw new HttpError(502, "We couldn't read that brief just now. Please try again.");
    }

    const [saved] = await sql<{ id: string }[]>`
      insert into searches (company_id, brief, filters)
      values (${companyId}, ${brief}, ${sql.json(filters)})
      returning id`;

    const { total, results } = await runSearch(filters, 1);

    return Response.json({ search_id: saved.id, filters, total, results, searches_remaining });
  } catch (e) {
    return errorResponse(e);
  }
}

// The company's most recent search, so a free-plan user can get back to their results.
export async function GET(req: Request) {
  try {
    const { companyId } = await requireRecruiter(req);
    const [row] = await sql<{ id: string; brief: string }[]>`
      select id, brief from searches
      where company_id = ${companyId}
      order by created_at desc
      limit 1`;
    return Response.json({ latest: row ?? null });
  } catch (e) {
    return errorResponse(e);
  }
}