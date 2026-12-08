import "server-only";

const RESERVED_PATHS = new Set([
  "p",
  "reel",
  "reels",
  "stories",
  "explore",
  "accounts",
  "direct",
  "tv",
]);

export type InstagramPost = {
  caption: string;
  imageUrl: string;
  isVideo: boolean;
};

export type InstagramProfileSnapshot = {
  username: string;
  profileUrl: string;
  fullName: string;
  biography: string;
  posts: InstagramPost[];
  text: string;
  images: string[];
  source: "profile" | "reader";
};

/** «@name»، «name» و لینک کامل پیج را به شناسهٔ پیج تبدیل می‌کند. */
export function normalizeInstagramUsername(input: string): string | null {
  const value = input.trim().replace(/^@/, "");
  if (!value) return null;
  if (/^[A-Za-z0-9._]{1,60}$/.test(value)) {
    return RESERVED_PATHS.has(value.toLowerCase()) ? null : value;
  }
  const withScheme = /^https?:\/\//i.test(value) ? value : `https://${value}`;
  const match =
    /^https?:\/\/(?:www\.)?instagram\.com\/([A-Za-z0-9._]{1,60})\/?(?:[?#].*)?$/i.exec(
      withScheme,
    );
  if (!match) return null;
  const handle = match[1];
  return RESERVED_PATHS.has(handle.toLowerCase()) ? null : handle;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value : "";
}

function readPost(node: unknown): InstagramPost | null {
  if (!node || typeof node !== "object") return null;
  const data = node as Record<string, unknown>;
  const captions = data.edge_media_to_caption;
  let caption = "";
  if (captions && typeof captions === "object") {
    const edges = (captions as Record<string, unknown>).edges;
    if (Array.isArray(edges)) {
      const first = edges[0];
      if (first && typeof first === "object") {
        const edgeNode = (first as Record<string, unknown>).node;
        if (edgeNode && typeof edgeNode === "object") {
          caption = asText((edgeNode as Record<string, unknown>).text);
        }
      }
    }
  }
  return {
    caption,
    imageUrl: asText(data.display_url),
    isVideo: data.is_video === true,
  };
}

/**
 * خواندن صفحهٔ عمومی اینستاگرام. اول از پاسخ عمومی وب‌سایت امتحان می‌شود،
 * اگر اینستاگرام پاسخ نداد، متن صفحه با یک سرویس خواندن متن گرفته می‌شود.
 * مرورگر واقعی روی سرور اجرا نمی‌شود؛ این خواندن فقط متن و عکس عمومی است.
 */
export async function readInstagramProfilePage(
  username: string,
  options: { apifyToken?: string | null } = {},
): Promise<InstagramProfileSnapshot> {
  const profileUrl = `https://www.instagram.com/${username}/`;
  const token = options.apifyToken?.trim();
  if (token) {
    return await readThroughApify(username, profileUrl, token);
  }
  try {
    return await readPublicProfile(username, profileUrl);
  } catch {
    return await readThroughTextReader(username, profileUrl);
  }
}

/**
 * خواندن پیج با سرویس Apify. اینستاگرام درخواست‌های سرور بدون کوکی را مسدود
 * می‌کند؛ این مسیر تنها راه پایدار خواندن مطلب عمومی پیج است و به توکن نیاز دارد.
 */
async function readThroughApify(
  username: string,
  profileUrl: string,
  token: string,
): Promise<InstagramProfileSnapshot> {
  const response = await fetch(
    `https://api.apify.com/v2/acts/apify~instagram-scraper/run-sync-get-dataset-items?token=${encodeURIComponent(token)}`,
    {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        directUrls: [profileUrl],
        resultsType: "posts",
        resultsLimit: 12,
        addParentData: false,
      }),
      cache: "no-store",
      signal: AbortSignal.timeout(50_000),
    },
  );
  if (!response.ok) {
    throw new Error(
      response.status === 401
        ? "توکن سرویس خواندن پیج اینستاگرام پذیرفته نشد."
        : `سرویس خواندن پیج پاسخ نداد (${response.status}).`,
    );
  }
  const payload: unknown = await response.json();
  if (!Array.isArray(payload)) {
    throw new Error("سرویس خواندن پیج دادهٔ درست برنگرداند.");
  }
  const posts = payload
    .map((item: unknown): InstagramPost | null => {
      if (!item || typeof item !== "object") return null;
      const data = item as Record<string, unknown>;
      const caption = asText(data.caption);
      const imageUrl = asText(data.displayUrl) || asText(data.thumbnailSrc);
      if (!caption && !imageUrl) return null;
      return {
        caption,
        imageUrl,
        isVideo: data.type === "Video" || Boolean(asText(data.videoUrl)),
      };
    })
    .filter((post): post is InstagramPost => post !== null);
  const owner = payload
    .map((item: unknown) =>
      item && typeof item === "object"
        ? asText((item as Record<string, unknown>).ownerFullName)
        : "",
    )
    .find(Boolean) ?? "";
  const text = [
    `پیج: @${username}`,
    owner ? `نام: ${owner}` : "",
    ...posts
      .map((post, index) => (post.caption ? `مطلب ${index + 1}: ${post.caption}` : ""))
      .filter(Boolean),
  ]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 12000);
  if (!posts.length) {
    throw new Error("مطلبی روی این پیج پیدا نشد.");
  }
  return {
    username,
    profileUrl,
    fullName: owner,
    biography: "",
    posts,
    text,
    images: posts.map((post) => post.imageUrl).filter(Boolean).slice(0, 12),
    source: "profile",
  };
}

