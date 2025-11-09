import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

export async function GET(
  request: Request,
  context: { params: Promise<{ id: string }> },
) {
  const { id } = await context.params;

  try {
    const author = await prisma.author.findUnique({
      where: { id },
      select: {
        id: true,
        name: true,
        books: {
          orderBy: {
            publishedYear: "asc",
          },
          select: {
            id: true,
            title: true,
            publishedYear: true,
            pages: true,
            genre: true,
          },
        },
      },
    });

    if (!author) {
      return NextResponse.json(
        { error: "Autor no encontrado" },
        { status: 404 },
      );
    }

    const { books } = author;
    const totalBooks = books.length;

    if (totalBooks === 0) {
      return NextResponse.json({
        authorId: author.id,
        authorName: author.name,
        totalBooks: 0,
        firstBook: null,
        latestBook: null,
        averagePages: 0,
        genres: [],
        longestBook: null,
        shortestBook: null,
      });
    }

    const booksWithYear = books.filter(
      (book) => typeof book.publishedYear === "number",
    );

    const firstBookEntry = booksWithYear[0] ?? null;
    const latestBookEntry =
      booksWithYear.length > 0
        ? booksWithYear[booksWithYear.length - 1]
        : null;

    const booksWithPages = books.filter((book) => typeof book.pages === "number");

    const pagesSum = booksWithPages.reduce((acc, book) => acc + (book.pages ?? 0), 0);
    const averagePages = booksWithPages.length
      ? Math.round(pagesSum / booksWithPages.length)
      : 0;

    const genres = Array.from(
      new Set(books.filter((book) => book.genre).map((book) => book.genre as string)),
    );

    const longestBookEntry = booksWithPages.reduce((acc, book) => {
      if (!acc) return book;
      return (book.pages ?? 0) > (acc.pages ?? 0) ? book : acc;
    }, booksWithPages[0] ?? null);

    const shortestBookEntry = booksWithPages.reduce((acc, book) => {
      if (!acc) return book;
      return (book.pages ?? 0) < (acc.pages ?? 0) ? book : acc;
    }, booksWithPages[0] ?? null);

    return NextResponse.json({
      authorId: author.id,
      authorName: author.name,
      totalBooks,
      firstBook: firstBookEntry
        ? {
            title: firstBookEntry.title,
            year: firstBookEntry.publishedYear,
          }
        : null,
      latestBook: latestBookEntry
        ? {
            title: latestBookEntry.title,
            year: latestBookEntry.publishedYear,
          }
        : null,
      averagePages,
      genres,
      longestBook: longestBookEntry
        ? {
            title: longestBookEntry.title,
            pages: longestBookEntry.pages,
          }
        : null,
      shortestBook: shortestBookEntry
        ? {
            title: shortestBookEntry.title,
            pages: shortestBookEntry.pages,
          }
        : null,
    });
  } catch (error) {
    console.error("Error computing author stats", error);
    return NextResponse.json(
      { error: "Error al obtener estadísticas" },
      { status: 500 },
    );
  }
}
