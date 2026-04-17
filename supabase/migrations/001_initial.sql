-- Run this in Supabase SQL Editor (Dashboard → SQL) or via supabase db push

create table if not exists public.books (
  id uuid primary key default gen_random_uuid(),
  created_at timestamptz not null default now(),
  user_id uuid not null references auth.users (id) on delete cascade,
  traits text[] not null check (cardinality(traits) between 1 and 12),
  title text not null,
  book_link text not null,
  cover_url text,
  isbn text
);

create index if not exists books_created_at_idx on public.books (created_at desc);

alter table public.books enable row level security;

create policy "Anyone can read books"
  on public.books
  for select
  using (true);

create policy "Authenticated users insert own books"
  on public.books
  for insert
  with check (auth.uid() = user_id);

create policy "Users update own books"
  on public.books
  for update
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create policy "Users delete own books"
  on public.books
  for delete
  using (auth.uid() = user_id);
