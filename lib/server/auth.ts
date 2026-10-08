import 'server-only';
import { userClient } from './supabase';
import { HttpError } from './http';

export async function requireRecruiter(req: Request) {
  const header = req.headers.get('authorization') ?? '';
  const match = header.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new HttpError(401, 'Missing bearer token');

  const token = match[1];
  const db = userClient(token);

  const { data: { user }, error } = await db.auth.getUser(token);
  if (error || !user) throw new HttpError(401, 'Invalid or expired token');

  const { data: recruiter } = await db
    .from('recruiters')
    .select('company_id')
    .eq('user_id', user.id)
    .single();
  if (!recruiter) throw new HttpError(403, 'Not a recruiter');

  return { userId: user.id, companyId: recruiter.company_id as string, db };
}