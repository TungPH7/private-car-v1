import { useEffect } from 'react';

import { useLocation, useNavigate, useRouteError } from 'react-router';

import { ErrorFallback } from '@/components/feedback/error-fallback';
import { captureError } from '@/lib/monitoring/capture-error';

// Route-level error boundaries (RouteObject.ErrorBoundary): a render or loader error inside the routed tree shows the
// page of a failed render (ErrorFallback) instead of a blank page.
//
// - RouteError wraps the pages inside the frame, so the sidebar and the top bar stay.
// - RootRouteError wraps the whole table, for an error of the frame itself or of the sign-in page: its page stands
//   alone.
// The app-level AppErrorBoundary catches what escapes the router. All report through the same captureError seam.

/** Reports the error of the route once, and gives a retry that renders the route again. */
function useRouteErrorRetry(): () => void {
  const error = useRouteError();
  const navigate = useNavigate();
  const location = useLocation();

  useEffect(() => {
    captureError(error, { source: 'route' });
  }, [error]);

  // A navigation to the same place clears the error of the router and renders the route again ("Try again").
  return () => {
    void navigate(location, { replace: true });
  };
}

export function RouteError() {
  const retry = useRouteErrorRetry();
  return <ErrorFallback onRetry={retry} />;
}

export function RootRouteError() {
  const retry = useRouteErrorRetry();
  return <ErrorFallback standalone onRetry={retry} />;
}
