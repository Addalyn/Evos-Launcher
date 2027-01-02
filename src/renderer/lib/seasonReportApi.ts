/**
 * @fileoverview Season Report data types and Strapi aggregation client.
 *
 * Queries `GET <statsBaseUrl>/api/stats/season-report?user=<handle>` first (fast
 * server-side SQL aggregation for any database size). If that custom endpoint is not
 * yet deployed on the target Strapi instance and the database is small enough for
 * client-side aggregation (<= 3,000 games), it automatically computes all 12 report
 * sections live from `/api/games` and `/api/stats?populate=advancedstats`.
 *
 * @author Evos Launcher Team
 */

import axios from 'axios';
import { getStatsBaseUrl, StatsApiVersion } from './strapi';

export type HeroRole = 'Firepower' | 'Support' | 'Frontline';

export interface SeasonReportOverview {
  totalGames: number;
  modeCounts: {
    PvP: number;
    Coop: number;
    FourLancer: number;
    Custom: number;
    Other: number;
  };
  pvpAppearances: number;
  totalPlayers: number;
  heroCount: number;
  avgPvpTurns: number;
  shortestMatchTurns: number;
  longestMatchTurns: number;
  fourHonorGames: number;
  fourHonorHeroCount: number;
}

export interface PersonalSeasonSnapshot {
  handle: string;
  totalGames: number;
  pvpGames: number;
  pvpWins: number;
  pvpWinRate: number;
  avgDamage: number;
  avgHealing: number;
  avgDeaths: number;
  kda: number;
  bestDamage: { value: number; hero: string } | null;
  bestHealing: { value: number; hero: string } | null;
  fourHonorCount: number;
  top3Heroes: {
    hero: string;
    role: HeroRole;
    picks: number;
    winRate: number;
  }[];
  favoriteLoadout: string | null;
}

export interface MonthlyPoint {
  year: number;
  month: number; // 1..12
  key: string; // YYYY-MM
  games: number;
  players: number;
}

export interface SeasonReportTimeline {
  monthly: MonthlyPoint[];
  hourly: { hour: number; games: number }[];
  weekday: { dayIndex: number; label: string; games: number }[];
  busiestDay: { date: string; games: number } | null;
}

export interface HeroPickRow {
  hero: string;
  role: HeroRole;
  picks: number;
  share: number; // 0..100
}

export interface RoleShareRow {
  role: HeroRole;
  picks: number;
  share: number;
  topHero: string;
  top3: HeroPickRow[];
}

export interface HeroTitleCard {
  id: string;
  title: string;
  hero: string;
  valueDisplay: string;
  unit: string;
  note: string;
  accent: string;
  top3: { hero: string; valueDisplay: string }[];
}

export interface CatalystItem {
  name: string;
  count: number;
  share: number; // 0..100
}

export interface CatalystSlotData {
  slot: 'Dash' | 'Combat' | 'Prep';
  total: number;
  usedRate?: number; // 0..100
  items: CatalystItem[];
}

export interface CatalystExtraData {
  usageRates: {
    slot: 'Dash' | 'Combat' | 'Prep';
    usedRate: number;
    unusedCount: number;
    total: number;
  }[];
  topLoadouts: { combo: string; count: number; share: number }[];
  forgetfulHeroes: { hero: string; unusedRate: number; picks: number }[];
}

export interface SkillMetricRow {
  abilityName: string;
  hero: string;
  slotNumber: number;
  slotType: 'Ability' | 'Ultimate';
  casts: number;
  value: number;
  valueDisplay: string;
}

export interface SeasonReportSkills {
  totalCasts: number;
  mostCast: SkillMetricRow[];
  avgDamage: SkillMetricRow[];
  avgHealing: SkillMetricRow[];
  avgShield: SkillMetricRow[];
  avgTargets: SkillMetricRow[];
  taunts: SkillMetricRow[];
  shieldEfficiency?: SkillMetricRow[];
  energyGain?: SkillMetricRow[];
}

export interface MapStatRow {
  map: string;
  games: number;
  share: number;
  avgTurns: number;
}

export interface SingleGameRecordRow {
  id?: number;
  hero: string;
  user: string;
  value: number;
  unit: string;
}

export interface SeasonReportRecords {
  damage: SingleGameRecordRow[];
  healing: SingleGameRecordRow[];
  dmgReceived: SingleGameRecordRow[];
  thousandDamageCount: number;
  thousandDamageHeroes: { hero: string; count: number }[];
  fourHonorTotal: number;
  fourHonorHeroCount: number;
  fourHonorHeroes: { hero: string; count: number }[];
}

export interface DistributionBucket {
  label: string;
  count: number;
  share: number;
}

export interface DistributionSeries {
  buckets: DistributionBucket[];
  insight: string;
}

export interface MatchOutcomesData {
  sideBalance: {
    teamAWins: number;
    teamBWins: number;
    total: number;
    teamAWinRate: number;
    teamBWinRate: number;
    byMap: {
      map: string;
      games: number;
      teamAWinRate: number;
      teamBWinRate: number;
    }[];
  };
  scores: {
    nailBiters: number;
    decisive: number;
    shutouts: number;
    total: number;
    topScorelines: { score: string; count: number; share: number }[];
  };
  turnDistribution: DistributionBucket[];
  servers: { server: string; games: number; share: number }[];
}

export interface HeroPerformanceRow {
  hero: string;
  role: HeroRole;
  picks: number;
  wins: number;
  winRate: number;
  kda: number;
  avgTakedowns: number;
  avgDeathblows: number;
  finisherRate: number; // deathblows / takedowns * 100
}

export interface MetaSynergyData {
  heroPerformance: HeroPerformanceRow[];
  roleWinRates: {
    role: HeroRole;
    picks: number;
    wins: number;
    winRate: number;
  }[];
  topDuos: {
    heroA: string;
    heroB: string;
    games: number;
    wins: number;
    winRate: number;
  }[];
  topComps: {
    comp: string;
    games: number;
    share: number;
    winRate: number;
  }[];
}

export interface CommunityTiersData {
  tiers: {
    label: string;
    range: string;
    count: number;
    share: number;
  }[];
}

export interface SeasonReportData {
  source: 'endpoint' | 'client';
  generatedAt: string;
  seasonLabel: string;
  personal?: PersonalSeasonSnapshot | null;
  overview: SeasonReportOverview;
  timeline: SeasonReportTimeline;
  popularity: {
    allHeroes: HeroPickRow[];
    roles: RoleShareRow[];
  };
  titles: HeroTitleCard[];
  catalysts: CatalystSlotData[];
  catalystExtra?: CatalystExtraData;
  skills: SeasonReportSkills;
  maps: {
    items: MapStatRow[];
    shortestMatchTurns: number;
    longestMatchTurns: number;
  };
  records: SeasonReportRecords;
  distributions: {
    damage: DistributionSeries;
    healing: DistributionSeries;
    dmgReceived: DistributionSeries;
    deaths: DistributionSeries;
  };
  outcomes?: MatchOutcomesData;
  meta?: MetaSynergyData;
  community?: CommunityTiersData;
}

export interface SeasonReportResult {
  data: SeasonReportData | null;
  requiresBackendEndpoint?: boolean;
  totalGames?: number;
  error?: string;
}

const MAX_CLIENT_AGGREGATION_GAMES = 3000;

const HERO_ROLE_MAP: Record<string, HeroRole> = {
  // Firepower (16)
  Blackburn: 'Firepower',
  Celeste: 'Firepower',
  Elle: 'Firepower',
  'Gremolitions Inc.': 'Firepower',
  Grey: 'Firepower',
  Juno: 'Firepower',
  Kaigin: 'Firepower',
  Lex: 'Firepower',
  Lockwood: 'Firepower',
  'NEV:3': 'Firepower',
  Nix: 'Firepower',
  Oz: 'Firepower',
  PuP: 'Firepower',
  'Tol-Ren': 'Firepower',
  Vonn: 'Firepower',
  Zuki: 'Firepower',
  // Frontline (9)
  Asana: 'Frontline',
  Brynn: 'Frontline',
  Garrison: 'Frontline',
  Isadora: 'Frontline',
  Magnus: 'Frontline',
  Phaedra: 'Frontline',
  Rampart: 'Frontline',
  Rask: 'Frontline',
  Titus: 'Frontline',
  // Support (8)
  Aurora: 'Support',
  'Dr. Finn': 'Support',
  Helio: 'Support',
  Khita: 'Support',
  Meridian: 'Support',
  Orion: 'Support',
  Quark: 'Support',
  'Su-Ren': 'Support',
};

const HERO_CANONICAL_MAP: Record<string, string> = Object.keys(
  HERO_ROLE_MAP,
).reduce<Record<string, string>>((acc, name) => {
  acc[name.toLowerCase()] = name;
  return acc;
}, {});

HERO_CANONICAL_MAP.oz = 'Oz';
HERO_CANONICAL_MAP.pup = 'PuP';
HERO_CANONICAL_MAP.nev = 'NEV:3';
HERO_CANONICAL_MAP['nev:3'] = 'NEV:3';

