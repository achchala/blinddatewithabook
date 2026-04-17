import "./style.css";
import { openLibraryCoverUrl, normalizeIsbn } from "./covers";
import { supabase } from "./supabaseClient";
import type { BookRow } from "./types";

function esc(s: string): string {
  return s
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function safeHref(url: string): string {
  try {
    const u = new URL(url);
    if (u.protocol !== "http:" && u.protocol !== "https:") {
      return "#";
    }
    return u.href;
  } catch {
    return "#";
  }
}

function parseTraits(raw: string): string[] {
  return raw
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean)
    .slice(0, 12);
}

const appEl = document.querySelector("#app");
if (!(appEl instanceof HTMLDivElement)) {
  throw new Error("#app missing");
}
const app = appEl;

let books: BookRow[] = [];
let selected: BookRow | null = null;

function hasSupabaseConfig(): boolean {
  return Boolean(
    import.meta.env.VITE_SUPABASE_URL && import.meta.env.VITE_SUPABASE_ANON_KEY,
  );
}

async function loadBooks(): Promise<void> {
  if (!hasSupabaseConfig()) {
    books = [];
    return;
  }
  const { data, error } = await supabase
    .from("books")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    showToast(error.message, "error");
    books = [];
    return;
  }
  books = (data ?? []) as BookRow[];
}

function showToast(message: string, kind: "warn" | "error" = "warn"): void {
  const el = document.getElementById("toast");
  if (!el) {
    return;
  }
  el.textContent = message;
  el.className = `banner ${kind}`;
  el.hidden = false;
  window.setTimeout(() => {
    el.hidden = true;
  }, 5200);
}

function render(): void {
  const configured = hasSupabaseConfig();

  app.innerHTML = `
    <header class="site-header">
      <div class="chalkboard">
        <h1>Blind date with a book</h1>
        <p>Pick from the clues. Unwrap the title when you are ready.</p>
      </div>
    </header>
    <div id="toast" class="banner warn" hidden></div>
    <div class="panels">
      <section class="panel" id="auth-panel"></section>
      <section class="panel" id="add-panel"></section>
    </div>
    <section class="shelf-wrap">
      <div class="shelf-label">The shelf</div>
      <div class="shelf">
        <div class="shelf-board" id="shelf"></div>
        <div class="shelf-rail" aria-hidden="true"></div>
      </div>
    </section>
    <div id="modal-root"></div>
  `;

  renderAuth();
  renderAddForm(configured);
  renderShelf();
  renderModal();
}

async function renderAuth(): Promise<void> {
  const host = document.getElementById("auth-panel");
  if (!host) {
    return;
  }

  if (!hasSupabaseConfig()) {
    host.innerHTML = `
      <h2>Account</h2>
      <p class="empty-shelf" style="padding:0;text-align:left;">
        Add <code>VITE_SUPABASE_URL</code> and <code>VITE_SUPABASE_ANON_KEY</code> in <code>.env</code>, then reload.
      </p>
    `;
    return;
  }

  const { data } = await supabase.auth.getSession();
  const user = data.session?.user;

  if (user) {
    host.innerHTML = `
      <h2>Signed in</h2>
      <p style="margin:0 0 0.75rem;font-size:0.95rem;word-break:break-all;">${esc(user.email ?? user.id)}</p>
      <button type="button" id="sign-out">Sign out</button>
    `;
    host.querySelector("#sign-out")?.addEventListener("click", async () => {
      await supabase.auth.signOut();
      await refresh();
    });
    return;
  }

  host.innerHTML = `
    <h2>Sign in to add books</h2>
    <div class="field">
      <label for="email">Email</label>
      <input id="email" type="email" autocomplete="username" />
    </div>
    <div class="field">
      <label for="password">Password</label>
      <input id="password" type="password" autocomplete="current-password" />
    </div>
    <div class="row">
      <button type="button" id="sign-in">Sign in</button>
      <button type="button" class="secondary" id="sign-up">Create account</button>
    </div>
  `;

  const email = () => (host.querySelector("#email") as HTMLInputElement).value.trim();
  const password = () => (host.querySelector("#password") as HTMLInputElement).value;

  host.querySelector("#sign-in")?.addEventListener("click", async () => {
    const { error } = await supabase.auth.signInWithPassword({
      email: email(),
      password: password(),
    });
    if (error) {
      showToast(error.message, "error");
      return;
    }
    await refresh();
  });

  host.querySelector("#sign-up")?.addEventListener("click", async () => {
    const { error } = await supabase.auth.signUp({
      email: email(),
      password: password(),
    });
    if (error) {
      showToast(error.message, "error");
      return;
    }
    showToast("Check your email to confirm, then sign in.", "warn");
  });
}

