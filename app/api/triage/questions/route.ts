import { followUpQuestions } from "@/lib/agent/triage";
import { handle, parseBody } from "@/lib/http";
import { photoDataUrls } from "@/lib/photos";
import { questionsBody } from "@/lib/schemas";

export const maxDuration = 30;

/** 0–3 short questions to ask before the report is sent. Never fails: no model means no questions. */
export const POST = handle(async (request: Request) => {
  const { claim, photo_ids, language } = await parseBody(request, questionsBody);
  const photos = photo_ids?.length ? await photoDataUrls(photo_ids) : [];
  return { questions: await followUpQuestions(claim, { photos }, language) };
});
