export function getMapNavigation(locationUrl: string | null, address: string | null) {
  const coordinates = extractCoordinates(locationUrl);
  const destination = coordinates ?? address?.trim();
  if (!destination) return null;

  const encoded = encodeURIComponent(destination);
  return {
    waze: coordinates
      ? `https://waze.com/ul?ll=${encoded}&navigate=yes`
      : `https://waze.com/ul?q=${encoded}&navigate=yes`,
    neshan: `https://neshan.org/maps?destination=${encoded}`,
    balad: `https://balad.ir/?destination=${encoded}`,
  };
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
