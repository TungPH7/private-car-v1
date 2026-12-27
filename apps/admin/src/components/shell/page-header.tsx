import { type ReactNode } from 'react';

interface PageHeaderProps {
  title: string;
  /** A sentence, or one with a part of its own style, such as the path of a page of the web (ADM-INFO02.1). */
  description?: ReactNode;
  /** The main action of the page at the right of the title, such as "Thêm địa điểm" (ADM-ROUT03.4); under it below 761px. */
  action?: ReactNode;
}

// ADM-SET01.12: the title of a page, the one H1, right under the top bar, with its description. Every page of the
// admin opens with it.
export function PageHeader({ title, description, action }: PageHeaderProps) {
  const heading = (
    <>
      <h1 className="page-head__title">{title}</h1>
      {description ? <p className="page-head__desc">{description}</p> : null}
    </>
  );

  if (!action) return <div className="page-head">{heading}</div>;

  return (
    <div className="page-head page-head--action">
      <div className="page-head__main">{heading}</div>
      <div className="page-head__action">{action}</div>
    </div>
  );
}
