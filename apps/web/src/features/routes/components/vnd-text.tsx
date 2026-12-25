import { NO_BREAK_SPACE } from '~/lib/routes/money';

export interface VndTextProps {
  /** The number, as the language of the page writes it, such as "1,300,000". */
  readonly amount: string;
  /** The currency code, a constant that is never translated: "VND". */
  readonly unit: string;
  readonly amountClassName?: string | undefined;
  readonly unitClassName?: string | undefined;
}

/**
 * A price whose number and "VND" have styles of their own: the number, a no-break space and the unit, in the element of
 * its caller, so people, screen readers and search engines read "1,300,000 VND" as one price (NFR9 of PCAR-140). It
 * takes the `vndParts` of `useRoutePrice`; a price in one style is its `vnd`.
 */
export function VndText({ amount, unit, amountClassName, unitClassName }: VndTextProps) {
  return (
    <>
      <span className={amountClassName}>{amount}</span>
      {NO_BREAK_SPACE}
      <span className={unitClassName}>{unit}</span>
    </>
  );
}
