// Links de navegação do entregador. Só o destino vai para o Maps/Waze: nunca o token do QR.

function coordinates(address) {
  const lat = Number(address?.latitude);
  const lng = Number(address?.longitude);
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  if (Math.abs(lat) > 90 || Math.abs(lng) > 180 || (lat === 0 && lng === 0)) return null;
  return `${lat},${lng}`;
}

function query(address) {
  return String(address?.navigationQuery || '').trim();
}

export function hasNavigationTarget(address) {
  return Boolean(coordinates(address) || query(address));
}

/** Coordenadas do endereço salvo do cliente primeiro; senão, o endereço em texto. */
export function courierGoogleMapsUrl(address) {
  const destination = coordinates(address) || query(address);
  if (!destination) return '';
  return `https://www.google.com/maps/dir/?api=1&destination=${encodeURIComponent(destination)}&travelmode=driving`;
}

export function courierWazeUrl(address) {
  const ll = coordinates(address);
  if (ll) return `https://www.waze.com/ul?ll=${encodeURIComponent(ll)}&navigate=yes`;
  const q = query(address);
  return q ? `https://www.waze.com/ul?q=${encodeURIComponent(q)}&navigate=yes` : '';
}

export function addressLines(address) {
  if (!address) return [];
  const street = [address.street, address.number].map((part) => String(part || '').trim()).filter(Boolean).join(', ');
  const first = [street, String(address.complement || '').trim()].filter(Boolean).join(' — ');
  const cityState = [address.city, address.state].map((part) => String(part || '').trim()).filter(Boolean).join('/');
  const second = [String(address.neighborhood || '').trim(), cityState].filter(Boolean).join(' · ');
  const reference = String(address.reference || '').trim();
  return [first, second, reference ? `Ref.: ${reference}` : ''].filter(Boolean);
}
