import { confirmFixed } from "@/lib/flow";
import { handle, parseBody, type IdContext } from "@/lib/http";
import { confirmBody } from "@/lib/schemas";

export const POST = handle(async (request: Request, { params }: IdContext) => {
  const { fixed } = await parseBody(request, confirmBody);
  return confirmFixed((await params).id, fixed);
});
