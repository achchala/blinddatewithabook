export type BookRow = {
  id: string;
  created_at: string;
  user_id: string;
  traits: string[];
  title: string;
  book_link: string;
  cover_url: string | null;
  isbn: string | null;
};
