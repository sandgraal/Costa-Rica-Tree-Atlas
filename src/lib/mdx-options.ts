/**
 * How species pages compile their MDX.
 *
 * Since version 6, next-mdx-remote removes every `{...}` expression unless told
 * otherwise. Our content passes tables, ratings and flags that way
 * (`rows={[...]}`, `value={85}`), so with the default they render empty without
 * any error. The content is this repository's own reviewed MDX, never user
 * input. `blockDangerousJS` stays on.
 */
export const MDX_JS_OPTIONS = {
  blockJS: false,
  blockDangerousJS: true,
} as const;
