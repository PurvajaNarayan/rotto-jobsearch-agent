import { z } from 'zod';
import { requireRecruiter } from '@/lib/server/auth';
import { errorResponse, HttpError, readBody, requireUuid } from '@/lib/server/http';

type Ctx = { params: Promise<{ id: string }> };
const Name = z.object({ name: z.string().trim().min(1).max(80) });

export async function GET(req: Request, { params }: Ctx) {
  try {
    const { db } = await requireRecruiter(req);
    const { id } = await params;
    requireUuid(id, 'Shortlist');

    const { data, error } = await db
      .from('shortlists')
      .select(`id, name, created_at,
        shortlist_people(added_at, candidates(id, full_name, avatar_url, headline,
          current_title, current_company, city, state, seniority, open_to_work))`)
      .eq('id', id)
      .maybeSingle();
    if (error) throw error;
    if (!data) throw new HttpError(404, 'Shortlist not found');

    return Response.json({
      id: data.id,
      name: data.name,
      created_at: data.created_at,
      people: data.shortlist_people.map((p: any) => ({ ...p.candidates, added_at: p.added_at })),
    });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function PATCH(req: Request, { params }: Ctx) {
  try {
    const { db } = await requireRecruiter(req);
    const { id } = await params;
    requireUuid(id, 'Shortlist');
    const { name } = await readBody(req, Name, 'Send { "name": string } with 1–80 characters.');

    const { data, error } = await db.from('shortlists').update({ name }).eq('id', id).select('id');
    if (error) throw error;
    if (!data.length) throw new HttpError(404, 'Shortlist not found');

    return Response.json({ id, name });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const { db } = await requireRecruiter(req);
    const { id } = await params;
    requireUuid(id, 'Shortlist');

    const { data, error } = await db.from('shortlists').delete().eq('id', id).select('id');
    if (error) throw error;
    if (!data.length) throw new HttpError(404, 'Shortlist not found');

    return Response.json({ deleted: true });
  } catch (e) {
    return errorResponse(e);
  }
}