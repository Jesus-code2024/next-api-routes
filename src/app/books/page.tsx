"use client";

import { FormEvent, useEffect, useMemo, useState } from "react";
import Link from "next/link";

type BookAuthor = {
  id: string;
  name: string;
  email: string;
};

type Book = {
  id: string;
  title: string;
  description: string | null;
  isbn: string;
  publishedYear: number | null;
  genre: string | null;
  pages: number | null;
  createdAt: string;
  authorId: string;
  author: BookAuthor;
};

type Pagination = {
  page: number;
  limit: number;
  total: number;
  totalPages: number;
  hasNext: boolean;
  hasPrev: boolean;
};

type SearchResponse = {
  data: Book[];
  availableGenres: string[];
  availableAuthors: Array<{ id: string; name: string }>;
  pagination: Pagination;
};

type BookFormState = {
  title: string;
  description: string;
  isbn: string;
  publishedYear: string;
  genre: string;
  pages: string;
  authorId: string;
};

const emptyBookForm: BookFormState = {
  title: "",
  description: "",
  isbn: "",
  publishedYear: "",
  genre: "",
  pages: "",
  authorId: "",
};

const sortOptions = [
  { value: "createdAt", label: "Fecha de creación" },
  { value: "title", label: "Título" },
  { value: "publishedYear", label: "Año de publicación" },
];

const orderOptions = [
  { value: "desc", label: "Descendente" },
  { value: "asc", label: "Ascendente" },
];

