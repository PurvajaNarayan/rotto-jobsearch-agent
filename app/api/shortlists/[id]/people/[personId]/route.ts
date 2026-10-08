import { requireRecruiter } from '@/lib/server/auth';
import { errorResponse, HttpError, requireUuid } from '@/lib/server/http';

type Ctx = { params: Promise<{ id: string; personId: string }> };

async function setup(req: Request, params: Ctx['params']) {
  const { db } = await requireRecruiter(req);
  const { id, personId } = await params;
  requireUuid(id, 'Shortlist');

  // RLS: another company's shortlist simply isn't found.
  const { data: list } = await db.from('shortlists').select('id').eq('id', id).maybeSingle();
  if (!list) throw new HttpError(404, 'Shortlist not found');

  return { db, id, personId };
}

export async function POST(req: Request, { params }: Ctx) {
  try {
    const { db, id, personId } = await setup(req, params);

    const { data: person } = await db.from('candidates').select('id').eq('id', personId).maybeSingle();
    if (!person) throw new HttpError(404, 'Candidate not found');

    // Adding someone already on the list changes nothing.
    const { error } = await db
      .from('shortlist_people')
      .upsert(
        { shortlist_id: id, candidate_id: personId },
        { onConflict: 'shortlist_id,candidate_id', ignoreDuplicates: true }
      );
    if (error) throw error;

    return Response.json({ shortlist_id: id, person_id: personId, on_list: true });
  } catch (e) {
    return errorResponse(e);
  }
}

export async function DELETE(req: Request, { params }: Ctx) {
  try {
    const { db, id, personId } = await setup(req, params);

    const { error } = await db
      .from('shortlist_people')
      .delete()
      .eq('shortlist_id', id)
      .eq('candidate_id', personId);
    if (error) throw error;

    return Response.json({ shortlist_id: id, person_id: personId, on_list: false });
  } catch (e) {
    return errorResponse(e);
  }
}