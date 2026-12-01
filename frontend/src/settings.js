// Settings store, themes and presets. Everything is saved to localStorage.

const KEY = "apogee:settings:v2";

export const DEFAULTS = {
	// appearance
	theme: "nebula",
	accent: "",
	bg: "stars",
	bgImage: "",
	bgDim: 45,
	starDensity: 5,
	starSpeed: 3,
	glass: 14,
	radius: 16,
	font: "default",
	animations: true,
	// home
	userName: "",
	showGreeting: true,
	showClock: true,
	clock24: false,
	// browser
	engine: "https://duckduckgo.com/?q=%s",
	customEngine: "",
	shortcuts: [
		{ name: "DuckDuckGo", url: "https://duckduckgo.com" },
		{ name: "Wikipedia", url: "https://wikipedia.org" },
		{ name: "YouTube", url: "https://youtube.com" },
		{ name: "Reddit", url: "https://reddit.com" },
		{ name: "GitHub", url: "https://github.com" },
		{ name: "Hacker News", url: "https://news.ycombinator.com" },
	],
	// cloak
	cloakPreset: "none",
	cloakTitle: "",
	cloakIcon: "",
	autoBlank: false,
	redirectOriginal: true,
	panicKey: "`",
	panicUrl: "https://classroom.google.com",
	confirmLeave: false,
	// advanced
	transport: "libcurl",
	wispOverride: "",
};

export const THEMES = {
	nebula: { name: "Nebula", bg1: "#0a0d22", bg2: "#1b1f55", panel: "#141836", line: "#2a3068", text: "#e8ecff", dim: "#8d95bd", accent: "#7df0ff", accent2: "#a78bfa", onAccent: "#06101a" },
	aurora: { name: "Aurora", bg1: "#04130f", bg2: "#0d3a31", panel: "#0b211c", line: "#1c4a3f", text: "#e6fff6", dim: "#86b5a6", accent: "#5dffb0", accent2: "#38bdf8", onAccent: "#02140c" },
	dusk: { name: "Dusk", bg1: "#170a1f", bg2: "#4a1747", panel: "#241030", line: "#5a2a63", text: "#ffeefa", dim: "#c196c0", accent: "#ff7ac6", accent2: "#ffb86b", onAccent: "#240618" },
	ocean: { name: "Ocean", bg1: "#06121f", bg2: "#0b3a5c", panel: "#0a2238", line: "#1b4b73", text: "#e6f4ff", dim: "#84a9c7", accent: "#4cc2ff", accent2: "#7cf5d8", onAccent: "#03121c" },
	sakura: { name: "Sakura", bg1: "#1c0f17", bg2: "#43202f", panel: "#2a1620", line: "#5c2e43", text: "#fff0f6", dim: "#c9a0b4", accent: "#ffb3d1", accent2: "#ffd6a5", onAccent: "#2a0f1b" },
	mono: { name: "Mono", bg1: "#0b0b0c", bg2: "#1d1d20", panel: "#161618", line: "#2e2e33", text: "#f2f2f3", dim: "#9a9aa2", accent: "#ffffff", accent2: "#b8b8c0", onAccent: "#0b0b0c" },
	paper: { name: "Paper", bg1: "#f4f5fb", bg2: "#dfe3f5", panel: "#ffffff", line: "#d3d8ee", text: "#171a33", dim: "#5d6489", accent: "#4f46e5", accent2: "#0ea5e9", onAccent: "#ffffff", light: true },
};

const fav = (domain) => `https://www.google.com/s2/favicons?domain=${domain}&sz=64`;

export const PRESETS = {
	none: { name: "Off (Apogee)", title: "Apogee", icon: "/icon.svg" },
	docs: { name: "Google Docs", title: "Untitled document - Google Docs", icon: fav("docs.google.com") },
	drive: { name: "Google Drive", title: "My Drive - Google Drive", icon: fav("drive.google.com") },
	classroom: { name: "Google Classroom", title: "Classroom", icon: fav("classroom.google.com") },
	slides: { name: "Google Slides", title: "Untitled presentation - Google Slides", icon: fav("slides.google.com") },
	wiki: { name: "Wikipedia", title: "Wikipedia, the free encyclopedia", icon: fav("wikipedia.org") },
	desmos: { name: "Desmos", title: "Desmos | Graphing Calculator", icon: fav("desmos.com") },
	custom: { name: "Custom", title: "", icon: "" },
};

export const FONTS = {
	default: { body: '"Figtree", system-ui, sans-serif', display: '"Bricolage Grotesque", "Figtree", sans-serif' },
	system: { body: "system-ui, -apple-system, 'Segoe UI', sans-serif", display: "system-ui, -apple-system, 'Segoe UI', sans-serif" },
	serif: { body: "Georgia, 'Times New Roman', serif", display: "Georgia, 'Times New Roman', serif" },
	mono: { body: "ui-monospace, 'SF Mono', Consolas, monospace", display: "ui-monospace, 'SF Mono', Consolas, monospace" },
};

function load() {
	try {
		const raw = localStorage.getItem(KEY);
		if (raw) return { ...structuredClone(DEFAULTS), ...JSON.parse(raw) };
	} catch {}
	return structuredClone(DEFAULTS);
}

export const settings = load();
const listeners = new Set();

export function save() {
	try { localStorage.setItem(KEY, JSON.stringify(settings)); } catch {}
}

export function set(key, value) {
	settings[key] = value;
	save();
	listeners.forEach((fn) => fn(key));
}

export function onChange(fn) { listeners.add(fn); }

export function replaceAll(obj) {
	for (const k of Object.keys(settings)) delete settings[k];
	Object.assign(settings, structuredClone(DEFAULTS), obj);
	save();
	listeners.forEach((fn) => fn("*"));
}

export const resetAll = () => replaceAll({});
export const exportAll = () => JSON.stringify(settings, null, 2);

export function currentTheme() { return THEMES[settings.theme] ?? THEMES.nebula; }

export function applyAppearance() {
	const t = currentTheme();
	const root = document.documentElement;
	const accent = settings.accent || t.accent;
	const f = FONTS[settings.font] ?? FONTS.default;
	const vars = {
		"--bg1": t.bg1, "--bg2": t.bg2, "--panel": t.panel, "--line": t.line,
		"--text": t.text, "--dim": t.dim, "--accent": accent, "--accent2": t.accent2,
		"--on-accent": settings.accent ? "#0b0b0f" : t.onAccent,
		"--radius": settings.radius + "px", "--blur": settings.glass + "px",
		"--font-body": f.body, "--font-display": f.display,
		"--dim-o": String(settings.bgDim / 100),
	};
	for (const [k, v] of Object.entries(vars)) root.style.setProperty(k, v);
	const url = settings.bgImage.trim().replace(/"/g, "%22");
	root.style.setProperty("--bg-image", url ? `url("${url}")` : "none");
	root.style.colorScheme = t.light ? "light" : "dark";
	document.body.dataset.bg = settings.bg === "image" && !url ? "gradient" : settings.bg;
	document.body.classList.toggle("no-anim", !settings.animations);
}
