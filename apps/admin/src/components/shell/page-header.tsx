interface PageHeaderProps {
  title: string;
  description?: string;
}

// ADM-SET01.12: the title of a page, the one H1, right under the top bar, with its description. Every page of the
// admin opens with it.
export function PageHeader({ title, description }: PageHeaderProps) {
  return (
    <div className="page-head">
      <h1 className="page-head__title">{title}</h1>
      {description ? <p className="page-head__desc">{description}</p> : null}
    </div>
  );
}
