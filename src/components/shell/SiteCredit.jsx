/**
 * The "Made with ♥ by January Advisors" credit at the foot of the Map page,
 * bottom right. Screen only.
 */
import styles from './SiteCredit.module.css';

const JA_URL = 'https://www.januaryadvisors.com/';

export function SiteCredit() {
  return (
    <footer className={styles.root}>
      <div className={styles.inner}>
        <a className={styles.link} href={JA_URL} target="_blank" rel="noreferrer noopener">
          Made with{' '}
          <span role="img" aria-label="love">
            ❤️
          </span>{' '}
          by January Advisors
        </a>
      </div>
    </footer>
  );
}
