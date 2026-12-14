// Supporting links on a moment, saved by the backend (links in backend/routes/moments.py, docs in
// backend/docs/moments.md). The student adds them; the student and the professor both see them.

/** Same limits as the backend (MAX_LINKS, check_link) */
export const MAX_LINKS = 5;
export const MAX_LINK_LENGTH = 2048;
export const LINK_ERROR = "Use a full http:// or https:// link (up to 2,048 characters).";

/** Only HTTP(S) links can be saved or opened from a moment. */
export function supportingLink(value: string): string | null {
  try {
    const url = new URL(value.trim());
    return ["http:", "https:"].includes(url.protocol) && url.href.length <= MAX_LINK_LENGTH ? url.href : null;
  } catch {
    return null;
  }
}

/** The links as typed, without blanks, in the form they're saved. Invalid ones are kept as typed. */
export function typedLinks(values: string[]): string[] {
  return values.map((value) => value.trim()).filter(Boolean).map((value) => supportingLink(value) ?? value);
}

/** The links to send to the backend. Throws with a message to show if one is invalid or there are too many. */
export function linksToSave(values: string[]): string[] {
  const links = typedLinks(values);
  if (links.some((link) => supportingLink(link) === null)) throw new Error(LINK_ERROR);
  if (links.length > MAX_LINKS) throw new Error(`Add up to ${MAX_LINKS} links.`);
  return links;
}
