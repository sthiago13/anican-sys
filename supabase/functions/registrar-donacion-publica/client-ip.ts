// Resolución del origen usado para el rate limiting de donaciones públicas (issue #49).
//
// La landing (Vercel) llama a esta Edge Function server-to-server, por lo que la IP de
// conexión es la de salida de Vercel, compartida por todos los donantes. El proxy de la
// landing reenvía la IP real en `x-anican-client-ip` y se autentica con un secreto
// compartido en `x-anican-proxy-secret`. Solo se confía en la IP reenviada cuando el
// secreto coincide; en cualquier otro caso se usa la IP de conexión como antes.
//
// Este módulo es puro (sin `Deno.*`) para poder probarlo con `deno test` o `node --test`.

export const CLIENT_IP_HEADER = "x-anican-client-ip";
export const PROXY_SECRET_HEADER = "x-anican-proxy-secret";

/** Longitud mínima aceptada para DONATION_PROXY_SECRET (p. ej. `openssl rand -hex 32`). */
export const MIN_PROXY_SECRET_LENGTH = 32;

/** Longitud máxima de una IPv6 textual con IPv4 embebida. */
const MAX_IP_LENGTH = 45;

const IPV4_OCTET = /^(25[0-5]|2[0-4]\d|1\d\d|[1-9]?\d)$/;
const IPV6_GROUP = /^[0-9a-fA-F]{1,4}$/;

export function isValidIpv4(value: string): boolean {
  const parts = value.split(".");
  return parts.length === 4 && parts.every((part) => IPV4_OCTET.test(part));
}

export function isValidIpv6(value: string): boolean {
  if (value.length === 0 || value.length > MAX_IP_LENGTH) return false;

  const halves = value.split("::");
  if (halves.length > 2) return false;

  const toGroups = (half: string) => (half === "" ? [] : half.split(":"));
  const head = toGroups(halves[0]);
  const tail = halves.length === 2 ? toGroups(halves[1]) : [];
  const groups = [...head, ...tail];

  // Una IPv4 embebida solo puede ir al final y ocupa dos grupos.
  let groupCount = groups.length;
  const last = groups[groups.length - 1];
  if (last !== undefined && last.includes(".")) {
    if (!isValidIpv4(last)) return false;
    groups.pop();
    groupCount += 1;
  }

  if (!groups.every((group) => IPV6_GROUP.test(group))) return false;

  if (halves.length === 2) return groupCount <= 7;
  return groupCount === 8;
}

export function isValidIp(value: string): boolean {
  if (value.length === 0 || value.length > MAX_IP_LENGTH) return false;
  return value.includes(":") ? isValidIpv6(value) : isValidIpv4(value);
}

async function sha256(value: string): Promise<Uint8Array> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value));
  return new Uint8Array(digest);
}

/**
 * Compara dos cadenas en tiempo constante respecto a su contenido: se comparan los
 * digests SHA-256 (longitud fija) con un acumulador XOR, sin cortocircuito.
 */
export async function timingSafeEqualStrings(a: string, b: string): Promise<boolean> {
  const [digestA, digestB] = await Promise.all([sha256(a), sha256(b)]);
  let diff = 0;
  for (let i = 0; i < digestA.length; i++) diff |= digestA[i] ^ digestB[i];
  return diff === 0;
}

/** IP de la conexión entrante, tal como se calculaba antes del issue #49. */
export function getConnectionIp(headers: Headers): string {
  return headers.get("cf-connecting-ip")?.trim()
    || headers.get("x-real-ip")?.trim()
    || headers.get("x-forwarded-for")?.split(",")[0]?.trim()
    || "unknown";
}

export type ProxyRejectionReason = "weak_secret" | "invalid_secret" | "invalid_client_ip";

export interface ResolvedClientIp {
  ip: string;
  source: "proxy" | "connection";
  /** Motivo por el que se ignoró una petición que intentó usar el contrato de proxy. */
  reason?: ProxyRejectionReason;
}

/**
 * Determina el origen a limitar. Nunca incluye el secreto en el resultado, de modo que
 * es seguro registrar `source`/`reason` en logs.
 */
export async function resolveClientIp(
  headers: Headers,
  configuredSecret: string | undefined,
): Promise<ResolvedClientIp> {
  const connection = (reason?: ProxyRejectionReason): ResolvedClientIp => ({
    ip: getConnectionIp(headers),
    source: "connection",
    ...(reason ? { reason } : {}),
  });

  const providedSecret = headers.get(PROXY_SECRET_HEADER);
  if (!configuredSecret || providedSecret === null) return connection();
  if (configuredSecret.length < MIN_PROXY_SECRET_LENGTH) return connection("weak_secret");
  if (!(await timingSafeEqualStrings(providedSecret, configuredSecret))) return connection("invalid_secret");

  const forwardedIp = headers.get(CLIENT_IP_HEADER)?.trim() ?? "";
  if (!isValidIp(forwardedIp)) return connection("invalid_client_ip");

  return { ip: forwardedIp.toLowerCase(), source: "proxy" };
}