async function readPublicProfile(
  username: string,
  profileUrl: string,
): Promise<InstagramProfileSnapshot> {
  const response = await fetch(
    `https://www.instagram.com/api/v1/users/web_profile_info/?username=${encodeURIComponent(username)}`,
    {
      headers: {
        accept: "application/json",
        "x-ig-app-id": "936619743392459",
        "user-agent": "Mozilla/5.0 (compatible; SKTeamContentBot/1.0)",
      },
      cache: "no-store",
      signal: AbortSignal.timeout(12_000),
    },
  );
  if (!response.ok) throw new Error(`پاسخ ${response.status}`);
  const payload = (await response.json()) as {
    data?: { user?: Record<string, unknown> };
  };
  const user = payload.data?.user;
  if (!user) throw new Error("پیج برگردانده نشد.");
  const media = user.edge_owner_to_timeline_media;
  const edges =
    media && typeof media === "object"
      ? (media as Record<string, unknown>).edges
      : null;
  const posts = (Array.isArray(edges) ? edges : [])
    .map((edge) =>
      edge && typeof edge === "object"
        ? readPost((edge as Record<string, unknown>).node)
        : null,
    )
    .filter((post): post is InstagramPost => post !== null)
    .slice(0, 24);
  if (!posts.length) throw new Error("مطلبی روی پیج پیدا نشد.");
  const fullName = asText(user.full_name);
  const biography = asText(user.biography);
  const text = [
    `پیج: @${username}`,
    fullName ? `نام: ${fullName}` : "",
    biography ? `بیو: ${biography}` : "",
    ...posts
      .map((post, index) => (post.caption ? `مطلب ${index + 1}: ${post.caption}` : ""))
      .filter(Boolean),
  ]
    .filter(Boolean)
    .join("\n\n")
    .slice(0, 12000);
  return {
    username,
    profileUrl,
    fullName,
    biography,
    posts,
    text,
    images: posts.map((post) => post.imageUrl).filter(Boolean).slice(0, 12),
    source: "profile",
  };
}

async function readThroughTextReader(
  username: string,
  profileUrl: string,
): Promise<InstagramProfileSnapshot> {
  const response = await fetch(`https://r.jina.ai/${profileUrl}`, {
    headers: { accept: "text/plain" },
    cache: "no-store",
    signal: AbortSignal.timeout(20_000),
  });
  if (!response.ok) {
    throw new Error(
      `اینستاگرام صفحهٔ @${username} را برای خواندن باز نکرد (${response.status}).`,
    );
  }
  const raw = await response.text();
  const text = raw.replace(/\r/g, "").replace(/\n{3,}/g, "\n\n").trim();
  const lower = text.toLowerCase();
  const looksLikeLogin =
    text.length < 600 &&
    (lower.includes("log in") || lower.includes("login") || text.includes("ورود"));
  if (!text || looksLikeLogin) {
    throw new Error(
      "اینستاگرام صفحهٔ این پیج را برای خواندن باز نکرد. آدرس پیج را بررسی کن یا چند دقیقه بعد دوباره امتحان کن.",
    );
  }
  const images = [
    ...new Set(
      [...raw.matchAll(/]\((https?:\/\/[^)\s]+)\)/g)].map((match) => match[1]),
    ),
  ].slice(0, 12);
  return {
    username,
    profileUrl,
    fullName: "",
    biography: "",
    posts: [],
    text: text.slice(0, 12000),
    images,
    source: "reader",
  };
}
