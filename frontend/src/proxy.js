import { Controller } from "@mercuryworkshop/scramjet-controller";
import LibcurlClient from "@mercuryworkshop/libcurl-transport";
import {
	HttpCachePlugin,
	UrlWatcherPlugin,
	CatchEscapedLinksPlugin,
} from "@mercuryworkshop/scramjet-utils";
import { settings } from "./settings.js";

let controller = null;

export function wispUrl() {
	return (
		settings.wispOverride.trim() ||
		import.meta.env.VITE_WISP_URL ||
		(location.protocol === "https:" ? "wss://" : "ws://") + location.host + "/wisp/"
	);
}

async function makeTransport() {
	const wisp = wispUrl();
	if (settings.transport === "epoxy") {
		try {
			const mod = await import("@mercuryworkshop/epoxy-transport");
			return new mod.default({ wisp });
		} catch (err) {
			console.warn("Epoxy failed to load, using libcurl instead:", err);
		}
	}
	return new LibcurlClient({ wisp });
}

async function getServiceWorker() {
	const registration = await navigator.serviceWorker.register("/sw.js");
	await navigator.serviceWorker.ready;
	return navigator.serviceWorker.controller ?? registration.active;
}

export async function initProxy() {
	controller = new Controller({
		serviceworker: await getServiceWorker(),
		transport: await makeTransport(),
	});
	await controller.wait();
}

export async function reloadTransport() {
	if (controller) controller.setTransport(await makeTransport());
}

export function attachFrame(iframe, onUrl) {
	const keep = new URLSearchParams(location.search).has("cloaked") ? "&cloaked=1" : "";
	return controller.createFrame(iframe, {
		plugins: [
			new HttpCachePlugin(),
			new UrlWatcherPlugin((url) => onUrl(String(url))),
			// "Open in new window" style links open another copy of Apogee on that page
			new CatchEscapedLinksPlugin(
				(url) => new URL(`/?goto=${encodeURIComponent(url.href)}${keep}`, location.origin)
			),
		],
	});
}
