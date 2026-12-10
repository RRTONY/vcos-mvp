// Sanitising text that came from a monitored page (console errors, URLs...) before it is stored or posted to Slack.

// Strips control characters and newlines, collapses whitespace, caps the length. No escaping.
export function strip(input: unknown, max = 220): string {
  const s = String(input ?? "")
    .replace(/[\u0000-\u001f\u007f-\u009f\u2028\u2029]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  return s.length > max ? s.slice(0, Math.max(0, max - 1)) + "…" : s;
}

// Slack-safe: strip() plus escape & < > (so <!channel>, <@U1>, <url|x> cannot form), neutralise @ and backticks.
// Idempotent: an already escaped &amp; &lt; &gt; is left alone, so cleaning twice does not double-escape.
export function clean(input: unknown, max = 220): string {
  const s = strip(input, max)
    .replace(/&(?!amp;|lt;|gt;)/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/@(?=[\w!])/g, "@\u200b") // mention-like @ only; "@ 375px" in check titles stays readable
    .replace(/`/g, "'");
  return s;
}
