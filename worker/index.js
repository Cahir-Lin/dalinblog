const COOKIE_NAME = "cahirlin_auth";
const SESSION_MAX_AGE = 60 * 60 * 24 * 30; // 30 days
const PUBLIC_PATHS = new Set(["/favicon.svg"]);

const encoder = new TextEncoder();

function base64UrlEncode(bytes) {
	let binary = "";
	for (let i = 0; i < bytes.length; i++) {
		binary += String.fromCharCode(bytes[i]);
	}
	return btoa(binary).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
}

function timingSafeEqualBytes(a, b) {
	if (a.length !== b.length) return false;
	let diff = 0;
	for (let i = 0; i < a.length; i++) {
		diff |= a[i] ^ b[i];
	}
	return diff === 0;
}

async function sha256(text) {
	const digest = await crypto.subtle.digest("SHA-256", encoder.encode(text));
	return new Uint8Array(digest);
}

async function signValue(password, value) {
	const key = await crypto.subtle.importKey(
		"raw",
		encoder.encode(`cahirlin-auth-key-v1:${password}`),
		{ name: "HMAC", hash: "SHA-256" },
		false,
		["sign"],
	);
	const sig = await crypto.subtle.sign("HMAC", key, encoder.encode(`cahirlin-session-v1:${value}`));
	return base64UrlEncode(new Uint8Array(sig));
}

function parseCookies(cookieHeader) {
	const result = {};
	if (!cookieHeader) return result;
	for (const part of cookieHeader.split(";")) {
		const idx = part.indexOf("=");
		if (idx === -1) continue;
		const key = part.slice(0, idx).trim();
		const val = part.slice(idx + 1).trim();
		result[key] = val;
	}
	return result;
}

function sanitizeNextPath(raw) {
	if (typeof raw !== "string" || !raw.startsWith("/")) return "/";
	if (raw.startsWith("//") || raw.startsWith("/\\") || raw.startsWith("/__auth/")) return "/";
	return raw;
}

