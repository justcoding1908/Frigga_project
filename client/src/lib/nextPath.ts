/** Returns a safe in-app path from a ?next= value, or '/' (rejects absolute and protocol-relative URLs). */
export function safeNext(next: string | null): string {
  if (!next || !next.startsWith('/') || next.startsWith('//') || next.includes('\\')) return '/';
  return next;
}