const CATALYST_DISPLAY_MAP: Record<string, string> = {
  FlashAndStealth: 'Fade',
  FlashToAlly: 'Regroup',
  FlashAndRoot: 'Fetter',
  Flash: 'Flash',
  Cleanse: 'Adrenaline',
  DebuffSingleSquareScramble: 'Chronosurge',
  RevealArea: 'Probe',
  BuffEnhancer: 'Echo Boost',
  SecondWind_Prep: 'Second Wind',
  ReduceCooldown_Prep: 'Brain Juice',
  StarterCritShot: 'Critical Shot',
  StarterEnergyRegen: 'Regenergy',
};

const WEEKDAY_LABELS = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];

function normalizeHeroName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === 'fill') return null;
  const canonical = HERO_CANONICAL_MAP[trimmed.toLowerCase()];
  return canonical || trimmed;
}

function getHeroRole(hero: string): HeroRole {
  return HERO_ROLE_MAP[hero] || 'Firepower';
}

function mapCatalystName(raw: unknown): string | null {
  if (typeof raw !== 'string') return null;
  const trimmed = raw.trim();
  if (!trimmed || trimmed.toLowerCase() === 'none') return null;
  return CATALYST_DISPLAY_MAP[trimmed] || trimmed;
}

function normalizeGameIdKey(raw: unknown): string {
  return String(raw || '')
    .trim()
    .replace(/^0+/, '');
}

export function getSeasonLabel(apiVersion: StatsApiVersion): string {
  if (apiVersion === 'v1') return '2023–2024';
  if (apiVersion === 'v2') return '2025–2026';
  return '2027';
}

const GMT_PLUS_1_OFFSET_MS = 60 * 60 * 1000;

function toGmtPlus1Parts(isoDate: string): {
  year: number;
  month: number;
  dayKey: string;
  hour: number;
  weekdayIndex: number; // 0=Mon .. 6=Sun
} | null {
  const raw = new Date(isoDate);
  if (Number.isNaN(raw.getTime())) return null;

  const shifted = new Date(raw.getTime() + GMT_PLUS_1_OFFSET_MS);
  const year = shifted.getUTCFullYear();
  const month = shifted.getUTCMonth() + 1;
  const day = String(shifted.getUTCDate()).padStart(2, '0');
  const hour = shifted.getUTCHours();
  const jsDay = shifted.getUTCDay();
  const weekdayIndex = jsDay === 0 ? 6 : jsDay - 1;
  return {
    year,
    month,
    dayKey: `${year}-${String(month).padStart(2, '0')}-${day}`,
    hour,
    weekdayIndex,
  };
}

interface RawGameRow {
  id: number;
  gameid: string;
  date: string;
  turns: number;
  map: string;
  gametype: string;
  teamwin: string;
  score: string;
  server: string;
}

interface RawAbilityRow {
  AbilityName: string;
  ActionType: number;
  CastCount: number;
  TotalDamage: number;
  TotalHealing: number;
  TotalAbsorb: number;
  TotalPotentialAbsorb: number;
  TotalTargetsHit: number;
  TauntCount: number;
  TotalEnergyGainOnSelf: number;
  TotalEnergyGainToOthers: number;
  TotalEnergyLossToOthers: number;
}

interface RawStatRow {
  id: number;
  game_id: string;
  user: string;
  character: string;
  team: string;
  gametype: string;
  takedowns: number;
  deathblows: number;
  damage: number;
  healing: number;
  damage_received: number;
  deaths: number;
  TotalPlayerAbsorb: number;
  PowerupsCollected: number;
  MyIncomingDamageReducedByCover: number;
  MyOutgoingExtraDamageFromEmpowered: number;
  MyOutgoingReducedDamageFromWeakened: number;
  MovementDeniedByMe: number;
  EnemiesSightedPerTurn: number;
  DashCatalystUsed: boolean;
  DashCatalystName: string;
  CombatCatalystUsed: boolean;
  CombatCatalystName: string;
  PrepCatalystUsed: boolean;
  PrepCatalystName: string;
  Deadliest: boolean;
  Supportiest: boolean;
  Tankiest: boolean;
  MostDecorated: boolean;
  createdAt: string;
  advancedstats: RawAbilityRow[];
}

function buildDistribution(
  values: number[],
  bucketsSpec: { label: string; min: number; max: number }[],
  metricLabel: string,
): DistributionSeries {
  const total = values.length;
  const counts = bucketsSpec.map(() => 0);

  values.forEach((v) => {
    const idx = bucketsSpec.findIndex((b) => v >= b.min && v <= b.max);
    if (idx !== -1) {
      counts[idx] += 1;
    }
  });

  const buckets: DistributionBucket[] = bucketsSpec.map((b, i) => ({
    label: b.label,
    count: counts[i],
    share: total > 0 ? (counts[i] / total) * 100 : 0,
  }));

  let peak = buckets[0];
  buckets.forEach((b) => {
    if (b.count > peak.count) peak = b;
  });

  const insight =
    total > 0
      ? `${peak.label} was the most common ${metricLabel} bracket (${peak.share.toFixed(1)}% across ${total.toLocaleString()} PvP records).`
      : `No PvP records yet for ${metricLabel}.`;

  return { buckets, insight };
}

function normalizeScoreline(raw: string): {
  label: string;
  hi: number;
  lo: number;
} | null {
  const match = (raw || '').trim().match(/^(\d+)\s*[-:]\s*(\d+)$/);
  if (!match) return null;
  const a = parseInt(match[1], 10);
  const b = parseInt(match[2], 10);
  const hi = Math.max(a, b);
  const lo = Math.min(a, b);
  return { label: `${hi}-${lo}`, hi, lo };
}

