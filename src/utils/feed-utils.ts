/** Makes `src`/`href` attributes of feed HTML absolute, so a reader outside the site can load them.
 * An `img` src that `imageUrl` maps (a post's own image, hashed by the build) takes the built URL;
 * everything else resolves against the post's URL. Absolute, protocol-relative, fragment and
 * data/mailto URLs stay as they are. */
const ATTR = /(\s(src|href)\s*=\s*)(["'])([^"']*)\3/gi;
const KEEP = /^(?:[a-z][a-z0-9+.-]*:|\/\/|#)/i;

export function absolutizeFeedUrls(
	html: string,
	postUrl: string,
	imageUrl: (src: string) => string | undefined = () => undefined,
): string {
	return html.replace(ATTR, (whole, lead: string, name: string, quote: string, raw: string) => {
		const value = raw.trim();
		if (KEEP.test(value)) return whole;
		const mapped = name.toLowerCase() === "src" ? imageUrl(value) : undefined;
		return `${lead}${quote}${new URL(mapped ?? value, postUrl).href}${quote}`;
	});
}
