<script lang="ts">
import I18nKey from "@i18n/i18nKey";
import { i18n } from "@i18n/translation";
import Icon from "@iconify/svelte";
import chevronRight from "@iconify-icons/lucide/chevron-right";
import searchIcon from "@iconify-icons/lucide/search";
import { url } from "@utils/url-utils.ts";
import { onMount } from "svelte";
import type { SearchResult } from "@/global";

let keywordDesktop = "";
let keywordMobile = "";
let result: SearchResult[] = [];
let isSearching = false;
let pagefindLoaded = false;
let initialized = false;

// The kind of a result, from its path: standalone reports/demos/ideas carry a section chip.
const kindOf = (u: string): string | null => {
	const p = new URL(u, location.origin).pathname;
	if (p.startsWith("/research/")) return "Report";
	if (p.startsWith("/playground/")) return "Live demo";
	if (p.startsWith("/ideas/")) return "Idea";
	return null;
};

const fakeResult: SearchResult[] = [
	{
		url: url("/"),
		meta: {
			title: "This Is a Fake Search Result",
		},
		excerpt:
			"Because the search cannot work in the <mark>dev</mark> environment.",
	},
	{
		url: url("/"),
		meta: {
			title: "If You Want to Test the Search",
		},
		excerpt: "Try running <mark>npm build && npm preview</mark> instead.",
	},
];

const togglePanel = () => {
	const panel = document.getElementById("search-panel");
	panel?.classList.toggle("float-panel-closed");
};

const setPanelVisibility = (show: boolean, isDesktop: boolean): void => {
	const panel = document.getElementById("search-panel");
	if (!panel || !isDesktop) return;

	if (show) {
		panel.classList.remove("float-panel-closed");
	} else {
		panel.classList.add("float-panel-closed");
	}
};

// Escape closes the open panel and returns focus to the control that opens it. The focus call must not
// reopen the panel through the desktop input's focus handler, so `returningFocus` gates that handler.
let returningFocus = false;
const closeOnEscape = (e: KeyboardEvent): void => {
	if (e.key !== "Escape") return;
	const panel = document.getElementById("search-panel");
	if (!panel || panel.classList.contains("float-panel-closed")) return;
	const opener = window.matchMedia("(min-width: 1024px)").matches
		? "#search-bar input"
		: "#search-switch";
	returningFocus = true;
	document.querySelector<HTMLElement>(opener)?.focus();
	returningFocus = false;
	panel.classList.add("float-panel-closed");
};

const search = async (keyword: string, isDesktop: boolean): Promise<void> => {
	if (!keyword) {
		setPanelVisibility(false, isDesktop);
		result = [];
		return;
	}

	if (!initialized) {
		return;
	}

	isSearching = true;

	try {
		let searchResults: SearchResult[] = [];

		if (import.meta.env.PROD && pagefindLoaded && window.pagefind) {
			const response = await window.pagefind.search(keyword);
			searchResults = await Promise.all(
				response.results.map((item) => item.data()),
			);
		} else if (import.meta.env.DEV) {
			searchResults = fakeResult;
		} else {
			searchResults = [];
			console.error("Pagefind is not available in production environment.");
		}

		result = searchResults;
		setPanelVisibility(result.length > 0, isDesktop);
	} catch (error) {
		console.error("Search error:", error);
		result = [];
		setPanelVisibility(false, isDesktop);
	} finally {
		isSearching = false;
	}
};

onMount(() => {
	document.addEventListener("keydown", closeOnEscape);
	if (new URLSearchParams(location.search).has("search")) {
		document.querySelector<HTMLInputElement>("#search-bar input")?.focus();
	}
	const initializeSearch = () => {
		initialized = true;
		pagefindLoaded =
			typeof window !== "undefined" &&
			!!window.pagefind &&
			typeof window.pagefind.search === "function";
		console.log("Pagefind status on init:", pagefindLoaded);
		if (keywordDesktop) search(keywordDesktop, true);
		if (keywordMobile) search(keywordMobile, false);
	};

	if (import.meta.env.DEV) {
		console.log(
			"Pagefind is not available in development mode. Using mock data.",
		);
		initializeSearch();
	} else {
		document.addEventListener("pagefindready", () => {
			console.log("Pagefind ready event received.");
			initializeSearch();
		});
		document.addEventListener("pagefindloaderror", () => {
			console.warn(
				"Pagefind load error event received. Search functionality will be limited.",
			);
			initializeSearch(); // Initialize with pagefindLoaded as false
		});

		// Fallback in case events are not caught or pagefind is already loaded by the time this script runs
		setTimeout(() => {
			if (!initialized) {
				console.log("Fallback: Initializing search after timeout.");
				initializeSearch();
			}
		}, 2000); // Adjust timeout as needed
	}
	return () => document.removeEventListener("keydown", closeOnEscape);
});

