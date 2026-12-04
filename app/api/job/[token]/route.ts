import { getJob } from "@/lib/flow";
import { handle } from "@/lib/http";
import { tokenFrom, type TokenContext } from "@/lib/job-http";

export const GET = handle(async (_request: Request, context: TokenContext) => getJob(await tokenFrom(context)));
