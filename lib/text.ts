/**
 * Server-made text that people read (timeline messages, reasons, summaries, errors) is kept in
 * English and Polish, so the Polish version of the app is Polish everywhere.
 */
export type Text = string | { en: string; pl: string };

export const en = (text: Text) => typeof text === "string" ? text : text.en;
/** Polish, or undefined for text that only exists in English (older data). */
export const pl = (text: Text) => typeof text === "string" ? undefined : text.pl;