export default function BooksPage() {
  const [books, setBooks] = useState<Book[]>([]);
  const [pagination, setPagination] = useState<Pagination | null>(null);
  const [availableGenres, setAvailableGenres] = useState<string[]>([]);
  const [availableAuthors, setAvailableAuthors] = useState<
    Array<{ id: string; name: string }>
  >([]);
  const [searchTerm, setSearchTerm] = useState("");
  const [debouncedSearch, setDebouncedSearch] = useState("");
  const [genreFilter, setGenreFilter] = useState("");
  const [authorFilter, setAuthorFilter] = useState("");
  const [sortBy, setSortBy] = useState("createdAt");
  const [order, setOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const [limit, setLimit] = useState(10);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<BookFormState>(emptyBookForm);
  const [formSaving, setFormSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<BookFormState>(emptyBookForm);
  const [editSaving, setEditSaving] = useState(false);
  const [refreshKey, setRefreshKey] = useState(0);

  useEffect(() => {
    const timeout = setTimeout(() => {
      setDebouncedSearch(searchTerm);
      setPage(1);
    }, 350);

    return () => clearTimeout(timeout);
  }, [searchTerm]);

  useEffect(() => {
    const controller = new AbortController();

    async function loadBooks() {
      try {
        setLoading(true);
        setError(null);

        const params = new URLSearchParams();
        params.set("page", String(page));
        params.set("limit", String(limit));
        params.set("sortBy", sortBy);
        params.set("order", order);

        if (debouncedSearch.trim()) {
          params.set("search", debouncedSearch.trim());
        }

        if (genreFilter) {
          params.set("genre", genreFilter);
        }

        if (authorFilter) {
          params.set("authorId", authorFilter);
        }

        const response = await fetch(`/api/books/search?${params.toString()}`, {
          cache: "no-store",
          signal: controller.signal,
        });

        if (!response.ok) {
          throw new Error("No se pudieron cargar los libros");
        }

        const data: SearchResponse = await response.json();
        setBooks(data.data);
        setPagination(data.pagination);
        setAvailableGenres(data.availableGenres);
        setAvailableAuthors(data.availableAuthors);

        if (data.pagination.totalPages > 0 && page > data.pagination.totalPages) {
          setPage(data.pagination.totalPages);
        }
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
        console.error(err);
        setError(
          err instanceof Error
            ? err.message
            : "Ocurrió un error inesperado al cargar libros",
        );
      } finally {
        setLoading(false);
      }
    }

    void loadBooks();

    return () => controller.abort();
  }, [debouncedSearch, genreFilter, authorFilter, page, limit, sortBy, order, refreshKey]);

  function handleFormChange(field: keyof BookFormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (formSaving) return;

    setFormSaving(true);
    setError(null);

    try {
      const payload = {
        ...form,
        publishedYear: form.publishedYear ? Number(form.publishedYear) : null,
        pages: form.pages ? Number(form.pages) : null,
      };

      const response = await fetch("/api/books", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({ error: "" }));
        throw new Error(body.error || "No se pudo crear el libro");
      }

      setForm(emptyBookForm);
      await reloadAfterMutation();
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error inesperado al crear el libro",
      );
    } finally {
      setFormSaving(false);
    }
  }

  async function reloadAfterMutation() {
    setPage(1);
    setRefreshKey((prev) => prev + 1);
  }

  function startEditing(book: Book) {
    setEditingId(book.id);
    setEditForm({
      title: book.title,
      description: book.description ?? "",
      isbn: book.isbn,
      publishedYear: book.publishedYear ? String(book.publishedYear) : "",
      genre: book.genre ?? "",
      pages: book.pages ? String(book.pages) : "",
      authorId: book.authorId,
    });
  }

  function cancelEditing() {
    setEditingId(null);
    setEditForm(emptyBookForm);
  }

  function handleEditChange(field: keyof BookFormState, value: string) {
    setEditForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleUpdate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!editingId || editSaving) return;

    setEditSaving(true);
    setError(null);

    try {
      const payload = {
        ...editForm,
        publishedYear: editForm.publishedYear
          ? Number(editForm.publishedYear)
          : undefined,
        pages: editForm.pages ? Number(editForm.pages) : undefined,
      };

      const response = await fetch(`/api/books/${editingId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({ error: "" }));
        throw new Error(body.error || "No se pudo actualizar el libro");
      }

      cancelEditing();
      await reloadAfterMutation();
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error inesperado al actualizar el libro",
      );
    } finally {
      setEditSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const confirmation = window.confirm(
      "¿Seguro que deseas eliminar este libro?",
    );
    if (!confirmation) return;

    setError(null);

    try {
      const response = await fetch(`/api/books/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({ error: "" }));
        throw new Error(body.error || "No se pudo eliminar el libro");
      }

      await reloadAfterMutation();
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error inesperado al eliminar el libro",
      );
    }
  }

  const totalResults = pagination?.total ?? 0;
  const showingRange = useMemo(() => {
    if (!pagination) return null;

    const start = (pagination.page - 1) * pagination.limit + 1;
    const end = Math.min(start + pagination.limit - 1, pagination.total);

    return `${start}-${end}`;
  }, [pagination]);

  return (
    <div className="min-h-screen bg-zinc-100 px-4 py-10 font-sans text-zinc-900">
      <div className="mx-auto flex w-full max-w-7xl flex-col gap-8">
        <header className="flex flex-col gap-3 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-zinc-900">Gestión de libros</h1>
            <p className="text-sm text-zinc-600">
              Busca, filtra y administra los libros disponibles en la biblioteca.
            </p>
          </div>
          <Link
            href="/"
            className="rounded-md border border-zinc-300 px-4 py-2 text-sm font-medium text-zinc-700 hover:border-indigo-400 hover:text-indigo-600"
          >
            Volver al dashboard
          </Link>
        </header>

        <section className="grid gap-8 lg:grid-cols-[1.2fr_2fr]">
          <form
            onSubmit={handleCreate}
            className="space-y-4 rounded-lg border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-xl font-semibold text-zinc-900">
              Registrar nuevo libro
            </h2>
            <div className="grid gap-4">
              <label className="text-sm font-medium text-zinc-700">
                Título
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={form.title}
                  onChange={(event) => handleFormChange("title", event.target.value)}
                  required
                />
              </label>
              <label className="text-sm font-medium text-zinc-700">
                Descripción
                <textarea
                  className="mt-1 h-24 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={form.description}
                  onChange={(event) =>
                    handleFormChange("description", event.target.value)
                  }
                  placeholder="Descripción breve del libro"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium text-zinc-700">
                  ISBN
                  <input
                    className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    value={form.isbn}
                    onChange={(event) => handleFormChange("isbn", event.target.value)}
                    required
                  />
                </label>
                <label className="text-sm font-medium text-zinc-700">
                  Año de publicación
                  <input
                    className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    type="number"
                    inputMode="numeric"
                    value={form.publishedYear}
                    onChange={(event) =>
                      handleFormChange("publishedYear", event.target.value)
                    }
                    placeholder="Ej. 1967"
                  />
                </label>
              </div>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium text-zinc-700">
                  Género
                  <input
                    className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    value={form.genre}
                    onChange={(event) => handleFormChange("genre", event.target.value)}
                    placeholder="Ej. Novela"
                  />
                </label>
                <label className="text-sm font-medium text-zinc-700">
                  Páginas
                  <input
                    className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    type="number"
                    inputMode="numeric"
                    value={form.pages}
                    onChange={(event) => handleFormChange("pages", event.target.value)}
                    placeholder="Cantidad de páginas"
                  />
                </label>
              </div>
              <label className="text-sm font-medium text-zinc-700">
                Autor
                <select
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={form.authorId}
                  onChange={(event) => handleFormChange("authorId", event.target.value)}
                  required
                >
                  <option value="">Selecciona un autor</option>
                  {availableAuthors.map((author) => (
                    <option key={author.id} value={author.id}>
                      {author.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>
            <button
              type="submit"
              disabled={formSaving}
              className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {formSaving ? "Guardando..." : "Crear libro"}
            </button>
          </form>

          <section className="space-y-4 rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label className="sm:col-span-2">
                <span className="text-sm font-medium text-zinc-700">Buscar título</span>
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={searchTerm}
                  onChange={(event) => setSearchTerm(event.target.value)}
                  placeholder="Escribe para buscar..."
                />
              </label>
              <label>
                <span className="text-sm font-medium text-zinc-700">Género</span>
                <select
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={genreFilter}
                  onChange={(event) => {
                    setGenreFilter(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Todos</option>
                  {availableGenres.map((genre) => (
                    <option key={genre} value={genre}>
                      {genre}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="text-sm font-medium text-zinc-700">Autor</span>
                <select
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={authorFilter}
                  onChange={(event) => {
                    setAuthorFilter(event.target.value);
                    setPage(1);
                  }}
                >
                  <option value="">Todos</option>
                  {availableAuthors.map((author) => (
                    <option key={author.id} value={author.id}>
                      {author.name}
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              <label>
                <span className="text-sm font-medium text-zinc-700">Ordenar por</span>
                <select
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={sortBy}
                  onChange={(event) => {
                    setSortBy(event.target.value);
                    setPage(1);
                  }}
                >
                  {sortOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="text-sm font-medium text-zinc-700">Orden</span>
                <select
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={order}
                  onChange={(event) => {
                    setOrder(event.target.value as "asc" | "desc");
                    setPage(1);
                  }}
                >
                  {orderOptions.map((option) => (
                    <option key={option.value} value={option.value}>
                      {option.label}
                    </option>
                  ))}
                </select>
              </label>
              <label>
                <span className="text-sm font-medium text-zinc-700">Resultados</span>
                <select
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={limit}
                  onChange={(event) => {
                    setLimit(Number(event.target.value));
                    setPage(1);
                  }}
                >
                  {[5, 10, 15, 20, 30, 50].map((size) => (
                    <option key={size} value={size}>
                      {size} por página
                    </option>
                  ))}
                </select>
              </label>
              <div className="flex flex-col justify-end text-sm text-zinc-500">
                {pagination ? (
                  <span>
                    Mostrando {showingRange} de {totalResults} resultados
                  </span>
                ) : (
                  <span>&nbsp;</span>
                )}
              </div>
            </div>

            {error && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-600">
                {error}
              </div>
            )}

            {loading ? (
              <p className="text-sm text-zinc-600">Buscando libros...</p>
            ) : books.length === 0 ? (
              <p className="text-sm text-zinc-600">
                No se encontraron libros con los filtros actuales.
              </p>
            ) : (
              <div className="space-y-4">
                {books.map((book) => (
                  <article
                    key={book.id}
                    className="rounded-md border border-zinc-200 p-4 shadow-sm transition hover:border-indigo-200"
                  >
                    <div className="flex flex-col gap-3 sm:flex-row sm:justify-between">
                      <div>
                        <h3 className="text-lg font-semibold text-zinc-900">
                          {book.title}
                        </h3>
                        <p className="text-sm text-zinc-600">ISBN: {book.isbn}</p>
                        {book.description && (
                          <p className="mt-2 text-sm text-zinc-700">
                            {book.description}
                          </p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-2 text-xs text-zinc-500">
                          {book.genre && (
                            <span className="rounded-full bg-zinc-100 px-2 py-1">
                              {book.genre}
                            </span>
                          )}
                          {book.publishedYear && (
                            <span className="rounded-full bg-zinc-100 px-2 py-1">
                              Año {book.publishedYear}
                            </span>
                          )}
                          {typeof book.pages === "number" && (
                            <span className="rounded-full bg-zinc-100 px-2 py-1">
                              {book.pages} páginas
                            </span>
                          )}
                          <Link
                            href={`/authors/${book.author.id}`}
                            className="rounded-full bg-indigo-100 px-2 py-1 text-indigo-700"
                          >
                            {book.author.name}
                          </Link>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <button
                          onClick={() => startEditing(book)}
                          className="rounded-md border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-700 hover:border-indigo-300 hover:text-indigo-600"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => handleDelete(book.id)}
                          className="rounded-md border border-red-200 px-3 py-1 text-xs font-medium text-red-600 hover:bg-red-50"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  </article>
                ))}
              </div>
            )}

            {pagination && (
              <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
                <div className="flex items-center gap-2">
                  <button
                    disabled={!pagination.hasPrev}
                    onClick={() => setPage((prev) => Math.max(1, prev - 1))}
                    className="rounded-md border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Anterior
                  </button>
                  <span className="text-sm text-zinc-600">
                    Página {pagination.page} de {pagination.totalPages || 1}
                  </span>
                  <button
                    disabled={!pagination.hasNext}
                    onClick={() => setPage((prev) => prev + 1)}
                    className="rounded-md border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-700 disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    Siguiente
                  </button>
                </div>
                <button
                  onClick={() => {
                    setSearchTerm("");
                    setGenreFilter("");
                    setAuthorFilter("");
                    setSortBy("createdAt");
                    setOrder("desc");
                    setPage(1);
                  }}
                  className="rounded-md border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-700 hover:border-indigo-300 hover:text-indigo-600"
                >
                  Limpiar filtros
                </button>
              </div>
            )}
          </section>
        </section>

        {editingId && (
          <form
            onSubmit={handleUpdate}
            className="space-y-4 rounded-lg border border-indigo-300 bg-white p-6 shadow-md"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-zinc-900">
                Editar libro
              </h2>
              <button
                type="button"
                onClick={cancelEditing}
                className="text-sm font-medium text-zinc-600 hover:text-zinc-800"
              >
                Cancelar
              </button>
            </div>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium text-zinc-700">
                Título
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={editForm.title}
                  onChange={(event) => handleEditChange("title", event.target.value)}
                  required
                />
              </label>
              <label className="text-sm font-medium text-zinc-700">
                ISBN
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={editForm.isbn}
                  onChange={(event) => handleEditChange("isbn", event.target.value)}
                  required
                />
              </label>
            </div>
            <label className="text-sm font-medium text-zinc-700">
              Descripción
              <textarea
                className="mt-1 h-24 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                value={editForm.description}
                onChange={(event) => handleEditChange("description", event.target.value)}
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-sm font-medium text-zinc-700">
                Año de publicación
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  type="number"
                  value={editForm.publishedYear}
                  onChange={(event) =>
                    handleEditChange("publishedYear", event.target.value)
                  }
                />
              </label>
              <label className="text-sm font-medium text-zinc-700">
                Género
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={editForm.genre}
                  onChange={(event) => handleEditChange("genre", event.target.value)}
                />
              </label>
              <label className="text-sm font-medium text-zinc-700">
                Páginas
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  type="number"
                  value={editForm.pages}
                  onChange={(event) => handleEditChange("pages", event.target.value)}
                />
              </label>
            </div>
            <label className="text-sm font-medium text-zinc-700">
              Autor
              <select
                className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                value={editForm.authorId}
                onChange={(event) => handleEditChange("authorId", event.target.value)}
                required
              >
                <option value="">Selecciona un autor</option>
                {availableAuthors.map((author) => (
                  <option key={author.id} value={author.id}>
                    {author.name}
                  </option>
                ))}
              </select>
            </label>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={editSaving}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {editSaving ? "Actualizando..." : "Guardar cambios"}
              </button>
              <span className="text-xs text-zinc-500">ID del libro: {editingId}</span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
