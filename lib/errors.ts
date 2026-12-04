/** An error that maps straight to an HTTP status and a readable `{ error }` body. */
import { en, pl, type Text } from "./text";

export class HttpError extends Error {
  public readonly message_pl: string | undefined;
  constructor(public readonly status: number, message: Text) {
    super(en(message));
    this.message_pl = pl(message);
    this.name = "HttpError";
  }
}

export const badRequest = (message: Text) => new HttpError(400, message);
export const notFound = (message: Text) => new HttpError(404, message);
export const conflict = (message: Text) => new HttpError(409, message);

/** 409 unless the ticket/invoice is in an allowed state. */
export function requireState(condition: boolean, message: Text): asserts condition {
  if (!condition) throw conflict(message);
}
