import { verifySignature, applyEvent, type StripeEvent } from '@/lib/server/billing';

export async function POST(req: Request) {
  const secret = process.env.STRIPE_WEBHOOK_SECRET;
  if (!secret) {
    console.error('STRIPE_WEBHOOK_SECRET is not set');
    return Response.json({ error: 'Webhook not configured' }, { status: 500 });
  }

  // Read the RAW body: the signature covers these exact bytes.
  const payload = await req.text();
  if (!verifySignature(payload, req.headers.get('stripe-signature'), secret)) {
    return Response.json({ error: 'Invalid signature' }, { status: 400 });
  }

  let event: StripeEvent;
  try {
    event = JSON.parse(payload);
  } catch {
    return Response.json({ error: 'Invalid JSON' }, { status: 400 });
  }
  if (typeof event?.id !== 'string' || typeof event?.type !== 'string' || typeof event?.created !== 'number') {
    return Response.json({ error: 'Not a Stripe event' }, { status: 400 });
  }

  try {
    const result = await applyEvent(event);
    return Response.json({ received: true, result });
  } catch (e) {
    console.error(e);
    return Response.json({ error: 'Could not process event' }, { status: 500 }); // Stripe will retry
  }
}