function aggregateSeasonReport(
  games: RawGameRow[],
  stats: RawStatRow[],
  apiVersion: StatsApiVersion,
  userHandle?: string,
): SeasonReportData {
  const modeCounts = {
    PvP: 0,
    Coop: 0,
    FourLancer: 0,
    Custom: 0,
    Other: 0,
  };

  let pvpTurnSum = 0;
  let pvpTurnCount = 0;
  let shortestMatchTurns = Number.POSITIVE_INFINITY;
  let longestMatchTurns = 0;

  const monthlyGamesMap = new Map<
    string,
    { year: number; month: number; games: number; players: Set<string> }
  >();
  const hourlyCounts = Array.from({ length: 24 }, (_, hour) => ({
    hour,
    games: 0,
  }));
  const weekdayCounts = WEEKDAY_LABELS.map((label, dayIndex) => ({
    dayIndex,
    label,
    games: 0,
  }));
  const dayCounts = new Map<string, number>();
  const mapAgg = new Map<
    string,
    { games: number; turnSum: number; teamAWins: number; teamBWins: number }
  >();
  const serverCounts = new Map<string, number>();
  const scorelineCounts = new Map<string, number>();
  let scoreTotal = 0;
  let nailBiters = 0;
  let decisive = 0;
  let shutouts = 0;
  let teamAWinsTotal = 0;
  let teamBWinsTotal = 0;
  const pvpTurnValues: number[] = [];

  // Map normalized gameid -> teamwin for joining stats to outcomes
  const gameWinById = new Map<string, string>();

  games.forEach((g) => {
    const gt = (g.gametype || '').trim();
    if (gt === 'PvP') modeCounts.PvP += 1;
    else if (gt === 'Coop') modeCounts.Coop += 1;
    else if (gt === 'FourLancer') modeCounts.FourLancer += 1;
    else if (gt === 'Custom') modeCounts.Custom += 1;
    else modeCounts.Other += 1;

    const srv = (g.server || '').trim();
    if (srv) {
      serverCounts.set(srv, (serverCounts.get(srv) || 0) + 1);
    }

    const gKey = normalizeGameIdKey(g.gameid);
    const tw = (g.teamwin || '').trim();
    if (gKey && (tw === 'TeamA' || tw === 'TeamB')) {
      gameWinById.set(gKey, tw);
    }

    const turns = Number(g.turns) || 0;
    if (gt === 'PvP') {
      if (tw === 'TeamA') teamAWinsTotal += 1;
      else if (tw === 'TeamB') teamBWinsTotal += 1;

      const sc = normalizeScoreline(g.score);
      if (sc) {
        scoreTotal += 1;
        scorelineCounts.set(sc.label, (scorelineCounts.get(sc.label) || 0) + 1);
        const diff = sc.hi - sc.lo;
        if (diff <= 1) nailBiters += 1;
        else if (sc.lo <= 1) shutouts += 1;
        else decisive += 1;
      }

      if (turns > 0) {
        pvpTurnValues.push(turns);
        pvpTurnSum += turns;
        pvpTurnCount += 1;
        if (turns < shortestMatchTurns) shortestMatchTurns = turns;
        if (turns > longestMatchTurns) longestMatchTurns = turns;

        const mapName = (g.map || '').trim();
        if (mapName) {
          const current = mapAgg.get(mapName) || {
            games: 0,
            turnSum: 0,
            teamAWins: 0,
            teamBWins: 0,
          };
          current.games += 1;
          current.turnSum += turns;
          if (tw === 'TeamA') current.teamAWins += 1;
          else if (tw === 'TeamB') current.teamBWins += 1;
          mapAgg.set(mapName, current);
        }
      }
    }

    const parts = toGmtPlus1Parts(g.date);
    if (parts) {
      const mKey = `${parts.year}-${String(parts.month).padStart(2, '0')}`;
      const mEntry = monthlyGamesMap.get(mKey) || {
        year: parts.year,
        month: parts.month,
        games: 0,
        players: new Set<string>(),
      };
      mEntry.games += 1;
      monthlyGamesMap.set(mKey, mEntry);

      hourlyCounts[parts.hour].games += 1;
      weekdayCounts[parts.weekdayIndex].games += 1;
      dayCounts.set(parts.dayKey, (dayCounts.get(parts.dayKey) || 0) + 1);
    }
  });

  if (!Number.isFinite(shortestMatchTurns)) {
    shortestMatchTurns = 0;
  }

  let busiestDay: { date: string; games: number } | null = null;
  dayCounts.forEach((count, date) => {
    if (!busiestDay || count > busiestDay.games) {
      busiestDay = { date, games: count };
    }
  });

  // Stats aggregation
  const playerGameCounts = new Map<string, number>();
  const heroSet = new Set<string>();

  interface HeroAgg {
    hero: string;
    role: HeroRole;
    picks: number;
    wins: number;
    outcomesTracked: number;
    takedownsSum: number;
    deathblowsSum: number;
    damageSum: number;
    healingSum: number;
    dmgReceivedSum: number;
    deathsSum: number;
    powerupsSum: number;
    absorbSum: number;
    coverSum: number;
    empoweredSum: number;
    weakenedSum: number;
    movementDeniedSum: number;
    sightedSum: number;
    deadliest: number;
    supportiest: number;
    tankiest: number;
    decorated: number;
    fourHonor: number;
    catSlotsTotal: number;
    catSlotsUnused: number;
  }
  const heroAggMap = new Map<string, HeroAgg>();

  const dashCounts = new Map<string, number>();
  const combatCounts = new Map<string, number>();
  const prepCounts = new Map<string, number>();
  const loadoutCounts = new Map<string, number>();
  let loadoutTotal = 0;

  let dashTotal = 0;
  let dashUsedCount = 0;
  let combatTotal = 0;
  let combatUsedCount = 0;
  let prepTotal = 0;
  let prepUsedCount = 0;

  // Group PvP team rosters for Duos & Team Comps
  const teamRosters = new Map<
    string,
    { heroes: string[]; won: boolean | null }
  >();

  // Personal snapshot accumulator for active user
  const targetHandleLower = (userHandle || '').trim().toLowerCase();
  const personalAgg = {
    totalGames: 0,
    pvpGames: 0,
    pvpWins: 0,
    pvpOutcomes: 0,
    dmgSum: 0,
    healSum: 0,
    tdSum: 0,
    dbSum: 0,
    deathSum: 0,
    fourHonorCount: 0,
    bestDamage: null as { value: number; hero: string } | null,
    bestHealing: null as { value: number; hero: string } | null,
    heroes: new Map<
      string,
      { picks: number; wins: number; outcomes: number }
    >(),
    loadouts: new Map<string, number>(),
  };

  interface SkillAgg {
    key: string;
    abilityName: string;
    hero: string;
    slotNumber: number;
    slotType: 'Ability' | 'Ultimate';
    casts: number;
    damage: number;
    healing: number;
    absorb: number;
    potentialAbsorb: number;
    targets: number;
    taunts: number;
    energySelf: number;
    energyOthers: number;
    energyDrain: number;
  }
  const skillAggMap = new Map<string, SkillAgg>();
  let totalSkillCasts = 0;

  let pvpAppearances = 0;
  let fourHonorGames = 0;
  const fourHonorHeroCounts = new Map<string, number>();
  const thousandDamageHeroCounts = new Map<string, number>();
  let thousandDamageCount = 0;

  const topDamageRecords: SingleGameRecordRow[] = [];
  const topHealingRecords: SingleGameRecordRow[] = [];
  const topTakenRecords: SingleGameRecordRow[] = [];

  const damageVals: number[] = [];
  const healingVals: number[] = [];
  const takenVals: number[] = [];
  const deathsVals: number[] = [];

  const pushTop5 = (
    list: SingleGameRecordRow[],
    entry: SingleGameRecordRow,
  ) => {
    list.push(entry);
    list.sort((a, b) => b.value - a.value);
    if (list.length > 5) list.length = 5;
  };

  stats.forEach((s) => {
    const user = (s.user || '').trim();
    const isPersonal = Boolean(
      targetHandleLower && user.toLowerCase() === targetHandleLower,
    );

    if (user) {
      playerGameCounts.set(user, (playerGameCounts.get(user) || 0) + 1);
      if (isPersonal) {
        personalAgg.totalGames += 1;
      }
      const parts = toGmtPlus1Parts(s.createdAt);
      if (parts) {
        const mKey = `${parts.year}-${String(parts.month).padStart(2, '0')}`;
        const mEntry = monthlyGamesMap.get(mKey);
        if (mEntry) {
          mEntry.players.add(user);
        }
      }
    }

    const hero = normalizeHeroName(s.character);
    if (hero) {
      heroSet.add(hero);
    }

    if ((s.gametype || '').trim() !== 'PvP' || !hero) {
      return;
    }

    pvpAppearances += 1;

    const gKey = normalizeGameIdKey(s.game_id);
    const winningTeam = gKey ? gameWinById.get(gKey) : undefined;
    const playerTeam = (s.team || '').trim();
    const hasOutcome = Boolean(
      winningTeam && (playerTeam === 'TeamA' || playerTeam === 'TeamB'),
    );
    const won = hasOutcome ? playerTeam === winningTeam : false;

    if (gKey && (playerTeam === 'TeamA' || playerTeam === 'TeamB')) {
      const rosterKey = `${gKey}|${playerTeam}`;
      const roster = teamRosters.get(rosterKey) || {
        heroes: [],
        won: hasOutcome ? won : null,
      };
      roster.heroes.push(hero);
      teamRosters.set(rosterKey, roster);
    }

    const damage = Number(s.damage) || 0;
    const healing = Number(s.healing) || 0;
    const dmgReceived = Number(s.damage_received) || 0;
    const deaths = Number(s.deaths) || 0;
    const takedowns = Number(s.takedowns) || 0;
    const deathblows = Number(s.deathblows) || 0;
    const powerups = Number(s.PowerupsCollected) || 0;
    const absorb = Number(s.TotalPlayerAbsorb) || 0;
    const cover = Number(s.MyIncomingDamageReducedByCover) || 0;
    const empowered = Number(s.MyOutgoingExtraDamageFromEmpowered) || 0;
    const weakened = Number(s.MyOutgoingReducedDamageFromWeakened) || 0;
    const movementDenied = Number(s.MovementDeniedByMe) || 0;
    const sighted = Number(s.EnemiesSightedPerTurn) || 0;

    const deadliest = Boolean(s.Deadliest);
    const supportiest = Boolean(s.Supportiest);
    const tankiest = Boolean(s.Tankiest);
    const decorated = Boolean(s.MostDecorated);
    const isFourHonor = deadliest && supportiest && tankiest && decorated;

    const dash = mapCatalystName(s.DashCatalystName);
    const combat = mapCatalystName(s.CombatCatalystName);
    const prep = mapCatalystName(s.PrepCatalystName);

    let unusedSlotsThisGame = 0;
    let totalSlotsThisGame = 0;
    if (dash) {
      dashCounts.set(dash, (dashCounts.get(dash) || 0) + 1);
      dashTotal += 1;
      totalSlotsThisGame += 1;
      if (s.DashCatalystUsed) dashUsedCount += 1;
      else unusedSlotsThisGame += 1;
    }
    if (combat) {
      combatCounts.set(combat, (combatCounts.get(combat) || 0) + 1);
      combatTotal += 1;
      totalSlotsThisGame += 1;
      if (s.CombatCatalystUsed) combatUsedCount += 1;
      else unusedSlotsThisGame += 1;
    }
    if (prep) {
      prepCounts.set(prep, (prepCounts.get(prep) || 0) + 1);
      prepTotal += 1;
      totalSlotsThisGame += 1;
      if (s.PrepCatalystUsed) prepUsedCount += 1;
      else unusedSlotsThisGame += 1;
    }

    const loadoutKey =
      dash && combat && prep ? `${dash} + ${combat} + ${prep}` : null;
    if (loadoutKey) {
      loadoutTotal += 1;
      loadoutCounts.set(loadoutKey, (loadoutCounts.get(loadoutKey) || 0) + 1);
    }

    if (isPersonal) {
      personalAgg.pvpGames += 1;
      if (hasOutcome) {
        personalAgg.pvpOutcomes += 1;
        if (won) personalAgg.pvpWins += 1;
      }
      personalAgg.dmgSum += damage;
      personalAgg.healSum += healing;
      personalAgg.tdSum += takedowns;
      personalAgg.dbSum += deathblows;
      personalAgg.deathSum += deaths;
      if (isFourHonor) personalAgg.fourHonorCount += 1;
      if (!personalAgg.bestDamage || damage > personalAgg.bestDamage.value) {
        personalAgg.bestDamage = { value: damage, hero };
      }
      if (!personalAgg.bestHealing || healing > personalAgg.bestHealing.value) {
        personalAgg.bestHealing = { value: healing, hero };
      }
      const ph = personalAgg.heroes.get(hero) || {
        picks: 0,
        wins: 0,
        outcomes: 0,
      };
      ph.picks += 1;
      if (hasOutcome) {
        ph.outcomes += 1;
        if (won) ph.wins += 1;
      }
      personalAgg.heroes.set(hero, ph);
      if (loadoutKey) {
        personalAgg.loadouts.set(
          loadoutKey,
          (personalAgg.loadouts.get(loadoutKey) || 0) + 1,
        );
      }
    }

    const agg = heroAggMap.get(hero) || {
      hero,
      role: getHeroRole(hero),
      picks: 0,
      wins: 0,
      outcomesTracked: 0,
      takedownsSum: 0,
      deathblowsSum: 0,
      damageSum: 0,
      healingSum: 0,
      dmgReceivedSum: 0,
      deathsSum: 0,
      powerupsSum: 0,
      absorbSum: 0,
      coverSum: 0,
      empoweredSum: 0,
      weakenedSum: 0,
      movementDeniedSum: 0,
      sightedSum: 0,
      deadliest: 0,
      supportiest: 0,
      tankiest: 0,
      decorated: 0,
      fourHonor: 0,
      catSlotsTotal: 0,
      catSlotsUnused: 0,
    };

    agg.picks += 1;
    if (hasOutcome) {
      agg.outcomesTracked += 1;
      if (won) agg.wins += 1;
    }
    agg.takedownsSum += takedowns;
    agg.deathblowsSum += deathblows;
    agg.damageSum += damage;
    agg.healingSum += healing;
    agg.dmgReceivedSum += dmgReceived;
    agg.deathsSum += deaths;
    agg.powerupsSum += powerups;
    agg.absorbSum += absorb;
    agg.coverSum += cover;
    agg.empoweredSum += empowered;
    agg.weakenedSum += weakened;
    agg.movementDeniedSum += movementDenied;
    agg.sightedSum += sighted;
    agg.catSlotsTotal += totalSlotsThisGame;
    agg.catSlotsUnused += unusedSlotsThisGame;
    if (deadliest) agg.deadliest += 1;
    if (supportiest) agg.supportiest += 1;
    if (tankiest) agg.tankiest += 1;
    if (decorated) agg.decorated += 1;
    if (isFourHonor) {
      agg.fourHonor += 1;
      fourHonorGames += 1;
      fourHonorHeroCounts.set(hero, (fourHonorHeroCounts.get(hero) || 0) + 1);
    }
    heroAggMap.set(hero, agg);

    if (damage >= 1000) {
      thousandDamageCount += 1;
      thousandDamageHeroCounts.set(
        hero,
        (thousandDamageHeroCounts.get(hero) || 0) + 1,
      );
    }

    pushTop5(topDamageRecords, {
      id: s.id,
      hero,
      user,
      value: damage,
      unit: 'dmg',
    });
    pushTop5(topHealingRecords, {
      id: s.id,
      hero,
      user,
      value: healing,
      unit: 'heal',
    });
    pushTop5(topTakenRecords, {
      id: s.id,
      hero,
      user,
      value: dmgReceived,
      unit: 'taken',
    });

    damageVals.push(damage);
    healingVals.push(healing);
    takenVals.push(dmgReceived);
    deathsVals.push(deaths);

    if (Array.isArray(s.advancedstats)) {
      s.advancedstats.forEach((ab) => {
        const casts = Number(ab.CastCount) || 0;
        if (casts <= 0) return;
        totalSkillCasts += casts;

        const actionType = Number(ab.ActionType);
        if (actionType <= 0) return;

        const slotNumber = actionType + 1;
        const slotType: 'Ability' | 'Ultimate' =
          slotNumber >= 5 ? 'Ultimate' : 'Ability';
        const abilityName = (ab.AbilityName || '').trim();
        if (!abilityName) return;

        const key = `${hero}|${slotNumber}|${abilityName}`;
        const existing = skillAggMap.get(key) || {
          key,
          abilityName,
          hero,
          slotNumber,
          slotType,
          casts: 0,
          damage: 0,
          healing: 0,
          absorb: 0,
          potentialAbsorb: 0,
          targets: 0,
          taunts: 0,
          energySelf: 0,
          energyOthers: 0,
          energyDrain: 0,
        };
        existing.casts += casts;
        existing.damage += Number(ab.TotalDamage) || 0;
        existing.healing += Number(ab.TotalHealing) || 0;
        existing.absorb += Number(ab.TotalAbsorb) || 0;
        existing.potentialAbsorb += Number(ab.TotalPotentialAbsorb) || 0;
        existing.targets += Number(ab.TotalTargetsHit) || 0;
        existing.taunts += Number(ab.TauntCount) || 0;
        existing.energySelf += Number(ab.TotalEnergyGainOnSelf) || 0;
        existing.energyOthers += Number(ab.TotalEnergyGainToOthers) || 0;
        existing.energyDrain += Number(ab.TotalEnergyLossToOthers) || 0;
        skillAggMap.set(key, existing);
      });
    }
  });

  // Timeline monthly sorted
  const monthly: MonthlyPoint[] = Array.from(monthlyGamesMap.entries())
    .sort(([a], [b]) => a.localeCompare(b))
    .map(([key, val]) => ({
      year: val.year,
      month: val.month,
      key,
      games: val.games,
      players: val.players.size,
    }));

  // Popularity
  const allHeroAggs = Array.from(heroAggMap.values());
  const allHeroes: HeroPickRow[] = allHeroAggs
    .map((h) => ({
      hero: h.hero,
      role: h.role,
      picks: h.picks,
      share: pvpAppearances > 0 ? (h.picks / pvpAppearances) * 100 : 0,
    }))
    .sort((a, b) => b.picks - a.picks);

  const roles: RoleShareRow[] = (
    ['Firepower', 'Support', 'Frontline'] as HeroRole[]
  ).map((role) => {
    const roleHeroes = allHeroes.filter((h) => h.role === role);
    const picks = roleHeroes.reduce((sum, h) => sum + h.picks, 0);
    return {
      role,
      picks,
      share: pvpAppearances > 0 ? (picks / pvpAppearances) * 100 : 0,
      topHero: roleHeroes[0]?.hero || '—',
      top3: roleHeroes.slice(0, 3),
    };
  });

  // Hero Title Wall (18 titles: original 12 + 6 Tactical & Utility titles)
  const minPicksForAvg = Math.max(2, Math.floor(pvpAppearances * 0.002));
  const eligible = allHeroAggs.filter((h) => h.picks >= minPicksForAvg);
  const titlePool = eligible.length >= 3 ? eligible : allHeroAggs;

  const makeTitleCard = (
    id: string,
    title: string,
    accent: string,
    unit: string,
    noteFn: (top: HeroAgg) => string,
    scoreFn: (h: HeroAgg) => number,
    formatVal: (v: number) => string,
    ascending = false,
  ): HeroTitleCard | null => {
    if (titlePool.length === 0) return null;
    const sorted = [...titlePool].sort((a, b) =>
      ascending ? scoreFn(a) - scoreFn(b) : scoreFn(b) - scoreFn(a),
    );
    const top = sorted[0];
    if (!top) return null;
    return {
      id,
      title,
      hero: top.hero,
      valueDisplay: formatVal(scoreFn(top)),
      unit,
      note: noteFn(top),
      accent,
      top3: sorted.slice(0, 3).map((item) => ({
        hero: item.hero,
        valueDisplay: formatVal(scoreFn(item)),
      })),
    };
  };

  const titles: HeroTitleCard[] = [
    makeTitleCard(
      'popular',
      'Most Popular',
      '#f59e0b',
      'picks',
      (top) =>
        `Share of all hero picks: ${((top.picks / Math.max(1, pvpAppearances)) * 100).toFixed(2)}%`,
      (h) => h.picks,
      (v) => Math.round(v).toLocaleString(),
    ),
    makeTitleCard(
      'damage',
      'Damage King',
      '#ef4444',
      'avg damage',
      () => 'Highest average damage per game',
      (h) => h.damageSum / Math.max(1, h.picks),
      (v) => v.toFixed(1),
    ),
    makeTitleCard(
      'healing',
      'Healing Hands',
      '#10b981',
      'avg healing',
      () => 'Top healer on the battlefield',
      (h) => h.healingSum / Math.max(1, h.picks),
      (v) => v.toFixed(1),
    ),
    makeTitleCard(
      'ironWall',
      'The Iron Wall',
      '#3b82f6',
      'avg damage taken',
      () => 'Best at taking hits and staying up',
      (h) => h.dmgReceivedSum / Math.max(1, h.picks),
      (v) => v.toFixed(1),
    ),
    makeTitleCard(
      'deathsMost',
      'Glutton for Punishment',
      '#f43f5e',
      'avg deaths',
      () => 'First to fall more often than anyone',
      (h) => h.deathsSum / Math.max(1, h.picks),
      (v) => v.toFixed(2),
    ),
    makeTitleCard(
      'deathsLeast',
      'Survival Expert',
      '#14b8a6',
      'avg deaths',
      () => 'The lineup regular with the fewest deaths',
      (h) => h.deathsSum / Math.max(1, h.picks),
      (v) => v.toFixed(2),
      true,
    ),
    makeTitleCard(
      'scavenger',
      'King of Scavengers',
      '#8b5cf6',
      'avg power-ups',
      () => 'Leaves nothing behind on the map',
      (h) => h.powerupsSum / Math.max(1, h.picks),
      (v) => v.toFixed(2),
    ),
    makeTitleCard(
      'deadliest',
      'Deadliest Regular',
      '#dc2626',
      'Deadliest rate',
      () => 'Highest share of Deadliest honors',
      (h) => (h.deadliest / Math.max(1, h.picks)) * 100,
      (v) => `${v.toFixed(1)}%`,
    ),
    makeTitleCard(
      'supportStar',
      'Support Star',
      '#0d9488',
      'Supportiest rate',
      () => 'The teammate everyone wants on their side',
      (h) => (h.supportiest / Math.max(1, h.picks)) * 100,
      (v) => `${v.toFixed(1)}%`,
    ),
    makeTitleCard(
      'fortress',
      'Fortress',
      '#2563eb',
      'Tankiest rate',
      () => 'Takes the hardest hits, earns the most honors',
      (h) => (h.tankiest / Math.max(1, h.picks)) * 100,
      (v) => `${v.toFixed(1)}%`,
    ),
    makeTitleCard(
      'decorated',
      'Decoration Magnet',
      '#d97706',
      'Decorated rate',
      () => 'A highlight reel that never stops',
      (h) => (h.decorated / Math.max(1, h.picks)) * 100,
      (v) => `${v.toFixed(1)}%`,
    ),
    makeTitleCard(
      'fourHonor',
      'Four-Honor Collector',
      '#7c3aed',
      'four-honor games',
      (top) =>
        fourHonorGames > 0
          ? `${((top.fourHonor / fourHonorGames) * 100).toFixed(1)}% of the season's ${fourHonorGames} four-honor games`
          : 'No four-honor games recorded yet',
      (h) => h.fourHonor,
      (v) => Math.round(v).toLocaleString(),
    ),
    // 6 Tactical & Utility Titles
    makeTitleCard(
      'shieldMaster',
      'Shield Master',
      '#0ea5e9',
      'avg absorbed',
      () => 'Most shield damage absorbed per game',
      (h) => h.absorbSum / Math.max(1, h.picks),
      (v) => v.toFixed(1),
    ),
    makeTitleCard(
      'coverTactician',
      'Cover Tactician',
      '#6366f1',
      'avg mitigated',
      () => 'Best at reducing incoming damage with cover',
      (h) => h.coverSum / Math.max(1, h.picks),
      (v) => v.toFixed(1),
    ),
    makeTitleCard(
      'ccKing',
      'Crowd Control King',
      '#a855f7',
      'avg tiles denied',
      () => 'Most enemy movement denied per match',
      (h) => h.movementDeniedSum / Math.max(1, h.picks),
      (v) => v.toFixed(2),
    ),
    makeTitleCard(
      'masterScout',
      'Master Scout',
      '#14b8a6',
      'enemies / turn',
      () => 'Most enemies revealed per turn on average',
      (h) => h.sightedSum / Math.max(1, h.picks),
      (v) => v.toFixed(2),
    ),
    makeTitleCard(
      'mightMaximizer',
      'Might Maximizer',
      '#f97316',
      'avg bonus dmg',
      () => 'Most extra outgoing damage from Empowered/Might',
      (h) => h.empoweredSum / Math.max(1, h.picks),
      (v) => v.toFixed(1),
    ),
    makeTitleCard(
      'debuffSpecialist',
      'Debuff Specialist',
      '#ec4899',
      'avg weakened dmg',
      () => 'Most enemy damage reduced via Weaken',
      (h) => h.weakenedSum / Math.max(1, h.picks),
      (v) => v.toFixed(1),
    ),
  ].filter((card): card is HeroTitleCard => card !== null);

  // Catalysts & Catalyst Habits
  const buildCatalystSlot = (
    slot: 'Dash' | 'Combat' | 'Prep',
    counts: Map<string, number>,
    used: number,
    slotTotal: number,
  ): CatalystSlotData => {
    const total = Array.from(counts.values()).reduce((a, b) => a + b, 0);
    const items: CatalystItem[] = Array.from(counts.entries())
      .map(([name, count]) => ({
        name,
        count,
        share: total > 0 ? (count / total) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count);
    return {
      slot,
      total,
      usedRate: slotTotal > 0 ? (used / slotTotal) * 100 : 0,
      items,
    };
  };

  const catalysts: CatalystSlotData[] = [
    buildCatalystSlot('Dash', dashCounts, dashUsedCount, dashTotal),
    buildCatalystSlot('Combat', combatCounts, combatUsedCount, combatTotal),
    buildCatalystSlot('Prep', prepCounts, prepUsedCount, prepTotal),
  ];

  const catalystExtra: CatalystExtraData = {
    usageRates: [
      {
        slot: 'Dash',
        usedRate: dashTotal > 0 ? (dashUsedCount / dashTotal) * 100 : 0,
        unusedCount: Math.max(0, dashTotal - dashUsedCount),
        total: dashTotal,
      },
      {
        slot: 'Combat',
        usedRate: combatTotal > 0 ? (combatUsedCount / combatTotal) * 100 : 0,
        unusedCount: Math.max(0, combatTotal - combatUsedCount),
        total: combatTotal,
      },
      {
        slot: 'Prep',
        usedRate: prepTotal > 0 ? (prepUsedCount / prepTotal) * 100 : 0,
        unusedCount: Math.max(0, prepTotal - prepUsedCount),
        total: prepTotal,
      },
    ],
    topLoadouts: Array.from(loadoutCounts.entries())
      .map(([combo, count]) => ({
        combo,
        count,
        share: loadoutTotal > 0 ? (count / loadoutTotal) * 100 : 0,
      }))
      .sort((a, b) => b.count - a.count)
      .slice(0, 5),
    forgetfulHeroes: titlePool
      .filter((h) => h.catSlotsTotal > 0)
      .map((h) => ({
        hero: h.hero,
        unusedRate: (h.catSlotsUnused / h.catSlotsTotal) * 100,
        picks: h.picks,
      }))
      .sort((a, b) => b.unusedRate - a.unusedRate)
      .slice(0, 5),
  };

  // Skills (including Shield Efficiency & Avg Energy Gain)
  const allSkills = Array.from(skillAggMap.values());
  const minCastsForAvg = Math.max(5, Math.floor(pvpAppearances * 0.002));
  const avgEligibleSkills = allSkills.filter((s) => s.casts >= minCastsForAvg);
  const skillAvgPool =
    avgEligibleSkills.length >= 5 ? avgEligibleSkills : allSkills;

  const mapSkillRow = (
    s: SkillAgg,
    value: number,
    valueDisplay: string,
  ): SkillMetricRow => ({
    abilityName: s.abilityName,
    hero: s.hero,
    slotNumber: s.slotNumber,
    slotType: s.slotType,
    casts: s.casts,
    value,
    valueDisplay,
  });

  const mostCast = [...allSkills]
    .sort((a, b) => b.casts - a.casts)
    .slice(0, 5)
    .map((s) => mapSkillRow(s, s.casts, `${s.casts.toLocaleString()} casts`));

  const avgDamage = [...skillAvgPool]
    .sort((a, b) => b.damage / b.casts - a.damage / a.casts)
    .slice(0, 5)
    .map((s) => {
      const v = s.damage / s.casts;
      return mapSkillRow(s, v, `${v.toFixed(1)} / cast`);
    });

  const avgHealing = [...skillAvgPool]
    .filter((s) => s.healing > 0)
    .sort((a, b) => b.healing / b.casts - a.healing / a.casts)
    .slice(0, 5)
    .map((s) => {
      const v = s.healing / s.casts;
      return mapSkillRow(s, v, `${v.toFixed(1)} / cast`);
    });

  const avgShield = [...skillAvgPool]
    .filter((s) => s.absorb > 0)
    .sort((a, b) => b.absorb / b.casts - a.absorb / a.casts)
    .slice(0, 5)
    .map((s) => {
      const v = s.absorb / s.casts;
      return mapSkillRow(s, v, `${v.toFixed(1)} / cast`);
    });

  const avgTargets = [...skillAvgPool]
    .filter((s) => s.targets > 0)
    .sort((a, b) => b.targets / b.casts - a.targets / a.casts)
    .slice(0, 5)
    .map((s) => {
      const v = s.targets / s.casts;
      return mapSkillRow(s, v, `${v.toFixed(2)} / cast`);
    });

  const taunts = [...allSkills]
    .filter((s) => s.taunts > 0)
    .sort((a, b) => b.taunts - a.taunts)
    .slice(0, 5)
    .map((s) => mapSkillRow(s, s.taunts, s.taunts.toLocaleString()));

  const shieldEfficiency = [...skillAvgPool]
    .filter((s) => s.potentialAbsorb >= 50 && s.absorb > 0)
    .map((s) => ({
      s,
      eff: Math.min(100, (s.absorb / s.potentialAbsorb) * 100),
    }))
    .sort((a, b) => b.eff - a.eff)
    .slice(0, 5)
    .map(({ s, eff }) => mapSkillRow(s, eff, `${eff.toFixed(1)}% blocked`));

  const energyGain = [...skillAvgPool]
    .filter((s) => s.energySelf + s.energyOthers > 0)
    .map((s) => ({
      s,
      avg: (s.energySelf + s.energyOthers) / s.casts,
    }))
    .sort((a, b) => b.avg - a.avg)
    .slice(0, 5)
    .map(({ s, avg }) =>
      mapSkillRow(s, avg, `${avg.toFixed(1)} energy / cast`),
    );

  // Maps
  const totalMapGames = Array.from(mapAgg.values()).reduce(
    (sum, m) => sum + m.games,
    0,
  );
  const mapItems: MapStatRow[] = Array.from(mapAgg.entries())
    .map(([map, v]) => ({
      map,
      games: v.games,
      share: totalMapGames > 0 ? (v.games / totalMapGames) * 100 : 0,
      avgTurns: v.games > 0 ? v.turnSum / v.games : 0,
    }))
    .sort((a, b) => b.games - a.games);

  // Records clubs
  const thousandDamageHeroes = Array.from(thousandDamageHeroCounts.entries())
    .map(([hero, count]) => ({ hero, count }))
    .sort((a, b) => b.count - a.count || a.hero.localeCompare(b.hero));

  const fourHonorHeroes = Array.from(fourHonorHeroCounts.entries())
    .map(([hero, count]) => ({ hero, count }))
    .sort((a, b) => b.count - a.count || a.hero.localeCompare(b.hero))
    .slice(0, 6);

  // Playstyle distributions
  const hundredBrackets = [
    { label: '0-99', min: 0, max: 99 },
    { label: '100-199', min: 100, max: 199 },
    { label: '200-299', min: 200, max: 299 },
    { label: '300-399', min: 300, max: 399 },
    { label: '400-499', min: 400, max: 499 },
    { label: '500-599', min: 500, max: 599 },
    { label: '600-699', min: 600, max: 699 },
    { label: '700-799', min: 700, max: 799 },
    { label: '800-899', min: 800, max: 899 },
    { label: '900-999', min: 900, max: 999 },
    { label: '1000+', min: 1000, max: Number.POSITIVE_INFINITY },
  ];

  const healBrackets = [
    { label: '0', min: 0, max: 0 },
    { label: '1-49', min: 1, max: 49 },
    { label: '50-99', min: 50, max: 99 },
    { label: '100-199', min: 100, max: 199 },
    { label: '200-299', min: 200, max: 299 },
    { label: '300-399', min: 300, max: 399 },
    { label: '400-499', min: 400, max: 499 },
    { label: '500-599', min: 500, max: 599 },
    { label: '600-699', min: 600, max: 699 },
    { label: '700-799', min: 700, max: 799 },
    { label: '800+', min: 800, max: Number.POSITIVE_INFINITY },
  ];

  const deathBrackets = [
    { label: '0', min: 0, max: 0 },
    { label: '1', min: 1, max: 1 },
    { label: '2', min: 2, max: 2 },
    { label: '3', min: 3, max: 3 },
    { label: '4', min: 4, max: 4 },
    { label: '5+', min: 5, max: Number.POSITIVE_INFINITY },
  ];

  const turnBrackets = [
    { label: '≤14', min: 1, max: 14 },
    { label: '15-17', min: 15, max: 17 },
    { label: '18-20', min: 18, max: 20 },
    { label: '21-24', min: 21, max: 24 },
    { label: '25-29', min: 25, max: 29 },
    { label: '30+', min: 30, max: Number.POSITIVE_INFINITY },
  ];

  // Match Outcomes & Balance
  const sideTotal = teamAWinsTotal + teamBWinsTotal;
  const totalServerGames = Array.from(serverCounts.values()).reduce(
    (sum, c) => sum + c,
    0,
  );
  const outcomes: MatchOutcomesData = {
    sideBalance: {
      teamAWins: teamAWinsTotal,
      teamBWins: teamBWinsTotal,
      total: sideTotal,
      teamAWinRate: sideTotal > 0 ? (teamAWinsTotal / sideTotal) * 100 : 50,
      teamBWinRate: sideTotal > 0 ? (teamBWinsTotal / sideTotal) * 100 : 50,
      byMap: Array.from(mapAgg.entries())
        .map(([map, v]) => {
          const t = v.teamAWins + v.teamBWins;
          return {
            map,
            games: v.games,
            teamAWinRate: t > 0 ? (v.teamAWins / t) * 100 : 50,
            teamBWinRate: t > 0 ? (v.teamBWins / t) * 100 : 50,
          };
        })
        .sort((a, b) => b.games - a.games),
    },
    scores: {
      nailBiters,
      decisive,
      shutouts,
      total: scoreTotal,
      topScorelines: Array.from(scorelineCounts.entries())
        .map(([score, count]) => ({
          score,
          count,
          share: scoreTotal > 0 ? (count / scoreTotal) * 100 : 0,
        }))
        .sort((a, b) => b.count - a.count)
        .slice(0, 6),
    },
    turnDistribution: buildDistribution(pvpTurnValues, turnBrackets, 'turns')
      .buckets,
    servers: Array.from(serverCounts.entries())
      .map(([server, gamesCount]) => ({
        server,
        games: gamesCount,
        share: totalServerGames > 0 ? (gamesCount / totalServerGames) * 100 : 0,
      }))
      .sort((a, b) => b.games - a.games),
  };

  // Hero Win Rates, KDA, Duos & Team Comps
  const heroPerformance: HeroPerformanceRow[] = titlePool
    .map((h) => ({
      hero: h.hero,
      role: h.role,
      picks: h.picks,
      wins: h.wins,
      winRate: h.outcomesTracked > 0 ? (h.wins / h.outcomesTracked) * 100 : 0,
      kda: h.takedownsSum / Math.max(1, h.deathsSum),
      avgTakedowns: h.takedownsSum / Math.max(1, h.picks),
      avgDeathblows: h.deathblowsSum / Math.max(1, h.picks),
      finisherRate:
        h.takedownsSum > 0 ? (h.deathblowsSum / h.takedownsSum) * 100 : 0,
    }))
    .sort((a, b) => b.winRate - a.winRate);

  const roleWinRates = (
    ['Firepower', 'Support', 'Frontline'] as HeroRole[]
  ).map((role) => {
    const items = allHeroAggs.filter((h) => h.role === role);
    const picks = items.reduce((s, h) => s + h.picks, 0);
    const wins = items.reduce((s, h) => s + h.wins, 0);
    const tracked = items.reduce((s, h) => s + h.outcomesTracked, 0);
    return {
      role,
      picks,
      wins,
      winRate: tracked > 0 ? (wins / tracked) * 100 : 0,
    };
  });

  const duoAgg = new Map<string, { games: number; wins: number }>();
  const compAgg = new Map<string, { games: number; wins: number }>();
  let totalCompTeams = 0;

  teamRosters.forEach((roster) => {
    const uniqueHeroes = Array.from(new Set(roster.heroes)).sort();
    for (let i = 0; i < uniqueHeroes.length; i += 1) {
      for (let j = i + 1; j < uniqueHeroes.length; j += 1) {
        const key = `${uniqueHeroes[i]}|${uniqueHeroes[j]}`;
        const cur = duoAgg.get(key) || { games: 0, wins: 0 };
        cur.games += 1;
        if (roster.won) cur.wins += 1;
        duoAgg.set(key, cur);
      }
    }

    if (roster.heroes.length === 4) {
      let fp = 0;
      let fl = 0;
      let sup = 0;
      roster.heroes.forEach((h) => {
        const r = getHeroRole(h);
        if (r === 'Firepower') fp += 1;
        else if (r === 'Frontline') fl += 1;
        else sup += 1;
      });
      const compKey = `${fp} FP · ${fl} FL · ${sup} SUP`;
      const cur = compAgg.get(compKey) || { games: 0, wins: 0 };
      cur.games += 1;
      if (roster.won) cur.wins += 1;
      compAgg.set(compKey, cur);
      totalCompTeams += 1;
    }
  });

  const minDuoGames = Math.max(3, Math.floor(modeCounts.PvP * 0.005));
  const duoEntries = Array.from(duoAgg.entries()).map(([key, val]) => {
    const [heroA, heroB] = key.split('|');
    return {
      heroA,
      heroB,
      games: val.games,
      wins: val.wins,
      winRate: val.games > 0 ? (val.wins / val.games) * 100 : 0,
    };
  });
  const eligibleDuos = duoEntries.filter((d) => d.games >= minDuoGames);
  const topDuos = (eligibleDuos.length >= 4 ? eligibleDuos : duoEntries)
    .sort((a, b) => b.winRate - a.winRate || b.games - a.games)
    .slice(0, 8);

  const topComps = Array.from(compAgg.entries())
    .map(([comp, val]) => ({
      comp,
      games: val.games,
      share: totalCompTeams > 0 ? (val.games / totalCompTeams) * 100 : 0,
      winRate: val.games > 0 ? (val.wins / val.games) * 100 : 0,
    }))
    .sort((a, b) => b.games - a.games)
    .slice(0, 6);

  const meta: MetaSynergyData = {
    heroPerformance,
    roleWinRates,
    topDuos,
    topComps,
  };

  // Community Commitment Tiers
  const tierDefs = [
    { label: 'Casual', range: '1–9 games', min: 1, max: 9 },
    { label: 'Regular', range: '10–49 games', min: 10, max: 49 },
    { label: 'Veteran', range: '50–199 games', min: 50, max: 199 },
    {
      label: 'Legend',
      range: '200+ games',
      min: 200,
      max: Number.POSITIVE_INFINITY,
    },
  ];
  const totalAccounts = playerGameCounts.size;
  const tierCounts = tierDefs.map(() => 0);
  playerGameCounts.forEach((cnt) => {
    const idx = tierDefs.findIndex((t) => cnt >= t.min && cnt <= t.max);
    if (idx !== -1) tierCounts[idx] += 1;
  });

  const community: CommunityTiersData = {
    tiers: tierDefs.map((t, i) => ({
      label: t.label,
      range: t.range,
      count: tierCounts[i],
      share: totalAccounts > 0 ? (tierCounts[i] / totalAccounts) * 100 : 0,
    })),
  };

  // Personal Season Snapshot
  let personal: PersonalSeasonSnapshot | null = null;
  if (userHandle && personalAgg.totalGames > 0) {
    const top3Heroes = Array.from(personalAgg.heroes.entries())
      .map(([hero, v]) => ({
        hero,
        role: getHeroRole(hero),
        picks: v.picks,
        winRate: v.outcomes > 0 ? (v.wins / v.outcomes) * 100 : 0,
      }))
      .sort((a, b) => b.picks - a.picks)
      .slice(0, 3);

    let favLoadout: string | null = null;
    let favCount = 0;
    personalAgg.loadouts.forEach((c, combo) => {
      if (c > favCount) {
        favCount = c;
        favLoadout = combo;
      }
    });

    personal = {
      handle: userHandle,
      totalGames: personalAgg.totalGames,
      pvpGames: personalAgg.pvpGames,
      pvpWins: personalAgg.pvpWins,
      pvpWinRate:
        personalAgg.pvpOutcomes > 0
          ? (personalAgg.pvpWins / personalAgg.pvpOutcomes) * 100
          : 0,
      avgDamage:
        personalAgg.pvpGames > 0
          ? personalAgg.dmgSum / personalAgg.pvpGames
          : 0,
      avgHealing:
        personalAgg.pvpGames > 0
          ? personalAgg.healSum / personalAgg.pvpGames
          : 0,
      avgDeaths:
        personalAgg.pvpGames > 0
          ? personalAgg.deathSum / personalAgg.pvpGames
          : 0,
      kda: personalAgg.tdSum / Math.max(1, personalAgg.deathSum),
      bestDamage: personalAgg.bestDamage,
      bestHealing: personalAgg.bestHealing,
      fourHonorCount: personalAgg.fourHonorCount,
      top3Heroes,
      favoriteLoadout: favLoadout,
    };
  }

  return {
    source: 'client',
    generatedAt: new Date().toISOString(),
    seasonLabel: getSeasonLabel(apiVersion),
    personal,
    overview: {
      totalGames: games.length,
      modeCounts,
      pvpAppearances,
      totalPlayers: totalAccounts,
      heroCount: heroSet.size,
      avgPvpTurns: pvpTurnCount > 0 ? pvpTurnSum / pvpTurnCount : 0,
      shortestMatchTurns,
      longestMatchTurns,
      fourHonorGames,
      fourHonorHeroCount: fourHonorHeroCounts.size,
    },
    timeline: {
      monthly,
      hourly: hourlyCounts,
      weekday: weekdayCounts,
      busiestDay,
    },
    popularity: {
      allHeroes,
      roles,
    },
    titles,
    catalysts,
    catalystExtra,
    skills: {
      totalCasts: totalSkillCasts,
      mostCast,
      avgDamage,
      avgHealing,
      avgShield,
      avgTargets,
      taunts,
      shieldEfficiency,
      energyGain,
    },
    maps: {
      items: mapItems,
      shortestMatchTurns,
      longestMatchTurns,
    },
    records: {
      damage: topDamageRecords,
      healing: topHealingRecords,
      dmgReceived: topTakenRecords,
      thousandDamageCount,
      thousandDamageHeroes,
      fourHonorTotal: fourHonorGames,
      fourHonorHeroCount: fourHonorHeroCounts.size,
      fourHonorHeroes,
    },
    distributions: {
      damage: buildDistribution(damageVals, hundredBrackets, 'damage'),
      healing: buildDistribution(healingVals, healBrackets, 'healing'),
      dmgReceived: buildDistribution(
        takenVals,
        hundredBrackets,
        'damage taken',
      ),
      deaths: buildDistribution(deathsVals, deathBrackets, 'deaths'),
    },
    outcomes,
    meta,
    community,
  };
}

// Simple in-memory cache per API version + user handle
const reportCache = new Map<
  string,
  { data: SeasonReportData; fetchedAt: number }
>();
const CACHE_TTL_MS = 5 * 60 * 1000;
const ARCHIVE_STORAGE_TTL_MS = 24 * 60 * 60 * 1000;
const STORAGE_PREFIX = 'evos_season_report_v2:';

function readStoredReport(
  cacheKey: string,
  ttlMs: number,
): SeasonReportData | null {
  try {
    const raw = window.localStorage.getItem(`${STORAGE_PREFIX}${cacheKey}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as {
      data?: SeasonReportData;
      fetchedAt?: number;
    };
    if (
      parsed?.data &&
      typeof parsed.fetchedAt === 'number' &&
      Date.now() - parsed.fetchedAt < ttlMs
    ) {
      return parsed.data;
    }
  } catch {
    // Ignore storage read/quota errors
  }
  return null;
}

function writeStoredReport(cacheKey: string, data: SeasonReportData): void {
  try {
    window.localStorage.setItem(
      `${STORAGE_PREFIX}${cacheKey}`,
      JSON.stringify({ data, fetchedAt: Date.now() }),
    );
  } catch {
    // Ignore storage write/quota errors
  }
}

export function clearSeasonReportCache(apiVersion?: StatsApiVersion): void {
  if (apiVersion) {
    Array.from(reportCache.keys()).forEach((k) => {
      if (k.startsWith(`${apiVersion}|`)) {
        reportCache.delete(k);
      }
    });
    try {
      const prefix = `${STORAGE_PREFIX}${apiVersion}|`;
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(prefix)) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore storage errors
    }
  } else {
    reportCache.clear();
    try {
      const keysToRemove: string[] = [];
      for (let i = 0; i < window.localStorage.length; i += 1) {
        const k = window.localStorage.key(i);
        if (k && k.startsWith(STORAGE_PREFIX)) keysToRemove.push(k);
      }
      keysToRemove.forEach((k) => window.localStorage.removeItem(k));
    } catch {
      // Ignore storage errors
    }
  }
}

/**
 * Fetches the Season Report for the selected Strapi database (`production`, `v2`, or `v1`).
 */
export async function fetchSeasonReport(
  apiVersion: StatsApiVersion,
  options?: {
    userHandle?: string;
    forceRefresh?: boolean;
    signal?: AbortSignal;
    onProgress?: (label: string, percent: number) => void;
  },
): Promise<SeasonReportResult> {
  const {
    userHandle = '',
    forceRefresh = false,
    signal,
    onProgress,
  } = options || {};

  const isArchive = apiVersion === 'v1' || apiVersion === 'v2';
  const memTtl = isArchive ? ARCHIVE_STORAGE_TTL_MS : CACHE_TTL_MS;
  const cacheKey = `${apiVersion}|${userHandle.trim().toLowerCase()}`;

  if (!forceRefresh) {
    const cached = reportCache.get(cacheKey);
    if (cached && Date.now() - cached.fetchedAt < memTtl) {
      return { data: cached.data };
    }
    if (isArchive) {
      const stored = readStoredReport(cacheKey, ARCHIVE_STORAGE_TTL_MS);
      if (stored) {
        reportCache.set(cacheKey, { data: stored, fetchedAt: Date.now() });
        return { data: stored };
      }
    }
  }

  const baseUrl = getStatsBaseUrl(apiVersion);

  // 1. Try fast server-side Strapi aggregation endpoint first
  try {
    onProgress?.(
      'Loading season report from server (first build may take a few seconds)...',
      10,
    );
    const params = new URLSearchParams();
    if (userHandle.trim()) {
      params.set('user', userHandle.trim());
    }
    if (forceRefresh) {
      params.set('refresh', '1');
    }
    const qs = params.toString();
    const endpointResp = await axios.get(
      `${baseUrl}api/stats/season-report${qs ? `?${qs}` : ''}`,
      { signal, timeout: 120000 },
    );
    const payload = endpointResp.data?.data || endpointResp.data;
    if (payload && payload.overview && payload.popularity) {
      const normalized: SeasonReportData = {
        ...payload,
        source: 'endpoint',
        seasonLabel: payload.seasonLabel || getSeasonLabel(apiVersion),
      };
      reportCache.set(cacheKey, { data: normalized, fetchedAt: Date.now() });
      if (isArchive) {
        writeStoredReport(cacheKey, normalized);
      }
      onProgress?.('Done', 100);
      return { data: normalized };
    }
  } catch (err) {
    if (axios.isAxiosError(err)) {
      if (err.code === 'ERR_CANCELED') {
        return { data: null };
      }
      const status = err.response?.status;
      // Only fall back to client-side aggregation when the endpoint does not exist (404/405).
      // Timeouts or 5xx errors mean the endpoint IS deployed but timed out or errored.
      if (status !== 404 && status !== 405) {
        const reason =
          err.code === 'ECONNABORTED' || status === 504
            ? 'The server took too long to aggregate this season archive (timeout). Please retry in a moment once the server cache warms up.'
            : `Season report server error${status ? ` (HTTP ${status})` : ''}: ${err.message}`;
        return { data: null, error: reason };
      }
    }
    // 404 / not deployed yet -> fall through to client-side live aggregation
  }

  // 2. Check database size before attempting client-side aggregation
  try {
    onProgress?.('Checking database size...', 15);
    const countResp = await axios.get(
      `${baseUrl}api/games?pagination[pageSize]=1&fields[0]=id`,
      { signal },
    );
    const totalGames: number =
      countResp.data?.meta?.pagination?.total ??
      (Array.isArray(countResp.data?.data) ? countResp.data.data.length : 0);

    if (totalGames > MAX_CLIENT_AGGREGATION_GAMES) {
      return {
        data: null,
        requiresBackendEndpoint: true,
        totalGames,
      };
    }

    // 3. Fetch all games in batches of 1000
    const gameFields = [
      'gameid',
      'date',
      'turns',
      'map',
      'gametype',
      'teamwin',
      'score',
      'server',
    ]
      .map((f, idx) => `fields[${idx}]=${f}`)
      .join('&');

    const games: RawGameRow[] = [];
    const gamePageSize = 1000;
    const totalGamePages = Math.max(1, Math.ceil(totalGames / gamePageSize));
    for (let page = 1; page <= totalGamePages; page += 1) {
      onProgress?.(
        `Loading games (${Math.min(games.length, totalGames)} / ${totalGames})...`,
        15 + Math.round((page / totalGamePages) * 25),
      );
      // eslint-disable-next-line no-await-in-loop
      const resp = await axios.get(
        `${baseUrl}api/games?pagination[page]=${page}&pagination[pageSize]=${gamePageSize}&${gameFields}`,
        { signal },
      );
      const rows = Array.isArray(resp.data?.data) ? resp.data.data : [];
      rows.forEach((item: any) => {
        const attrs = item.attributes || item;
        games.push({
          id: item.id,
          gameid: attrs.gameid,
          date: attrs.date,
          turns: attrs.turns,
          map: attrs.map,
          gametype: attrs.gametype,
          teamwin: attrs.teamwin,
          score: attrs.score,
          server: attrs.server,
        });
      });
    }

    // 4. Fetch all stats + advancedstats in batches of 500
    const statFields = [
      'game_id',
      'user',
      'character',
      'team',
      'gametype',
      'takedowns',
      'deathblows',
      'damage',
      'healing',
      'damage_received',
      'deaths',
      'TotalPlayerAbsorb',
      'PowerupsCollected',
      'MyIncomingDamageReducedByCover',
      'MyOutgoingExtraDamageFromEmpowered',
      'MyOutgoingReducedDamageFromWeakened',
      'MovementDeniedByMe',
      'EnemiesSightedPerTurn',
      'DashCatalystUsed',
      'DashCatalystName',
      'CombatCatalystUsed',
      'CombatCatalystName',
      'PrepCatalystUsed',
      'PrepCatalystName',
      'Deadliest',
      'Supportiest',
      'Tankiest',
      'MostDecorated',
      'createdAt',
    ]
      .map((f, idx) => `fields[${idx}]=${f}`)
      .join('&');

    const advFields = [
      'AbilityName',
      'ActionType',
      'CastCount',
      'TotalDamage',
      'TotalHealing',
      'TotalAbsorb',
      'TotalPotentialAbsorb',
      'TotalTargetsHit',
      'TauntCount',
      'TotalEnergyGainOnSelf',
      'TotalEnergyGainToOthers',
      'TotalEnergyLossToOthers',
    ]
      .map((f, idx) => `populate[advancedstats][fields][${idx}]=${f}`)
      .join('&');

    const stats: RawStatRow[] = [];
    const statPageSize = 500;
    let statPage = 1;
    let statPageCount = 1;

    do {
      onProgress?.(
        `Loading match stats (page ${statPage} / ${statPageCount})...`,
        40 + Math.round((statPage / Math.max(1, statPageCount)) * 55),
      );
      // eslint-disable-next-line no-await-in-loop
      const resp = await axios.get(
        `${baseUrl}api/stats?pagination[page]=${statPage}&pagination[pageSize]=${statPageSize}&${statFields}&${advFields}`,
        { signal },
      );
      statPageCount = resp.data?.meta?.pagination?.pageCount || 1;
      const rows = Array.isArray(resp.data?.data) ? resp.data.data : [];
      rows.forEach((item: any) => {
        const attrs = item.attributes || item;
        const advRaw = attrs.advancedstats?.data || attrs.advancedstats || [];
        const advancedstats: RawAbilityRow[] = Array.isArray(advRaw)
          ? advRaw.map((ab: any) => {
              const a = ab.attributes || ab;
              return {
                AbilityName: a.AbilityName,
                ActionType: a.ActionType,
                CastCount: a.CastCount,
                TotalDamage: a.TotalDamage,
                TotalHealing: a.TotalHealing,
                TotalAbsorb: a.TotalAbsorb,
                TotalPotentialAbsorb: a.TotalPotentialAbsorb,
                TotalTargetsHit: a.TotalTargetsHit,
                TauntCount: a.TauntCount,
                TotalEnergyGainOnSelf: a.TotalEnergyGainOnSelf,
                TotalEnergyGainToOthers: a.TotalEnergyGainToOthers,
                TotalEnergyLossToOthers: a.TotalEnergyLossToOthers,
              };
            })
          : [];
        stats.push({
          id: item.id,
          game_id: attrs.game_id,
          user: attrs.user,
          character: attrs.character,
          team: attrs.team,
          gametype: attrs.gametype,
          takedowns: attrs.takedowns,
          deathblows: attrs.deathblows,
          damage: attrs.damage,
          healing: attrs.healing,
          damage_received: attrs.damage_received,
          deaths: attrs.deaths,
          TotalPlayerAbsorb: attrs.TotalPlayerAbsorb,
          PowerupsCollected: attrs.PowerupsCollected,
          MyIncomingDamageReducedByCover: attrs.MyIncomingDamageReducedByCover,
          MyOutgoingExtraDamageFromEmpowered:
            attrs.MyOutgoingExtraDamageFromEmpowered,
          MyOutgoingReducedDamageFromWeakened:
            attrs.MyOutgoingReducedDamageFromWeakened,
          MovementDeniedByMe: attrs.MovementDeniedByMe,
          EnemiesSightedPerTurn: attrs.EnemiesSightedPerTurn,
          DashCatalystUsed: attrs.DashCatalystUsed,
          DashCatalystName: attrs.DashCatalystName,
          CombatCatalystUsed: attrs.CombatCatalystUsed,
          CombatCatalystName: attrs.CombatCatalystName,
          PrepCatalystUsed: attrs.PrepCatalystUsed,
          PrepCatalystName: attrs.PrepCatalystName,
          Deadliest: attrs.Deadliest,
          Supportiest: attrs.Supportiest,
          Tankiest: attrs.Tankiest,
          MostDecorated: attrs.MostDecorated,
          createdAt: attrs.createdAt,
          advancedstats,
        });
      });
      statPage += 1;
    } while (statPage <= statPageCount);

    onProgress?.('Building report...', 98);
    const computed = aggregateSeasonReport(
      games,
      stats,
      apiVersion,
      userHandle,
    );
    reportCache.set(cacheKey, { data: computed, fetchedAt: Date.now() });
    onProgress?.('Done', 100);
    return { data: computed };
  } catch (err) {
    if (axios.isAxiosError(err) && err.code === 'ERR_CANCELED') {
      return { data: null };
    }
    return {
      data: null,
      error:
        err instanceof Error ? err.message : 'Failed to load season report',
    };
  }
}
