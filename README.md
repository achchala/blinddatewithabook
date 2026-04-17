# blind date with a book 📚

inspired by "Blind Date with a Book" at Notting Hill Bookshop, where mystery books are wrapped, featuring clues about their genre or content :)

stack: Vite, TypeScript, Supabase

## setup

1. new Supabase project
2. SQL Editor → paste and run `supabase/migrations/001_initial.sql`
3. auth → turn on the email provider (the app uses email + password)
4. project settings → API → copy the URL and anon key

## run locally

```bash
cp .env.example .env
# put URL and anon key in .env as VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY

npm install
npm run dev
```

build: npm run build, npm run preview

## covers

if you enter an ISBN, the form can fill an Open Library cover URL, or paste any image URL you want
