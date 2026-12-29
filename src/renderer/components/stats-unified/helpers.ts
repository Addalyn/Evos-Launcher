import axios from 'axios';
import { getStatsBaseUrl, StatsApiVersion } from 'renderer/lib/strapi';

export interface DataItem {
  total: string;
  user: string;
}

/**
 * Unified fetch function for game info that supports all stats API versions
 */
export const fetchGameInfoUnified = async (
  action: string,
  apiVersion: StatsApiVersion,
  signal?: AbortSignal,
) => {
  const baseUrl = getStatsBaseUrl(apiVersion);
  const url = `${baseUrl}api/stats/${action}`;

  try {
    const response = await axios.get(url, { signal });
    return response.data.data as DataItem[];
  } catch (error) {
    if (axios.isAxiosError(error) && error.code === 'ERR_CANCELED') {
      return [] as DataItem[];
    }
    return [] as DataItem[];
  }
};

/**
 * Common props interface for unified components
 */
export interface UnifiedProps {
  apiVersion: StatsApiVersion;
}
