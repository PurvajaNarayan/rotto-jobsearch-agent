import { z } from 'zod';
import { requireRecruiter } from '@/lib/server/auth';
import { errorResponse, readBody } from '@/lib/server/http';

const Name = z.object({ name: z.string().trim().min(1).max(80) });

export async function GET(req: Request) {
  try {
    const { db } = await requireRecruiter(req);
    const { data, error } = await db
      .from('shortlists')
      .select('id, name, created_at, shortlist_people(candidate_id)')
      .order('created_at', { ascending: true });
    if (error) throw error;

    return Response.json(
      data.map((s) => ({
        id: s.id,
        name: s.name,
        created_at: s.created_at,
        candidate_ids: s.shortlist_people.map((p: { candidate_id: string }) => p.candidate_id),
      }))
    );
  } catch (e) {
    return errorResponse(e);
  }
}

export async function POST(req: Request) {
  try {
    const { companyId, db } = await requireRecruiter(req);
    const { name } = await readBody(req, Name, 'Send { "name": string } with 1–80 characters.');

    const { data, error } = await db
      .from('shortlists')
      .insert({ company_id: companyId, name })
      .select('id')
      .single();
    if (error) throw error;

    return Response.json({ id: data.id }, { status: 201 });
  } catch (e) {
    return errorResponse(e);
  }
}