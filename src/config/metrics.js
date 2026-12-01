/**
 * The county metrics the scatter can plot, and its curated pairings.
 *
 * Every metric is computed from data the dashboard actually has. Metrics the
 * brief asked for that the data lacks (school lunch programs, teacher income)
 * are absent, not approximated; each would be one entry here once sourced.
 *
 * @typedef {import('../types').County} County
 * @typedef {import('../types').ViewKey} ViewKey
 */
import { fmtInt, fmtPct, fmtPctDelta, fmtPercentile } from '../lib/format';
import { changeShare, lossShare, lostCount, valueAt, windowEnds } from '../lib/series';
import { median } from '../lib/stats';
import { domainByKey, SCORED_INFRA } from './layers';

/**
 * @typedef {Object} MetricContext
 * @property {number} i0 - Window start and end indices into meta.months.
 * @property {number} i1
 */

/**
 * @typedef {Object} MetricDef
 * @property {string} id
 * @property {string} label - Full name, for the dropdown.
 * @property {string} axis - Short form, for an axis.
 * @property {string} group - Dropdown grouping.
 * @property {(v: number) => string} format
 * @property {(c: County, ctx: MetricContext) => number | null} value
 * @property {'worse-high' | 'better-high' | 'neutral'} direction - Which end of the scale is bad.
 *   This is not decoration: the gap quadrant on the scatter only means
 *   something when the x metric is `worse-high` and the y metric is
 *   `better-high` — high need, low capacity. Any other pairing and the tinted
 *   corner would be asserting a reading the axes do not support, so it is
 *   hidden. See ScatterChart.
 * @property {ViewKey[]} views
 * @property {MetricSource[]} sources - Where the numbers come from, printed under the scatter.
 */

/**
 * @typedef {Object} MetricSource
 * @property {string} label
 * @property {string} [href] - Only where the source has a public page.
 */

/**
 * The scatter's sources, named after statewide.json meta.sources (written by
 * scripts/build-county-data.mjs). A metric lists the source of its own figure;
 * the population denominator behind a per-resident rate is left off, so the
 * line under the chart stays short.
 */
const SRC = {
  hhsc: {
    label: 'Texas HHSC SNAP statistics',
    href: 'https://www.hhs.texas.gov/about/records-statistics/data-statistics/supplemental-nutritional-assistance-program-snap-statistics',
  },
  population: { label: 'Texas Demographic Center 2026 population projections' },
  index: { label: 'Feeding Texas H.R. 1 vulnerability index' },
  exposure: { label: 'H.R. 1 work-requirement exposure model (PUMS-modelled)' },
  cmsOep: {
    label: 'CMS Marketplace Open Enrollment county file, 2026',
    href: 'https://www.cms.gov/data-research/statistics-trends-and-reports/marketplace-products',
  },
  navigators: { label: 'CMS Navigators' },
  cpp: { label: 'HHSC Community Partners' },
};

/** Offered on every view. */
const ALL = ['loss', 'work', 'vulnerability', 'children', 'aca'];

/** The series' endpoints over the context's window. */
const ends = (m, ctx) => windowEnds(m, ctx.i0, ctx.i1);

/**
 * Listed assistance ORGANISATIONS across the registries that exist. An
 * unsourced registry is null on every county (see INFRA_TYPES.available) and
 * adds nothing — it is not read as a zero, because it was never counted. Food
 * banks are left out until all of them report (INFRA_TYPES.partial): with 4
 * of 21 in, a county's total would mostly say which bank happened to report.
 * CHW is a range, not a count (INFRA_TYPES.banded), so it cannot be summed.
 * What is left is CMS navigator orgs plus Community Partner sites.
 */
export const sites = (c) =>
  SCORED_INFRA.reduce((s, k) => s + (typeof c.infra?.[k] === 'number' ? c.infra[k] : 0), 0);

const num = (v) =>
  typeof v === 'number' && Number.isFinite(v) ? v : null;

