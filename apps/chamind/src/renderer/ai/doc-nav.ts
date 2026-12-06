/**
 * In-answer citations: the model links topics as [标题](chamindnav://<topicId>);
 * clicking one selects that topic on the canvas (chaMind's counterpart of html's htmlnav://sid/N).
 */
export const DOC_NAV_SCHEME = 'chamindnav://'

/** chamindnav://<topicId> -> topicId; null for anything else */
export function parseDocNavHref(href: string): string | null {
  const m = /^chamindnav:\/\/([A-Za-z0-9_-]+)$/.exec(href)
  return m ? m[1]! : null
}
