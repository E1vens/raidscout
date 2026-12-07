/**
 * Self-hosted mode (VITE_SELF_HOSTED=true): the instance belongs to one clan, so there is
 * no trial, no subscription and no billing UI. Servers never count as expired.
 */
export const SELF_HOSTED = import.meta.env.VITE_SELF_HOSTED === "true";
