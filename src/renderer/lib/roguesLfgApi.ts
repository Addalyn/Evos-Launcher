/**
 * @fileoverview Strapi API client for Atlas Rogues Looking For Group (LFG) listings.
 * Backed by the `rogues-lfgs` collection on `https://stats-production.evos.live/api`.
 *
 * @author Evos Launcher Team
 */

import { strapiClient } from './strapi';

export const ROGUES_LFG_COLLECTION = 'rogues-lfgs';
export const ROGUES_LFG_TTL_MS = 12 * 60 * 60 * 1000; // 12 hours
export const ROGUES_LFG_MAX_PLAYERS = 4;

export type RoguesLfgStatus = 'open' | 'full' | 'closed';

export interface RoguesLfgEntry {
  id: number;
  host: string;
  roguesUser?: string;
  title: string;
  members: string[];
  sessionId?: string;
  status: RoguesLfgStatus;
  expiresAt: string;
  createdAt?: string;
  updatedAt?: string;
}

export interface CreateRoguesLfgInput {
  host: string;
  roguesUser?: string;
  title: string;
  sessionId?: string;
}

export interface FetchRoguesLfgsResult {
  items: RoguesLfgEntry[];
  error: string | null;
}

function normalizeMembers(raw: unknown, fallbackHost: string): string[] {
  if (Array.isArray(raw)) {
    const cleaned = raw
      .filter((item): item is string => typeof item === 'string')
      .map((item) => item.trim())
      .filter(Boolean);
    if (cleaned.length > 0) {
      return Array.from(new Set(cleaned));
    }
  }
  return fallbackHost ? [fallbackHost] : [];
}

function normalizeEntry(raw: any): RoguesLfgEntry {
  const host = typeof raw?.host === 'string' ? raw.host : '';
  const members = normalizeMembers(raw?.members, host);
  let status: RoguesLfgStatus = 'open';
  if (raw?.status === 'closed') {
    status = 'closed';
  } else if (
    raw?.status === 'full' ||
    members.length >= ROGUES_LFG_MAX_PLAYERS
  ) {
    status = 'full';
  }

  return {
    id: Number(raw?.id),
    host,
    roguesUser: typeof raw?.roguesUser === 'string' ? raw.roguesUser : '',
    title: typeof raw?.title === 'string' ? raw.title : '',
    members,
    sessionId: typeof raw?.sessionId === 'string' ? raw.sessionId : '',
    status,
    expiresAt: typeof raw?.expiresAt === 'string' ? raw.expiresAt : '',
    createdAt: typeof raw?.createdAt === 'string' ? raw.createdAt : undefined,
    updatedAt: typeof raw?.updatedAt === 'string' ? raw.updatedAt : undefined,
  };
}

/**
 * Fetches all active (non-closed, non-expired) Atlas Rogues LFG posts from Strapi.
 */
export async function fetchActiveRoguesLfgs(): Promise<FetchRoguesLfgsResult> {
  try {
    const nowIso = new Date().toISOString();
    const { data, error } = await strapiClient
      .from<RoguesLfgEntry>(ROGUES_LFG_COLLECTION)
      .select()
      .notEqualTo('status', 'closed')
      .greaterThan('expiresAt', nowIso)
      .sortBy([{ field: 'createdAt', order: 'desc' }])
      .paginate(1, 50)
      .get();

    if (error) {
      return {
        items: [],
        error: error.message || 'Failed to load LFG listings',
      };
    }

    const list = Array.isArray(data) ? data.map(normalizeEntry) : [];
    return { items: list, error: null };
  } catch (err) {
    return {
      items: [],
      error: err instanceof Error ? err.message : 'Failed to load LFG listings',
    };
  }
}

/**
 * Creates a new Atlas Rogues LFG post in Strapi.
 */
export async function createRoguesLfg(
  input: CreateRoguesLfgInput,
): Promise<{ item: RoguesLfgEntry | null; error: string | null }> {
  try {
    const expiresAt = new Date(Date.now() + ROGUES_LFG_TTL_MS).toISOString();
    const payload = {
      host: input.host.trim(),
      roguesUser: (input.roguesUser || '').trim(),
      title: input.title.trim(),
      members: [input.host.trim()],
      sessionId: (input.sessionId || '').trim(),
      status: 'open' as RoguesLfgStatus,
      expiresAt,
    };

    const { data, error } = await strapiClient
      .from<any>(ROGUES_LFG_COLLECTION)
      .create(payload);

    if (error || !data) {
      return {
        item: null,
        error: error?.message || 'Failed to create LFG listing',
      };
    }

    return { item: normalizeEntry(data), error: null };
  } catch (err) {
    return {
      item: null,
      error:
        err instanceof Error ? err.message : 'Failed to create LFG listing',
    };
  }
}

/**
 * Adds a player handle to an LFG post's `members` array (and marks it `full` if capacity reached).
 */