/** A domain's percentile, named as in config/layers.js DOMAINS. */
function domainMetric(key, views) {
  const d = domainByKey(key);
  return {
    id: key,
    label: d.metricLabel,
    axis: d.metricAxis,
    group: 'Domain percentiles',
    format: fmtPercentile,
    value: (c) => num(c[`${key}_score`]),
    direction: 'worse-high',
    views,
    sources: [SRC.index],
  };
}

export const METRICS = [
  // ------------------------------------------------------------- caseload
  {
    id: 'loss_pct',
    label: 'Caseload change over the window',
    axis: 'Caseload change',
    group: 'Enrollment',
    format: (v) => fmtPctDelta(v, 1),
    value: (c, ctx) => changeShare(ends(c.snap_enrolled, ctx)),
    // Signed, and a loss is negative — so LOW is worse here, not high.
    direction: 'better-high',
    views: ALL,
    sources: [SRC.hhsc],
  },
  {
    /*
     * The DEFAULT need metric for the loss view, and deliberately a share
     * rather than the headcount below it.
     *
     * County caseloads span three orders of magnitude, so "people who left" on
     * a linear axis puts Harris at the right edge and stacks the other 250
     * counties against the left one. The share is the same fact on a scale the
     * chart can actually show. Positive = lost, so it pairs with a capacity
     * axis for the gap corner.
     */
    id: 'loss_share',
    label: 'Share of the caseload lost',
    axis: 'Share of caseload lost',
    group: 'Enrollment',
    format: (v) => fmtPct(v, 1),
    value: (c, ctx) => lossShare(ends(c.snap_enrolled, ctx)),
    direction: 'worse-high',
    views: ALL,
    sources: [SRC.hhsc],
  },
  {
    id: 'loss_people',
    label: 'People no longer on SNAP',
    axis: 'People who lost SNAP',
    group: 'Enrollment',
    format: fmtInt,
    value: (c, ctx) => lostCount(ends(c.snap_enrolled, ctx)),
    direction: 'worse-high',
    views: ALL,
    sources: [SRC.hhsc],
  },
  {
    id: 'caseload_now',
    label: 'Caseload at the window end',
    axis: 'Caseload now',
    group: 'Enrollment',
    format: fmtInt,
    value: (c, ctx) => valueAt(c.snap_enrolled, ctx.i1),
    direction: 'neutral',
    views: ALL,
    sources: [SRC.hhsc],
  },
  {
    id: 'participation',
    label: 'Share of residents enrolled',
    axis: 'Participation rate',
    group: 'Enrollment',
    format: (v) => fmtPct(v, 1),
    value: (c, ctx) => {
      const end = valueAt(c.snap_enrolled, ctx.i1);
      return end == null || c.pop <= 0 ? null : end / c.pop;
    },
    direction: 'neutral',
    views: ALL,
    sources: [SRC.hhsc],
  },

  // ---------------------------------------------------------- ACA Marketplace
  {
    /*
     * feeding-texas-hr1's county Marketplace measure: consumers with an advance
     * premium tax credit at the latest open enrollment, per 1,000 residents.
     * Not a window measure — the brush does not move it. Higher is better: it
     * reads as how far subsidised coverage reaches, so few is the gap.
     */
    id: 'aptc_per_1k',
    label: 'Who depends on the Marketplace tax credit, per 1,000 residents',
    axis: 'Subsidised Marketplace enrollees per 1,000',
    group: 'ACA Marketplace',
    format: (v) => v.toFixed(0),
    value: (c) => num(c.aptc_per_1k),
    direction: 'better-high',
    views: ALL,
    sources: [SRC.cmsOep],
  },
  {
    id: 'aptc_consumers',
    label: 'Who depends on the Marketplace tax credit, people',
    axis: 'Subsidised Marketplace enrollees',
    group: 'ACA Marketplace',
    format: fmtInt,
    value: (c) => num(c.aptc_consumers),
    direction: 'neutral',
    views: ALL,
    sources: [SRC.cmsOep],
  },

  // ------------------------------------------------------- work requirements
  {
    id: 'subject_people',
    label: 'Residents newly subject to the work requirement',
    axis: 'Newly subject',
    group: 'Work requirements',
    format: fmtInt,
    value: (c) => num(c.newly_subject_persons),
    direction: 'worse-high',
    views: ALL,
    sources: [SRC.exposure],
  },
  {
    id: 'subject_share',
    label: 'Newly subject, as a share of the caseload',
    axis: 'Newly subject / caseload',
    group: 'Work requirements',
    format: (v) => fmtPct(v, 1),
    value: (c, ctx) => {
      const start = valueAt(c.snap_enrolled, ctx.i0);
      return start == null || start <= 0 ? null : (c.newly_subject_persons ?? 0) / start;
    },
    direction: 'worse-high',
    views: ['work', 'vulnerability', 'loss'],
    sources: [SRC.exposure, SRC.hhsc],
  },
  domainMetric('d1', ALL),
  domainMetric('d3', ALL),

  // ----------------------------------------------------------------- children
  {
    id: 'child_loss_pct',
    label: 'Child caseload change over the window',
    axis: 'Child caseload change',
    group: 'Children',
    format: (v) => fmtPctDelta(v, 1),
    value: (c, ctx) => changeShare(ends(c.snap_children, ctx)),
    direction: 'better-high',
    views: ALL,
    sources: [SRC.hhsc],
  },
  {
    /* Same reasoning as loss_share — a share, not a headcount. */
    id: 'child_loss_share',
    label: 'Share of the child caseload lost',
    axis: 'Share of child caseload lost',
    group: 'Children',
    format: (v) => fmtPct(v, 1),
    value: (c, ctx) => lossShare(ends(c.snap_children, ctx)),
    direction: 'worse-high',
    views: ALL,
    sources: [SRC.hhsc],
  },
  {
    id: 'child_loss_people',
    label: 'Children no longer on SNAP',
    axis: 'Children who lost SNAP',
    group: 'Children',
    format: fmtInt,
    value: (c, ctx) => lostCount(ends(c.snap_children, ctx)),
    direction: 'worse-high',
    views: ALL,
    sources: [SRC.hhsc],
  },
  {
    id: 'child_now',
    label: 'Children enrolled at the window end',
    axis: 'Children enrolled',
    group: 'Children',
    format: fmtInt,
    value: (c, ctx) => valueAt(c.snap_children, ctx.i1),
    direction: 'neutral',
    views: ALL,
    sources: [SRC.hhsc],
  },
  {
    id: 'child_share',
    label: 'Children as a share of the caseload',
    axis: 'Child share of caseload',
    group: 'Children',
    format: (v) => fmtPct(v, 1),
    value: (c, ctx) => {
      const kids = valueAt(c.snap_children, ctx.i1);
      const all = valueAt(c.snap_enrolled, ctx.i1);
      return kids == null || all == null || all <= 0 ? null : kids / all;
    },
    direction: 'neutral',
    views: ['children', 'vulnerability'],
    sources: [SRC.hhsc],
  },

  // ------------------------------------------------------------ vulnerability
  {
    id: 'vulnerability',
    label: 'Composite vulnerability index',
    axis: 'Vulnerability index',
    group: 'Vulnerability',
    format: (v) => v.toFixed(2),
    value: (c) => num(c.vulnerability_score),
    direction: 'worse-high',
    views: ALL,
    sources: [SRC.index],
  },
  {
    id: 'cumulative',
    label: 'Domains in the worst fifth (0–4)',
    axis: 'Domains at Q5',
    group: 'Vulnerability',
    format: (v) => v.toFixed(0),
    value: (c) => num(c.cumulative_impact),
    direction: 'worse-high',
    views: ['vulnerability'],
    sources: [SRC.index],
  },
  domainMetric('d2', ['vulnerability']),
  domainMetric('d4', ['vulnerability', 'children']),

  // ---------------------------------------------------------------- capacity
  /*
     Capacity is the thin half of the data. The metric sums CMS navigator
     organisations and Community Partner Program sites (levels 3–4) — the two
     complete counts. Certified CHWs come as ranges and food banks as a partial
     roster, so neither is summed in.
  */
  {
    id: 'sites_per_10k',
    label: 'Listed assistance organizations per 10,000 residents',
    axis: 'Enrollment assistance orgs per 10k',
    group: 'Capacity',
    format: (v) => v.toFixed(2),
    value: (c) => (c.pop <= 0 ? null : (sites(c) / c.pop) * 10000),
    direction: 'better-high',
    views: ALL,
    sources: [SRC.navigators, SRC.cpp],
  },
  {
    id: 'sites_total',
    label: 'Listed assistance organizations, total',
    axis: 'Assistance orgs',
    group: 'Capacity',
    format: fmtInt,
    value: (c) => sites(c),
    direction: 'better-high',
    views: ALL,
    sources: [SRC.navigators, SRC.cpp],
  },
  {
    id: 'navigators',
    label: 'CMS-funded navigator organizations',
    axis: 'Navigator orgs',
    group: 'Capacity',
    format: fmtInt,
    value: (c) => num(c.infra.cms_navigator),
    direction: 'better-high',
    views: ALL,
    sources: [SRC.navigators],
  },

  // ------------------------------------------------------------------ context
  {
    id: 'pop',
    label: 'Residents',
    axis: 'Population',
    group: 'Context',
    format: fmtInt,
    value: (c) => num(c.pop),
    direction: 'neutral',
    views: ALL,
    sources: [SRC.population],
  },
];

