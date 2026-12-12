/** Returns a safe in-app path from a ?next= value, or '/' (rejects absolute and protocol-relative URLs). */
export function safeNext(next: string | null): string {
  // Browsers strip tabs and newlines from URLs, so '/\t/host' would become '//host'.
  if (!next || !next.startsWith('/') || next.startsWith('//') || /[\\\x00-\x1f]/.test(next)) return '/';
  return next;
}
