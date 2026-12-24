import { ChecklistFrame } from '~/features/routes/components/checklist-frame';
import { RouteSection } from '~/features/routes/components/route-section';
import { useChecklist } from '~/features/routes/components/use-checklist';

export interface RouteIncludedProps {
  /** What the price includes, one line per item, in the order of the admin. */
  readonly included: readonly string[];
  /** What it does not include, likewise. */
  readonly excluded: readonly string[];
}

/**
 * What the price of a route includes (USR-ROUT02.13, .14 of PCAR-140; AC13): the section `included` with one frame, a
 * column per list that has a line. Nothing at all when both lists are empty. A server component.
 */
export function RouteIncluded({ included, excluded }: RouteIncludedProps) {
  const text = useChecklist(included, excluded);

  if (text.columns.length === 0) return null;

  return (
    <RouteSection id="included" title={text.title}>
      <ChecklistFrame columns={text.columns} ruled />
    </RouteSection>
  );
}
