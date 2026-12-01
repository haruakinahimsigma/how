import "./style.css";
import {
	settings, set, onChange, THEMES, PRESETS, currentTheme,
	applyAppearance, exportAll, replaceAll, resetAll,
} from "./settings.js";
import { initStars } from "./stars.js";
import { applyCloak, openBlank, handlePanicKey, installPanic, installLeaveGuard } from "./cloak.js";
import { initProxy, reloadTransport, attachFrame, wispUrl } from "./proxy.js";

const $ = (id) => document.getElementById(id);
const params = new URLSearchParams(location.search);

/* ---------- Icons ---------- */
const ICONS = {
	back: '<path d="M15 18l-6-6 6-6"/>',
	forward: '<path d="M9 18l6-6-6-6"/>',
	reload: '<path d="M20 12a8 8 0 1 1-2.3-5.7M20 4v5h-5"/>',
	home: '<path d="M3 11l9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
	star: '<path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1L3.2 9.5l6.1-.9z"/>',
	plus: '<path d="M12 5v14M5 12h14"/>',
	shield: '<path d="M12 3l8 3v6c0 5-3.5 8-8 9-4.5-1-8-4-8-9V6z"/>',
	sliders: '<path d="M4 7h9M17 7h3M4 17h3M11 17h9"/><circle cx="15" cy="7" r="2"/><circle cx="9" cy="17" r="2"/>',
};
document.querySelectorAll("[data-icon]").forEach((el) => {
	el.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true">${ICONS[el.dataset.icon]}</svg>`;
});

/* ---------- Toast ---------- */
let toastTimer;
function toast(msg) {
	const t = $("toast");
	t.textContent = msg;
	t.classList.add("show");
	clearTimeout(toastTimer);
	toastTimer = setTimeout(() => t.classList.remove("show"), 2600);
}

/* ---------- URL handling ---------- */
function searchUrl() {
	return settings.engine === "custom" ? settings.customEngine : settings.engine;
}

