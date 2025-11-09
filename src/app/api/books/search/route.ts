import { NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";

const SORTABLE_FIELDS = new Set(["title", "publishedYear", "createdAt"]);

export async function GET(request: Request) {
  try {
    const { searchParams } = new URL(request.url);

    const search = searchParams.get("search") ?? "";
    const genre = searchParams.get("genre") ?? "";
  const authorName = searchParams.get("authorName") ?? "";
  const authorId = searchParams.get("authorId") ?? "";
    const pageParam = Number(searchParams.get("page") ?? "1");
    const limitParam = Number(searchParams.get("limit") ?? "10");
    const sortByParam = searchParams.get("sortBy") ?? "createdAt";
    const orderParam = (searchParams.get("order") ?? "desc").toLowerCase();

    const page = Number.isFinite(pageParam) && pageParam > 0 ? Math.floor(pageParam) : 1;
    const limitRaw = Number.isFinite(limitParam) && limitParam > 0 ? Math.floor(limitParam) : 10;
    const limit = Math.min(limitRaw, 50);

    const sortBy = SORTABLE_FIELDS.has(sortByParam) ? sortByParam : "createdAt";
    const order = orderParam === "asc" ? "asc" : "desc";

    const where = {
      ...(search
        ? {
            title: {
              contains: search,
              mode: "insensitive" as const,
            },
          }
        : {}),
      ...(genre
        ? {
            genre,
          }
        : {}),
      ...(authorName
        ? {
            author: {
              name: {
                contains: authorName,
                mode: "insensitive" as const,
              },
            },
          }
        : {}),
      ...(authorId
        ? {
            authorId,
          }
        : {}),
    };

    const skip = (page - 1) * limit;

    const [total, books, genresList, authorsList] = await Promise.all([
      prisma.book.count({ where }),
      prisma.book.findMany({
        where,
        include: {
          author: {
            select: {
              id: true,
              name: true,
              email: true,
            },
          },
        },
        orderBy: {
          [sortBy]: order,
        },
        skip,
        take: limit,
      }),
      prisma.book.findMany({
        where: {
          genre: {
            not: null,
          },
        },
        distinct: ["genre"],
        select: {
          genre: true,
        },
        orderBy: {
          genre: "asc",
        },
      }),
      prisma.author.findMany({
        select: {
          id: true,
          name: true,
        },
        orderBy: {
          name: "asc",
        },
      }),
    ]);

    const totalPages = limit === 0 ? 0 : Math.ceil(total / limit);

    return NextResponse.json({
      data: books,
      availableGenres: genresList
        .map((entry) => entry.genre)
        .filter((genreValue): genreValue is string => Boolean(genreValue)),
      availableAuthors: authorsList,
      pagination: {
        page,
        limit,
        total,
        totalPages,
        hasNext: page < totalPages,
        hasPrev: page > 1,
      },
    });
  } catch (error) {
    console.error("Error fetching book search results", error);
    return NextResponse.json(
      { error: "Error al buscar libros" },
      { status: 500 },
    );
  }
}
