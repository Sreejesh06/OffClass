// Vercel serverless function: every /api/* request is rewritten here (see vercel.json).
// server/dist/app.js is the bundled Express app, produced by `pnpm run vercel-build`.
export { app as default } from "../server/dist/app.js";
