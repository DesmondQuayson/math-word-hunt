"use client";

import { usePathname } from "next/navigation";

/**
 * MathNexa's official social profiles, verified 2026-12-13:
 * - Facebook: the Mathnexa Page (Business Suite asset 1344250338770221, the
 *   Page the daily reels publish to). Facebook serves it as the profile-based
 *   Page 61593828766863; its About tab lists https://mathnexa.com/ and shows
 *   "Not yet rated (0 reviews)", so reviews (recommendations) are on.
 * - Instagram: @mathnexa2026 ("Mathnexa.com", bio links to mathnexa.com).
 */
export const MATHNEXA_FACEBOOK_URL = "https://www.facebook.com/profile.php?id=61593828766863";
export const MATHNEXA_INSTAGRAM_URL = "https://www.instagram.com/mathnexa2026/";
export const MATHNEXA_FACEBOOK_REVIEWS_URL = "https://www.facebook.com/profile.php?id=61593828766863&sk=reviews";

/**
 * Homepage only (owner, 2026-12-13): two lines in the footer's bottom strip,
 * between the author/contact line and the copyright. The footer is shared by
 * every page, so this checks the path; usePathname also works while the server
 * renders, so the lines are in the homepage HTML and nothing shifts on load.
 */
export function HomeFooterSocial() {
  if (usePathname() !== "/") return null;
  return <div className="footer-social">
    <p>Follow MathNexa on <a href={MATHNEXA_FACEBOOK_URL} rel="me">Facebook</a> and <a href={MATHNEXA_INSTAGRAM_URL} rel="me">Instagram</a>.</p>
    <p>Have you used MathNexa? <a href={MATHNEXA_FACEBOOK_REVIEWS_URL}>Leave a review on Facebook</a>.</p>
  </div>;
}
