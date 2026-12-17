import { Suspense } from 'react';

import { NuqsAdapter } from 'nuqs/adapters/react-router/v7';
import { useTranslation } from 'react-i18next';
import { Outlet, useMatches, useNavigation } from 'react-router';

import { AccountMenu } from '@/components/shell/account-menu';
import { NavDrawer } from '@/components/shell/nav-drawer';
import { Sidebar } from '@/components/shell/sidebar';
import { TopBar } from '@/components/shell/top-bar';
import { titleKeyOf } from '@/components/shell/use-page-title';
import { useWebUrl } from '@/config/use-runtime-config';
import { useAuth } from '@/features/auth/hooks/use-auth';
import { usePermission } from '@/features/auth/hooks/use-permission';
import { useBrandName } from '@/features/site-settings/api/get-site-settings';

// The frame of the admin (ADM-SET01): the glass sidebar, the top bar and the routed page through <Outlet />, over the
// backdrop that AppProvider mounts. Below 761px the sidebar leaves the page and opens in the drawer from "Open menu".
// The app layer composes it: the shell components of src/components know no feature, so the brand of the site
// settings, the account of auth and its permissions come in as props. NuqsAdapter is mounted here (inside RouterProvider) so URL-state
// hooks work.
export function RootLayout() {
  const { t } = useTranslation();
  const navigation = useNavigation();
  const isNavigating = navigation.state === 'loading';
  const { user, logout } = useAuth();
  const { hasModule } = usePermission();
  const brandName = useBrandName();
  const webUrl = useWebUrl();
  // A page outside the navigation, such as Not found, names itself through the handle of its route.
  const titleKey = titleKeyOf(useMatches());

  const account = user ? (
    <AccountMenu
      email={user.email}
      onSignOut={() => logout.mutate()}
      isSigningOut={logout.isPending}
    />
  ) : null;

  return (
    <NuqsAdapter>
      <Sidebar brandName={brandName} account={account} hasModule={hasModule} />
      <NavDrawer label={t('shell.navigation')}>
        <Sidebar brandName={brandName} account={account} hasModule={hasModule} />
      </NavDrawer>

      <div className="shell">
        <TopBar webUrl={webUrl} title={titleKey ? t(titleKey) : null} />

        {/* Global navigation indicator — announced while a lazy route chunk loads. */}
        {isNavigating ? (
          <p role="status" className="visually-hidden">
            {t('state.loading')}
          </p>
        ) : null}

        <main className="shell__content">
          {/* Suspense covers lazy route chunks AND lazy i18n namespaces, so loading one shows the fallback in the
              content area only — the frame stays put. */}
          <Suspense fallback={<p role="status">{t('state.loading')}</p>}>
            <Outlet />
          </Suspense>
        </main>
      </div>
    </NuqsAdapter>
  );
}
