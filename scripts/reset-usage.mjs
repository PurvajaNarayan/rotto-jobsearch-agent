import postgres from 'postgres';

process.loadEnvFile('.env.local');
const sql = postgres(process.env.DATABASE_URL);
await sql`update companies set searches_used = 0`;
console.log('Reset searches_used for all companies');
await sql.end();