export const metricById = (id) =>
  METRICS.find((m) => m.id === id) ?? METRICS[0];

/**
 * The scatter's curated pairings: each asks one question, names all four
 * quadrants, and marks the corner that is the finding (tinted on the chart).
 *
 * Quadrant keys are `<x>-<y>`, `lo` or `hi` against the median of the plotted
 * counties; `hi` on y is always the top. On a loss axis `lo` means losing more
 * slowly, not holding: nearly every county lost SNAP.
 *
 * `ySplit: 'any'` splits a zero-inflated y axis at none listed / some listed
 * instead of the median (capacity is zero in 149 counties, so its median is zero).
 *
 * @typedef {Object} Quadrant
 * @property {'lo-lo'|'hi-lo'|'lo-hi'|'hi-hi'} corner
 * @property {string} label - What a county in this corner is. Shown in the corner itself.
 * @property {boolean} [concern] - Tinted red and counted. The finding.
 *
 * @typedef {Object} ScatterPreset
 * @property {string} id
 * @property {string} label - Names the pairing, for the picker.
 * @property {string} question - What the pairing answers, in one line.
 * @property {string} x - Metric id.
 * @property {string} y - Metric id.
 * @property {'median' | 'any'} [ySplit] - Where y divides lo from hi. Defaults to the median.
 * @property {Quadrant[]} quadrants - All four, always.
 */
