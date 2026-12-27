/**
 * Single config value controlling where administrator sign-in and editing UI may appear.
 *
 * Verified hostnames:
 * - Private Google AI Studio preview: ais-dev-b5v3e74mkhguwnn6x53w7q-796926120082.asia-east1.run.app
 * - Shared Google AI Studio app link: ais-pre-b5v3e74mkhguwnn6x53w7q-796926120082.asia-east1.run.app
 *
 * Hidden by default everywhere else (shared link, Vercel, or any other domain).
 * Note: Hiding UI controls is NOT security. Writes are strictly enforced by
 * Firebase Firestore and Storage Security Rules requiring verified www.atik9909@gmail.com.
 */
export const ADMIN_PREVIEW_HOSTNAME =
  'ais-dev-b5v3e74mkhguwnn6x53w7q-796926120082.asia-east1.run.app';

export function isAdminPreviewHost(): boolean {
  if (typeof window === 'undefined') return false;
  if (!ADMIN_PREVIEW_HOSTNAME) return false;
  return window.location.hostname === ADMIN_PREVIEW_HOSTNAME;
}
