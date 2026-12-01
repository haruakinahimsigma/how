import http from "node:http";
import { server as wisp } from "@mercuryworkshop/wisp-js/server";

// Keep these false so users can't reach your server's internal network
wisp.options.allow_private_ips = false;
wisp.options.allow_loopback_ips = false;

// Comma-separated list of sites allowed to use this backend, e.g.
// ALLOWED_ORIGINS=https://my-proxy.pages.dev,https://example.com
// Leave empty to allow any site (not recommended for a public server).
const allowed = (process.env.ALLOWED_ORIGINS || "")
	.split(",")
	.map((s) => s.trim().replace(/\/$/, ""))
	.filter(Boolean);

const server = http.createServer((req, res) => {
	// Plain HTTP answer so hosting platforms can health-check the service
	res.writeHead(200, { "Content-Type": "text/plain" });
	res.end("Wisp server is running.\n");
});

server.on("upgrade", (req, socket, head) => {
	const origin = (req.headers.origin || "").replace(/\/$/, "");
	const pathOk = req.url && req.url.startsWith("/wisp/");
	const originOk = allowed.length === 0 || allowed.includes(origin);

	if (!pathOk || !originOk) {
		socket.write("HTTP/1.1 403 Forbidden\r\nConnection: close\r\n\r\n");
		socket.destroy();
		return;
	}
	wisp.routeRequest(req, socket, head);
});

const PORT = process.env.PORT || 4040;
server.listen(PORT, () => console.log(`Wisp server listening on port ${PORT}`));
