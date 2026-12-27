import { FaqList } from '@/features/faq/components/faq-list';

// The FAQ page (ADM-INFO03), the second tab of the Information pages. Behind RequireModule('info-page') in
// src/app/routes.tsx: an account without info-page:manage gets the No access page.
export function FaqRoute() {
  return <FaqList />;
}
