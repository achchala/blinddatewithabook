/** Strip to 10 or 13 digit ISBN, or null. */
export function normalizeIsbn(input: string): string | null {
  const digits = input.replace(/\D/g, "");
  if (digits.length === 10 || digits.length === 13) {
    return digits;
  }
  return null;
}

/** Open Library cover by ISBN (large). */
export function openLibraryCoverUrl(isbn: string): string {
  const n = normalizeIsbn(isbn);
  if (!n) {
    return "";
  }
  return `https://covers.openlibrary.org/b/isbn/${n}-L.jpg`;
}
