import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";

import { ProductFigure, ProductLanding } from "@/components/public/product-landing";
import { LinkButton } from "@/components/ui/link-button";
import { isProductionPlatformMode } from "@/lib/environment/production-platform";
import { MATH_TUG_OF_WAR_PLAY_ROUTE } from "@/lib/games/access-policy";
import { SCHOOL_ACCESS_DURATION_SECONDS } from "@/lib/school-access/session";
import { PRODUCT_PAGE_PATHS } from "@/lib/seo/product-pages";
import { MONTHLY_PRICE_LABEL, TRIAL_HOURS, publicPageMetadata } from "@/lib/seo/public-pages";

const PATH = PRODUCT_PAGE_PATHS.mathTugOfWar;

export function generateMetadata(): Metadata {
  return isProductionPlatformMode() ? publicPageMetadata(PATH) : {};
}

/**
 * Public page for Math Tug of War. Every rule here is the game's own
 * (public/internal-games/math-tug-of-war/src: app.js modes, tug.js rope and
 * names, questions.js skills; rooms in the 20260927100000 migration).
 */
export default function MathTugOfWarPage() {
  if (!isProductionPlatformMode()) notFound();
  return <ProductLanding
    path={PATH}
    eyebrow="Free with a MathNexa account"
    title="Math Tug of War"
    description="Solve the math. Pull the rope. Beat the other side! Answer quick math questions to pull the rope toward your side. Free to play online with a free MathNexa account: no trial or payment needed."
    actions={<>
      <LinkButton href={MATH_TUG_OF_WAR_PLAY_ROUTE}>Play for free</LinkButton>
      <LinkButton href={PRODUCT_PAGE_PATHS.mathGames} variant="secondary">All math games</LinkButton>
    </>}
    access="free-game"
    schoolAccessHours={SCHOOL_ACCESS_DURATION_SECONDS / 3600}
  >
    <ProductFigure src="/media/games/math-tug-of-war.webp" alt="Math Tug of War gameplay artwork: the Turquoise and Pink teams pulling a rope while each side answers integer questions on a keypad" width={1200} height={675} />
    <section aria-labelledby="tug-modes">
      <h2 id="tug-modes">Three ways to play</h2>
      <ul className="principle-list">
        <li><strong>VS Robot</strong><span>One player against the MathNexa Robot.</span></li>
        <li><strong>Two Teams</strong><span>Two teams play together on one device. Best played on a smart board.</span></li>
        <li><strong>Online Match</strong><span>Play from two devices. One player creates a room and shares its 5-character code; the other player joins with it.</span></li>
      </ul>
    </section>
    <section aria-labelledby="tug-rules">
      <h2 id="tug-rules">How a match works</h2>
      <ul>
        <li>Each correct answer pulls the rope one step toward your side.</li>
        <li>Wrong answers never move the rope, and there is no timer.</li>
        <li>The first side to pull the rope 7 steps from the center wins.</li>
      </ul>
    </section>
    <section aria-labelledby="tug-skills">
      <h2 id="tug-skills">Six skills to choose from</h2>
      <ul className="principle-list">
        <li><strong>Addition</strong><span>Numbers from 1 to 12.</span></li>
        <li><strong>Subtraction</strong><span>Numbers from 1 to 12, with answers that are never negative.</span></li>
        <li><strong>Multiplication</strong><span>Numbers from 1 to 12.</span></li>
        <li><strong>Addition &amp; Subtraction of Integers</strong><span>Integers from −12 to 12, with at least one negative number in each problem.</span></li>
        <li><strong>Opposite of Integers</strong><span>Integers from −12 to 12.</span></li>
        <li><strong>Absolute Value</strong><span>Integers from −12 to 12.</span></li>
      </ul>
    </section>
    <section aria-labelledby="tug-privacy">
      <h2 id="tug-privacy">Names and online rooms</h2>
      <p>In an online match, each player needs their own access and types a name of up to 20 characters. Use a first name or a team name. Rooms older than 24 hours are deleted automatically when new rooms are opened. The <Link href="/privacy">Privacy notice</Link> has the details.</p>
    </section>
    {/* Answers the questions people search with (Search Console, Nov 2026):
        free, online, two players, skills, devices. Each answer restates a rule
        above or the game's own behavior (panel.js keypad and multi-touch,
        app.js keyboard input, online.js two-player rooms). */}
    <section aria-labelledby="tug-questions">
      <h2 id="tug-questions">Questions teachers ask</h2>
      <h3>Is Math Tug of War free?</h3>
      <p>Yes. Create a free MathNexa account, confirm your email address and sign in. You do not need a trial, a subscription or a payment method to play.</p>
      <h3>Do students need their own accounts?</h3>
      <p>Not for Two Teams: the whole match runs on one device under one sign-in, so a class can play on a smart board. In an Online Match, each of the two players needs their own access, either a MathNexa account or a school code.</p>
      <h3>Can two players play online?</h3>
      <p>Yes. In Online Match, one player creates a room and shares its 5-character code, and the other player joins from their own device. Each room holds two players.</p>
      <h3>Which skills does it practice?</h3>
      <p>Addition, subtraction and multiplication with numbers from 1 to 12, and integer skills: adding and subtracting integers, opposites and absolute value, with integers from −12 to 12. You choose one skill before each match.</p>
      <h3>Does it work on a smart board, tablet or phone?</h3>
      <p>It runs in a web browser with nothing to install. Answers go in on an on-screen keypad, and on one touchscreen both teams can tap at the same time. A keyboard works too.</p>
      <h3>Is there more practice after the game?</h3>
      <p><Link href={PRODUCT_PAGE_PATHS.onlineMathPrep}>Online Math Prep</Link> has visual lessons and practice for Grades 1–12. It is part of a MathNexa subscription: a free {TRIAL_HOURS}-hour trial, which needs a card to start, then {MONTHLY_PRICE_LABEL} a month until you cancel.</p>
    </section>
  </ProductLanding>;
}
