import type { Metadata } from "next";
import { notFound } from "next/navigation";

import { TrialOfferNote } from "@/components/consumer/trial-offer-note";
import { Notice } from "@/components/feedback/notice";
import { ProductFigure, ProductLanding } from "@/components/public/product-landing";
import { LinkButton } from "@/components/ui/link-button";
import { isProductionPlatformMode } from "@/lib/environment/production-platform";
import { SCHOOL_ACCESS_DURATION_SECONDS } from "@/lib/school-access/session";
import { MISSOURI_ALIGNMENT_NOTE, MISSOURI_NON_AFFILIATION, platformProductLabel } from "@/lib/seo/platform-positioning";
import { PRODUCT_PAGE_PATHS } from "@/lib/seo/product-pages";
import { publicPageMetadata } from "@/lib/seo/public-pages";

const PATH = PRODUCT_PAGE_PATHS.onlineMathPrep;

export function generateMetadata(): Metadata {
  return isProductionPlatformMode() ? publicPageMetadata(PATH) : {};
}

/**
 * Public page for Online Math Prep (the gated /map-prep route). The method,
 * grade levels, tool training and worksheet generator are as the learning
 * app's own public home page describes them; the worked example is the one
 * the MathNexa homepage animates, written out.
 */
export default function OnlineMathPrepPage() {
  if (!isProductionPlatformMode()) notFound();
  const label = platformProductLabel("/map-prep");
  return <ProductLanding
    path={PATH}
    eyebrow={`${label} · Grades 1–12`}
    title="Online Math Prep for Grades 1–12"
    description="Visual lessons, guided and independent practice, and quick checks for Grades 1–12 math, plus a worksheet generator for printing practice."
    // "Start free trial" creates the account with Online Math Prep as its
    // destination: after confirming, /map-prep re-checks access and offers the
    // trial, and a finished Checkout continues into Online Math Prep. A signed-in
    // visitor who presses it is sent straight on by /sign-up.
    actions={<>
      <LinkButton href="/sign-up?next=/map-prep">Start free trial</LinkButton>
      <LinkButton variant="secondary" href="/map-prep">Open {label}</LinkButton>
    </>}
    offer={<TrialOfferNote />}
    access="subscription"
    schoolAccessHours={SCHOOL_ACCESS_DURATION_SECONDS / 3600}
  >
    <ProductFigure src="/media/home/online-math-prep-preview.webp" alt="MathNexa Online Math Prep workspace with a graph, working board, and math tools" width={1200} height={800} />
    <section aria-labelledby="prep-method">
      <h2 id="prep-method">How each idea is taught</h2>
      <ol className="principle-list">
        <li><strong>Learn</strong><span>Animated, narrated lessons show each idea as a picture and build it step by step.</span></li>
        <li><strong>Guided practice</strong><span>Students try questions with hints and a math workspace for working them out.</span></li>
        <li><strong>Independent practice</strong><span>Fresh sets of 20 questions build fluency and independence.</span></li>
        <li><strong>Quick check</strong><span>A short check shows whether the idea has stuck.</span></li>
        <li><strong>Mastery</strong><span>Progress from a student’s own practice, kept on their device.</span></li>
      </ol>
    </section>
    <section aria-labelledby="prep-grades">
      <h2 id="prep-grades">Grades 1 to 12</h2>
      <p>Twelve grade levels, from Grade 1 to Grade 12. Each has lessons, guided and independent practice, quick checks and reviews.</p>
      <p>Grades 9 to 12 are high school courses: Grade 9 Algebra I, Grade 10 Geometry, Grade 11 Algebra II, and Grade 12 Precalculus and Trigonometry.</p>
      <p>{MISSOURI_ALIGNMENT_NOTE}</p>
    </section>
    <section aria-labelledby="prep-example">
      <h2 id="prep-example">A worked example</h2>
      <p><strong>Grade 6 · Ratios.</strong> 3 cups of oats make 12 granola bars. How many cups make 20 bars?</p>
      <ol>
        <li>Find the unit rate: 12 bars ÷ 3 cups = 4 bars per cup.</li>
        <li>20 bars ÷ 4 = 5 cups.</li>
        <li>Check: 5 cups × 4 = 20 bars.</li>
      </ol>
    </section>
    <section aria-labelledby="prep-tools">
      <h2 id="prep-tools">Practice the tools first</h2>
      <p>Before a question needs them, students can practice each interaction: line matching, drag and drop, the number line, graphing, the ruler and the protractor.</p>
    </section>
    <section aria-labelledby="prep-worksheets">
      <h2 id="prep-worksheets">Worksheet Generator</h2>
      <p>Create printable worksheets from the same question system, for practice on paper.</p>
    </section>
    {/* Owner-reviewed 2026-12-08 (edited 2026-12-07 draft); the same fact as the Privacy page's Online Math Prep access section. */}
    <section aria-labelledby="prep-app">
      <h2 id="prep-app">Where Online Math Prep opens</h2>
      <p>Online Math Prep and the Worksheet Generator open in MathNexa’s own learning app at showme.mathnexa.com once MathNexa confirms your access.</p>
    </section>
    <Notice label="Independent product" tone="information">
      <strong>Formative practice, not an official assessment.</strong>
      <p>Online Math Prep helps students learn and build confidence. It is not an official assessment and does not predict test performance. {MISSOURI_NON_AFFILIATION}</p>
    </Notice>
  </ProductLanding>;
}
