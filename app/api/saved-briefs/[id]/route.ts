import { requireRecruiter } from '@/lib/server/auth';
import { errorResponse, HttpError, requireUuid } from '@/lib/server/http';

export async function DELETE(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    const { db } = await requireRecruiter(req);
    const { id } = await params;
    requireUuid(id, 'Saved search');

    const { data, error } = await db.from('saved_briefs').delete().eq('id', id).select('id');
    if (error) throw error;
    if (!data.length) throw new HttpError(404, 'Saved search not found');

    return Response.json({ deleted: true });
  } catch (e) {
    return errorResponse(e);
  }
}