// The parts of the Sentry SDK the app uses. `errorTracking.ts` imports this file on demand, so the bundler can drop
// the rest of the SDK.
export { captureException, init, withScope } from '@sentry/react';
