import { completeJob } from "@/lib/flow";
import { handle, parseBody } from "@/lib/http";
import { tokenFrom, type TokenContext } from "@/lib/job-http";
import { completeBody } from "@/lib/schemas";

export const POST = handle(async (request: Request, context: TokenContext) => {
  const token = await tokenFrom(context);
  const { amount_eur } = await parseBody(request, completeBody);
  return completeJob(token, amount_eur);
});
