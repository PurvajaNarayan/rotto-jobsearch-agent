import { briefToFilters } from '@/lib/server/llm';

export async function GET(req: Request) {
  const brief = new URL(req.url).searchParams.get('brief') ?? '';
  const start = Date.now();
  const filters = await briefToFilters(brief);
  return Response.json({ ms: Date.now() - start, filters });
}