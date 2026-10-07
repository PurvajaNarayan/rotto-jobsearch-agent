.PHONY: setup dev

setup:
	npm ci
	npx supabase start
	npx supabase db reset
	node scripts/write-env.mjs
	npx tsx scripts/seed.ts

dev:
	npx supabase start
	npx next dev -p 3000
