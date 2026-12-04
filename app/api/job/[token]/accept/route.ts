import { acceptJob } from "@/lib/flow";
import { handle } from "@/lib/http";
import { tokenFrom, type TokenContext } from "@/lib/job-http";

export const POST = handle(async (_request: Request, context: TokenContext) => acceptJob(await tokenFrom(context)));
