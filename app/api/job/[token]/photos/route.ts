import { addWorkPhotos } from "@/lib/flow";
import { handle, parseBody } from "@/lib/http";
import { tokenFrom, type TokenContext } from "@/lib/job-http";
import { savePhotos } from "@/lib/photos";
import { workPhotosBody } from "@/lib/schemas";

export const POST = handle(async (request: Request, context: TokenContext) => {
  const token = await tokenFrom(context);
  const { stage, images } = await parseBody(request, workPhotosBody);
  return addWorkPhotos(token, stage, await savePhotos(images));
});
