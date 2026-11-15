/**
 * Keep Latin/technical runs intact inside Arabic sentences.
 *
 * A title such as "أساسيات C#: ..." otherwise lets the bidi algorithm move the
 * "#" to the wrong side of "C#". Unicode isolate markers are invisible and do
 * not change the stored content.
 */
const LTR_RUN = /[A-Za-z][A-Za-z0-9_#?+/.:\\-]*(?:[ \t]+[A-Za-z0-9_#?+/.:\\-]+)*/g;

export function isolateLtr(value: string): string {
  return value.replace(LTR_RUN, (run) => `\u2066${run}\u2069`);
}
