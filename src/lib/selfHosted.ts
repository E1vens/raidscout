/**
 * Self-hosted mode (VITE_SELF_HOSTED=true): the instance belongs to one clan, so there is
 * no trial, no subscription and no billing UI. Servers never count as expired, the marketing
 * landing page gives way to a plain sign-in page, and the SaaS legal pages are not shown.
 */
export const SELF_HOSTED = import.meta.env.VITE_SELF_HOSTED === "true";

/** Where users of this instance can get its source code (AGPL). */
export const SOURCE_URL = import.meta.env.VITE_SOURCE_URL || "https://github.com/E1vens/raidscout";
