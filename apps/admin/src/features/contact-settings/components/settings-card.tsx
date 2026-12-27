import { type ReactNode, useId } from 'react';

interface SettingsCardProps {
  title: string;
  description?: string;
  children: ReactNode;
}

/** A card of the form of the contact channels, named after its title. */
export function SettingsCard({ title, description, children }: SettingsCardProps) {
  const titleId = useId();
  return (
    <section className="card" aria-labelledby={titleId}>
      <div className="card__head">
        <div>
          <h2 id={titleId} className="card__title">
            {title}
          </h2>
          {description === undefined ? null : <p className="card__desc">{description}</p>}
        </div>
      </div>
      {children}
    </section>
  );
}
