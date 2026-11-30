const HTTP_PROTOCOLS = new Set(['http:', 'https:']);

export function safeExternalHttpUrl(value) {
  const candidate = String(value ?? '').trim();
  if (!candidate || candidate.length > 2048) return '';

  try {
    const url = new URL(candidate);
    if (!HTTP_PROTOCOLS.has(url.protocol) || !url.hostname || url.username || url.password) return '';
    return url.href;
  } catch {
    return '';
  }
}
