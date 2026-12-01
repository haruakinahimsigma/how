import { settings, PRESETS } from "./settings.js";

function cloakInfo() {
	if (settings.cloakPreset === "custom") {
		return { title: settings.cloakTitle || "Apogee", icon: settings.cloakIcon || "/icon.svg" };
	}
	return PRESETS[settings.cloakPreset] ?? PRESETS.none;
}

// Changes this tab's title and icon
export function applyCloak() {
	const { title, icon } = cloakInfo();
	document.title = title;
	let link = document.getElementById("favicon");
	if (!link) {
		link = document.createElement("link");
		link.id = "favicon";
		link.rel = "icon";
		document.head.appendChild(link);
	}
	link.removeAttribute("type");
	link.href = icon;
}

// Opens the site inside an about:blank tab so the address bar shows nothing.
// Must be called from a click/keypress or the browser will block the popup.
export function openBlank() {
	const w = window.open("about:blank", "_blank");
	if (!w) return false;
	const { title, icon } = cloakInfo();
	const doc = w.document;
	doc.title = title;
	const link = doc.createElement("link");
	link.rel = "icon";
	link.href = new URL(icon, location.href).href;
	doc.head.appendChild(link);
	doc.body.style.cssText = "margin:0;height:100vh;background:#000;overflow:hidden";
	const f = doc.createElement("iframe");
	f.src = location.origin + "/?cloaked=1";
	f.style.cssText = "border:0;width:100%;height:100%";
	f.allow = "fullscreen; clipboard-read; clipboard-write";
	doc.body.appendChild(f);
	if (settings.redirectOriginal && settings.panicUrl) location.replace(settings.panicUrl);
	return true;
}

export function panic() {
	const url = settings.panicUrl || "https://classroom.google.com";
	try { window.top.location.replace(url); } catch { location.replace(url); }
}

function isTyping(e) {
	const t = e.target;
	return t && (t.tagName === "INPUT" || t.tagName === "TEXTAREA" || t.isContentEditable);
}

export function handlePanicKey(e) {
	if (!settings.panicKey || isTyping(e)) return;
	if (e.key === settings.panicKey) { e.preventDefault(); panic(); }
}

export function installPanic() {
	addEventListener("keydown", handlePanicKey);
}

export function installLeaveGuard() {
	addEventListener("beforeunload", (e) => {
		if (settings.confirmLeave) { e.preventDefault(); e.returnValue = ""; }
	});
}