function renderAddForm(configured: boolean): void {
  const host = document.getElementById("add-panel");
  if (!host) {
    return;
  }

  if (!configured) {
    host.innerHTML = `<h2>Add a blind date</h2><p class="empty-shelf" style="padding:0;text-align:left;">Configure Supabase to enable this form.</p>`;
    return;
  }

  host.innerHTML = `
    <h2>Add a blind date</h2>
    <form id="book-form">
      <div class="field">
        <label for="traits">Clues (one per line)</label>
        <textarea id="traits" required placeholder="Historical fiction&#10;London fog&#10;Unreliable allies"></textarea>
        <small>Up to 12 short lines, like the brown-paper blurbs.</small>
      </div>
      <div class="field">
        <label for="title">Real title (hidden until someone unwraps)</label>
        <input id="title" type="text" required />
      </div>
      <div class="field">
        <label for="book_link">Link (bookshop, library, etc.)</label>
        <input id="book_link" type="url" required placeholder="https://" />
      </div>
      <div class="field">
        <label for="isbn">ISBN (optional, for Open Library cover)</label>
        <input id="isbn" type="text" inputmode="numeric" placeholder="9780143127741" />
      </div>
      <div class="field">
        <label for="cover_url">Cover image URL (optional override)</label>
        <input id="cover_url" type="url" placeholder="https://" />
      </div>
      <div class="row">
        <button type="button" class="secondary" id="fill-cover">Fill cover from ISBN</button>
        <button type="submit" id="save-book">Save to shelf</button>
      </div>
    </form>
  `;

  const form = host.querySelector("#book-form") as HTMLFormElement | null;
  form?.querySelector("#fill-cover")?.addEventListener("click", () => {
    const isbn = (host.querySelector("#isbn") as HTMLInputElement).value;
    if (!normalizeIsbn(isbn)) {
      showToast("Enter a 10- or 13-digit ISBN first.", "warn");
      return;
    }
    (host.querySelector("#cover_url") as HTMLInputElement).value =
      openLibraryCoverUrl(isbn);
  });

  form?.addEventListener("submit", async (e) => {
    e.preventDefault();
    const { data: auth } = await supabase.auth.getSession();
    if (!auth.session?.user) {
      showToast("Sign in first.", "warn");
      return;
    }

    const traits = parseTraits(
      (host.querySelector("#traits") as HTMLTextAreaElement).value,
    );
    if (traits.length === 0) {
      showToast("Add at least one clue line.", "warn");
      return;
    }

    const title = (host.querySelector("#title") as HTMLInputElement).value.trim();
    const book_link = (host.querySelector("#book_link") as HTMLInputElement).value.trim();
    const isbnRaw = (host.querySelector("#isbn") as HTMLInputElement).value.trim();
    const coverRaw = (host.querySelector("#cover_url") as HTMLInputElement).value.trim();

    const isbn = normalizeIsbn(isbnRaw);
    const cover_url = coverRaw || (isbn ? openLibraryCoverUrl(isbnRaw) : "") || null;

    const { error } = await supabase.from("books").insert({
      user_id: auth.session.user.id,
      traits,
      title,
      book_link,
      isbn: isbn ?? null,
      cover_url,
    });

    if (error) {
      showToast(error.message, "error");
      return;
    }

    form.reset();
    await refresh();
  });
}

function renderShelf(): void {
  const shelf = document.getElementById("shelf");
  if (!shelf) {
    return;
  }

  if (!hasSupabaseConfig()) {
    shelf.innerHTML = `<p class="empty-shelf">Connect Supabase to see books here.</p>`;
    return;
  }

  if (books.length === 0) {
    shelf.innerHTML = `<p class="empty-shelf">No books yet. Sign in and add the first blind date.</p>`;
    return;
  }

  shelf.innerHTML = books
    .map((b) => {
      const items = b.traits.map((t) => `<li>${esc(t)}</li>`).join("");
      return `
        <button type="button" class="book-card" data-id="${esc(b.id)}" aria-label="Open blind date clues">
          <div class="twine" aria-hidden="true"></div>
          <div class="book-band"><span>Blind date with a book</span></div>
          <div class="book-body"><ul>${items}</ul></div>
        </button>
      `;
    })
    .join("");

  shelf.querySelectorAll<HTMLButtonElement>(".book-card").forEach((btn) => {
    btn.addEventListener("click", () => {
      const id = btn.dataset.id;
      selected = books.find((x) => x.id === id) ?? null;
      renderModal();
    });
  });
}

function renderModal(): void {
  const root = document.getElementById("modal-root");
  if (!root) {
    return;
  }

  if (!selected) {
    root.innerHTML = "";
    return;
  }

  const b = selected;
  const href = safeHref(b.book_link);
  const cover = b.cover_url
    ? `<img class="modal-cover" src="${esc(b.cover_url)}" alt="" />`
    : "";

  root.innerHTML = `
    <div class="modal-backdrop" role="dialog" aria-modal="true" aria-labelledby="modal-title">
      <div class="modal">
        ${cover}
        <h3 id="modal-title">${esc(b.title)}</h3>
        <div class="meta">Unwrapped blind date</div>
        <a class="cta" href="${esc(href)}" target="_blank" rel="noopener noreferrer">Open link</a>
        <div class="actions">
          <button type="button" class="secondary" id="modal-close">Close</button>
        </div>
      </div>
    </div>
  `;

  const close = () => {
    selected = null;
    renderModal();
  };

  root.querySelector("#modal-close")?.addEventListener("click", close);
  root.querySelector(".modal-backdrop")?.addEventListener("click", (ev) => {
    if (ev.target === ev.currentTarget) {
      close();
    }
  });

  const onKey = (ev: KeyboardEvent) => {
    if (ev.key === "Escape") {
      close();
      window.removeEventListener("keydown", onKey);
    }
  };
  window.addEventListener("keydown", onKey);
}

async function refresh(): Promise<void> {
  selected = null;
  await loadBooks();
  render();
  await renderAuth();
  const configured = hasSupabaseConfig();
  renderAddForm(configured);
  renderShelf();
  renderModal();
}

supabase.auth.onAuthStateChange(() => {
  void refresh();
});

void refresh();
