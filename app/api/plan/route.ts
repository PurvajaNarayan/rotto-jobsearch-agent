import { requireRecruiter } from '@/lib/server/auth';
import { errorResponse } from '@/lib/server/http';
import { isPaid, remaining } from '@/lib/server/plan';

export async function GET(req: Request) {
  try {
    const { companyId, db } = await requireRecruiter(req);
    const { data, error } = await db
      .from('companies')
      .select('searches_used, subscription_status')
      .eq('id', companyId)
      .single();
    if (error) throw error;

    return Response.json({
      plan: isPaid(data.subscription_status) ? 'paid' : 'free',
      searches_remaining: remaining(data),
    });
  } catch (e) {
    return errorResponse(e);
  }
}