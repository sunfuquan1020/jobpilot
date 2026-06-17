/**
 * Substitute `{name}` placeholders in a translation string.
 *
 * Uses split/join rather than String.replace so that (a) every occurrence of a
 * placeholder is replaced, not just the first, and (b) regex metacharacters in
 * the substituted value are treated literally.
 */
export function interpolate(
  template: string,
  vars?: Record<string, string | number>,
): string {
  if (!vars) return template
  let out = template
  for (const [name, value] of Object.entries(vars)) {
    out = out.split(`{${name}}`).join(String(value))
  }
  return out
}
