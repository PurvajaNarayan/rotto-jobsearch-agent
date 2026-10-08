import { requireRecruiter } from '@/lib/server/auth';
import { errorResponse } from '@/lib/server/http';

export async function GET(req: Request) {
  try {
    const { companyId, db } = await requireRecruiter(req);

    const { data, error } = await db
      .from('companies')
      .select('searches_used, subscription_status')
      .eq('id', companyId)
      .single();
    if (error) throw error;

    const paid = data.subscription_status === 'active';
    return Response.json({
      plan: paid ? 'paid' : 'free',
      searches_remaining: paid ? null : Math.max(0, 1 - data.searches_used),
    });
  } catch (e) {
    return errorResponse(e);
  }
}