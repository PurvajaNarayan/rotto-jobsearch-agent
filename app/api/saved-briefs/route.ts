import { z } from 'zod';
import { requireRecruiter } from '@/lib/server/auth';
import { errorResponse, HttpError } from '@/lib/server/http';
import { filtersSchema } from '@/lib/server/filters';
import { getVocabulary } from '@/lib/server/vocabulary';

export async function GET(req: Request) {
  try {
    const { db } = await requireRecruiter(req);
    const { data, error } = await db
      .from('saved_briefs')
      .select('id, brief, filters, created_at')
      .order('created_at', { ascending: false });
    if (error) throw error;
    return Response.json(data);
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const { companyId, db } = await requireRecruiter(req);

    // Filters are validated against the real vocabulary, so nothing invalid gets saved.
    const Body = z.object({
      brief: z.string().trim().min(1).max(500),
      filters: filtersSchema(await getVocabulary()),
    });
    const parsed = Body.safeParse(await req.json().catch(() => null));
    if (!parsed.success) {
      throw new HttpError(400, 'Send { "brief": string, "filters": object } with valid filters.');
    }

    const { data, error } = await db
      .from('saved_briefs')
      .insert({ company_id: companyId, brief: parsed.data.brief, filters: parsed.data.filters })
      .select('id')
      .single();
    if (error) throw error;

    return Response.json({ id: data.id }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}