import { Link } from '~/i18n/navigation';

interface BreadcrumbProps {
  /** The accessible name of the trail, in the language of the page. */
  label: string;
  /** The pages above this one, from the home page down; each `href` has no language, as every link of the web. */
  parents: { name: string; href: string }[];
  /** The name of this page. */
  current: string;
}

/**
 * The trail above the title of an information page, such as "Home / About us" (USR-INFO01.1 of PCAR-152). Drawn by
 * `ld-breadcrumb` of info.css, which writes the "/" between the names.
 */
export function Breadcrumb({ label, parents, current }: BreadcrumbProps) {
  return (
    <nav aria-label={label}>
      <ol className="ld-breadcrumb">
        {parents.map(({ name, href }) => (
          <li key={href} className="ld-breadcrumb__item">
            <Link className="ld-breadcrumb__link" href={href}>
              {name}
            </Link>
          </li>
        ))}
        <li className="ld-breadcrumb__item">
          <span aria-current="page">{current}</span>
        </li>
      </ol>
    </nav>
  );
}
