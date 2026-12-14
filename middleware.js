// Opening one of the two pages sends Sergey a Telegram notice. Assets, redirects and unknown URLs pass through.
export const config = { matcher: ["/:path*"] };

// Codes in old resume links (sergeykudelin.com/?r=k7f2) name the company in the notice.
const RESUME_CODES = { k7f2: "Clay (clay.com)", s3n9: "Synthetic (synthetic.ai)" };
const CANONICAL_ORIGIN = "https://sergeykudelin.com";
const PRODUCTION_HOSTS = new Set([
  "sergeykudelin.com", "www.sergeykudelin.com", "sergeykudelin-portfolio.vercel.app",
]);
const PAGE_PATHS = new Set([
  "/", "/index.html",
  "/fredrin", "/fredrin/", "/fredrin/index.html",
]);

function clean(value, length = 180) {
  return String(value || "").replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]/g, " ").trim().slice(0, length);
}

function decodeCity(value) {
  try { return clean(decodeURIComponent(value || "")); }
  catch { return clean(value); }
}

function referrerSource(value) {
  try {
    const referrer = new URL(value);
    if (referrer.protocol === "https:" || referrer.protocol === "http:") {
      return clean(`${referrer.origin}${referrer.pathname}`, 350);
    }
  } catch { /* A hidden or malformed referrer is normal. */ }
  return "не указан (прямой переход или источник скрыт)";
}

function browserDevice(ua) {
  const browser = /Edg(?:e|A|iOS)?\//i.test(ua) ? "Edge"
    : /OPR\/|Opera/i.test(ua) ? "Opera"
    : /SamsungBrowser\//i.test(ua) ? "Samsung Internet"
    : /Firefox\/|FxiOS\//i.test(ua) ? "Firefox"
    : /Chrome\/|CriOS\//i.test(ua) ? "Chrome"
    : /Safari\//i.test(ua) ? "Safari"
    : /curl/i.test(ua) ? "curl"
    : /wget/i.test(ua) ? "wget"
    : "не определён";
  const device = /iPad|Tablet|Android(?!.*Mobile)/i.test(ua) ? "планшет"
    : /Mobile|iPhone|iPod|Windows Phone/i.test(ua) ? "телефон" : "компьютер";
  return `${browser}, ${device}`;
}

function isSpeculative(request) {
  return ["purpose", "sec-purpose", "x-purpose", "x-moz"].some((name) =>
    /prefetch|prerender/i.test(request.headers.get(name) || ""));
}

function isBot(ua) {
  return /bot\b|crawler|spider|slurp|bingpreview|facebookexternalhit|facebot|whatsapp|skypeuripreview|headlesschrome|curl|wget|httpie|python-requests|go-http-client|lighthouse|pagespeed|uptimerobot/i.test(ua);
}

function notificationText(request, url, ua) {
  const h = request.headers;
  const location = [decodeCity(h.get("x-vercel-ip-city")), clean(h.get("x-vercel-ip-country-region")), clean(h.get("x-vercel-ip-country"))].filter(Boolean).join(", ") || "не определено";
  const time = new Intl.DateTimeFormat("ru-RU", {
    timeZone: "America/New_York", dateStyle: "short", timeStyle: "medium",
  }).format(new Date());
  const marker = url.searchParams.get("notification_test") === "1" ? "[TEST] " : "";
  const campaign = ["utm_source", "utm_medium", "utm_campaign"]
    .map((key) => [key, clean(url.searchParams.get(key), 100)])
    .filter(([, value]) => value)
    .map(([key, value]) => `${key}=${value}`).join("; ");
  return [
    `${marker}${isBot(ua) ? "🤖 Бот / предпросмотр" : "👀 Посетитель"} · портфолио`,
    "Действие: Переход на страницу",
    `Куда: ${CANONICAL_ORIGIN}${clean(url.pathname, 350)}`,
    `Откуда: ${referrerSource(h.get("referer"))}`,
    ...(campaign ? [`Кампания: ${campaign}`] : []),
    ...(RESUME_CODES[url.searchParams.get("r")] ? [`Ссылка из резюме: ${RESUME_CODES[url.searchParams.get("r")]}`] : []),
    `Место (примерно): ${location}`,
    `Браузер и устройство: ${browserDevice(ua)}`,
    `Время: ${time} ET`,
  ].join("\n");
}

const delay = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

async function sendTelegram(token, chatId, text) {
  for (let attempt = 0; attempt < 2; attempt += 1) {
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 4000);
    let retryMs = null;
    try {
      const response = await fetch(`https://api.telegram.org/bot${token}/sendMessage`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({ chat_id: chatId, text, link_preview_options: { is_disabled: true } }),
        signal: controller.signal,
      });
      const result = await response.json();
      if (response.ok && result.ok === true) {
        if (text.startsWith("[TEST] ")) {
          const messageId = Number(result.result?.message_id);
          console.info("Portfolio Telegram test delivered", {
            messageId: Number.isSafeInteger(messageId) ? messageId : null,
          });
        }
        return;
      }
      const code = Number(result.error_code) || response.status;
      const retryAfter = Number(result.parameters?.retry_after);
      if (attempt === 0 && code === 429 && Number.isFinite(retryAfter) && retryAfter >= 0 && retryAfter <= 3) {
        retryMs = Math.max(250, retryAfter * 1000);
      } else if (attempt === 0 && code >= 500) {
        retryMs = 500;
      } else {
        console.warn("Portfolio Telegram notification failed", { code });
      }
    } catch {
      // Never log the exception: fetch errors may contain the URL and bot token.
      if (attempt === 0) retryMs = 500;
      else console.warn("Portfolio Telegram notification failed", { reason: "network-or-timeout" });
    } finally {
      clearTimeout(timeout);
    }
    if (retryMs === null) return;
    await delay(retryMs);
  }
}

function keepAlive(context, promise) {
  if (typeof context?.waitUntil === "function") {
    context.waitUntil(promise);
    return;
  }
  return promise;
}

export default async function middleware(request, context) {
  const url = new URL(request.url);
  const response = new Response(null, { headers: { "x-middleware-next": "1" } });
  if (request.method !== "GET" || isSpeculative(request)) return response;

  const token = process.env.PORTFOLIO_TELEGRAM_BOT_TOKEN?.trim();
  const chatId = process.env.PORTFOLIO_TELEGRAM_CHAT_ID?.trim();
  if (token && chatId && PRODUCTION_HOSTS.has(url.hostname) && PAGE_PATHS.has(url.pathname)) {
    const ua = request.headers.get("user-agent") || "";
    await keepAlive(context, sendTelegram(token, chatId, notificationText(request, url, ua)));
  }
  return response;
}
