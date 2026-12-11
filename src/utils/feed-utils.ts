/** Makes `src`/`href` attributes of feed HTML absolute, resolved against the post's own URL, so a
 * reader outside the site can load them. Absolute, protocol-relative, fragment and data/mailto URLs stay. */
const ATTR = /(\s(?:src|href)\s*=\s*)(["'])([^"']*)\2/gi;
const KEEP = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;

export function absolutizeFeedUrls(html: string, postUrl: string): string {
	return html.replace(ATTR, (whole, lead: string, quote: string, value: string) => {
		if (KEEP.test(value.trim())) return whole;
		return `${lead}${quote}${new URL(value.trim(), postUrl).href}${quote}`;
	});
}
