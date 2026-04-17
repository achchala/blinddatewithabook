# Blind date with a book

A small web app for wrapping books in **clue-only “kraft” cards** (inspired by bookstore blind-date displays). Visitors pick a card from the shelf; a modal **unwraps** the real title, link, and optional cover. Data lives in **Supabase** (Postgres + Auth).

## Prerequisites

- Node.js 20+
- A [Supabase](https://supabase.com/) project

## Supabase setup

1. Create a project, then open **SQL Editor** and run the script in `supabase/migrations/001_initial.sql` (creates `books` and row level security policies).
2. In **Authentication → Providers**, enable **Email** (password sign-in is used in the UI).
3. In **Project Settings → API**, copy the **Project URL** and **anon public** key.

## Local development

```bash
cp .env.example .env
# Set VITE_SUPABASE_URL and VITE_SUPABASE_ANON_KEY in .env

npm install
npm run dev
```

Open the URL Vite prints (usually `http://localhost:5173`).

## Build

```bash
npm run build
npm run preview
```

## Covers

Optional **ISBN** fields drive an [Open Library](https://openlibrary.org/) cover URL pattern (`covers.openlibrary.org`). You can also paste a **cover image URL** manually.
