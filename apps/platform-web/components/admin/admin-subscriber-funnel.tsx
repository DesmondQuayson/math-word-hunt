import { FUNNEL_PERIODS, type FunnelCampaignReport, type FunnelMetric, type FunnelSummary, type SubscriberFunnelSnapshot } from "@/lib/admin/subscriber-funnel-model";

const usd = new Intl.NumberFormat("en-US", { style: "currency", currency: "USD" });
const formatValue = (value: number | null, format?: "count" | "usd") => value === null ? "Not recorded" : format === "usd" ? usd.format(value / 100) : value.toLocaleString("en-US");
const show = (metric: FunnelMetric) => formatValue(metric.value, metric.format);

function SummaryTable({ summary }: Readonly<{ summary: FunnelSummary }>) {
  return <section aria-labelledby="funnel-glance">
    <div className="admin-section-heading"><div><p className="admin-eyebrow">Daily, weekly, monthly and lifetime</p><h2 id="funnel-glance">At a glance</h2></div></div>
    <p className="admin-funnel-glance-note">The same counting rules as the sections below, side by side. The period you pick does not change this table.</p>
    <div className="admin-table-scroll"><table className="admin-resource-table admin-funnel-summary-table" aria-labelledby="funnel-glance">
      <thead><tr><th scope="col">Count</th>{summary.periods.map((period) => <th scope="col" key={period.key}>{period.label}</th>)}</tr></thead>
      <tbody>{summary.rows.map((row) => <tr key={row.key} data-summary-row={row.key}>
        <th scope="row">{row.label}</th>
        {summary.periods.map((period, index) => <td key={period.key}>{formatValue(row.values[index] ?? null, row.format)}</td>)}
      </tr>)}</tbody>
    </table></div>
  </section>;
}

function PeriodForm({ snapshot }: Readonly<{ snapshot: SubscriberFunnelSnapshot }>) {
  const { period } = snapshot;
  return <form className="admin-range-form admin-funnel-period" method="get" action="/admin">
    <input type="hidden" name="section" value="funnel" />
    <label>Period<select name="period" defaultValue={period.key}>
      {FUNNEL_PERIODS.map(([key, label]) => <option key={key} value={key}>{label}</option>)}
    </select></label>
    <label>From (custom)<input name="from" type="date" defaultValue={period.fromDate ?? ""} /></label>
    <label>Through (custom)<input name="to" type="date" defaultValue={period.toDate} /></label>
    <button className="admin-secondary-action" type="submit">Show</button>
  </form>;
}

const SOURCE_LABELS: Readonly<Record<string, string>> = { facebook: "Facebook", instagram: "Instagram", tiktok: "TikTok", youtube: "YouTube", pinterest: "Pinterest", reddit: "Reddit", linkedin: "LinkedIn", x: "X" };

function CampaignTable({ report }: Readonly<{ report: FunnelCampaignReport }>) {
  const cell = (value: number | null) => formatValue(value);
  return <section aria-labelledby="funnel-campaigns">
    <div className="admin-section-heading"><div><p className="admin-eyebrow">Tagged social posts (utm_campaign)</p><h2 id="funnel-campaigns">Social campaigns</h2></div></div>
    {report.state === "partial" ? <div className="admin-state-banner admin-state-danger" role="alert">Some campaign records could not be read, so those columns say Not recorded. Nothing has been estimated.</div> : null}
    {report.rows.length === 0
      ? <p className="admin-funnel-glance-note">No landings or accounts from a tagged post in this period.</p>
      : <div className="admin-table-scroll"><table className="admin-resource-table admin-funnel-summary-table" aria-labelledby="funnel-campaigns">
        <thead><tr>
          <th scope="col">Campaign</th><th scope="col">Content</th><th scope="col">Source</th><th scope="col">Landings</th>
          <th scope="col">Accounts created</th><th scope="col">Emails confirmed</th><th scope="col">Trials started</th><th scope="col">First payments</th>
        </tr></thead>
        <tbody>{report.rows.map((row) => <tr key={`${row.source}-${row.campaign}-${row.content ?? ""}`} data-campaign-row={row.campaign}>
          <th scope="row">{row.campaign}</th><td>{row.content ?? "—"}</td><td>{SOURCE_LABELS[row.source] ?? row.source}</td><td>{cell(row.landings)}</td>
          <td>{cell(row.accounts)}</td><td>{cell(row.confirmed)}</td><td>{cell(row.trials)}</td><td>{cell(row.firstPayments)}</td>
        </tr>)}</tbody>
      </table></div>}
  </section>;
}

