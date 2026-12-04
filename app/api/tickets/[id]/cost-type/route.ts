import { setCostType } from "@/lib/flow";
import { handle, parseBody, type IdContext } from "@/lib/http";
import { costTypeBody } from "@/lib/schemas";

export const POST = handle(async (request: Request, { params }: IdContext) => {
  const { cost_type, actor } = await parseBody(request, costTypeBody);
  return setCostType((await params).id, cost_type, actor);
});
