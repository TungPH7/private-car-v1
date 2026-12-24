import { CheckIcon, XIcon } from '~/components/icon';
import { type ChecklistColumn } from '~/features/routes/components/use-checklist';

export interface ChecklistFrameProps {
  /** The lists with a line, one column each. */
  readonly columns: readonly ChecklistColumn[];
  /**
   * The frame of a route page (USR-ROUT02.13 of PCAR-140): the rule between the columns runs from edge to edge, and a
   * single column takes the whole frame.
   */
  readonly ruled?: boolean;
}

/**
 * The frame of what a price includes (`ld-checklist` of routes.css): a column per list, its H3 and a `ul` of its lines, a
 * ✓ before each line included and a ✗ before each line not included. The marks are icons hidden from screen readers,
 * and each column has its own title, so colour is never the only sign. The lines are text, never parsed as HTML (NFR11
 * of PCAR-52).
 */
export function ChecklistFrame({ columns, ruled = false }: ChecklistFrameProps) {
  return (
    <div className={ruled ? 'ld-checklist ld-checklist--ruled' : 'ld-checklist'}>
      {columns.map((column) => (
        <div key={column.kind} className="ld-checklist__col">
          <h3 className="ld-checklist__title">{column.title}</h3>
          <ul
            className={
              column.kind === 'excluded'
                ? 'ld-checklist__list ld-checklist__list--excluded'
                : 'ld-checklist__list'
            }
          >
            {column.lines.map((line, index) => (
              // The admin may repeat a line, so its place in the list is the key; the list never reorders.
              <li key={index} className="ld-checklist__item">
                {column.kind === 'excluded' ? <XIcon /> : <CheckIcon />}
                {line}
              </li>
            ))}
          </ul>
        </div>
      ))}
    </div>
  );
}
