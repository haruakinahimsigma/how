import { defineConfig } from "vite";
import { viteStaticCopy } from "vite-plugin-static-copy";
import { scramjetPath } from "@mercuryworkshop/scramjet/path";
import { controllerPath } from "@mercuryworkshop/scramjet-controller/path";

export default defineConfig({
	build: { target: "esnext" }, // top-level await
	plugins: [
		// Scramjet's files must be served from the SAME site as the page
		viteStaticCopy({
			structured: false,
			targets: [
				{ src: scramjetPath + "/*", dest: "scramjet" },
				{ src: controllerPath + "/*", dest: "controller" },
			],
		}),
	],
});
