import { settings } from "./settings.js";

export function initStars(canvas) {
	const ctx = canvas.getContext("2d");
	const reduced = matchMedia("(prefers-reduced-motion: reduce)");
	let w = 0, h = 0, field = [], raf = 0, color = "#fff";

	function build() {
		const dpr = devicePixelRatio || 1;
		w = canvas.width = innerWidth * dpr;
		h = canvas.height = innerHeight * dpr;
		color = getComputedStyle(document.documentElement).getPropertyValue("--text").trim() || "#fff";
		const count = Math.floor((innerWidth * innerHeight) / (16000 - settings.starDensity * 1400));
		const speed = settings.starSpeed / 3;
		field = Array.from({ length: count }, () => ({
			x: Math.random() * w,
			y: Math.random() * h,
			r: (Math.random() * 1.2 + 0.3) * dpr,
			s: (Math.random() * 0.12 + 0.02) * speed * dpr,
			a: Math.random() * 0.6 + 0.3,
		}));
	}

	function frame() {
		ctx.clearRect(0, 0, w, h);
		if (settings.bg !== "stars") { raf = 0; return; }
		ctx.fillStyle = color;
		const moving = settings.animations && !reduced.matches;
		for (const p of field) {
			ctx.globalAlpha = p.a;
			ctx.beginPath();
			ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
			ctx.fill();
			if (moving) {
				p.y -= p.s;
				if (p.y < -2) { p.y = h + 2; p.x = Math.random() * w; }
			}
		}
		raf = moving ? requestAnimationFrame(frame) : 0;
	}

	function refresh() {
		cancelAnimationFrame(raf);
		build();
		frame();
	}

	addEventListener("resize", refresh);
	refresh();
	return { refresh };
}
