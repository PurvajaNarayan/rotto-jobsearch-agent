import Anthropic from '@anthropic-ai/sdk';

process.loadEnvFile('.env');

const client = new Anthropic();
const start = Date.now();
const msg = await client.messages.create({
  model: 'claude-haiku-4-5-20251001',
  max_tokens: 50,
  messages: [{ role: 'user', content: 'Reply with just: OK' }],
});
console.log(msg.content[0].text, `(${Date.now() - start} ms)`);
console.log('tokens:', msg.usage);