function toUrl(input) {
	const text = input.trim();
	if (!text) return null;
	if (/^[a-z][a-z0-9+.-]*:\/\//i.test(text)) return text;
	const hostLike = /^[^\s/]+\.[a-z]{2,}(?::\d+)?(\/\S*)?$/i.test(text) || /^localhost(:\d+)?(\/\S*)?$/i.test(text);
	if (!/\s/.test(text) && hostLike) return "https://" + text;
	const tpl = searchUrl() || "https://duckduckgo.com/?q=%s";
	return tpl.includes("%s") ? tpl.replace("%s", encodeURIComponent(text)) : tpl + encodeURIComponent(text);
}

const hostOf = (u) => { try { return new URL(u).hostname.replace(/^www\./, ""); } catch { return u; } };

/* ---------- Proxy readiness ---------- */
let proxyReady = false;
const ready = initProxy().then(
	() => {
		proxyReady = true;
		$("status").textContent = "Connected";
		$("status").classList.remove("error");
		setTimeout(() => { if (proxyReady) $("status").textContent = ""; }, 2500);
	},
	(err) => {
		console.error(err);
		$("status").textContent = "Couldn't start the proxy. Press F12 and check the console. Is your Wisp server address right?";
		$("status").classList.add("error");
		throw err;
	}
);
ready.catch(() => {});

/* ---------- Tabs ---------- */
const tabs = [];
let activeId = null;
let seq = 0;
const tabsEl = $("tabs");
const omni = $("omni");
const viewport = $("viewport");

const active = () => tabs.find((t) => t.id === activeId);

function newTab(input) {
	const t = { id: ++seq, title: "New tab", url: "", icon: "", iframe: null, frame: null };
	tabs.push(t);
	activate(t.id);
	if (input) go(t, input);
	return t;
}

function activate(id) {
	activeId = id;
	renderTabs();
	showActive();
}

function closeTab(id) {
	const i = tabs.findIndex((t) => t.id === id);
	if (i < 0) return;
	tabs[i].iframe?.remove();
	tabs.splice(i, 1);
	if (!tabs.length) return void newTab();
	if (activeId === id) activate(tabs[Math.min(i, tabs.length - 1)].id);
	else renderTabs();
}

function showActive() {
	const a = active();
	for (const t of tabs) if (t.iframe) t.iframe.hidden = t !== a;
	$("home").hidden = !!a?.iframe;
	if (document.activeElement !== omni) omni.value = a?.url ?? "";
	updateStar();
	if (!a?.iframe) setTimeout(() => $("home-input").focus(), 0);
}

function renderTabs() {
	tabsEl.replaceChildren(
		...tabs.map((t) => {
			const el = document.createElement("div");
			el.className = "tab" + (t.id === activeId ? " active" : "");
			el.setAttribute("role", "tab");
			el.tabIndex = 0;
			el.title = t.title;

			let ico;
			if (t.icon) {
				ico = new Image();
				ico.className = "fav";
				ico.alt = "";
				ico.src = t.icon;
				ico.onerror = () => { t.icon = ""; renderTabs(); };
			} else {
				ico = document.createElement("span");
				ico.className = "dot";
				ico.textContent = (t.title || "N")[0].toUpperCase();
			}

			const name = document.createElement("span");
			name.className = "name";
			name.textContent = t.title;

			const x = document.createElement("button");
			x.className = "x";
			x.setAttribute("aria-label", "Close tab");
			x.textContent = "×";
			x.onclick = (e) => { e.stopPropagation(); closeTab(t.id); };

			el.append(ico, name, x);
			el.onclick = () => activate(t.id);
			el.onkeydown = (e) => { if (e.key === "Enter") activate(t.id); };
			el.onauxclick = (e) => { if (e.button === 1) closeTab(t.id); };
			return el;
		})
	);
}

async function go(t, input) {
	const url = toUrl(input);
	if (!url) return;
	try { await ready; } catch { return toast("Proxy isn't connected yet"); }

	if (!t.iframe) {
		const f = document.createElement("iframe");
		f.title = "Page";
		f.allow = "fullscreen; clipboard-read; clipboard-write";
		viewport.append(f);
		t.iframe = f;
		t.frame = attachFrame(f, (u) => {
			t.url = u;
			if (t.id === activeId) {
				if (document.activeElement !== omni) omni.value = u;
				updateStar();
			}
		});
		f.addEventListener("load", () => {
			try { f.contentWindow.addEventListener("keydown", handlePanicKey); } catch {}
		});
	}
	t.url = url;
	t.title = hostOf(url);
	t.icon = "";
	t.frame.go(url);
	renderTabs();
	showActive();
}

function goHome(t) {
	t.iframe?.remove();
	Object.assign(t, { iframe: null, frame: null, url: "", title: "New tab", icon: "" });
	renderTabs();
	showActive();
}

// Keep tab titles and icons in sync with the pages inside them
setInterval(() => {
	let changed = false;
	for (const t of tabs) {
		if (!t.iframe) continue;
		try {
			const doc = t.iframe.contentDocument;
			if (!doc) continue;
			const title = (doc.title || "").trim() || hostOf(t.url);
			const icon = doc.querySelector('link[rel~="icon"]')?.href || "";
			if (title !== t.title) { t.title = title; changed = true; }
			if (icon && icon !== t.icon) { t.icon = icon; changed = true; }
		} catch {}
	}
	if (changed) renderTabs();
}, 1000);

/* ---------- Shortcuts (tiles + star) ---------- */
function updateStar() {
	const url = active()?.url;
	const has = !!url && settings.shortcuts.some((s) => s.url === url);
	$("star").classList.toggle("on", has);
	$("star").title = has ? "Remove from shortcuts" : "Add to shortcuts";
}

$("star").onclick = () => {
	const a = active();
	if (!a?.url) return toast("Open a page first");
	const list = [...settings.shortcuts];
	const i = list.findIndex((s) => s.url === a.url);
	if (i >= 0) { list.splice(i, 1); toast("Removed from shortcuts"); }
	else { list.push({ name: a.title || hostOf(a.url), url: a.url }); toast("Added to shortcuts"); }
	set("shortcuts", list);
};

function renderTiles() {
	const box = $("tiles");
	box.replaceChildren(
		...settings.shortcuts.map((s, i) => {
			const a = document.createElement("a");
			a.className = "tile glass";
			a.href = s.url;
			a.innerHTML = '<span class="badge"></span><span class="label"></span><button class="rm" aria-label="Remove" tabindex="0">×</button>';
			a.querySelector(".badge").textContent = (s.name || "?")[0].toUpperCase();
			a.querySelector(".label").textContent = s.name;
			a.onclick = (e) => {
				e.preventDefault();
				if (e.target.closest(".rm")) {
					set("shortcuts", settings.shortcuts.filter((_, j) => j !== i));
					return;
				}
				go(active(), s.url);
			};
			return a;
		}),
		(() => {
			const b = document.createElement("a");
			b.className = "tile add glass";
			b.href = "#";
			b.innerHTML = '<span class="badge">+</span><span class="label">Add</span>';
			b.onclick = (e) => { e.preventDefault(); openSettings("browser"); addShortcutRow(); };
			return b;
		})()
	);
}

/* ---------- Home: greeting + clock ---------- */
function tickHome() {
	const now = new Date();
	const h = now.getHours();
	const part = h < 5 ? "Still up" : h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening";
	const name = settings.userName.trim();
	$("greeting").textContent = name ? `${part}, ${name}` : part;
	$("greeting").hidden = !settings.showGreeting;
	$("clock").hidden = !settings.showClock;
	$("clock").textContent = now.toLocaleTimeString([], { hour: "numeric", minute: "2-digit", hour12: !settings.clock24 });
}
setInterval(tickHome, 1000);

/* ---------- Toolbar events ---------- */
$("home-form").onsubmit = (e) => { e.preventDefault(); go(active(), $("home-input").value); $("home-input").value = ""; };
$("omni-form").onsubmit = (e) => { e.preventDefault(); go(active(), omni.value); omni.blur(); };
omni.addEventListener("focus", () => omni.select());
$("newtab").onclick = () => newTab();
$("back").onclick = () => active()?.frame?.back();
$("forward").onclick = () => active()?.frame?.forward();
$("reload").onclick = () => active()?.frame?.reload();
$("home-btn").onclick = () => active() && goHome(active());
$("cloak-now").onclick = () => { if (!openBlank()) toast("Pop-ups are blocked. Allow them for this site."); };

addEventListener("keydown", (e) => {
	if (!e.altKey) return;
	if (e.key === "t") { e.preventDefault(); newTab(); }
	else if (e.key === "w") { e.preventDefault(); closeTab(activeId); }
	else if (e.key === ",") { e.preventDefault(); openSettings(); }
	else if (e.key === "l") { e.preventDefault(); omni.focus(); }
});

/* ---------- Settings dialog ---------- */
const dlg = $("settings");

function openSettings(panel) {
	if (!dlg.open) dlg.showModal();
	if (panel) showPanel(panel);
	syncControls();
}

function showPanel(name) {
	dlg.querySelectorAll("[data-panel]").forEach((p) => (p.hidden = p.dataset.panel !== name));
	dlg.querySelectorAll("[data-nav]").forEach((b) => b.classList.toggle("on", b.dataset.nav === name));
}

dlg.querySelectorAll("[data-nav]").forEach((b) => (b.onclick = () => showPanel(b.dataset.nav)));
$("open-settings").onclick = () => openSettings();
$("close-settings").onclick = () => dlg.close();
dlg.addEventListener("click", (e) => { if (e.target === dlg) dlg.close(); });

// preset dropdown
$("preset-select").innerHTML = Object.entries(PRESETS)
	.map(([k, p]) => `<option value="${k}">${p.name}</option>`).join("");

// generic [data-key] binding
const readEl = (el) => (el.type === "checkbox" ? el.checked : el.type === "range" ? Number(el.value) : el.value);
function writeEl(el, v) {
	if (el.type === "checkbox") el.checked = !!v;
	else el.value = el.type === "color" ? v || currentTheme().accent : v ?? "";
}

dlg.querySelectorAll("[data-key]").forEach((el) => {
	el.addEventListener("input", () => set(el.dataset.key, readEl(el)));
});

function syncControls() {
	dlg.querySelectorAll("[data-key]").forEach((el) => writeEl(el, settings[el.dataset.key]));
	$("panic-key").value = settings.panicKey === " " ? "Space" : settings.panicKey;
	$("wisp-now").textContent = wispUrl();
	renderSwatches();
	renderShortcutEditor();
}

// theme swatches
function renderSwatches() {
	$("swatches").replaceChildren(
		...Object.entries(THEMES).map(([key, t]) => {
			const b = document.createElement("button");
			b.className = "swatch" + (settings.theme === key ? " on" : "");
			b.innerHTML = `<i style="background:linear-gradient(135deg,${t.bg2},${t.bg1} 55%,${t.accent})"></i><span>${t.name}</span>`;
			b.onclick = () => { set("accent", ""); set("theme", key); syncControls(); };
			return b;
		})
	);
}

$("reset-accent").onclick = () => { set("accent", ""); syncControls(); };

// shortcut editor
function renderShortcutEditor() {
	const box = $("shortcut-list");
	box.replaceChildren(
		...settings.shortcuts.map((s, i) => {
			const row = document.createElement("div");
			row.className = "sc-row";
			const name = Object.assign(document.createElement("input"), { type: "text", value: s.name, placeholder: "Name" });
			const url = Object.assign(document.createElement("input"), { type: "text", value: s.url, placeholder: "https://…" });
			const rm = Object.assign(document.createElement("button"), { className: "ghost danger", textContent: "Remove" });
			const save = () => {
				const list = settings.shortcuts.map((x, j) => (j === i ? { name: name.value, url: url.value } : x));
				set("shortcuts", list);
			};
			name.oninput = save;
			url.oninput = save;
			rm.onclick = () => { set("shortcuts", settings.shortcuts.filter((_, j) => j !== i)); renderShortcutEditor(); };
			row.append(name, url, rm);
			return row;
		})
	);
}

function addShortcutRow() {
	set("shortcuts", [...settings.shortcuts, { name: "", url: "https://" }]);
	renderShortcutEditor();
	const rows = $("shortcut-list").querySelectorAll(".sc-row");
	rows[rows.length - 1]?.querySelector("input")?.focus();
}
$("add-shortcut").onclick = addShortcutRow;

// panic key capture
$("panic-key").addEventListener("keydown", (e) => {
	e.preventDefault();
	if (e.key === "Tab" || e.key === "Escape") return;
	set("panicKey", e.key);
	$("panic-key").value = e.key === " " ? "Space" : e.key;
});

$("launch-blank").onclick = () => { if (!openBlank()) toast("Pop-ups are blocked. Allow them for this site."); };

// import / export / reset
$("export").onclick = () => {
	const a = Object.assign(document.createElement("a"), {
		href: URL.createObjectURL(new Blob([exportAll()], { type: "application/json" })),
		download: "apogee-settings.json",
	});
	a.click();
	URL.revokeObjectURL(a.href);
};
$("import").onclick = () => $("import-file").click();
$("import-file").onchange = async (e) => {
	const file = e.target.files[0];
	if (!file) return;
	try { replaceAll(JSON.parse(await file.text())); syncControls(); toast("Settings imported"); }
	catch { toast("That file isn't valid settings JSON"); }
	e.target.value = "";
};
$("reset").onclick = () => {
	if (confirm("Reset all settings to default?")) { resetAll(); syncControls(); toast("Settings reset"); }
};

/* ---------- Reacting to setting changes ---------- */
const stars = initStars($("bg"));
let transportTimer;

function refreshAll(key) {
	applyAppearance();
	if (key === "*" || ["theme", "accent", "bg", "starDensity", "starSpeed", "animations"].includes(key)) stars.refresh();
	if (key === "*" || key.startsWith("cloak")) applyCloak();
	if (key === "*" || key === "shortcuts") { renderTiles(); updateStar(); }
	tickHome();
	if (key === "*" || key === "transport" || key === "wispOverride") {
		clearTimeout(transportTimer);
		transportTimer = setTimeout(async () => {
			if (!proxyReady) return;
			$("wisp-now").textContent = wispUrl();
			await reloadTransport();
			toast("Connection updated");
		}, 700);
	}
}
onChange(refreshAll);

/* ---------- Startup ---------- */
applyAppearance();
applyCloak();
renderTiles();
tickHome();
installPanic();
installLeaveGuard();
newTab();
stars.refresh();

// ?goto= opens a link that tried to leave the proxy
const goto = params.get("goto");
if (goto) go(active(), goto);

// Cloak on first click, if enabled (not when already inside a cloaked tab)
if (settings.autoBlank && window === window.top && !params.has("cloaked") && !sessionStorage.getItem("apogee:blanked")) {
	addEventListener("pointerdown", () => {
		try { sessionStorage.setItem("apogee:blanked", "1"); } catch {}
		openBlank();
	}, { once: true });
}
