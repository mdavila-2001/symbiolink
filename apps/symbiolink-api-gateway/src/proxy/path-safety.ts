const DOT_SEGMENT = /(^|[/\\])(\.|%2e){1,2}([/\\]|$)/i;

// fetch() resolves dot segments (also when percent-encoded or written with
// backslashes), which would let a "public" prefix reach a private route.
export function hasDotSegments(pathname: string): boolean {
  return DOT_SEGMENT.test(pathname);
}
