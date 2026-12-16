import Image from "next/image";

/**
 * What a free trial opens, shown on the trial step of /subscription right
 * before the plan and the terms. Every confirmed account reaches that step, and
 * most leave it without starting; until now it named the products in one
 * sentence and showed none of them. The picture and each statement are the ones
 * the public product pages already use (/online-math-prep, /homework-pdfs,
 * /quiz-pdfs). No price, trial length or term is stated here: those stay in the
 * plan card and the consent form, which read the commercial policy.
 */
export const TRIAL_OPENS_ITEMS = Object.freeze([
  { name: "Online Math Prep, Grades 1–12", detail: "Narrated lessons, practice with hints, and quick checks." },
  { name: "Homework PDFs and Quiz PDFs", detail: "Printable homework and topic quizzes." },
  { name: "Worksheet Generator and Math Games", detail: "Make printable worksheets and open every math game." }
]);

export function TrialOpens() {
  return <section className="trial-opens" aria-labelledby="trial-opens-heading">
    <h2 className="form-section-title" id="trial-opens-heading">What your trial opens</h2>
    <figure className="trial-opens-figure">
      <Image
        src="/media/home/online-math-prep-preview.webp"
        alt="MathNexa Online Math Prep workspace with a graph, working board, and math tools"
        width={1200}
        height={800}
        sizes="(max-width: 40rem) 88vw, 32rem"
        loading="eager"
      />
    </figure>
    <ul className="plan-facts">
      {TRIAL_OPENS_ITEMS.map((item) => <li key={item.name}>
        <svg className="plan-fact-icon" viewBox="0 0 20 20" aria-hidden="true" focusable="false"><path d="M4.5 10.5l3.5 3.5 7.5-8" /></svg>
        <span><strong>{item.name}.</strong> {item.detail}</span>
      </li>)}
    </ul>
  </section>;
}
