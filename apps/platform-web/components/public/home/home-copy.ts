/**
 * Homepage-only copy for the online-math-prep homepage (2026-10 redesign;
 * hero wording for parents, owner 2026-12-15).
 *
 * Shared positioning stays in lib/seo/platform-positioning.ts and is NOT
 * duplicated here: the SEO title, the meta description, the /about page's
 * audience line and every product label keep reading from there. Since
 * 2026-12-15 the homepage hero shows its own description (below) instead of
 * the meta description sentence and the audience box; the metadata itself is
 * unchanged. Only words that exist on this page live here.
 *
 * Truthfulness rules: no statistics, no testimonials, no feature the products
 * do not have. The worked problem is an example, labelled as one.
 */

export const HOME_EYEBROW = "Online math prep · Grades 1–12";
export const HOME_HEADLINE_LEAD = "Help your child ";
// The comma rides inside the mark so accessible-name spacing between the runs
// can only ever fall where the sentence already has a space.
export const HOME_HEADLINE_MARK = "understand math,";
export const HOME_HEADLINE_TAIL = " step by step.";
export const HOME_HEADLINE = HOME_HEADLINE_LEAD + HOME_HEADLINE_MARK + HOME_HEADLINE_TAIL;

/** The supporting line straight under the H1 (a paragraph, not a heading). */
export const HOME_SUBHEADLINE = "Online math prep that shows the thinking behind every answer.";

/**
 * The hero description, in runs: `emphasis` runs get a subtle weight and colour
 * lift (school stages and the grade range), nothing more.
 */
export const HOME_DESCRIPTION_RUNS = [
  { text: "Build math confidence from " },
  { text: "elementary school", emphasis: true },
  { text: " through " },
  { text: "middle school", emphasis: true },
  { text: " and " },
  { text: "high school", emphasis: true },
  { text: " with interactive lessons, animated explanations, guided practice, engaging math games, and printable worksheets for " },
  { text: "Grades 1–12", emphasis: true },
  { text: "." }
] as const;
export const HOME_DESCRIPTION = HOME_DESCRIPTION_RUNS.map((run) => run.text).join("");
