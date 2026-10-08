import { requireRecruiter } from '@/lib/server/auth';
import { errorResponse, HttpError } from '@/lib/server/http';
import { sql } from '@/lib/server/db';
import { runSearch, PAGE_SIZE } from '@/lib/server/search';
import { filtersSchema } from '@/lib/server/filters';
import { getVocabulary } from '@/lib/server/vocabulary';

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { companyId } = await requireRecruiter(req);
    const { id } = await params;
    if (!UUID.test(id)) throw new HttpError(404, 'Search not found');

    const pageParam = new URL(req.url).searchParams.get('page') ?? '1';
    const page = Number(pageParam);
    if (!Number.isInteger(page) || page < 1 || page > 10_000) {
      throw new HttpError(400, 'page must be a whole number starting at 1');
    }

    // company_id check: another company's search looks exactly like a missing one.
    const [row] = await sql<{ brief: string; filters: unknown }[]>`
      select brief, filters from searches where id = ${id} and company_id = ${companyId}`;
    if (!row) throw new HttpError(404, 'Search not found');

    const filters = filtersSchema(await getVocabulary()).parse(row.filters);
    const { total, results } = await runSearch(filters, page);

    return Response.json({ search_id: id, brief: row.brief, filters, page, page_size: PAGE_SIZE, total, results });
  } catch (e) {
    return errorResponse(e);
  }
}