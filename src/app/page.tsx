"use client";

import Link from "next/link";
import { FormEvent, useEffect, useMemo, useState } from "react";

type Author = {
  id: string;
  name: string;
  email: string;
  bio: string | null;
  nationality: string | null;
  birthYear: number | null;
  createdAt: string;
  updatedAt: string;
  books: Array<{
    id: string;
    title: string;
  }>;
  _count: {
    books: number;
  };
};

type AuthorFormState = {
  name: string;
  email: string;
  bio: string;
  nationality: string;
  birthYear: string;
};

const emptyForm: AuthorFormState = {
  name: "",
  email: "",
  bio: "",
  nationality: "",
  birthYear: "",
};

export default function DashboardPage() {
  const [authors, setAuthors] = useState<Author[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [form, setForm] = useState<AuthorFormState>(emptyForm);
  const [saving, setSaving] = useState(false);
  const [editingId, setEditingId] = useState<string | null>(null);
  const [editForm, setEditForm] = useState<AuthorFormState>(emptyForm);
  const [editSaving, setEditSaving] = useState(false);

  useEffect(() => {
    void loadAuthors();
  }, []);

  async function loadAuthors() {
    try {
      setLoading(true);
      setError(null);
      const response = await fetch("/api/authors", {
        cache: "no-store",
      });

      if (!response.ok) {
        throw new Error("No se pudieron cargar los autores");
      }

      const data: Author[] = await response.json();
      setAuthors(data);
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error inesperado al cargar autores",
      );
    } finally {
      setLoading(false);
    }
  }

  function handleFormChange(field: keyof AuthorFormState, value: string) {
    setForm((prev) => ({ ...prev, [field]: value }));
  }

  async function handleCreate(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving) return;

    setSaving(true);
    setError(null);

    try {
      const payload = {
        ...form,
        birthYear: form.birthYear ? Number(form.birthYear) : null,
      };

      const response = await fetch("/api/authors", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({ error: "" }));
        throw new Error(body.error || "No se pudo crear el autor");
      }

      setForm(emptyForm);
      await loadAuthors();
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error inesperado al crear el autor",
      );
    } finally {
      setSaving(false);
    }
  }

  function startEditing(author: Author) {
    setEditingId(author.id);
    setEditForm({
      name: author.name,
      email: author.email,
      bio: author.bio ?? "",
      nationality: author.nationality ?? "",
      birthYear: author.birthYear ? String(author.birthYear) : "",
    });
  }

  function cancelEditing() {
    setEditingId(null);
    setEditForm(emptyForm);
  }

  function handleEditFormChange(field: keyof AuthorFormState, value: string) {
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
        birthYear: editForm.birthYear ? Number(editForm.birthYear) : null,
      };

      const response = await fetch(`/api/authors/${editingId}`, {
        method: "PUT",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify(payload),
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({ error: "" }));
        throw new Error(body.error || "No se pudo actualizar el autor");
      }

      cancelEditing();
      await loadAuthors();
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error inesperado al actualizar el autor",
      );
    } finally {
      setEditSaving(false);
    }
  }

  async function handleDelete(id: string) {
    const confirmDelete = window.confirm(
      "¿Seguro que deseas eliminar este autor?",
    );

    if (!confirmDelete) return;

    setError(null);

    try {
      const response = await fetch(`/api/authors/${id}`, {
        method: "DELETE",
      });

      if (!response.ok) {
        const body = await response.json().catch(() => ({ error: "" }));
        throw new Error(body.error || "No se pudo eliminar el autor");
      }

      if (editingId === id) {
        cancelEditing();
      }

      await loadAuthors();
    } catch (err) {
      console.error(err);
      setError(
        err instanceof Error
          ? err.message
          : "Ocurrió un error inesperado al eliminar el autor",
      );
    }
  }

  const dashboardStats = useMemo(() => {
    const totalAuthors = authors.length;
    const totalBooks = authors.reduce((acc, author) => acc + author._count.books, 0);
    const averageBooks = totalAuthors ? (totalBooks / totalAuthors).toFixed(1) : "0";

    return {
      totalAuthors,
      totalBooks,
      averageBooks,
    };
  }, [authors]);

  return (
    <div className="min-h-screen bg-zinc-100 px-4 py-10 font-sans text-zinc-900">
      <div className="mx-auto flex w-full max-w-6xl flex-col gap-10">
        <header className="flex flex-col gap-4 sm:flex-row sm:items-end sm:justify-between">
          <div>
            <h1 className="text-3xl font-bold text-zinc-900">Panel de biblioteca</h1>
            <p className="text-sm text-zinc-600">
              Gestiona autores, consulta estadísticas y navega por la colección de libros.
            </p>
          </div>
          <nav className="flex flex-wrap gap-3">
            <Link
              href="/books"
              className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow hover:bg-indigo-700"
            >
              Buscar libros
            </Link>
          </nav>
        </header>

        <section className="grid gap-4 sm:grid-cols-3">
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
            <p className="text-sm text-zinc-500">Autores registrados</p>
            <p className="text-3xl font-semibold text-zinc-900">
              {dashboardStats.totalAuthors}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
            <p className="text-sm text-zinc-500">Libros total</p>
            <p className="text-3xl font-semibold text-zinc-900">
              {dashboardStats.totalBooks}
            </p>
          </div>
          <div className="rounded-lg border border-zinc-200 bg-white p-4 shadow-sm">
            <p className="text-sm text-zinc-500">Promedio de libros por autor</p>
            <p className="text-3xl font-semibold text-zinc-900">
              {dashboardStats.averageBooks}
            </p>
          </div>
        </section>

        <section className="grid gap-8 lg:grid-cols-[1fr_1.3fr]">
          <form
            onSubmit={handleCreate}
            className="space-y-4 rounded-lg border border-zinc-200 bg-white p-6 shadow-sm"
          >
            <h2 className="text-xl font-semibold text-zinc-900">Crear autor</h2>
            <div className="grid gap-3">
              <label className="text-sm font-medium text-zinc-700">
                Nombre
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={form.name}
                  onChange={(event) => handleFormChange("name", event.target.value)}
                  required
                  placeholder="Nombre completo"
                />
              </label>
              <label className="text-sm font-medium text-zinc-700">
                Email
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  type="email"
                  value={form.email}
                  onChange={(event) => handleFormChange("email", event.target.value)}
                  required
                  placeholder="correo@dominio.com"
                />
              </label>
              <label className="text-sm font-medium text-zinc-700">
                Biografía
                <textarea
                  className="mt-1 h-24 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={form.bio}
                  onChange={(event) => handleFormChange("bio", event.target.value)}
                  placeholder="Breve biografía"
                />
              </label>
              <div className="grid gap-3 sm:grid-cols-2">
                <label className="text-sm font-medium text-zinc-700">
                  Nacionalidad
                  <input
                    className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    value={form.nationality}
                    onChange={(event) =>
                      handleFormChange("nationality", event.target.value)
                    }
                    placeholder="País"
                  />
                </label>
                <label className="text-sm font-medium text-zinc-700">
                  Año de nacimiento
                  <input
                    className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                    type="number"
                    inputMode="numeric"
                    value={form.birthYear}
                    onChange={(event) =>
                      handleFormChange("birthYear", event.target.value)
                    }
                    placeholder="Ej. 1927"
                  />
                </label>
              </div>
            </div>
            <button
              type="submit"
              disabled={saving}
              className="w-full rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
            >
              {saving ? "Creando..." : "Crear autor"}
            </button>
          </form>

          <section className="space-y-4 rounded-lg border border-zinc-200 bg-white p-6 shadow-sm">
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-zinc-900">Autores</h2>
              <button
                onClick={() => void loadAuthors()}
                className="rounded-md border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-700 hover:border-indigo-400 hover:text-indigo-600"
              >
                Actualizar
              </button>
            </div>

            {error && (
              <div className="rounded-md border border-red-200 bg-red-50 px-3 py-2 text-sm text-red-700">
                {error}
              </div>
            )}

            {loading ? (
              <p className="text-sm text-zinc-600">Cargando autores...</p>
            ) : authors.length === 0 ? (
              <p className="text-sm text-zinc-600">
                Aún no hay autores registrados. Agrega el primero con el formulario.
              </p>
            ) : (
              <div className="space-y-4">
                {authors.map((author) => (
                  <article
                    key={author.id}
                    className="rounded-md border border-zinc-200 p-4 shadow-sm transition hover:border-indigo-200"
                  >
                    <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                      <div>
                        <h3 className="text-lg font-semibold text-zinc-900">
                          {author.name}
                        </h3>
                        <p className="text-sm text-zinc-600">{author.email}</p>
                        {author.bio && (
                          <p className="mt-2 text-sm text-zinc-700">{author.bio}</p>
                        )}
                        <div className="mt-3 flex flex-wrap gap-3 text-xs text-zinc-500">
                          {author.nationality && (
                            <span className="rounded-full bg-zinc-100 px-2 py-1">
                              {author.nationality}
                            </span>
                          )}
                          {author.birthYear && (
                            <span className="rounded-full bg-zinc-100 px-2 py-1">
                              Nac. {author.birthYear}
                            </span>
                          )}
                          <span className="rounded-full bg-indigo-100 px-2 py-1 text-indigo-700">
                            Libros: {author._count.books}
                          </span>
                        </div>
                      </div>
                      <div className="flex flex-wrap gap-2">
                        <Link
                          href={`/authors/${author.id}`}
                          className="rounded-md border border-indigo-200 px-3 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50"
                        >
                          Ver detalle
                        </Link>
                        <button
                          onClick={() => startEditing(author)}
                          className="rounded-md border border-zinc-300 px-3 py-1 text-xs font-medium text-zinc-700 hover:border-indigo-300 hover:text-indigo-600"
                        >
                          Editar
                        </button>
                        <button
                          onClick={() => handleDelete(author.id)}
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
          </section>
        </section>

        {editingId && (
          <form
            onSubmit={handleUpdate}
            className="space-y-4 rounded-lg border border-indigo-300 bg-white p-6 shadow-md"
          >
            <div className="flex items-center justify-between">
              <h2 className="text-xl font-semibold text-zinc-900">
                Editar autor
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
                Nombre
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={editForm.name}
                  onChange={(event) =>
                    handleEditFormChange("name", event.target.value)
                  }
                  required
                />
              </label>
              <label className="text-sm font-medium text-zinc-700">
                Email
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  type="email"
                  value={editForm.email}
                  onChange={(event) =>
                    handleEditFormChange("email", event.target.value)
                  }
                  required
                />
              </label>
            </div>
            <label className="text-sm font-medium text-zinc-700">
              Biografía
              <textarea
                className="mt-1 h-24 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                value={editForm.bio}
                onChange={(event) =>
                  handleEditFormChange("bio", event.target.value)
                }
              />
            </label>
            <div className="grid gap-3 sm:grid-cols-2">
              <label className="text-sm font-medium text-zinc-700">
                Nacionalidad
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  value={editForm.nationality}
                  onChange={(event) =>
                    handleEditFormChange("nationality", event.target.value)
                  }
                />
              </label>
              <label className="text-sm font-medium text-zinc-700">
                Año de nacimiento
                <input
                  className="mt-1 w-full rounded-md border border-zinc-300 px-3 py-2 text-sm focus:border-indigo-500 focus:outline-none"
                  type="number"
                  value={editForm.birthYear}
                  onChange={(event) =>
                    handleEditFormChange("birthYear", event.target.value)
                  }
                />
              </label>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="submit"
                disabled={editSaving}
                className="rounded-md bg-indigo-600 px-4 py-2 text-sm font-medium text-white shadow hover:bg-indigo-700 disabled:cursor-not-allowed disabled:opacity-60"
              >
                {editSaving ? "Guardando..." : "Guardar cambios"}
              </button>
              <span className="text-xs text-zinc-500">
                ID del autor: {editingId}
              </span>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}
