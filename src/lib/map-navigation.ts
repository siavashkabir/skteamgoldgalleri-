export function getMapNavigation(locationUrl: string | null, address: string | null) {
  const coordinates = extractCoordinates(locationUrl);
  const destination = coordinates ?? address?.trim();
  if (!destination) return null;

  const encoded = encodeURIComponent(destination);
  const [latitude, longitude] = coordinates?.split(",") ?? [];
  return {
    waze: coordinates
      ? `https://waze.com/ul?ll=${encoded}&navigate=yes`
      : `https://waze.com/ul?q=${encoded}&navigate=yes`,
    neshan: coordinates
      ? `https://nshn.ir/?lat=${encodeURIComponent(latitude)}&lng=${encodeURIComponent(longitude)}`
      : `https://neshan.org/maps?destination=${encoded}`,
    balad: coordinates
      ? `https://balad.ir/location?latitude=${encodeURIComponent(latitude)}&longitude=${encodeURIComponent(longitude)}&zoom=17`
      : `https://balad.ir/?destination=${encoded}`,
    coordinates,
  };
}

export async function resolveMapNavigation(
  locationUrl: string | null,
  address: string | null,
) {
  const direct = getMapNavigation(locationUrl, address);
  if (!locationUrl || direct?.coordinates) return direct;

  try {
    const url = new URL(locationUrl);
    if (
      url.protocol !== "https:" ||
      !["maps.app.goo.gl", "goo.gl", "maps.google.com"].includes(url.hostname)
    ) {
      return direct;
    }
    const response = await fetch(url, {
      cache: "force-cache",
      redirect: "manual",
      signal: AbortSignal.timeout(4000),
    });
    const location = response.headers.get("location");
    if (!location) return direct;
    const resolvedUrl = new URL(location, url);
    if (
      resolvedUrl.protocol !== "https:" ||
      !["www.google.com", "maps.google.com"].includes(resolvedUrl.hostname)
    ) {
      return direct;
    }
    return getMapNavigation(resolvedUrl.toString(), address) ?? direct;
  } catch {
    return direct;
  }
}

function extractCoordinates(value: string | null): string | null {
  if (!value) return null;
  let url: URL;
  try {
    url = new URL(value);
  } catch {
    return null;
  }
  if (url.protocol !== "http:" && url.protocol !== "https:") return null;

  const pair = /^(-?\d+(?:\.\d+)?),\s*(-?\d+(?:\.\d+)?)$/;
  const embedded = /@(-?\d+(?:\.\d+)?),(-?\d+(?:\.\d+)?)(?:[,/]|$)/;
  const place = /!3d(-?\d+(?:\.\d+)?)!4d(-?\d+(?:\.\d+)?)/;
  const match =
    url.pathname.match(place) ??
    url.pathname.match(embedded) ??
    ["query", "q", "ll", "center"].map((key) => url.searchParams.get(key)?.trim().match(pair)).find(Boolean);
  if (!match) return null;
  const latitude = Number(match[1]);
  const longitude = Number(match[2]);
  if (Math.abs(latitude) > 90 || Math.abs(longitude) > 180) return null;
  return `${latitude},${longitude}`;
}
