'use client';

import { createContext, type ReactNode, use } from 'react';

import { siteDefaults } from '~/config/site-defaults';

const BrandNameContext = createContext(siteDefaults.brandName);

/**
 * The brand name of the configuration (AC30), from the layout to the client components under it that have no other
 * way to read it, such as the title of the page of a render error.
 */
export function BrandNameProvider({
  brandName,
  children,
}: {
  brandName: string;
  children: ReactNode;
}) {
  return <BrandNameContext value={brandName}>{children}</BrandNameContext>;
}

/** The brand name of the configuration, or the default brand name of the web outside the layout. */
export function useBrandName(): string {
  return use(BrandNameContext);
}
