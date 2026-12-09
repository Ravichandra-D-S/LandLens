LandLens Phase 6 - Pending Verification Queue changes

Replace these two files in your project D:\LandLens, preserving the same folder paths:
- src/components/Dashboard.tsx
- src/components/Dashboard.css

The change adds a pending review queue in the Verification Center with a pending count, search across record code/owner/survey/village/district, submitted date, status badge, and Review Record action. It uses records fetched from the existing backend and does not alter API/database schema.

Before replacing, make backup copies of your current Dashboard.tsx and Dashboard.css.
Then run from PowerShell at D:\LandLens:
  npm run lint
  npm run build

Note: I attempted npm ci in the isolated environment, but it timed out; therefore I could not independently run lint/build here. Please run them locally and share any error output.