$: if (initialized && keywordDesktop) {
	(async () => {
		await search(keywordDesktop, true);
	})();
}

$: if (initialized && keywordMobile) {
	(async () => {
		await search(keywordMobile, false);
	})();
}
</script>

<!-- search bar for desktop view -->
<div id="search-bar" class="hidden lg:flex transition-all items-center h-11 mr-2 rounded-lg
      bg-black/[0.04] hover:bg-black/[0.06] focus-within:bg-black/[0.06]
      dark:bg-white/5 dark:hover:bg-white/10 dark:focus-within:bg-white/10
">
    <Icon icon={searchIcon} class="absolute text-[1.25rem] pointer-events-none ml-3 transition my-auto text-black/30 dark:text-white/30"></Icon>
    <input placeholder="{i18n(I18nKey.search)}" aria-label="{i18n(I18nKey.search)}" bind:value={keywordDesktop} on:focus={() => !returningFocus && search(keywordDesktop, true)}
           class="transition-all pl-10 text-sm bg-transparent
         h-full w-40 active:w-60 focus:w-60 text-50"
    >
</div>

<!-- toggle btn for phone/tablet view -->
<button on:click={togglePanel} aria-label="Search Panel" id="search-switch"
        class="btn-plain scale-animation lg:!hidden rounded-lg w-11 h-11 active:scale-90">
    <Icon icon={searchIcon} class="text-[1.25rem]"></Icon>
</button>

<!-- search panel -->
<div id="search-panel" class="float-panel float-panel-closed search-panel absolute md:w-[30rem]
top-20 left-4 md:left-[unset] right-4 shadow-2xl rounded-2xl p-2">

    <!-- search bar inside panel for phone/tablet -->
    <div id="search-bar-inside" class="flex relative lg:hidden transition-all items-center h-11 rounded-xl
      bg-black/[0.04] hover:bg-black/[0.06] focus-within:bg-black/[0.06]
      dark:bg-white/5 dark:hover:bg-white/10 dark:focus-within:bg-white/10
  ">
        <Icon icon={searchIcon} class="absolute text-[1.25rem] pointer-events-none ml-3 transition my-auto text-black/30 dark:text-white/30"></Icon>
        <input placeholder="Search" aria-label="Search" bind:value={keywordMobile}
               class="pl-10 absolute inset-0 text-sm bg-transparent
               focus:w-60 text-50"
        >
    </div>

    <!-- search results -->
    {#each result as item}
        <a href={item.url}
           class="transition first-of-type:mt-2 lg:first-of-type:mt-0 group block
       rounded-xl text-lg px-3 py-2 hover:bg-[var(--btn-plain-bg-hover)] active:bg-[var(--btn-plain-bg-active)]">
            <div class="transition text-90 inline-flex items-center gap-2 font-bold group-hover:text-[var(--btn-content)]">
                {#if kindOf(item.url)}
                    <span class="sf-kind">{kindOf(item.url)}</span>
                {/if}
                {item.meta.title}<Icon icon={chevronRight} class="transition text-[0.75rem] translate-x-1 my-auto text-[var(--primary)]"></Icon>
            </div>
            <div class="transition text-sm text-50">
                {@html item.excerpt}
            </div>
        </a>
    {/each}
</div>

<style>
  .search-panel {
    max-height: calc(100vh - 100px);
    overflow-y: auto;
  }
  .sf-kind {
    flex: none;
    font-size: 0.625rem;
    font-weight: 700;
    letter-spacing: 0.02em;
    padding: 0.125em 0.5em;
    border-radius: 999px;
    background: var(--btn-plain-bg-hover, rgba(0, 0, 0, 0.06));
    color: var(--btn-content, rgba(0, 0, 0, 0.7));
  }
  :global(.dark) .sf-kind {
    background: rgba(255, 255, 255, 0.1);
    color: rgba(255, 255, 255, 0.7);
  }
</style>
