/**
 * The scatter's frame: the controls, the preset's question under them as the
 * chart's title, then the key and the chart (passed in as `chart`). One picker
 * chooses a question and the preset supplies both axes, so every state of the
 * chart is a curated one.
 * <ScatterTooltip> is the county readout beside a hovered or searched point.
 */
import { CountySearch } from '../map/CountySearch';
import { PLOT_LEFT, PLOT_RIGHT } from './ScatterChart';
import { Sparkline } from './Sparkline';
import { cx } from '../../lib/cx';
import { fmtInt, fmtMonth } from '../../lib/format';
import styles from './ScatterPanel.module.css';

/**
 * @typedef {import('../../config/metrics').MetricContext} MetricContext
 * @typedef {import('../../config/metrics').MetricDef} MetricDef
 * @typedef {import('../../config/metrics').ScatterPreset} ScatterPreset
 * @typedef {import('../../types').County} County
 */

/**
 * @typedef {Object} ScatterPanelProps
 * @property {County[]} counties
 * @property {ScatterPreset[]} presets - The curated pairings on offer.
 * @property {ScatterPreset} preset - The one showing.
 * @property {(id: string) => void} onChangePreset
 * @property {MetricDef} x - The preset's x axis, resolved: search results show each county's value on it.
 * @property {MetricContext} ctx
 * @property {(geoid: string | null) => void} onFocus - Search picks a county.
 * @property {import('react').ReactNode} chart - The scatter itself, set under the controls.
 */

export function ScatterPanel({ counties, presets, preset, onChangePreset, x, ctx, onFocus, chart }) {
  return (
    <div className={styles.root} style={{ '--plot-left': `${PLOT_LEFT}px`, '--plot-right': `${PLOT_RIGHT}px` }}>
      <div className={styles.form}>
        <div className={styles.field}>
          <label className={styles.fieldLabel} htmlFor="scatter-preset">
            Compare
          </label>
          <select
            id="scatter-preset"
            className={styles.select}
            value={preset.id}
            onChange={(e) => onChangePreset(e.target.value)}
          >
            {presets.map((pr) => (
              <option key={pr.id} value={pr.id}>
                {pr.label}
              </option>
            ))}
          </select>
        </div>

        <div className={styles.field}>
          <span className={styles.fieldLabel}>Find a county</span>
          <CountySearch
            counties={counties}
            renderValue={(c) => {
              const v = x.value(c, ctx);
              return v == null ? '—' : x.format(v);
            }}
            onSelect={onFocus}
          />
        </div>
      </div>

      {/* The question the picked comparison asks, set under the picker as the
          chart's title, so it groups with the key and the chart it describes. */}
      <h3 className={styles.question}>{preset.question}</h3>

      <ScatterKey concern={preset.quadrants.find((q) => q.concern)} />

      {chart}
    </div>
  );
}


/**
 * The chart's key, over a rule that separates the controls from the chart: the
 * concern corner's colour, everyone else's, and what a dot's size means.
 *
 * @param {{ concern?: { label: string } }} props
 */
function ScatterKey({ concern }) {
  return (
    <ul className={styles.key} aria-label="Chart key">
      {concern && (
        <li className={cx(styles.keyItem, styles.keyItemConcern)}>
          <span className={cx(styles.swatch, styles.swatchConcern)} aria-hidden="true" />
          {concern.label}
        </li>
      )}
      <li className={styles.keyItem}>
        <span className={styles.swatch} aria-hidden="true" />
        Other counties
      </li>
      <li className={styles.keyItem}>
        {/* Three circles, small to large, sat on one baseline. */}
        <svg className={styles.sizeKey} width="34" height="16" viewBox="0 0 34 16" aria-hidden="true">
          <circle cx="3.5" cy="12.5" r="2.5" />
          <circle cx="12" cy="11" r="4" />
          <circle cx="24.5" cy="8.5" r="6.5" />
        </svg>
        Circle size = population
      </li>
    </ul>
  );
}

/**
 * <ScatterTooltip> — one county's readout, beside its point. Positioned by the
 * caller in the chart's own pixel space (see ScatterChart's renderOverlay).
 *
 * @param {{
 *   county: County,
 *   x: MetricDef,
 *   y: MetricDef,
 *   ctx: MetricContext,
 *   window: [string, string],
 *   childSeries: boolean,
 *   style: import('react').CSSProperties,
 * }} props
 */
export function ScatterTooltip({ county, x, y, ctx, window: win, childSeries, style }) {
  const readValue = (m) => {
    const v = m.value(county, ctx);
    return v == null ? '—' : m.format(v);
  };
  // The axis values say where the county sits; the line says how it got there.
  const series = childSeries ? county.snap_children : county.snap_enrolled;
  const slice = series?.slice(ctx.i0, ctx.i1 + 1) ?? [];

  return (
    <div className={styles.tooltip} style={style} role="status" aria-live="polite">
      <div className={styles.countyName}>{county.name} County</div>
      <p className={styles.fips}>
        FIPS {county.geoid} · {fmtInt(county.pop)} residents
      </p>

      <dl className={styles.rows}>
        <div className={styles.row}>
          <dt className={styles.rowLabel}>{x.axis}</dt>
          <dd className={cx(styles.rowValue, 'tabular')}>{readValue(x)}</dd>
        </div>
        <div className={styles.row}>
          <dt className={styles.rowLabel}>{y.axis}</dt>
          <dd className={cx(styles.rowValue, 'tabular')}>{readValue(y)}</dd>
        </div>
      </dl>

      {slice.length >= 2 && (
        <div className={styles.spark}>
          <div className={styles.sparkHead}>
            {childSeries ? 'Children enrolled' : 'SNAP enrolled'}, {fmtMonth(win[0])} →{' '}
            {fmtMonth(win[1])}
          </div>
          <Sparkline values={slice} />
          <div className={styles.sparkFoot}>
            <span className="tabular">{fmtInt(slice[0])}</span>
            <span className="tabular">{fmtInt(slice[slice.length - 1])}</span>
          </div>
        </div>
      )}
    </div>
  );
}
