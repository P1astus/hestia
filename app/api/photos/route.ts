import { handle, parseBody } from "@/lib/http";
import { savePhotos } from "@/lib/photos";
import { uploadPhotosBody } from "@/lib/schemas";

/** Tenant photos, uploaded before the report is sent. Returns ids to attach to the ticket. */
export const POST = handle(async (request: Request) => {
  const { images } = await parseBody(request, uploadPhotosBody);
  return { ids: await savePhotos(images) };
});