function escapeHtml(str) {
	return String(str)
		.replace(/&/g, "&amp;")
		.replace(/</g, "&lt;")
		.replace(/>/g, "&gt;")
		.replace(/"/g, "&quot;")
		.replace(/'/g, "&#39;");
}

async function isAuthenticated(request, password) {
	const cookies = parseCookies(request.headers.get("Cookie"));
	const token = cookies[COOKIE_NAME];
	if (!token) return false;
	const parts = token.split(".");
	if (parts.length !== 2) return false;
	const [expStr, sig] = parts;
	const exp = Number(expStr);
	if (!Number.isInteger(exp) || exp <= Math.floor(Date.now() / 1000)) return false;
	const expectedSig = await signValue(password, expStr);
	return timingSafeEqualBytes(encoder.encode(sig), encoder.encode(expectedSig));
}

async function createSessionCookie(password, isHttps) {
	const expStr = String(Math.floor(Date.now() / 1000) + SESSION_MAX_AGE);
	const sig = await signValue(password, expStr);
	const parts = [
		`${COOKIE_NAME}=${expStr}.${sig}`,
		"Path=/",
		`Max-Age=${SESSION_MAX_AGE}`,
		"HttpOnly",
		"SameSite=Lax",
	];
	if (isHttps) parts.push("Secure");
	return parts.join("; ");
}

function clearSessionCookie(isHttps) {
	const parts = [
		`${COOKIE_NAME}=`,
		"Path=/",
		"Max-Age=0",
		"HttpOnly",
		"SameSite=Lax",
	];
	if (isHttps) parts.push("Secure");
	return parts.join("; ");
}

function renderLockPage(nextPath, errorMessage = "") {
	const safeNext = escapeHtml(sanitizeNextPath(nextPath));
	const errorHtml = errorMessage
		? `<p class="error" role="alert">${escapeHtml(errorMessage)}</p>`
		: "";

	const html = `<!doctype html>
<html lang="zh-CN">
<head>
	<meta charset="utf-8" />
	<meta name="viewport" content="width=device-width,initial-scale=1" />
	<meta name="robots" content="noindex, nofollow" />
	<link rel="icon" type="image/svg+xml" href="/favicon.svg" />
	<title>Cahirlin's blog · 访问验证</title>
	<script>
		(function () {
			try {
				var saved = localStorage.getItem('theme');
				var theme = (saved === 'dark' || saved === 'light')
					? saved
					: (window.matchMedia('(prefers-color-scheme: dark)').matches ? 'dark' : 'light');
				document.documentElement.setAttribute('data-theme', theme);
			} catch (_) {}
		})();
	</script>
	<style>
		:root {
			--bg: #faf9f6;
			--card: #faf9f6;
			--input-bg: #ffffff;
			--border: #e8e6e1;
			--border-strong: #cfccc3;
			--text: #18181b;
			--muted: #71717a;
			--accent: #18181b;
			--accent-fg: #faf9f6;
			--danger: #b42318;
			--font: -apple-system, BlinkMacSystemFont, "PingFang SC", "Hiragino Sans GB",
				"Microsoft YaHei", "Noto Sans SC", "Segoe UI", sans-serif;
		}
		:root[data-theme="dark"] {
			--bg: #111110;
			--card: #151513;
			--input-bg: #1c1c1a;
			--border: #272724;
			--border-strong: #3d3d37;
			--text: #ecebe6;
			--muted: #8e8d85;
			--accent: #ecebe6;
			--accent-fg: #111110;
			--danger: #f97066;
		}
		*, *::before, *::after { box-sizing: border-box; }
		html, body {
			margin: 0;
			min-height: 100%;
			background: var(--bg);
			color: var(--text);
			font-family: var(--font);
			-webkit-font-smoothing: antialiased;
		}
		body {
			min-height: 100vh;
			display: flex;
			align-items: center;
			justify-content: center;
			padding: 1.5rem;
		}
		.panel {
			width: 100%;
			max-width: 360px;
			padding: 2.25rem 2rem;
			border: 1px solid var(--border);
			border-radius: 14px;
			background: var(--card);
			text-align: center;
		}
		.lock-icon {
			width: 40px;
			height: 40px;
			margin: 0 auto 1.15rem;
			border-radius: 9999px;
			border: 1px solid var(--border);
			display: flex;
			align-items: center;
			justify-content: center;
			color: var(--muted);
		}
		h1 {
			margin: 0 0 0.4rem;
			font-size: 1.35rem;
			font-weight: 700;
			letter-spacing: -0.025em;
		}
		.subtitle {
			margin: 0 0 1.65rem;
			font-size: 0.9rem;
			color: var(--muted);
		}
		form {
			display: flex;
			flex-direction: column;
			gap: 0.85rem;
		}
		.field {
			position: relative;
		}
		input[type="password"],
		input[type="text"] {
			width: 100%;
			padding: 0.72rem 2.75rem 0.72rem 0.95rem;
			border-radius: 10px;
			border: 1px solid var(--border);
			background: var(--input-bg);
			color: var(--text);
			font-family: inherit;
			font-size: 0.925rem;
			outline: none;
			transition: border-color 0.15s ease;
		}
		input:focus {
			border-color: var(--border-strong);
		}
		.toggle-pw {
			position: absolute;
			top: 50%;
			right: 0.65rem;
			transform: translateY(-50%);
			border: 0;
			background: transparent;
			color: var(--muted);
			cursor: pointer;
			padding: 0.25rem;
			display: flex;
			align-items: center;
			justify-content: center;
		}
		.toggle-pw:hover {
			color: var(--text);
		}
		button[type="submit"] {
			width: 100%;
			padding: 0.72rem 1rem;
			border: 0;
			border-radius: 9999px;
			background: var(--accent);
			color: var(--accent-fg);
			font-family: inherit;
			font-size: 0.9rem;
			font-weight: 500;
			cursor: pointer;
			transition: opacity 0.15s ease;
		}
		button[type="submit"]:hover {
			opacity: 0.88;
		}
		.error {
			margin: 0.1rem 0 0;
			font-size: 0.825rem;
			color: var(--danger);
		}
		.hint {
			margin: 1.4rem 0 0;
			font-size: 0.75rem;
			color: var(--muted);
		}
	</style>
</head>
<body>
	<main class="panel">
		<div class="lock-icon" aria-hidden="true">
			<svg viewBox="0 0 24 24" width="18" height="18" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
				<rect width="18" height="11" x="3" y="11" rx="2" ry="2" />
				<path d="M7 11V7a5 5 0 0 1 10 0v4" />
			</svg>
		</div>
		<h1>Cahirlin's blog</h1>
		<p class="subtitle">welcome to my blog!</p>
		<form method="post" action="/__auth/login">
			<input type="hidden" name="next" value="${safeNext}" />
			<div class="field">
				<input
					id="password-input"
					name="password"
					type="password"
					placeholder="请输入访问密码"
					autocomplete="current-password"
					autofocus
					required
				/>
				<button type="button" class="toggle-pw" id="toggle-pw" aria-label="显示或隐藏密码">
					<svg viewBox="0 0 24 24" width="16" height="16" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round">
						<path d="M2 12s3-7 10-7 10 7 10 7-3 7-10 7-10-7-10-7Z" />
						<circle cx="12" cy="12" r="3" />
					</svg>
				</button>
			</div>
			<button type="submit">进入</button>
			${errorHtml}
		</form>
		<p class="hint">输入一次后 30 天内免重复验证</p>
	</main>
	<script>
		(function () {
			var input = document.getElementById('password-input');
			var btn = document.getElementById('toggle-pw');
			if (!input || !btn) return;
			btn.addEventListener('click', function () {
				input.type = input.type === 'password' ? 'text' : 'password';
				input.focus();
			});
		})();
	</script>
</body>
</html>`;

	return new Response(html, {
		status: 401,
		headers: {
			"Content-Type": "text/html; charset=utf-8",
			"Cache-Control": "no-store",
			"X-Content-Type-Options": "nosniff",
			"X-Frame-Options": "DENY",
			"X-Robots-Tag": "noindex, nofollow",
		},
	});
}

export default {
	async fetch(request, env) {
		const url = new URL(request.url);
		const isHttps = url.protocol === "https:";
		const configuredPassword =
			(typeof env.SITE_PASSWORD === "string" && env.SITE_PASSWORD) ||
			(typeof env.Password === "string" && env.Password) ||
			"";

		if (url.pathname === "/__auth/logout") {
			return new Response(null, {
				status: 303,
				headers: {
					Location: "/",
					"Set-Cookie": clearSessionCookie(isHttps),
					"Cache-Control": "no-store",
				},
			});
		}

		// 若未在 Cloudflare 后台设置 SITE_PASSWORD，则网站保持公开访问
		if (!configuredPassword) {
			if (url.pathname === "/__auth/login") {
				return Response.redirect(new URL("/", url).toString(), 303);
			}
			return env.ASSETS.fetch(request);
		}

		if (PUBLIC_PATHS.has(url.pathname)) {
			return env.ASSETS.fetch(request);
		}

		if (url.pathname === "/__auth/login" && request.method === "POST") {
			let submitted = "";
			let nextPath = "/";
			try {
				const formData = await request.formData();
				submitted = String(formData.get("password") ?? "");
				nextPath = sanitizeNextPath(String(formData.get("next") ?? "/"));
			} catch {
				return renderLockPage("/", "请求格式无效，请重试");
			}

			const [expectedHash, submittedHash] = await Promise.all([
				sha256(configuredPassword),
				sha256(submitted),
			]);

			if (timingSafeEqualBytes(expectedHash, submittedHash)) {
				const cookie = await createSessionCookie(configuredPassword, isHttps);
				return new Response(null, {
					status: 303,
					headers: {
						Location: nextPath,
						"Set-Cookie": cookie,
						"Cache-Control": "no-store",
					},
				});
			}

			return renderLockPage(nextPath, "密码不正确，请重试");
		}

		if (await isAuthenticated(request, configuredPassword)) {
			return env.ASSETS.fetch(request);
		}

		const nextPath = sanitizeNextPath(url.pathname + url.search);
		return renderLockPage(nextPath);
	},
};
