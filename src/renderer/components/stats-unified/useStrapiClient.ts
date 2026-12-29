import { getStrapiClient, StatsApiVersion } from 'renderer/lib/strapi';

/**
 * Hook to get the appropriate Strapi client based on API version
 */
export const useStrapiClient = (apiVersion: StatsApiVersion = 'production') => {
  return getStrapiClient(apiVersion);
};

/**
 * Type for components that support API versioning
 */
export interface ApiVersionProps {
  apiVersion: StatsApiVersion;
}
