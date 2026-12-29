import { type CollectionEntry, getCollection } from "astro:content";
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import { getCategoryUrl } from "@utils/url-utils.ts";
import path from "node:path";

// // Retrieve posts and sort them by publication date
async function getRawSortedPosts() {
	const allBlogPosts = await getCollection("posts", ({ data }) => {
		return import.meta.env.PROD ? data.draft !== true : true;
	});

	// Newest first; same-day posts tie-break on id. The old comparator returned 1 on ties, which made the order (and prev/next) depend on load order.
	const sorted = allBlogPosts.sort((a, b) => {
		const byDate = new Date(b.data.published).getTime() - new Date(a.data.published).getTime();
		return byDate !== 0 ? byDate : a.id.localeCompare(b.id);
	});
	return sorted;
}

export const DEFAULT_THUMBNAIL = "/images/default-thumbnail.webp";

/** Card thumbnail: the post's purpose-made square `thumbnail`, else the site default. Never an auto-cropped cover or body image. */
export function postThumbnail(entry: CollectionEntry<"posts">): string {
	return entry.data.thumbnail || DEFAULT_THUMBNAIL;
}

// Eagerly resolve post images to their built URLs. Thumbnails are hashed into /_astro/ at build time, so there is
// no predictable URL to guess; this is the same resolution the <Image> component uses, just surfaced for <head>.
const postImages = import.meta.glob("../content/posts/**/*.{webp,png,jpg,jpeg}", {
	import: "default",
	eager: true,
}) as Record<string, { src: string } | undefined>;

/** Absolute URL of the post's card thumbnail (og:image / JSON-LD), else the site default. */
export function postThumbnailUrl(entry: CollectionEntry<"posts">, site: string): string {
	const thumb = entry.data.thumbnail;
	const key = thumb
		? path.normalize(path.join("../content/posts/", entry.id, thumb)).replace(/\\/g, "/")
		: "";
	const src = thumb ? postImages[key]?.src : undefined;
	return new URL(src ?? DEFAULT_THUMBNAIL, site).href;
}

/** Built URL of an image a post references by relative path (e.g. `./deal-flow.webp`), else undefined. */
export function postImageUrl(entry: CollectionEntry<"posts">, rel: string): string | undefined {
	const key = path.normalize(path.join("../content/posts/", entry.id, rel)).replace(/\\/g, "/");
	return postImages[key]?.src;
}

/** Build-time warning: published posts with no `thumbnail`. `pnpm check:thumbnails` fails on the same rule. */
export function warnMissingThumbnails(posts: CollectionEntry<"posts">[]): void {
	const missing = posts.filter((p) => !p.data.draft && !p.data.thumbnail).map((p) => p.id);
	if (missing.length > 0) {
		console.warn(`[thumbnails] ${missing.length} published post(s) have no \`thumbnail\` (every post needs a square 800x800 thumb.webp; pnpm check:thumbnails fails): ${missing.join(", ")}`);
	}
}

export async function getSortedPosts() {
	const sorted = await getRawSortedPosts();

	for (let i = 1; i < sorted.length; i++) {
		sorted[i].data.nextSlug = sorted[i - 1].id;
		sorted[i].data.nextTitle = sorted[i - 1].data.title;
	}
	for (let i = 0; i < sorted.length - 1; i++) {
		sorted[i].data.prevSlug = sorted[i + 1].id;
		sorted[i].data.prevTitle = sorted[i + 1].data.title;
	}

	return sorted;
}
export type PostForList = {
	slug: string;
	data: CollectionEntry<"posts">["data"];
};
export async function getSortedPostsList(): Promise<PostForList[]> {
	const sortedFullPosts = await getRawSortedPosts();

	// delete post.body
	const sortedPostsList = sortedFullPosts.map((post) => ({
		slug: post.id,
		data: post.data,
	}));

	return sortedPostsList;
}
export type Tag = {
	name: string;
	count: number;
};

export async function getTagList(): Promise<Tag[]> {
	const allBlogPosts = await getCollection<"posts">("posts", ({ data }) => {
		return import.meta.env.PROD ? data.draft !== true : true;
	});

	const countMap: { [key: string]: number } = {};
	allBlogPosts.forEach((post: { data: { tags: string[] } }) => {
		post.data.tags.forEach((tag: string) => {
			if (!countMap[tag]) countMap[tag] = 0;
			countMap[tag]++;
		});
	});

	// sort tags
	const keys: string[] = Object.keys(countMap).sort((a, b) => {
		return a.toLowerCase().localeCompare(b.toLowerCase());
	});

	return keys.map((key) => ({ name: key, count: countMap[key] }));
}

export type Category = {
	name: string;
	count: number;
	url: string;
};

export async function getCategoryList(): Promise<Category[]> {
	const allBlogPosts = await getCollection<"posts">("posts", ({ data }) => {
		return import.meta.env.PROD ? data.draft !== true : true;
	});
	const count: { [key: string]: number } = {};
	allBlogPosts.forEach((post: { data: { category: string | null } }) => {
		if (!post.data.category) {
			const ucKey = i18n(I18nKey.uncategorized);
			count[ucKey] = count[ucKey] ? count[ucKey] + 1 : 1;
			return;
		}

		const categoryName =
			typeof post.data.category === "string"
				? post.data.category.trim()
				: String(post.data.category).trim();

		count[categoryName] = count[categoryName] ? count[categoryName] + 1 : 1;
	});

	const lst = Object.keys(count).sort((a, b) => {
		return a.toLowerCase().localeCompare(b.toLowerCase());
	});

	const ret: Category[] = [];
	for (const c of lst) {
		ret.push({
			name: c,
			count: count[c],
			url: getCategoryUrl(c),
		});
	}
	return ret;
}
