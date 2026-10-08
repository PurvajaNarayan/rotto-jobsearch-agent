import { requireRecruiter } from '@/lib/server/auth';
import { errorResponse, HttpError } from '@/lib/server/http';
import { sql } from '@/lib/server/db';

export async function GET(req: Request, { params }: { params: Promise<{ id: string }> }) {
  try {
    await requireRecruiter(req);
    const { id } = await params;
    if (id.length > 64) throw new HttpError(404, 'Candidate not found');

    const [candidate] = await sql`
      select id, full_name, avatar_url, headline, current_title, current_company,
             current_company_logo_url, role, seniority, years_experience,
             city, state, country, open_to_work, skills
      from candidates where id = ${id}`;
    if (!candidate) throw new HttpError(404, 'Candidate not found');

    const [experiences, education] = await Promise.all([
      sql`select title, company, company_logo_url, company_type, start_year, end_year, description
          from candidate_experiences where candidate_id = ${id} order by position`,
      sql`select school, degree, field, graduation_year
          from candidate_education where candidate_id = ${id} order by position`,
    ]);

    return Response.json({ ...candidate, experiences, education });
  } catch (e) {
    return errorResponse(e);
  }
}