export const SCATTER_PRESETS = [
  {
    id: 'vulnerability-capacity',
    label: 'Vulnerability against enrollment capacity',
    question: 'Where does the highest modelled need meet no listed enrollment assistance?',
    x: 'vulnerability',
    y: 'sites_per_10k',
    ySplit: 'any',
    quadrants: [
      { corner: 'hi-lo', label: 'Highest need, no help listed', concern: true },
      { corner: 'hi-hi', label: 'Highest need, help listed' },
      { corner: 'lo-lo', label: 'Lower need, no help listed' },
      { corner: 'lo-hi', label: 'Lower need, help listed' },
    ],
  },
  {
    id: 'loss-capacity',
    label: 'Loss against enrollment capacity',
    question: 'Where is the caseload falling fastest with no listed help?',
    x: 'loss_share',
    y: 'sites_per_10k',
    ySplit: 'any',
    quadrants: [
      { corner: 'hi-lo', label: 'Losing fastest, no help listed', concern: true },
      { corner: 'hi-hi', label: 'Losing fastest, help listed' },
      { corner: 'lo-lo', label: 'Losing slower, no help listed' },
      { corner: 'lo-hi', label: 'Losing slower, help listed' },
    ],
  },
  {
    id: 'work-access',
    label: 'Work rules against access to work',
    question: 'Who has to document work where work is hardest to reach?',
    x: 'subject_share',
    y: 'd3',
    quadrants: [
      /*
         Both axes are worse-high here, so the worry is the TOP-RIGHT corner,
         not the bottom-right one as on need against capacity.
      */
      { corner: 'hi-hi', label: 'Most newly subject, work hardest to reach', concern: true },
      { corner: 'hi-lo', label: 'Most newly subject, work reachable' },
      { corner: 'lo-hi', label: 'Few newly subject, work hard to reach' },
      { corner: 'lo-lo', label: 'Few newly subject, work reachable' },
    ],
  },
  {
    id: 'children-share',
    label: 'Children against the whole caseload',
    question: 'Where are the caseloads with the most children on them falling fastest?',
    x: 'loss_share',
    y: 'child_share',
    quadrants: [
      // Child share, not child loss: child loss and overall loss correlate at r = 0.89,
      // while child share runs against the loss share (r = −0.35).
      { corner: 'hi-hi', label: 'Child-heavy caseload, losing fastest', concern: true },
      { corner: 'hi-lo', label: 'Losing fastest, fewer children on it' },
      { corner: 'lo-hi', label: 'Child-heavy caseload, losing slower' },
      { corner: 'lo-lo', label: 'Fewer children, losing slower' },
    ],
  },
  {
    id: 'aca-snap',
    label: 'Marketplace subsidies against SNAP loss',
    question: 'Where is SNAP falling fastest where the Marketplace tax credit reaches the fewest people?',
    x: 'loss_share',
    y: 'aptc_per_1k',
    quadrants: [
      /*
         Two programmes, two different readings: x is observed SNAP loss over
         the brush window; y is subsidised Marketplace coverage at the latest
         open enrollment. The worry is the corner where people are leaving SNAP
         and few have subsidised coverage to fall back on.
      */
      { corner: 'hi-lo', label: 'Losing SNAP fastest, fewer subsidised', concern: true },
      { corner: 'hi-hi', label: 'Losing SNAP fastest, more subsidised' },
      { corner: 'lo-lo', label: 'Losing SNAP slower, fewer subsidised' },
      { corner: 'lo-hi', label: 'Losing SNAP slower, more subsidised' },
    ],
  },
];

/**
 * Which side of each crosshair a point falls on — the one definition the chart
 * draws and the tests check, so the tinted corner and its count cannot disagree.
 *
 * x always splits at the median of the plotted counties. y does too, unless the
 * preset says `ySplit: 'any'`: then `hi` is any listed value and `lo` is exactly
 * none, for axes where most counties sit at zero.
 *
 * @param {{ x: number, y: number }[]} points
 * @param {'median' | 'any'} [ySplit]
 */
export function splitQuadrants(points, ySplit = 'median') {
  const mx = median(points.map((p) => p.x)) ?? 0;
  const isHiX = (p) => p.x >= mx;
  if (ySplit === 'any') {
    return { mx, my: 0, isHiX, isHiY: (p) => p.y > 0 };
  }
  const my = median(points.map((p) => p.y)) ?? 0;
  return { mx, my, isHiX, isHiY: (p) => p.y >= my };
}

export const presetById = (id) =>
  SCATTER_PRESETS.find((p) => p.id === id) ?? SCATTER_PRESETS[0];
