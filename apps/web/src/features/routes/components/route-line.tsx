import styles from './route-line.module.css';

/** The most stops with a large dot; more of them have small dots, so the 20 the admin allows fit on a phone. */
const MAX_LARGE_DOTS = 8;

export interface RouteLineProps {
  /** The name of the origin, in the language of the page. */
  readonly from: string;
  /** The name of the destination, in the language of the page. */
  readonly to: string;
  readonly stopCount: number;
}

/**
 * The line of a route in one row (USR-ROUT02.6; AC7 of PCAR-140): the origin, a dashed line with one dot per stop, the
 * destination. It is decoration, hidden from assistive technology with its names: the H1 and the summary sentence of the
 * page say the same. A server component.
 */
export function RouteLine({ from, to, stopCount }: RouteLineProps) {
  const track = stopCount > MAX_LARGE_DOTS ? `${styles.track} ${styles.dense}` : styles.track;

  return (
    <div className={styles.line} aria-hidden="true">
      <span className={styles.end}>{from}</span>
      <span className={track}>
        {Array.from({ length: stopCount }, (_, index) => (
          <span key={index} className={styles.stop} />
        ))}
      </span>
      <span className={styles.end}>{to}</span>
    </div>
  );
}
