import { badRequest } from "./errors";
import { jobToken } from "./schemas";

export type TokenContext = { params: Promise<{ token: string }> };

export async function tokenFrom({ params }: TokenContext): Promise<string> {
  const parsed = jobToken.safeParse((await params).token);
  if (!parsed.success) throw badRequest({ en: "This link is not valid", pl: "Ten link jest nieprawidłowy." });
  return parsed.data;
}