export async function joinRoguesLfg(
  entry: RoguesLfgEntry,
  memberHandle: string,
): Promise<{ item: RoguesLfgEntry | null; error: string | null }> {
  try {
    const handle = memberHandle.trim();
    if (!handle) {
      return { item: null, error: 'Missing player handle' };
    }

    // Re-read the latest members list to avoid clobbering concurrent joins
    const { data: latestList } = await strapiClient
      .from<RoguesLfgEntry>(ROGUES_LFG_COLLECTION)
      .select()
      .equalTo('id', entry.id)
      .get();

    const current =
      Array.isArray(latestList) && latestList.length > 0
        ? normalizeEntry(latestList[0])
        : entry;

    if (current.members.includes(handle)) {
      return { item: current, error: null };
    }

    if (current.members.length >= ROGUES_LFG_MAX_PLAYERS) {
      return { item: current, error: 'This LFG group is already full.' };
    }

    const updatedMembers = [...current.members, handle];
    const updatedStatus: RoguesLfgStatus =
      updatedMembers.length >= ROGUES_LFG_MAX_PLAYERS ? 'full' : 'open';

    const { data, error } = await strapiClient
      .from<any>(ROGUES_LFG_COLLECTION)
      .update(current.id, {
        members: updatedMembers,
        status: updatedStatus,
      });

    if (error || !data) {
      return {
        item: null,
        error: error?.message || 'Failed to join LFG group',
      };
    }

    return { item: normalizeEntry(data), error: null };
  } catch (err) {
    return {
      item: null,
      error: err instanceof Error ? err.message : 'Failed to join LFG group',
    };
  }
}

/**
 * Removes a player handle from an LFG post's `members` array (and reopens it if no longer full).
 */
export async function leaveRoguesLfg(
  entry: RoguesLfgEntry,
  memberHandle: string,
): Promise<{ item: RoguesLfgEntry | null; error: string | null }> {
  try {
    const handle = memberHandle.trim();
    const { data: latestList } = await strapiClient
      .from<RoguesLfgEntry>(ROGUES_LFG_COLLECTION)
      .select()
      .equalTo('id', entry.id)
      .get();

    const current =
      Array.isArray(latestList) && latestList.length > 0
        ? normalizeEntry(latestList[0])
        : entry;

    const updatedMembers = current.members.filter((m) => m !== handle);
    const updatedStatus: RoguesLfgStatus =
      updatedMembers.length >= ROGUES_LFG_MAX_PLAYERS ? 'full' : 'open';

    const { data, error } = await strapiClient
      .from<any>(ROGUES_LFG_COLLECTION)
      .update(current.id, {
        members: updatedMembers,
        status: updatedStatus,
      });

    if (error || !data) {
      return {
        item: null,
        error: error?.message || 'Failed to leave LFG group',
      };
    }

    return { item: normalizeEntry(data), error: null };
  } catch (err) {
    return {
      item: null,
      error: err instanceof Error ? err.message : 'Failed to leave LFG group',
    };
  }
}

/**
 * Extends an LFG post's expiration by another 12 hours.
 */
export async function bumpRoguesLfg(
  lfgId: number,
): Promise<{ item: RoguesLfgEntry | null; error: string | null }> {
  try {
    const expiresAt = new Date(Date.now() + ROGUES_LFG_TTL_MS).toISOString();
    const { data, error } = await strapiClient
      .from<any>(ROGUES_LFG_COLLECTION)
      .update(lfgId, { expiresAt });

    if (error || !data) {
      return {
        item: null,
        error: error?.message || 'Failed to bump LFG listing',
      };
    }

    return { item: normalizeEntry(data), error: null };
  } catch (err) {
    return {
      item: null,
      error: err instanceof Error ? err.message : 'Failed to bump LFG listing',
    };
  }
}

/**
 * Attaches or clears a live Atlas Rogues Co-op Session ID on an LFG post.
 */
export async function attachSessionToRoguesLfg(
  lfgId: number,
  sessionId: string,
): Promise<{ item: RoguesLfgEntry | null; error: string | null }> {
  try {
    const { data, error } = await strapiClient
      .from<any>(ROGUES_LFG_COLLECTION)
      .update(lfgId, { sessionId: sessionId.trim() });

    if (error || !data) {
      return {
        item: null,
        error: error?.message || 'Failed to attach co-op session',
      };
    }

    return { item: normalizeEntry(data), error: null };
  } catch (err) {
    return {
      item: null,
      error:
        err instanceof Error ? err.message : 'Failed to attach co-op session',
    };
  }
}

/**
 * Deletes an LFG post from Strapi.
 */
export async function deleteRoguesLfg(
  lfgId: number,
): Promise<{ success: boolean; error: string | null }> {
  try {
    const { error } = await strapiClient
      .from<any>(ROGUES_LFG_COLLECTION)
      .deleteOne(lfgId);

    if (error) {
      return {
        success: false,
        error: error.message || 'Failed to delete LFG listing',
      };
    }

    return { success: true, error: null };
  } catch (err) {
    return {
      success: false,
      error:
        err instanceof Error ? err.message : 'Failed to delete LFG listing',
    };
  }
}
