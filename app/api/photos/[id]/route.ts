import { NextResponse } from "next/server";
import { HttpError } from "@/lib/errors";
import type { IdContext } from "@/lib/http";
import { readPhoto } from "@/lib/photos";

export async function GET(_request: Request, { params }: IdContext) {
  try {
    const { type, bytes } = await readPhoto((await params).id);
    return new NextResponse(new Uint8Array(bytes), {
      headers: { "Content-Type": type, "Cache-Control": "private, max-age=86400, immutable", "X-Content-Type-Options": "nosniff" },
    });
  } catch (error) {
    const status = error instanceof HttpError ? error.status : 500;
    const message = status === 404
      ? { error: "Photo not found", error_pl: "Nie znaleziono zdjęcia." }
      : { error: "Photo unavailable", error_pl: "Zdjęcie jest niedostępne." };
    return NextResponse.json(message, { status });
  }
}
