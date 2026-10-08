import { requireRecruiter } from '@/lib/server/auth';
import { errorResponse } from '@/lib/server/http';
import { getVocabulary } from '@/lib/server/vocabulary';

export async function GET(req: Request) {
  try {
    await requireRecruiter(req);
    return Response.json(await getVocabulary());
  } catch (e) {
    return errorResponse(e);
  }
}