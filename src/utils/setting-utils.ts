import type { LIGHT_DARK_MODE } from "@/types/config";

export function getDefaultHue(): number {
	const fallback = "250";
	const configCarrier = document.getElementById("config-carrier");
	return Number.parseInt(configCarrier?.dataset.hue || fallback, 10);
}

export function getHue(): number {
	// Storage can be blocked (private mode) or hold garbage; either way the config hue stands.
	let stored: string | null = null;
	try {
		stored = localStorage.getItem("hue");
	} catch {
		return getDefaultHue();
	}
	const hue = stored ? Number.parseInt(stored, 10) : NaN;
	return Number.isFinite(hue) ? hue : getDefaultHue();
}

export function setHue(hue: number): void {
	try {
		localStorage.setItem("hue", String(hue));
	} catch {
		// Storage blocked: the hue applies to this page only.
	}
	const r = document.querySelector(":root") as HTMLElement;
	if (!r) {
		return;
	}
	r.style.setProperty("--hue", String(hue));
}

export function setTheme(theme: LIGHT_DARK_MODE): void {
	window.siteTheme.set(theme);
}

export function getStoredTheme(): LIGHT_DARK_MODE {
	return window.siteTheme.choice();
}
