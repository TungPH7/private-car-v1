import { VndText } from '~/features/routes/components/vnd-text';

export interface VndLinesProps {
  /** The number, as the language of the page writes it, such as "1,300,000". */
  readonly amount: string;
  /** The currency code, a constant that is never translated: "VND". */
  readonly unit: string;
}

/**
 * A price of a card that puts "VND" on a line of its own (`ld-vnd` of routes.css; section "Một cách ghi giá" of the plan
 * of PCAR-140): one `dd`, for the `dl` of the prices of the card, with the number, a no-break space and the unit, so
 * people, screen readers and search engines read "1,300,000 VND" as one price (NFR9). CSS alone breaks the line.
 */
export function VndLines({ amount, unit }: VndLinesProps) {
  return (
    <dd className="ld-vnd">
      <VndText
        amount={amount}
        unit={unit}
        amountClassName="ld-vnd__amount"
        unitClassName="ld-vnd__unit"
      />
    </dd>
  );
}