function MetricGroup({ id, eyebrow, title, metrics }: Readonly<{ id: string; eyebrow: string; title: string; metrics: readonly FunnelMetric[] }>) {
  return <section aria-labelledby={id}>
    <div className="admin-section-heading"><div><p className="admin-eyebrow">{eyebrow}</p><h2 id={id}>{title}</h2></div></div>
    <div className="admin-metric-grid">{metrics.map((metric) => <article className="admin-metric" key={metric.key} data-recorded={metric.value === null ? "no" : "yes"}>
      <p>{metric.label}</p><strong>{show(metric)}</strong><small>{metric.detail}</small>
    </article>)}</div>
  </section>;
}

export function AdminSubscriberFunnel({ snapshot }: Readonly<{ snapshot: SubscriberFunnelSnapshot }>) {
  const { period, segments } = snapshot;
  const range = period.fromDate === null ? `all records through ${period.toDate}` : period.fromDate === period.toDate ? period.fromDate : `${period.fromDate} to ${period.toDate}`;
  return <div className="admin-ops-page admin-funnel">
    <header>
      <p className="admin-eyebrow">Server and Stripe records · US Central time</p>
      <h1>Subscriber funnel</h1>
      <p>Counts only genuine customer accounts: the Super Admin sign-in and reserved test addresses are counted separately and left out. Nothing here shows an email address or a person. Values that were never recorded say so instead of showing zero.</p>
    </header>
    <PeriodForm snapshot={snapshot} />
    {period.fallback ? <div className="admin-state-banner" role="status">That custom range could not be used (check both dates, with the first on or before the second and neither in the future), so the last 30 days are shown.</div> : null}
    {snapshot.state === "unavailable" ? <div className="admin-state-banner admin-state-danger" role="alert">The funnel records could not be read. Nothing has been estimated.</div> : null}
    {snapshot.state === "partial" ? <div className="admin-state-banner admin-state-danger" role="alert">Some records could not be read, so some counts may be low. Nothing has been estimated.</div> : null}
    <section className="admin-ops-summary" aria-labelledby="funnel-segments">
      <h2 id="funnel-segments">{period.label} · {range}</h2>
      <dl>
        <div><dt>Customer accounts counted</dt><dd>{segments.genuine.toLocaleString("en-US")}</dd></div>
        <div><dt>Owner (Super Admin) accounts left out</dt><dd>{segments.owner.toLocaleString("en-US")}</dd></div>
        <div><dt>Test accounts left out</dt><dd>{segments.test === null ? "Could not be checked" : segments.test.toLocaleString("en-US")}</dd></div>
        <div><dt>School-code users</dt><dd>Not recorded (no account is created)</dd></div>
        <div><dt>Billing records</dt><dd>{snapshot.environment === "live" ? "Live Stripe" : "Stripe test mode"}</dd></div>
      </dl>
    </section>
    {snapshot.summary ? <SummaryTable summary={snapshot.summary} /> : null}
    <MetricGroup id="funnel-acquisition" eyebrow="Step 1" title="Visitors and sign-ups" metrics={snapshot.acquisition} />
    <MetricGroup id="funnel-trials" eyebrow="Step 2" title="Trials" metrics={snapshot.trials} />
    <MetricGroup id="funnel-payments" eyebrow="Step 3" title="Payments" metrics={snapshot.payments} />
    <MetricGroup id="funnel-current" eyebrow="Now" title="Subscriptions right now" metrics={snapshot.current} />
    <MetricGroup id="funnel-sources" eyebrow="Where they came from" title="Sources" metrics={snapshot.sources} />
    {snapshot.campaigns.state !== "off" ? <CampaignTable report={snapshot.campaigns} /> : null}
    <section aria-labelledby="funnel-rates">
      <div className="admin-section-heading"><div><p className="admin-eyebrow">Accounts created in this period</p><h2 id="funnel-rates">Conversion rates</h2></div></div>
      <div className="admin-metric-grid">{snapshot.rates.map((rate) => <article className="admin-metric" key={rate.key}>
        <p>{rate.label}</p><strong>{rate.percent === null ? "—" : `${rate.percent.toLocaleString("en-US")}%`}</strong><small>{rate.denominator === 0 ? "No accounts to compare in this period" : `${rate.numerator} of ${rate.denominator}`}</small>
      </article>)}</div>
    </section>
    <section className="admin-ops-summary" aria-labelledby="funnel-notes">
      <h2 id="funnel-notes">About these numbers</h2>
      <ul className="admin-funnel-notes">{snapshot.notes.map((note) => <li key={note}>{note}</li>)}</ul>
    </section>
  </div>;
}
