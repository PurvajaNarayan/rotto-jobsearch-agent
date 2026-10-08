import 'server-only';
import { z } from 'zod';

export class HttpError extends Error {
  constructor(public status: number, message: string) {
    super(message);
  }
}

export function errorResponse(e: unknown) {
  if (e instanceof HttpError) {
    return Response.json({ error: e.message }, { status: e.status });
  }
  console.error(e);
  return Response.json({ error: 'Something went wrong' }, { status: 500 });
}

// Parse and validate a JSON body; anything malformed becomes a clean 400.
export async function readBody<T>(req: Request, schema: z.ZodType<T>, message: string): Promise<T> {
  const parsed = schema.safeParse(await req.json().catch(() => null));
  if (!parsed.success) throw new HttpError(400, message);
  return parsed.data;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// A malformed id can never match a row, so treat it as "not found".
export function requireUuid(id: string, what: string) {
  if (!UUID.test(id)) throw new HttpError(404, `${what} not found`);
}