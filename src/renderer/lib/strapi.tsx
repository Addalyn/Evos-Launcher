/* eslint-disable import/prefer-default-export */
import { createClient } from '@kmariappan/strapi-client-js';

/**
 * Supported stats API versions.
 * - `production`: Always the current stats server (`stats-production.evos.live`)
 * - `v2`: Archived 2025-2026 stats server (`stats-v2.evos.live`)
 * - `v1`: Legacy 2023-2024 stats server (`stats-v1.evos.live`)
 */
export type StatsApiVersion = 'production' | 'v2' | 'v1';

/**
 * Configuration options for the main Strapi client connection
 * @type {Object}
 * @property {string} url - The base URL for the Strapi API endpoint
 * @property {string} apiToken - Built-in API token for authentication (empty by default)
 * @property {boolean} normalizeData - Whether to normalize the unified response format
 * @property {Object} headers - Custom HTTP headers for cache control
 * @property {boolean} persistSession - Whether to persist authenticated token in browser local storage
 * @property {boolean} debug - Whether to enable debug logging
 */
export const options = {
  url: `https://stats-production.evos.live/api`,
  apiToken: '', // Built in API token,
  normalizeData: true, // Normalize Unified response Format. default - true
  headers: {
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
  }, // Custom Headers
  persistSession: false, // Persist authenticated token in browser local storage. default -false
  debug: false, // Enable debug logs. default - false
};

/**
 * Main Strapi client instance for the production stats API
 * @type {import('@kmariappan/strapi-client-js').StrapiClient}
 */
export const strapiClient = createClient(options);

/**
 * Configuration options for the v2 Strapi client connection
 * @type {Object}
 */
export const optionsv2 = {
  url: `https://stats-v2.evos.live/api`,
  apiToken: '',
  normalizeData: true,
  headers: {
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
  },
  persistSession: false,
  debug: false,
};

/**
 * Strapi client instance for the v2 stats API
 * @type {import('@kmariappan/strapi-client-js').StrapiClient}
 */
export const strapiClientv2 = createClient(optionsv2);

/**
 * Configuration options for the v1 Strapi client connection
 * @type {Object}
 * @property {string} url - The base URL for the v1 Strapi API endpoint
 * @property {string} apiToken - Built-in API token for authentication (empty by default)
 * @property {boolean} normalizeData - Whether to normalize the unified response format
 * @property {Object} headers - Custom HTTP headers for cache control
 * @property {boolean} persistSession - Whether to persist authenticated token in browser local storage
 * @property {boolean} debug - Whether to enable debug logging
 */
export const optionsv1 = {
  url: `https://stats-v1.evos.live/api`,
  apiToken: '',
  normalizeData: true,
  headers: {
    'Cache-Control': 'no-cache, no-store, must-revalidate',
    Pragma: 'no-cache',
    Expires: '0',
  },
  persistSession: true,
  debug: true,
};

/**
 * Strapi client instance for the v1 stats API
 * @type {import('@kmariappan/strapi-client-js').StrapiClient}
 */
export const strapiClientv1 = createClient(optionsv1);

/**
 * Returns the base URL (with trailing slash) for the requested stats API version.
 */
export function getStatsBaseUrl(
  apiVersion: StatsApiVersion = 'production',
): string {
  if (apiVersion === 'v1') {
    return 'https://stats-v1.evos.live/';
  }
  if (apiVersion === 'v2') {
    return 'https://stats-v2.evos.live/';
  }
  return 'https://stats-production.evos.live/';
}

/**
 * Returns the Strapi client instance matching the requested stats API version.
 */
export function getStrapiClient(apiVersion: StatsApiVersion = 'production') {
  if (apiVersion === 'v1') {
    return strapiClientv1;
  }
  if (apiVersion === 'v2') {
    return strapiClientv2;
  }
  return strapiClient;
}
