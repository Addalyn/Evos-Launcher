/**
 * @fileoverview Season Report page for Atlas Reactor
 * Live Strapi-backed 9-section annual/season report positioned right below Global Stats.
 * Uses the launcher's configured MUI theme palette (colorPrimary, colorSecondary,
 * colorPaper, colorBackground, colorText, and dark/light mode) throughout.
 *
 * @author Evos Launcher Team
 */

import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  InputAdornment,
  LinearProgress,
  Paper,
  Stack,
  TextField,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import RefreshIcon from '@mui/icons-material/Refresh';
import SearchIcon from '@mui/icons-material/Search';
import { useTranslation } from 'react-i18next';
import EvosStore from 'renderer/lib/EvosStore';
import {
  CatalystSlotData,
  clearSeasonReportCache,
  fetchSeasonReport,
  getSeasonLabel,
  HeroRole,
  SeasonReportData,
  SkillMetricRow,
} from 'renderer/lib/seasonReportApi';
import ApiVersionToggle from '../generic/ApiVersionToggle';
import DiscordPage from './DiscordPage';
import {
  CatalystHabitsBlock,
  CommunityTiersSection,
  MatchOutcomesSection,
  MetaSynergySection,
  PersonalSeasonCard,
} from '../season-report/SeasonReportExtraSections';

const NAV_SECTIONS = [
  { id: 'sr-overview', label: 'Overview' },
  { id: 'sr-time', label: 'Timeline' },
  { id: 'sr-popularity', label: 'Popularity' },
  { id: 'sr-titles', label: 'Hero Titles' },
  { id: 'sr-catalyst', label: 'Catalysts' },
  { id: 'sr-skills', label: 'Skills' },
  { id: 'sr-maps', label: 'Maps' },
  { id: 'sr-records', label: 'Big Moments' },
  { id: 'sr-dist', label: 'Playstyle' },
  { id: 'sr-outcomes', label: 'Outcomes' },
  { id: 'sr-meta', label: 'Meta & Duos' },
  { id: 'sr-community', label: 'Community' },
];

const GMT_PLUS_1_OFFSET_MS = 60 * 60 * 1000;

function getCurrentGmtPlus1Clock(): { hour: number; timeLabel: string } {
  const shifted = new Date(Date.now() + GMT_PLUS_1_OFFSET_MS);
  const hour = shifted.getUTCHours();
  const minute = String(shifted.getUTCMinutes()).padStart(2, '0');
  return {
    hour,
    timeLabel: `${String(hour).padStart(2, '0')}:${minute} GMT+1`,
  };
}

interface SectionShellProps {
  id: string;
  num: string;
  title: string;
  description: string;
  accentA: string;
  accentB: string;
  children: React.ReactNode;
}

function SectionShell({
  id,
  num,
  title,
  description,
  accentA,
  accentB,
  children,
}: SectionShellProps): React.ReactElement {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';

  return (
    <Paper
      id={id}
      elevation={0}
      sx={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: '18px',
        p: { xs: 2.25, md: 3 },
        mb: 2.5,
        scrollMarginTop: '90px',
        backgroundColor: theme.palette.background.paper,
        border: `1px solid ${theme.palette.divider}`,
        boxShadow: isDark
          ? `0 8px 28px ${alpha(theme.palette.common.black, 0.35)}`
          : `0 8px 24px ${alpha(theme.palette.common.black, 0.06)}`,
        '&::before': {
          content: '""',
          position: 'absolute',
          left: 0,
          top: 0,
          right: 0,
          height: '4px',
          background: `linear-gradient(90deg, ${accentA}, ${accentB}, transparent 78%)`,
        },
      }}
    >
      <Stack direction="row" spacing={1.5} alignItems="flex-start" mb={1.75}>
        <Box
          sx={{
            flexShrink: 0,
            width: 34,
            height: 34,
            borderRadius: '10px',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            background: `linear-gradient(145deg, ${accentA}, ${accentB})`,
            color: theme.palette.primary.contrastText,
            fontSize: '0.78rem',
            fontWeight: 800,
          }}
        >
          {num}
        </Box>
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800, lineHeight: 1.3 }}>
            {title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {description}
          </Typography>
        </Box>
      </Stack>
      {children}
    </Paper>
  );
}

function CatalystDonutCard({
  slotData,
}: {
  slotData: CatalystSlotData;
}): React.ReactElement {
  const theme = useTheme();
  const [hoveredIndex, setHoveredIndex] = useState<number | null>(null);

  const donutColors = useMemo(
    () => [
      theme.palette.primary.main,
      theme.palette.secondary.main,
      theme.palette.info.main,
      theme.palette.warning.main,
      theme.palette.success.main,
    ],
    [
      theme.palette.primary.main,
      theme.palette.secondary.main,
      theme.palette.info.main,
      theme.palette.warning.main,
      theme.palette.success.main,
    ],
  );

  const activeItem =
    hoveredIndex !== null && slotData.items[hoveredIndex]
      ? slotData.items[hoveredIndex]
      : slotData.items[0];

  const conicGradient = useMemo(() => {
    if (slotData.items.length === 0) {
      return alpha(theme.palette.text.primary, 0.12);
    }
    let cursor = 0;
    const stops = slotData.items.map((item, idx) => {
      const start = cursor;
      cursor += item.share;
      const color = donutColors[idx % donutColors.length];
      return `${color} ${start.toFixed(2)}% ${Math.min(100, cursor).toFixed(2)}%`;
    });
    return `conic-gradient(${stops.join(', ')})`;
  }, [slotData.items, donutColors, theme.palette.text.primary]);

  const innerSurface = alpha(
    theme.palette.background.default,
    theme.palette.mode === 'dark' ? 0.45 : 0.65,
  );
  const hoverBg = alpha(theme.palette.primary.main, 0.14);

  return (
    <Box
      sx={{
        borderRadius: '14px',
        p: 2,
        border: `1px solid ${theme.palette.divider}`,
        background: innerSurface,
      }}
    >
      <Stack
        direction="row"
        justifyContent="space-between"
        alignItems="flex-start"
      >
        <Box>
          <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
            {slotData.slot}
          </Typography>
          <Typography
            variant="caption"
            sx={{
              letterSpacing: '1.2px',
              color: 'text.secondary',
              fontWeight: 700,
            }}
          >
            {slotData.slot.toUpperCase()}
          </Typography>
        </Box>
        <Typography variant="caption" color="text.secondary">
          {slotData.total.toLocaleString()} carries
        </Typography>
      </Stack>

      <Box
        sx={{
          position: 'relative',
          width: 156,
          height: 156,
          mx: 'auto',
          my: 2,
        }}
      >
        <Box
          sx={{
            width: '100%',
            height: '100%',
            borderRadius: '50%',
            background: conicGradient,
            position: 'relative',
            '&::after': {
              content: '""',
              position: 'absolute',
              inset: '28px',
              borderRadius: '50%',
              backgroundColor: theme.palette.background.paper,
            },
          }}
        />
        <Box
          sx={{
            position: 'absolute',
            inset: 0,
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            justifyContent: 'center',
            textAlign: 'center',
            px: 3,
            zIndex: 2,
          }}
        >
          <Typography
            variant="caption"
            sx={{ fontWeight: 800, lineHeight: 1.2 }}
          >
            {activeItem ? activeItem.name : '—'}
          </Typography>
          <Typography
            variant="subtitle1"
            sx={{
              fontWeight: 800,
              color: 'primary.main',
              lineHeight: 1.2,
              mt: 0.25,
            }}
          >
            {activeItem ? `${activeItem.share.toFixed(1)}%` : '0%'}
          </Typography>
        </Box>
      </Box>

      <Stack spacing={0.5}>
        {slotData.items.map((item, idx) => (
          <Box
            key={item.name}
            onMouseEnter={() => setHoveredIndex(idx)}
            onMouseLeave={() => setHoveredIndex(null)}
            sx={{
              display: 'grid',
              gridTemplateColumns: '10px 1fr auto 52px',
              alignItems: 'center',
              gap: 1,
              px: 1,
              py: 0.5,
              borderRadius: '8px',
              cursor: 'default',
              background: hoveredIndex === idx ? hoverBg : 'transparent',
            }}
          >
            <Box
              sx={{
                width: 9,
                height: 9,
                borderRadius: '50%',
                background: donutColors[idx % donutColors.length],
              }}
            />
            <Typography variant="caption" sx={{ fontWeight: 600 }}>
              {item.name}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {item.count.toLocaleString()}
            </Typography>
            <Typography
              variant="caption"
              sx={{ fontWeight: 700, textAlign: 'right' }}
            >
              {item.share.toFixed(2)}%
            </Typography>
          </Box>
        ))}
      </Stack>
    </Box>
  );
}

export default function SeasonReportPage(): React.ReactElement {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const { t } = useTranslation();
  const { activeUser, discordId, apiVersion, setApiVersion } = EvosStore();

  const [report, setReport] = useState<SeasonReportData | null>(null);
  const [loading, setLoading] = useState<boolean>(true);
  const [progressLabel, setProgressLabel] = useState<string>(
    'Loading season report...',
  );
  const [progressPct, setProgressPct] = useState<number>(10);
  const [requiresBackend, setRequiresBackend] = useState<boolean>(false);
  const [backendTotalGames, setBackendTotalGames] = useState<number>(0);
  const [errorMsg, setErrorMsg] = useState<string | null>(null);

  // Interactive section states
  const [monthlyMetric, setMonthlyMetric] = useState<'games' | 'players'>(
    'games',
  );
  const [roleFilter, setRoleFilter] = useState<'All' | HeroRole>('All');
  const [skillTab, setSkillTab] = useState<
    | 'casts'
    | 'damage'
    | 'healing'
    | 'shield'
    | 'shieldEff'
    | 'energy'
    | 'targets'
    | 'taunts'
  >('casts');
  const [recordTab, setRecordTab] = useState<
    'damage' | 'healing' | 'dmgReceived'
  >('damage');
  const [distTab, setDistTab] = useState<
    'damage' | 'healing' | 'dmgReceived' | 'deaths'
  >('damage');
  const defaultHandle = activeUser?.handle || '';
  const [handleInput, setHandleInput] = useState<string>(defaultHandle);
  const [lookupHandle, setLookupHandle] = useState<string>(defaultHandle);

  useEffect(() => {
    const next = activeUser?.handle || '';
    setHandleInput(next);
    setLookupHandle(next);
  }, [activeUser?.handle]);

  const [currentClock, setCurrentClock] = useState<{
    hour: number;
    timeLabel: string;
  }>(() => getCurrentGmtPlus1Clock());

  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentClock(getCurrentGmtPlus1Clock());
    }, 60 * 1000);
    return () => clearInterval(timer);
  }, []);

  const loadReport = useCallback(
    async (forceRefresh: boolean, signal?: AbortSignal) => {
      setLoading(true);
      setErrorMsg(null);
      setRequiresBackend(false);
      setProgressLabel('Loading season report...');
      setProgressPct(10);

      const res = await fetchSeasonReport(apiVersion, {
        userHandle: lookupHandle,
        forceRefresh,
        signal,
        onProgress: (label, pct) => {
          setProgressLabel(label);
          setProgressPct(pct);
        },
      });

      if (signal?.aborted) return;

      if (res.data) {
        setReport(res.data);
      } else if (res.requiresBackendEndpoint) {
        setReport(null);
        setRequiresBackend(true);
        setBackendTotalGames(res.totalGames || 0);
      } else if (res.error) {
        setReport(null);
        setErrorMsg(res.error);
      }

      setLoading(false);
    },
    [apiVersion, lookupHandle],
  );

  useEffect(() => {
    if (discordId === 0) return undefined;
    const controller = new AbortController();
    loadReport(false, controller.signal);
    return () => controller.abort();
  }, [discordId, loadReport]);

  // Derived values when report is loaded
  const monthlyGroupedByYear = useMemo(() => {
    if (!report) return [];
    const groups = new Map<number, typeof report.timeline.monthly>();
    report.timeline.monthly.forEach((pt) => {
      const list = groups.get(pt.year) || [];
      list.push(pt);
      groups.set(pt.year, list);
    });
    return Array.from(groups.entries()).sort(([a], [b]) => a - b);
  }, [report]);

  const activeSkillRows: SkillMetricRow[] = useMemo(() => {
    if (!report) return [];
    switch (skillTab) {
      case 'damage':
        return report.skills.avgDamage;
      case 'healing':
        return report.skills.avgHealing;
      case 'shield':
        return report.skills.avgShield;
      case 'shieldEff':
        return report.skills.shieldEfficiency || [];
      case 'energy':
        return report.skills.energyGain || [];
      case 'targets':
        return report.skills.avgTargets;
      case 'taunts':
        return report.skills.taunts;
      case 'casts':
      default:
        return report.skills.mostCast;
    }
  }, [report, skillTab]);

  const filteredHeroes = useMemo(() => {
    if (!report) return [];
    if (roleFilter === 'All') return report.popularity.allHeroes;
    return report.popularity.allHeroes.filter((h) => h.role === roleFilter);
  }, [report, roleFilter]);

  const activeRecordRows = useMemo(() => {
    if (!report) return [];
    if (recordTab === 'healing') return report.records.healing;
    if (recordTab === 'dmgReceived') return report.records.dmgReceived;
    return report.records.damage;
  }, [report, recordTab]);

  const activeDistribution = useMemo(() => {
    if (!report) return null;
    if (distTab === 'healing') return report.distributions.healing;
    if (distTab === 'dmgReceived') return report.distributions.dmgReceived;
    if (distTab === 'deaths') return report.distributions.deaths;
    return report.distributions.damage;
  }, [report, distTab]);

  if (discordId === 0) {
    return <DiscordPage />;
  }

  const handleManualRefresh = () => {
    clearSeasonReportCache(apiVersion);
    loadReport(true);
  };

  const handleLookupSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = handleInput.trim();
    if (trimmed !== lookupHandle) {
      setLookupHandle(trimmed);
    }
  };

  const handleResetLookup = () => {
    setHandleInput(defaultHandle);
    setLookupHandle(defaultHandle);
  };

  const isCustomHandle =
    Boolean(defaultHandle) &&
    lookupHandle.trim().toLowerCase() !== defaultHandle.trim().toLowerCase();

  const scrollToSection = (sectionId: string) => {
    document
      .getElementById(sectionId)
      ?.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };

  // Theme-derived launcher colors
  const primary = theme.palette.primary.main;
  const primaryLight = theme.palette.primary.light;
  const primaryDark = theme.palette.primary.dark;
  const secondary = theme.palette.secondary.main;
  const secondaryLight = theme.palette.secondary.light;
  const secondaryDark = theme.palette.secondary.dark;
  const heroContrast = theme.palette.primary.contrastText;

  const roleColors: Record<HeroRole, string> = {
    Firepower: secondary,
    Support: theme.palette.success.main,
    Frontline: primary,
  };

  const titleAccentPalette = [
    primary,
    secondary,
    theme.palette.success.main,
    theme.palette.info.main,
    theme.palette.warning.main,
    theme.palette.error.main,
  ];

  const cardSurface = alpha(
    theme.palette.background.default,
    isDark ? 0.45 : 0.65,
  );
  const cardBorder = `1px solid ${theme.palette.divider}`;
  const trackBg = alpha(theme.palette.text.primary, 0.1);

  const seasonLabel = report?.seasonLabel || getSeasonLabel(apiVersion);

  return (
    <Box sx={{ width: '100%', pb: 4 }}>
      <ApiVersionToggle />

      <Box sx={{ px: { xs: 1.5, md: 2 } }}>
        {/* Hero Banner */}
        <Paper
          elevation={0}
          sx={{
            position: 'relative',
            overflow: 'hidden',
            borderRadius: '20px',
            p: { xs: 3, md: 4 },
            mb: 2,
            color: heroContrast,
            background: `linear-gradient(125deg, ${primaryDark} 0%, ${primary} 55%, ${secondary} 135%)`,
            border: `1px solid ${alpha(primaryLight, 0.35)}`,
            boxShadow: `0 12px 32px ${alpha(primaryDark, 0.35)}`,
          }}
        >
          <Stack
            direction={{ xs: 'column', md: 'row' }}
            justifyContent="space-between"
            alignItems={{ xs: 'flex-start', md: 'center' }}
            spacing={2}
          >
            <Box>
              <Chip
                size="small"
                label={`ATLAS REACTOR · SEASON ${seasonLabel} · LIVE REPORT`}
                sx={{
                  mb: 1.25,
                  color: heroContrast,
                  fontWeight: 700,
                  fontSize: '0.7rem',
                  letterSpacing: '1.2px',
                  background: alpha(heroContrast, 0.14),
                  border: `1px solid ${alpha(heroContrast, 0.3)}`,
                }}
              />
              <Typography
                variant="h4"
                sx={{ fontWeight: 800, mb: 0.75, color: heroContrast }}
              >
                {t('seasonReport.title', '{{season}} Season Report', {
                  season: seasonLabel,
                })}
              </Typography>
              <Typography
                variant="body2"
                sx={{ color: alpha(heroContrast, 0.85), maxWidth: 720 }}
              >
                {t(
                  'seasonReport.subtitle',
                  'Live breakdown of the stats database: who everyone loved to pick, what they brought, and the biggest moments of the season.',
                )}
              </Typography>
            </Box>

            <Stack direction="row" spacing={1} alignItems="center">
              {report && (
                <Chip
                  size="small"
                  label={
                    report.source === 'endpoint'
                      ? 'Strapi Aggregated'
                      : 'Live Strapi Sync'
                  }
                  sx={{
                    color: heroContrast,
                    background: alpha(heroContrast, 0.14),
                    border: `1px solid ${alpha(heroContrast, 0.25)}`,
                    fontWeight: 600,
                  }}
                />
              )}
              <Button
                variant="outlined"
                size="small"
                disabled={loading}
                startIcon={
                  loading ? (
                    <CircularProgress size={14} color="inherit" />
                  ) : (
                    <RefreshIcon />
                  )
                }
                onClick={handleManualRefresh}
                sx={{
                  color: heroContrast,
                  borderColor: alpha(heroContrast, 0.45),
                  borderRadius: '10px',
                  textTransform: 'none',
                  fontWeight: 700,
                  '&:hover': {
                    borderColor: heroContrast,
                    background: alpha(heroContrast, 0.14),
                  },
                }}
              >
                {t('rogues.refresh', 'Refresh')}
              </Button>
            </Stack>
          </Stack>

          {/* Player Snapshot Lookup */}
          <Stack
            component="form"
            onSubmit={handleLookupSubmit}
            direction="row"
            spacing={1}
            alignItems="center"
            flexWrap="wrap"
            useFlexGap
            sx={{ mt: 2 }}
          >
            <TextField
              size="small"
              value={handleInput}
              onChange={(e) => setHandleInput(e.target.value)}
              placeholder="Snapshot handle (e.g. Name#000)"
              disabled={loading}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <SearchIcon
                      sx={{
                        fontSize: 16,
                        color: alpha(heroContrast, 0.75),
                      }}
                    />
                  </InputAdornment>
                ),
              }}
              sx={{
                minWidth: { xs: 200, sm: 250 },
                '& .MuiOutlinedInput-root': {
                  height: 34,
                  fontSize: '0.82rem',
                  color: heroContrast,
                  borderRadius: '10px',
                  background: alpha(heroContrast, 0.12),
                  '& fieldset': {
                    borderColor: alpha(heroContrast, 0.32),
                  },
                  '&:hover fieldset': {
                    borderColor: alpha(heroContrast, 0.6),
                  },
                  '&.Mui-focused fieldset': {
                    borderColor: heroContrast,
                  },
                  '& input::placeholder': {
                    color: alpha(heroContrast, 0.65),
                    opacity: 1,
                  },
                },
              }}
            />
            <Button
              type="submit"
              variant="outlined"
              size="small"
              disabled={loading || handleInput.trim() === lookupHandle}
              sx={{
                height: 34,
                color: heroContrast,
                borderColor: alpha(heroContrast, 0.45),
                borderRadius: '10px',
                textTransform: 'none',
                fontWeight: 700,
                px: 1.75,
                '&:hover': {
                  borderColor: heroContrast,
                  background: alpha(heroContrast, 0.14),
                },
                '&.Mui-disabled': {
                  color: alpha(heroContrast, 0.4),
                  borderColor: alpha(heroContrast, 0.2),
                },
              }}
            >
              Lookup
            </Button>
            {isCustomHandle && (
              <Button
                variant="text"
                size="small"
                disabled={loading}
                onClick={handleResetLookup}
                sx={{
                  height: 34,
                  color: alpha(heroContrast, 0.85),
                  textTransform: 'none',
                  fontSize: '0.78rem',
                  fontWeight: 600,
                  '&:hover': {
                    background: alpha(heroContrast, 0.12),
                  },
                }}
              >
                Reset ({defaultHandle})
              </Button>
            )}
          </Stack>

          {/* Section Jump Navigation */}
          {report && (
            <Stack
              direction="row"
              spacing={0.75}
              flexWrap="wrap"
              useFlexGap
              sx={{ mt: 2.25 }}
            >
              {NAV_SECTIONS.map((sec) => (
                <Button
                  key={sec.id}
                  size="small"
                  onClick={() => scrollToSection(sec.id)}
                  sx={{
                    color: heroContrast,
                    borderRadius: '999px',
                    px: 1.5,
                    py: 0.4,
                    fontSize: '0.76rem',
                    fontWeight: 600,
                    textTransform: 'none',
                    border: `1px solid ${alpha(heroContrast, 0.28)}`,
                    background: alpha(heroContrast, 0.1),
                    '&:hover': {
                      background: alpha(heroContrast, 0.22),
                    },
                  }}
                >
                  {sec.label}
                </Button>
              ))}
            </Stack>
          )}
        </Paper>

        {/* Loading State */}
        {loading && (
          <Paper
            elevation={0}
            sx={{
              p: 3,
              mb: 2.5,
              borderRadius: '16px',
              backgroundColor: theme.palette.background.paper,
              border: cardBorder,
            }}
          >
            <Stack spacing={1.5}>
              <Stack direction="row" spacing={1.5} alignItems="center">
                <CircularProgress size={20} color="primary" />
                <Typography variant="body2" sx={{ fontWeight: 600 }}>
                  {progressLabel}
                </Typography>
              </Stack>
              <LinearProgress
                variant={progressPct <= 15 ? 'indeterminate' : 'determinate'}
                value={progressPct}
                color="primary"
                sx={{ borderRadius: 4, height: 8 }}
              />
            </Stack>
          </Paper>
        )}

        {/* Large DB Backend Aggregation Notice */}
        {!loading && requiresBackend && (
          <Alert
            severity="info"
            action={
              <Stack direction="row" spacing={1}>
                {apiVersion !== 'production' && (
                  <Button
                    color="inherit"
                    size="small"
                    variant="outlined"
                    onClick={() => setApiVersion('production')}
                    sx={{ textTransform: 'none', fontWeight: 700 }}
                  >
                    Switch to 2027 (Current)
                  </Button>
                )}
                <Button
                  color="inherit"
                  size="small"
                  onClick={handleManualRefresh}
                  sx={{ textTransform: 'none' }}
                >
                  Retry
                </Button>
              </Stack>
            }
            sx={{ mb: 2.5, borderRadius: '14px' }}
          >
            <Typography variant="body2" sx={{ fontWeight: 700, mb: 0.5 }}>
              Strapi aggregation endpoint needed for this archive (
              {backendTotalGames.toLocaleString()} games)
            </Typography>
            <Typography variant="caption" sx={{ display: 'block' }}>
              This database has {backendTotalGames.toLocaleString()} games,
              which is too large to paginate directly in the client. Add the{' '}
              <code>GET /api/stats/season-report</code> endpoint to this Strapi
              server for instant server-side aggregation, or switch to{' '}
              <strong>2027 (Current)</strong> to view live stats right now.
            </Typography>
          </Alert>
        )}

        {/* Error State */}
        {!loading && errorMsg && (
          <Alert
            severity="error"
            action={
              <Button
                color="inherit"
                size="small"
                onClick={handleManualRefresh}
              >
                Retry
              </Button>
            }
            sx={{ mb: 2.5, borderRadius: '14px' }}
          >
            {errorMsg}
          </Alert>
        )}

        {/* Report Body (12 Sections) */}
        {!loading && report && (
          <>
            {report.personal && (
              <PersonalSeasonCard
                personal={report.personal}
                seasonLabel={seasonLabel}
              />
            )}
            {!report.personal && lookupHandle.trim() && (
              <Alert
                severity="info"
                sx={{
                  mb: 2.5,
                  borderRadius: '14px',
                  backgroundColor: theme.palette.background.paper,
                  border: cardBorder,
                }}
              >
                No matches found for <strong>{lookupHandle.trim()}</strong> in
                the {seasonLabel} database. Enter a different handle above if
                you played under another name that season.
              </Alert>
            )}

            {/* 01 Overview */}
            <SectionShell
              id="sr-overview"
              num="01"
              title="Overview"
              description={`${report.overview.heroCount} heroes and ${report.overview.totalGames.toLocaleString()} games (all modes) recorded in the ${seasonLabel} database.`}
              accentA={primary}
              accentB={secondary}
            >
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: 'repeat(2, 1fr)',
                    md: 'repeat(3, 1fr)',
                    lg: 'repeat(6, 1fr)',
                  },
                  gap: 1.5,
                  mb: 2,
                }}
              >
                {[
                  {
                    val: report.overview.totalGames.toLocaleString(),
                    label: 'Games (all modes)',
                    sub: `PvP ${report.overview.modeCounts.PvP.toLocaleString()} · Coop ${report.overview.modeCounts.Coop.toLocaleString()} · 4L ${report.overview.modeCounts.FourLancer.toLocaleString()} · Custom ${report.overview.modeCounts.Custom.toLocaleString()}`,
                  },
                  {
                    val: report.overview.pvpAppearances.toLocaleString(),
                    label: 'PvP player appearances',
                    sub:
                      report.overview.modeCounts.PvP > 0
                        ? `${(report.overview.pvpAppearances / report.overview.modeCounts.PvP).toFixed(1)} players per PvP match`
                        : 'No PvP matches yet',
                  },
                  {
                    val: report.overview.totalPlayers.toLocaleString(),
                    label: 'Players (all modes)',
                    sub: 'Accounts that played any mode',
                  },
                  {
                    val: report.overview.heroCount.toLocaleString(),
                    label: 'Heroes',
                    sub: 'Oz / OZ merged, Fill excluded',
                  },
                  {
                    val: report.overview.avgPvpTurns.toFixed(1),
                    label: 'Avg PvP turns / match',
                    sub: `Shortest ${report.overview.shortestMatchTurns}, longest ${report.overview.longestMatchTurns} turns`,
                  },
                  {
                    val: report.overview.fourHonorGames.toLocaleString(),
                    label: 'Four-honor games',
                    sub: `${report.overview.fourHonorHeroCount} heroes achieved it`,
                  },
                ].map((kpi) => (
                  <Box
                    key={kpi.label}
                    sx={{
                      p: 1.75,
                      borderRadius: '14px',
                      background: `linear-gradient(160deg, ${alpha(primary, 0.14)} 0%, ${alpha(secondary, 0.08)} 100%)`,
                      border: `1px solid ${alpha(primary, 0.28)}`,
                    }}
                  >
                    <Typography
                      variant="h5"
                      sx={{
                        fontWeight: 800,
                        color: 'primary.main',
                        fontVariantNumeric: 'tabular-nums',
                      }}
                    >
                      {kpi.val}
                    </Typography>
                    <Typography
                      variant="caption"
                      sx={{
                        display: 'block',
                        fontWeight: 700,
                        mt: 0.4,
                      }}
                    >
                      {kpi.label}
                    </Typography>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: 'block', mt: 0.25, lineHeight: 1.35 }}
                    >
                      {kpi.sub}
                    </Typography>
                  </Box>
                ))}
              </Box>

              {/* Summary Quote */}
              <Box
                sx={{
                  p: 2.25,
                  borderRadius: '14px',
                  color: heroContrast,
                  background: `linear-gradient(120deg, ${primaryDark}, ${secondaryDark})`,
                }}
              >
                <Typography variant="body2" sx={{ lineHeight: 1.8 }}>
                  So far in season <strong>{seasonLabel}</strong>:{' '}
                  <strong>
                    {report.overview.totalPlayers.toLocaleString()}
                  </strong>{' '}
                  players have logged{' '}
                  <strong>{report.overview.totalGames.toLocaleString()}</strong>{' '}
                  games (including{' '}
                  <strong>
                    {report.overview.modeCounts.PvP.toLocaleString()}
                  </strong>{' '}
                  PvP matches averaging{' '}
                  <strong>{report.overview.avgPvpTurns.toFixed(1)}</strong>{' '}
                  turns).{' '}
                  {report.popularity.allHeroes[0] && (
                    <>
                      On the PvP popularity chart,{' '}
                      <strong>{report.popularity.allHeroes[0].hero}</strong>{' '}
                      leads the roster
                    </>
                  )}
                  {report.titles.find((x) => x.id === 'damage') && (
                    <>
                      ,{' '}
                      <strong>
                        {report.titles.find((x) => x.id === 'damage')?.hero}
                      </strong>{' '}
                      tops average damage
                    </>
                  )}
                  {report.titles.find((x) => x.id === 'healing') && (
                    <>
                      , and{' '}
                      <strong>
                        {report.titles.find((x) => x.id === 'healing')?.hero}
                      </strong>{' '}
                      leads battlefield healing
                    </>
                  )}
                  .
                </Typography>
              </Box>
            </SectionShell>

            {/* 02 Season Timeline */}
            <SectionShell
              id="sr-time"
              num="02"
              title="Season Timeline"
              description="Monthly activity, active players, and when players log on (GMT+1)."
              accentA={secondary}
              accentB={primary}
            >
              <Stack direction="row" spacing={1} mb={2}>
                <Button
                  size="small"
                  variant={monthlyMetric === 'games' ? 'contained' : 'outlined'}
                  color="primary"
                  onClick={() => setMonthlyMetric('games')}
                  sx={{ borderRadius: '999px', textTransform: 'none' }}
                >
                  Games
                </Button>
                <Button
                  size="small"
                  variant={
                    monthlyMetric === 'players' ? 'contained' : 'outlined'
                  }
                  color="primary"
                  onClick={() => setMonthlyMetric('players')}
                  sx={{ borderRadius: '999px', textTransform: 'none' }}
                >
                  Active Players
                </Button>
              </Stack>

              {(() => {
                const allVals = report.timeline.monthly.map((m) =>
                  monthlyMetric === 'games' ? m.games : m.players,
                );
                const maxVal = Math.max(1, ...allVals);

                return (
                  <Box
                    sx={{
                      display: 'flex',
                      gap: 2.5,
                      height: 220,
                      pb: 1,
                      borderBottom: cardBorder,
                      overflowX: 'auto',
                    }}
                  >
                    {monthlyGroupedByYear.map(([year, months]) => (
                      <Box
                        key={year}
                        sx={{
                          flex: 1,
                          minWidth: Math.max(100, months.length * 26),
                          display: 'flex',
                          flexDirection: 'column',
                        }}
                      >
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontWeight: 800, mb: 0.75 }}
                        >
                          {year}
                        </Typography>
                        <Box
                          sx={{
                            flex: 1,
                            display: 'flex',
                            alignItems: 'flex-end',
                            gap: 0.75,
                          }}
                        >
                          {months.map((m) => {
                            const val =
                              monthlyMetric === 'games' ? m.games : m.players;
                            const pct = Math.max(6, (val / maxVal) * 100);
                            const isPeak = val === maxVal && val > 0;
                            return (
                              <Tooltip
                                key={m.key}
                                title={`${m.key} · ${m.games.toLocaleString()} games · ${m.players.toLocaleString()} players`}
                              >
                                <Box
                                  sx={{
                                    flex: 1,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'flex-end',
                                    height: '100%',
                                  }}
                                >
                                  <Box
                                    sx={{
                                      width: '100%',
                                      maxWidth: 28,
                                      height: `${pct}%`,
                                      borderRadius: '6px 6px 2px 2px',
                                      background: isPeak
                                        ? `linear-gradient(180deg, ${secondaryLight}, ${secondary})`
                                        : `linear-gradient(180deg, ${primaryLight}, ${primary})`,
                                    }}
                                  />
                                  <Typography
                                    variant="caption"
                                    color="text.secondary"
                                    sx={{ fontSize: '0.68rem', mt: 0.5 }}
                                  >
                                    {String(m.month).padStart(2, '0')}
                                  </Typography>
                                </Box>
                              </Tooltip>
                            );
                          })}
                        </Box>
                      </Box>
                    ))}
                  </Box>
                );
              })()}

              {/* Hourly & Weekly Grid */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: '1.55fr 1fr' },
                  gap: 2,
                  mt: 2.5,
                }}
              >
                {/* Hourly Clock */}
                <Box
                  sx={{
                    p: 2,
                    borderRadius: '14px',
                    background: cardSurface,
                    border: cardBorder,
                  }}
                >
                  {(() => {
                    const maxH = Math.max(
                      1,
                      ...report.timeline.hourly.map((h) => h.games),
                    );
                    const minH = Math.min(
                      ...report.timeline.hourly.map((h) => h.games),
                    );
                    const peakH = report.timeline.hourly.find(
                      (h) => h.games === maxH,
                    );
                    const currentHourData = report.timeline.hourly.find(
                      (h) => h.hour === currentClock.hour,
                    );
                    const currentGames = currentHourData?.games || 0;
                    const isPeakNow =
                      maxH > 0 &&
                      (currentClock.hour === peakH?.hour ||
                        currentGames / maxH >= 0.85);
                    const hoursUntilPeak = peakH
                      ? (peakH.hour - currentClock.hour + 24) % 24
                      : 0;

                    let peakStatusLabel = '';
                    if (isPeakNow) {
                      peakStatusLabel = 'Peak time now!';
                    } else if (peakH) {
                      peakStatusLabel = `Peak in ${hoursUntilPeak}h`;
                    }

                    return (
                      <>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="flex-start"
                          flexWrap="wrap"
                          gap={1}
                          mb={1.5}
                        >
                          <Box>
                            <Typography
                              variant="subtitle2"
                              sx={{ fontWeight: 700 }}
                            >
                              Log-on Clock
                            </Typography>
                            <Typography
                              variant="caption"
                              color="text.secondary"
                              sx={{ display: 'block' }}
                            >
                              Game starts by hour of day (GMT+1)
                            </Typography>
                          </Box>
                          <Stack
                            direction="row"
                            spacing={0.75}
                            alignItems="center"
                          >
                            <Chip
                              size="small"
                              variant="outlined"
                              label={`Now: ${currentClock.timeLabel}`}
                              sx={{
                                height: 22,
                                fontSize: '0.7rem',
                                fontWeight: 700,
                                borderColor: theme.palette.success.main,
                                color: theme.palette.success.main,
                              }}
                            />
                            {peakStatusLabel && (
                              <Chip
                                size="small"
                                color={isPeakNow ? 'success' : 'primary'}
                                label={peakStatusLabel}
                                sx={{
                                  height: 22,
                                  fontSize: '0.7rem',
                                  fontWeight: 700,
                                }}
                              />
                            )}
                          </Stack>
                        </Stack>

                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'flex-end',
                            gap: 0.4,
                            height: 164,
                            pt: 1.5,
                            borderBottom: cardBorder,
                          }}
                        >
                          {report.timeline.hourly.map((h) => {
                            const pct = Math.max(4, (h.games / maxH) * 100);
                            const isNow = h.hour === currentClock.hour;
                            const isPeakBar = h.games === maxH && h.games > 0;
                            let bg = `linear-gradient(180deg, ${primaryLight}, ${primary})`;
                            if (isNow) {
                              bg = `linear-gradient(180deg, ${theme.palette.success.light}, ${theme.palette.success.main})`;
                            } else if (isPeakBar) {
                              bg = `linear-gradient(180deg, ${secondaryLight}, ${secondary})`;
                            } else if (h.games === minH) {
                              bg = alpha(theme.palette.text.secondary, 0.35);
                            }

                            const tipPrefix = isNow
                              ? `${String(h.hour).padStart(2, '0')}:00 GMT+1 (Now)`
                              : `${String(h.hour).padStart(2, '0')}:00 GMT+1`;

                            return (
                              <Tooltip
                                key={h.hour}
                                title={`${tipPrefix} · ${h.games.toLocaleString()} games`}
                              >
                                <Box
                                  sx={{
                                    flex: 1,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'flex-end',
                                    height: '100%',
                                  }}
                                >
                                  {isNow && (
                                    <Box
                                      sx={{
                                        width: 6,
                                        height: 6,
                                        borderRadius: '50%',
                                        mb: 0.4,
                                        backgroundColor:
                                          theme.palette.success.main,
                                        boxShadow: `0 0 8px ${theme.palette.success.main}`,
                                        flexShrink: 0,
                                      }}
                                    />
                                  )}
                                  <Box
                                    sx={{
                                      width: '100%',
                                      maxWidth: 16,
                                      height: `${pct}%`,
                                      borderRadius: '4px 4px 1px 1px',
                                      background: bg,
                                      boxShadow: isNow
                                        ? `0 0 0 1px ${theme.palette.success.light}, 0 0 10px ${alpha(theme.palette.success.main, 0.55)}`
                                        : 'none',
                                    }}
                                  />
                                  <Typography
                                    variant="caption"
                                    sx={{
                                      fontSize: '0.6rem',
                                      mt: 0.4,
                                      fontWeight: isNow ? 800 : 400,
                                      color: isNow
                                        ? theme.palette.success.main
                                        : theme.palette.text.secondary,
                                    }}
                                  >
                                    {String(h.hour).padStart(2, '0')}
                                  </Typography>
                                </Box>
                              </Tooltip>
                            );
                          })}
                        </Box>

                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          flexWrap="wrap"
                          gap={1}
                          mt={1}
                        >
                          {peakH && (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              Peak hour:{' '}
                              <strong>
                                {String(peakH.hour).padStart(2, '0')}:00 GMT+1 (
                                {peakH.games.toLocaleString()} games)
                              </strong>
                            </Typography>
                          )}
                          <Typography variant="caption" color="text.secondary">
                            This hour:{' '}
                            <strong>
                              {currentGames.toLocaleString()} games
                            </strong>{' '}
                            ({Math.round((currentGames / maxH) * 100)}% of peak)
                          </Typography>
                        </Stack>
                      </>
                    );
                  })()}
                </Box>

                {/* Weekly Rhythm */}
                <Box
                  sx={{
                    p: 2,
                    borderRadius: '14px',
                    background: cardSurface,
                    border: cardBorder,
                  }}
                >
                  <Typography variant="subtitle2" sx={{ fontWeight: 700 }}>
                    Weekly Rhythm
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ display: 'block', mb: 1.5 }}
                  >
                    Games by day of week (GMT+1)
                  </Typography>
                  {(() => {
                    const maxW = Math.max(
                      1,
                      ...report.timeline.weekday.map((w) => w.games),
                    );
                    const busiestWeekday = report.timeline.weekday.find(
                      (w) => w.games === maxW,
                    );
                    return (
                      <>
                        <Box
                          sx={{
                            display: 'flex',
                            alignItems: 'flex-end',
                            gap: 1,
                            height: 110,
                            borderBottom: cardBorder,
                          }}
                        >
                          {report.timeline.weekday.map((w) => {
                            const pct = Math.max(6, (w.games / maxW) * 100);
                            const isPeak = w.games === maxW && w.games > 0;
                            return (
                              <Tooltip
                                key={w.label}
                                title={`${w.label} · ${w.games.toLocaleString()} games`}
                              >
                                <Box
                                  sx={{
                                    flex: 1,
                                    display: 'flex',
                                    flexDirection: 'column',
                                    alignItems: 'center',
                                    justifyContent: 'flex-end',
                                    height: '100%',
                                  }}
                                >
                                  <Box
                                    sx={{
                                      width: '100%',
                                      maxWidth: 26,
                                      height: `${pct}%`,
                                      borderRadius: '5px 5px 1px 1px',
                                      background: isPeak
                                        ? `linear-gradient(180deg, ${primaryLight}, ${primary})`
                                        : `linear-gradient(180deg, ${secondaryLight}, ${secondary})`,
                                    }}
                                  />
                                  <Typography
                                    variant="caption"
                                    color="text.secondary"
                                    sx={{ fontSize: '0.68rem', mt: 0.4 }}
                                  >
                                    {w.label}
                                  </Typography>
                                </Box>
                              </Tooltip>
                            );
                          })}
                        </Box>
                        <Stack spacing={0.5} mt={1.25}>
                          {busiestWeekday && (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              Busiest weekday:{' '}
                              <strong>
                                {busiestWeekday.label} ·{' '}
                                {busiestWeekday.games.toLocaleString()} games
                              </strong>
                            </Typography>
                          )}
                          {report.timeline.busiestDay && (
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              Busiest single day:{' '}
                              <strong>
                                {report.timeline.busiestDay.date} ·{' '}
                                {report.timeline.busiestDay.games.toLocaleString()}{' '}
                                games
                              </strong>
                            </Typography>
                          )}
                        </Stack>
                      </>
                    );
                  })()}
                </Box>
              </Box>
            </SectionShell>

            {/* 03 Popularity */}
            <SectionShell
              id="sr-popularity"
              num="03"
              title="Popularity"
              description="Most-picked PvP heroes, role distribution, and Top 3 by class."
              accentA={primary}
              accentB={secondary}
            >
              {/* Top 3 Podium */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
                  gap: 1.5,
                  mb: 2,
                }}
              >
                {report.popularity.allHeroes.slice(0, 3).map((item, idx) => (
                  <Box
                    key={item.hero}
                    sx={{
                      p: 2,
                      borderRadius: '14px',
                      background:
                        idx === 0
                          ? `linear-gradient(155deg, ${alpha(primary, 0.14)}, ${cardSurface})`
                          : cardSurface,
                      border:
                        idx === 0
                          ? `1px solid ${alpha(primary, 0.55)}`
                          : cardBorder,
                    }}
                  >
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ fontWeight: 800, letterSpacing: '1px' }}
                    >
                      POPULARITY #{idx + 1}
                    </Typography>
                    <Stack
                      direction="row"
                      spacing={1}
                      alignItems="center"
                      mt={0.5}
                      mb={0.5}
                    >
                      <Typography variant="h6" sx={{ fontWeight: 800 }}>
                        {item.hero}
                      </Typography>
                      <Chip
                        size="small"
                        label={item.role}
                        sx={{
                          height: 20,
                          fontSize: '0.68rem',
                          fontWeight: 700,
                          color: roleColors[item.role],
                          borderColor: roleColors[item.role],
                        }}
                        variant="outlined"
                      />
                    </Stack>
                    <Typography variant="body2" color="text.secondary">
                      Picked <strong>{item.picks.toLocaleString()}</strong>{' '}
                      times · <strong>{item.share.toFixed(2)}%</strong> of all
                      picks
                    </Typography>
                  </Box>
                ))}
              </Box>

              {/* Class Share & Top 3 by Role */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
                  gap: 1.5,
                  mb: 2.25,
                }}
              >
                {report.popularity.roles.map((r) => (
                  <Box
                    key={r.role}
                    sx={{
                      p: 2,
                      borderRadius: '14px',
                      background: cardSurface,
                      border: cardBorder,
                      borderTop: `4px solid ${roleColors[r.role]}`,
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="baseline"
                    >
                      <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                        {r.role}
                      </Typography>
                      <Typography
                        variant="h6"
                        sx={{ fontWeight: 800, color: roleColors[r.role] }}
                      >
                        {r.share.toFixed(2)}%
                      </Typography>
                    </Stack>
                    <Box
                      sx={{
                        height: 8,
                        borderRadius: 99,
                        background: trackBg,
                        overflow: 'hidden',
                        my: 1,
                      }}
                    >
                      <Box
                        sx={{
                          width: `${r.share}%`,
                          height: '100%',
                          background: roleColors[r.role],
                        }}
                      />
                    </Box>
                    <Stack spacing={0.6} mt={1.25}>
                      {r.top3.map((h, i) => (
                        <Box
                          key={h.hero}
                          sx={{
                            display: 'grid',
                            gridTemplateColumns: '22px 1fr auto 48px',
                            alignItems: 'center',
                            gap: 1,
                          }}
                        >
                          <Typography
                            variant="caption"
                            sx={{
                              fontWeight: 800,
                              color: roleColors[r.role],
                            }}
                          >
                            #{i + 1}
                          </Typography>
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {h.hero}
                          </Typography>
                          <Typography variant="caption" color="text.secondary">
                            {h.picks.toLocaleString()}
                          </Typography>
                          <Typography
                            variant="caption"
                            color="text.secondary"
                            sx={{ textAlign: 'right' }}
                          >
                            {h.share.toFixed(2)}%
                          </Typography>
                        </Box>
                      ))}
                    </Stack>
                  </Box>
                ))}
              </Box>

              {/* Filterable Full Roster Bar Chart */}
              <Stack
                direction="row"
                spacing={0.75}
                alignItems="center"
                flexWrap="wrap"
                useFlexGap
                mb={1.25}
              >
                {(['All', 'Firepower', 'Support', 'Frontline'] as const).map(
                  (role) => (
                    <Button
                      key={role}
                      size="small"
                      variant={roleFilter === role ? 'contained' : 'outlined'}
                      color="primary"
                      onClick={() => setRoleFilter(role)}
                      sx={{
                        borderRadius: '999px',
                        textTransform: 'none',
                        fontSize: '0.75rem',
                      }}
                    >
                      {role}
                    </Button>
                  ),
                )}
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ ml: 'auto' }}
                >
                  Showing {filteredHeroes.length} /{' '}
                  {report.popularity.allHeroes.length} heroes
                </Typography>
              </Stack>

              <Box
                sx={{
                  borderRadius: '12px',
                  border: cardBorder,
                  overflow: 'hidden',
                }}
              >
                {(() => {
                  const maxPick = Math.max(
                    1,
                    ...report.popularity.allHeroes.map((h) => h.picks),
                  );
                  return filteredHeroes.map((h, i) => (
                    <Box
                      key={h.hero}
                      sx={{
                        display: 'grid',
                        gridTemplateColumns: '34px 150px 1fr 64px 54px',
                        alignItems: 'center',
                        gap: 1.25,
                        px: 1.5,
                        py: 0.75,
                        borderBottom:
                          i < filteredHeroes.length - 1 ? cardBorder : 'none',
                      }}
                    >
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ fontWeight: 700 }}
                      >
                        #{i + 1}
                      </Typography>
                      <Typography
                        variant="body2"
                        sx={{ fontWeight: 700, whiteSpace: 'nowrap' }}
                      >
                        {h.hero}
                      </Typography>
                      <Box
                        sx={{
                          height: 9,
                          borderRadius: 99,
                          background: trackBg,
                          overflow: 'hidden',
                        }}
                      >
                        <Box
                          sx={{
                            width: `${(h.picks / maxPick) * 100}%`,
                            height: '100%',
                            borderRadius: 99,
                            background: roleColors[h.role],
                          }}
                        />
                      </Box>
                      <Typography
                        variant="caption"
                        sx={{ fontWeight: 700, textAlign: 'right' }}
                      >
                        {h.picks.toLocaleString()}
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ textAlign: 'right' }}
                      >
                        {h.share.toFixed(2)}%
                      </Typography>
                    </Box>
                  ));
                })()}
              </Box>
            </SectionShell>

            {/* 04 Hero Title Wall */}
            <SectionShell
              id="sr-titles"
              num="04"
              title="Hero Title Wall"
              description="Eighteen playful & tactical titles based on per-game PvP averages, utility, and in-match honors."
              accentA={secondary}
              accentB={primary}
            >
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    sm: 'repeat(2, 1fr)',
                    md: 'repeat(3, 1fr)',
                    lg: 'repeat(4, 1fr)',
                  },
                  gap: 1.5,
                }}
              >
                {report.titles.map((card, idx) => {
                  const accentColor =
                    titleAccentPalette[idx % titleAccentPalette.length];
                  return (
                    <Box
                      key={card.id}
                      sx={{
                        p: 2,
                        borderRadius: '14px',
                        background: cardSurface,
                        border: cardBorder,
                        borderTop: `3px solid ${accentColor}`,
                      }}
                    >
                      <Typography
                        variant="caption"
                        sx={{
                          fontWeight: 800,
                          letterSpacing: '0.5px',
                          textTransform: 'uppercase',
                          color: accentColor,
                        }}
                      >
                        {card.title}
                      </Typography>
                      <Typography
                        variant="h6"
                        sx={{ fontWeight: 800, mt: 0.25 }}
                      >
                        {card.hero}
                      </Typography>
                      <Typography
                        variant="h5"
                        sx={{
                          fontWeight: 800,
                          mt: 0.25,
                          fontVariantNumeric: 'tabular-nums',
                        }}
                      >
                        {card.valueDisplay}{' '}
                        <Typography
                          component="span"
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontWeight: 600 }}
                        >
                          {card.unit}
                        </Typography>
                      </Typography>
                      <Typography
                        variant="caption"
                        color="text.secondary"
                        sx={{ display: 'block', mb: 1.25 }}
                      >
                        {card.note}
                      </Typography>
                      <Stack
                        spacing={0.4}
                        sx={{
                          pt: 1,
                          borderTop: `1px dashed ${theme.palette.divider}`,
                        }}
                      >
                        {card.top3.map((row) => (
                          <Stack
                            key={row.hero}
                            direction="row"
                            justifyContent="space-between"
                          >
                            <Typography
                              variant="caption"
                              color="text.secondary"
                            >
                              {row.hero}
                            </Typography>
                            <Typography
                              variant="caption"
                              sx={{ fontWeight: 700 }}
                            >
                              {row.valueDisplay}
                            </Typography>
                          </Stack>
                        ))}
                      </Stack>
                    </Box>
                  );
                })}
              </Box>
            </SectionShell>

            {/* 05 Catalyst Picks */}
            <SectionShell
              id="sr-catalyst"
              num="05"
              title="Catalyst Picks"
              description="Hover any catalyst in the legend to inspect its share across all PvP matches."
              accentA={primary}
              accentB={secondary}
            >
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
                  gap: 1.75,
                }}
              >
                {report.catalysts.map((slot) => (
                  <CatalystDonutCard key={slot.slot} slotData={slot} />
                ))}
              </Box>
              {report.catalystExtra && (
                <CatalystHabitsBlock extra={report.catalystExtra} />
              )}
            </SectionShell>

            {/* 06 Skill Picks */}
            <SectionShell
              id="sr-skills"
              num="06"
              title="Skill Picks"
              description="Most cast abilities and highest per-cast averages across PvP matches."
              accentA={secondary}
              accentB={primary}
            >
              {/* 4 Highlight Cards */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    sm: 'repeat(2, 1fr)',
                    lg: 'repeat(4, 1fr)',
                  },
                  gap: 1.5,
                  mb: 1.75,
                }}
              >
                {[
                  {
                    k: 'Most Cast Skill',
                    accent: secondary,
                    row: report.skills.mostCast[0],
                    unit: 'casts',
                    val: report.skills.mostCast[0]?.casts.toLocaleString(),
                  },
                  {
                    k: 'Highest Avg Damage',
                    accent: theme.palette.error.main,
                    row: report.skills.avgDamage[0],
                    unit: '/ cast',
                    val: report.skills.avgDamage[0]?.value.toFixed(1),
                  },
                  {
                    k: 'Highest Avg Healing',
                    accent: theme.palette.success.main,
                    row: report.skills.avgHealing[0],
                    unit: '/ cast',
                    val: report.skills.avgHealing[0]?.value.toFixed(1),
                  },
                  {
                    k: 'Highest Avg Shield',
                    accent: primary,
                    row: report.skills.avgShield[0],
                    unit: '/ cast',
                    val: report.skills.avgShield[0]?.value.toFixed(1),
                  },
                ].map((hi) => (
                  <Box
                    key={hi.k}
                    sx={{
                      p: 1.75,
                      borderRadius: '14px',
                      background: cardSurface,
                      border: cardBorder,
                      borderTop: `4px solid ${hi.accent}`,
                    }}
                  >
                    <Typography
                      variant="caption"
                      sx={{ fontWeight: 800, color: hi.accent }}
                    >
                      {hi.k}
                    </Typography>
                    <Typography
                      variant="subtitle1"
                      sx={{ fontWeight: 800, mt: 0.4 }}
                    >
                      {hi.row ? hi.row.abilityName : '—'}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {hi.row
                        ? `${hi.row.hero} · ${hi.row.slotNumber} · ${hi.row.slotType}`
                        : 'No data'}
                    </Typography>
                    <Typography variant="h5" sx={{ fontWeight: 800, mt: 0.75 }}>
                      {hi.val || '—'}{' '}
                      <Typography
                        component="span"
                        variant="caption"
                        color="text.secondary"
                      >
                        {hi.unit}
                      </Typography>
                    </Typography>
                  </Box>
                ))}
              </Box>

              {/* 3 Summary KPIs */}
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
                  gap: 1.5,
                  mb: 2,
                }}
              >
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: '12px',
                    background: cardSurface,
                    border: cardBorder,
                  }}
                >
                  <Typography variant="h6" sx={{ fontWeight: 800 }}>
                    {report.skills.totalCasts.toLocaleString()}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Total skill casts this season
                  </Typography>
                </Box>
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: '12px',
                    background: cardSurface,
                    border: cardBorder,
                  }}
                >
                  <Typography variant="h6" sx={{ fontWeight: 800 }}>
                    {report.skills.avgTargets[0]
                      ? report.skills.avgTargets[0].value.toFixed(2)
                      : '—'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Most avg targets / cast
                    {report.skills.avgTargets[0]
                      ? ` · ${report.skills.avgTargets[0].hero} · ${report.skills.avgTargets[0].abilityName}`
                      : ''}
                  </Typography>
                </Box>
                <Box
                  sx={{
                    p: 1.5,
                    borderRadius: '12px',
                    background: cardSurface,
                    border: cardBorder,
                  }}
                >
                  <Typography variant="h6" sx={{ fontWeight: 800 }}>
                    {report.skills.taunts[0]
                      ? report.skills.taunts[0].value.toLocaleString()
                      : '0'}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Most taunts triggered
                    {report.skills.taunts[0]
                      ? ` · ${report.skills.taunts[0].hero} · ${report.skills.taunts[0].abilityName}`
                      : ''}
                  </Typography>
                </Box>
              </Box>

              {/* 6 Skill Tabs */}
              <Stack
                direction="row"
                spacing={0.75}
                flexWrap="wrap"
                useFlexGap
                mb={1.5}
              >
                {(
                  [
                    ['casts', 'Most Cast'],
                    ['damage', 'Avg Damage'],
                    ['healing', 'Avg Healing'],
                    ['shield', 'Avg Shield'],
                    ['shieldEff', 'Shield Efficiency'],
                    ['energy', 'Avg Energy'],
                    ['targets', 'Avg Targets'],
                    ['taunts', 'Taunts'],
                  ] as const
                ).map(([key, label]) => (
                  <Button
                    key={key}
                    size="small"
                    variant={skillTab === key ? 'contained' : 'outlined'}
                    color="secondary"
                    onClick={() => setSkillTab(key)}
                    sx={{ borderRadius: '999px', textTransform: 'none' }}
                  >
                    {label}
                  </Button>
                ))}
              </Stack>

              <Stack spacing={1}>
                {(() => {
                  const maxSk = Math.max(
                    1,
                    ...activeSkillRows.map((r) => r.value),
                  );
                  return activeSkillRows.map((row, idx) => (
                    <Box
                      key={`${row.hero}-${row.abilityName}-${row.slotNumber}`}
                      sx={{
                        display: 'flex',
                        gap: 1.5,
                        alignItems: 'center',
                        p: 1.25,
                        borderRadius: '12px',
                        background: cardSurface,
                        border: cardBorder,
                      }}
                    >
                      <Box
                        sx={{
                          width: 26,
                          height: 26,
                          borderRadius: '8px',
                          display: 'flex',
                          alignItems: 'center',
                          justifyContent: 'center',
                          background: alpha(secondary, 0.16),
                          color: 'secondary.main',
                          fontWeight: 800,
                          fontSize: '0.75rem',
                        }}
                      >
                        0{idx + 1}
                      </Box>
                      <Box sx={{ flex: 1, minWidth: 0 }}>
                        <Stack
                          direction="row"
                          justifyContent="space-between"
                          alignItems="baseline"
                        >
                          <Typography variant="body2" sx={{ fontWeight: 700 }}>
                            {row.abilityName}{' '}
                            <Typography
                              component="span"
                              variant="caption"
                              color="text.secondary"
                            >
                              {row.hero} · {row.slotNumber} · {row.slotType}
                            </Typography>
                          </Typography>
                          <Typography
                            variant="caption"
                            sx={{ fontWeight: 800, color: 'secondary.main' }}
                          >
                            {row.valueDisplay}
                          </Typography>
                        </Stack>
                        <Box
                          sx={{
                            height: 7,
                            borderRadius: 99,
                            background: trackBg,
                            overflow: 'hidden',
                            mt: 0.75,
                          }}
                        >
                          <Box
                            sx={{
                              width: `${(row.value / maxSk) * 100}%`,
                              height: '100%',
                              borderRadius: 99,
                              background: `linear-gradient(90deg, ${secondary}, ${primary})`,
                            }}
                          />
                        </Box>
                      </Box>
                    </Box>
                  ));
                })()}
              </Stack>
            </SectionShell>

            {/* 07 Maps & Battlefields */}
            <SectionShell
              id="sr-maps"
              num="07"
              title="Maps & Battlefields"
              description={`${report.maps.items.length} PvP maps ranked by popularity and average match pace.`}
              accentA={primary}
              accentB={secondary}
            >
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: {
                    xs: '1fr',
                    sm: 'repeat(2, 1fr)',
                    lg: 'repeat(4, 1fr)',
                  },
                  gap: 1.5,
                }}
              >
                {(() => {
                  const maxMapGames = Math.max(
                    1,
                    ...report.maps.items.map((m) => m.games),
                  );
                  return report.maps.items.map((m, idx) => (
                    <Box
                      key={m.map}
                      sx={{
                        p: 1.75,
                        borderRadius: '14px',
                        background: cardSurface,
                        border: cardBorder,
                      }}
                    >
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        alignItems="center"
                      >
                        <Typography
                          variant="subtitle2"
                          sx={{ fontWeight: 800 }}
                        >
                          {m.map}
                        </Typography>
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontWeight: 800 }}
                        >
                          #{idx + 1}
                        </Typography>
                      </Stack>
                      <Stack
                        direction="row"
                        justifyContent="space-between"
                        mt={0.75}
                      >
                        <Typography variant="caption" sx={{ fontWeight: 600 }}>
                          {m.games.toLocaleString()} games
                        </Typography>
                        <Typography variant="caption" color="text.secondary">
                          {m.share.toFixed(2)}%
                        </Typography>
                      </Stack>
                      <Box
                        sx={{
                          height: 7,
                          borderRadius: 99,
                          background: trackBg,
                          overflow: 'hidden',
                          my: 1,
                        }}
                      >
                        <Box
                          sx={{
                            width: `${(m.games / maxMapGames) * 100}%`,
                            height: '100%',
                            borderRadius: 99,
                            background: `linear-gradient(90deg, ${primaryLight}, ${secondary})`,
                          }}
                        />
                      </Box>
                      <Typography variant="caption" color="text.secondary">
                        Avg <strong>{m.avgTurns.toFixed(1)}</strong> turns
                      </Typography>
                    </Box>
                  ));
                })()}
              </Box>

              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', sm: '1fr 1fr' },
                  gap: 1.5,
                  mt: 2,
                }}
              >
                <Box
                  sx={{
                    p: 2,
                    borderRadius: '14px',
                    color: heroContrast,
                    background: `linear-gradient(120deg, ${primaryDark}, ${primary})`,
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{
                      letterSpacing: '1px',
                      opacity: 0.85,
                      fontWeight: 700,
                    }}
                  >
                    LONGEST MATCH
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 800, mt: 0.25 }}>
                    {report.maps.longestMatchTurns} turns
                  </Typography>
                </Box>
                <Box
                  sx={{
                    p: 2,
                    borderRadius: '14px',
                    color: theme.palette.secondary.contrastText,
                    background: `linear-gradient(120deg, ${secondaryDark}, ${secondary})`,
                  }}
                >
                  <Typography
                    variant="caption"
                    sx={{
                      letterSpacing: '1px',
                      opacity: 0.85,
                      fontWeight: 700,
                    }}
                  >
                    SHORTEST MATCH
                  </Typography>
                  <Typography variant="h5" sx={{ fontWeight: 800, mt: 0.25 }}>
                    {report.maps.shortestMatchTurns} turns
                  </Typography>
                </Box>
              </Box>
            </SectionShell>

            {/* 08 Big Moments */}
            <SectionShell
              id="sr-records"
              num="08"
              title="Big Moments"
              description="Single-game PvP records, the 1,000 Damage Club, and Four-Honor Club."
              accentA={secondary}
              accentB={primary}
            >
              <Box
                sx={{
                  display: 'grid',
                  gridTemplateColumns: { xs: '1fr', md: '1.35fr 1fr' },
                  gap: 2,
                }}
              >
                {/* Left: Single-game Records */}
                <Box>
                  <Stack direction="row" spacing={0.75} mb={1.5}>
                    {(
                      [
                        ['damage', 'Damage'],
                        ['healing', 'Healing'],
                        ['dmgReceived', 'Damage Taken'],
                      ] as const
                    ).map(([k, label]) => (
                      <Button
                        key={k}
                        size="small"
                        variant={recordTab === k ? 'contained' : 'outlined'}
                        color="primary"
                        onClick={() => setRecordTab(k)}
                        sx={{ borderRadius: '999px', textTransform: 'none' }}
                      >
                        {label}
                      </Button>
                    ))}
                  </Stack>

                  <Stack spacing={1}>
                    {(() => {
                      const maxRec = Math.max(
                        1,
                        ...activeRecordRows.map((r) => r.value),
                      );
                      return activeRecordRows.map((rec, idx) => (
                        <Box
                          key={`${rec.id ?? `${rec.hero}-${rec.user}-${rec.value}`}-${rec.unit}`}
                          sx={{
                            display: 'flex',
                            gap: 1.25,
                            alignItems: 'center',
                            p: 1.25,
                            borderRadius: '12px',
                            background: cardSurface,
                            border: cardBorder,
                          }}
                        >
                          <Box
                            sx={{
                              width: 24,
                              height: 24,
                              borderRadius: '8px',
                              display: 'flex',
                              alignItems: 'center',
                              justifyContent: 'center',
                              background: alpha(primary, 0.16),
                              color: 'primary.main',
                              fontWeight: 800,
                              fontSize: '0.75rem',
                            }}
                          >
                            {idx + 1}
                          </Box>
                          <Box sx={{ flex: 1 }}>
                            <Stack
                              direction="row"
                              justifyContent="space-between"
                              alignItems="baseline"
                            >
                              <Typography
                                variant="body2"
                                sx={{ fontWeight: 700 }}
                              >
                                {rec.hero}{' '}
                                {rec.user && (
                                  <Typography
                                    component="span"
                                    variant="caption"
                                    color="text.secondary"
                                  >
                                    · {rec.user}
                                  </Typography>
                                )}
                              </Typography>
                              <Typography
                                variant="subtitle2"
                                sx={{
                                  fontWeight: 800,
                                  color: 'primary.main',
                                }}
                              >
                                {rec.value.toLocaleString()}{' '}
                                <Typography
                                  component="span"
                                  variant="caption"
                                  color="text.secondary"
                                >
                                  {rec.unit}
                                </Typography>
                              </Typography>
                            </Stack>
                            <Box
                              sx={{
                                height: 7,
                                borderRadius: 99,
                                background: trackBg,
                                overflow: 'hidden',
                                mt: 0.75,
                              }}
                            >
                              <Box
                                sx={{
                                  width: `${(rec.value / maxRec) * 100}%`,
                                  height: '100%',
                                  borderRadius: 99,
                                  background: `linear-gradient(90deg, ${primaryLight}, ${primary})`,
                                }}
                              />
                            </Box>
                          </Box>
                        </Box>
                      ));
                    })()}
                  </Stack>
                </Box>

                {/* Right: 1000 Damage Club & Four-Honor Club */}
                <Stack spacing={2}>
                  <Box
                    sx={{
                      p: 2,
                      borderRadius: '14px',
                      background: cardSurface,
                      border: cardBorder,
                    }}
                  >
                    <Stack direction="row" spacing={1} alignItems="baseline">
                      <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                        1,000 Damage Club
                      </Typography>
                      <Typography
                        variant="h5"
                        sx={{ fontWeight: 800, color: 'secondary.main' }}
                      >
                        {report.records.thousandDamageCount}
                      </Typography>
                    </Stack>
                    <Typography
                      variant="caption"
                      color="text.secondary"
                      sx={{ display: 'block', mb: 1.25 }}
                    >
                      Player records breaking 1,000 damage in a single PvP game
                    </Typography>
                    <Stack
                      direction="row"
                      spacing={0.75}
                      flexWrap="wrap"
                      useFlexGap
                    >
                      {report.records.thousandDamageHeroes.length === 0 ? (
                        <Typography variant="caption" color="text.secondary">
                          No 1,000+ damage games recorded yet.
                        </Typography>
                      ) : (
                        report.records.thousandDamageHeroes.map((item) => (
                          <Chip
                            key={item.hero}
                            size="small"
                            label={`${item.hero} (${item.count})`}
                            color="secondary"
                            variant="outlined"
                            sx={{ fontWeight: 700 }}
                          />
                        ))
                      )}
                    </Stack>
                  </Box>

                  <Box
                    sx={{
                      p: 2,
                      borderRadius: '14px',
                      background: cardSurface,
                      border: cardBorder,
                    }}
                  >
                    <Stack
                      direction="row"
                      justifyContent="space-between"
                      alignItems="baseline"
                      mb={1}
                    >
                      <Typography variant="subtitle1" sx={{ fontWeight: 800 }}>
                        Four-Honor Club
                      </Typography>
                      <Typography variant="caption" color="text.secondary">
                        {report.records.fourHonorTotal} games ·{' '}
                        {report.records.fourHonorHeroCount} heroes
                      </Typography>
                    </Stack>
                    {report.records.fourHonorHeroes.length === 0 ? (
                      <Typography variant="caption" color="text.secondary">
                        No four-honor games recorded yet.
                      </Typography>
                    ) : (
                      <Stack spacing={0.75}>
                        {(() => {
                          const maxFh = Math.max(
                            1,
                            ...report.records.fourHonorHeroes.map(
                              (h) => h.count,
                            ),
                          );
                          return report.records.fourHonorHeroes.map((h) => (
                            <Box
                              key={h.hero}
                              sx={{
                                display: 'grid',
                                gridTemplateColumns: '120px 1fr 56px',
                                alignItems: 'center',
                                gap: 1,
                              }}
                            >
                              <Typography
                                variant="caption"
                                sx={{ fontWeight: 700 }}
                              >
                                {h.hero}
                              </Typography>
                              <Box
                                sx={{
                                  height: 9,
                                  borderRadius: 99,
                                  background: trackBg,
                                  overflow: 'hidden',
                                }}
                              >
                                <Box
                                  sx={{
                                    width: `${(h.count / maxFh) * 100}%`,
                                    height: '100%',
                                    borderRadius: 99,
                                    background: `linear-gradient(90deg, ${secondaryLight}, ${secondary})`,
                                  }}
                                />
                              </Box>
                              <Typography
                                variant="caption"
                                sx={{
                                  fontWeight: 800,
                                  textAlign: 'right',
                                  color: 'secondary.main',
                                }}
                              >
                                {h.count}×
                              </Typography>
                            </Box>
                          ));
                        })()}
                      </Stack>
                    )}
                  </Box>
                </Stack>
              </Box>
            </SectionShell>

            {/* 09 Playstyle Profile */}
            <SectionShell
              id="sr-dist"
              num="09"
              title="Playstyle Profile"
              description={`Distribution across ${report.overview.pvpAppearances.toLocaleString()} PvP player records.`}
              accentA={primary}
              accentB={secondary}
            >
              <Stack
                direction="row"
                spacing={0.75}
                flexWrap="wrap"
                useFlexGap
                mb={2}
              >
                {(
                  [
                    ['damage', 'Damage'],
                    ['healing', 'Healing'],
                    ['dmgReceived', 'Damage Taken'],
                    ['deaths', 'Deaths'],
                  ] as const
                ).map(([k, label]) => (
                  <Button
                    key={k}
                    size="small"
                    variant={distTab === k ? 'contained' : 'outlined'}
                    color="primary"
                    onClick={() => setDistTab(k)}
                    sx={{ borderRadius: '999px', textTransform: 'none' }}
                  >
                    {label}
                  </Button>
                ))}
              </Stack>

              {activeDistribution && (
                <>
                  {(() => {
                    const maxBucket = Math.max(
                      1,
                      ...activeDistribution.buckets.map((b) => b.count),
                    );
                    return (
                      <Box
                        sx={{
                          display: 'flex',
                          alignItems: 'flex-end',
                          gap: 1,
                          height: 200,
                          pt: 1,
                          borderBottom: cardBorder,
                        }}
                      >
                        {activeDistribution.buckets.map((b) => {
                          const pct =
                            b.count > 0
                              ? Math.max(4, (b.count / maxBucket) * 100)
                              : 2;
                          return (
                            <Tooltip
                              key={b.label}
                              title={`${b.label} · ${b.count.toLocaleString()} records (${b.share.toFixed(2)}%)`}
                            >
                              <Box
                                sx={{
                                  flex: 1,
                                  display: 'flex',
                                  flexDirection: 'column',
                                  alignItems: 'center',
                                  justifyContent: 'flex-end',
                                  height: '100%',
                                  minWidth: 0,
                                }}
                              >
                                <Box
                                  sx={{
                                    width: '100%',
                                    maxWidth: 48,
                                    height: `${pct}%`,
                                    borderRadius: '7px 7px 2px 2px',
                                    background: `linear-gradient(180deg, ${primaryLight}, ${primary})`,
                                  }}
                                />
                                <Typography
                                  variant="caption"
                                  color="text.secondary"
                                  sx={{
                                    fontSize: '0.66rem',
                                    mt: 0.6,
                                    whiteSpace: 'nowrap',
                                  }}
                                >
                                  {b.label}
                                </Typography>
                              </Box>
                            </Tooltip>
                          );
                        })}
                      </Box>
                    );
                  })()}
                  <Box
                    sx={{
                      mt: 1.5,
                      p: 1.5,
                      borderRadius: '10px',
                      background: cardSurface,
                      border: cardBorder,
                    }}
                  >
                    <Typography variant="body2" color="text.secondary">
                      {activeDistribution.insight}
                    </Typography>
                  </Box>
                </>
              )}
            </SectionShell>

            {/* 10 Match Outcomes & Balance */}
            {report.outcomes && (
              <MatchOutcomesSection outcomes={report.outcomes} />
            )}

            {/* 11 Hero Win Rates, KDA & Team Synergies */}
            {report.meta && <MetaSynergySection meta={report.meta} />}

            {/* 12 Community Commitment Tiers */}
            {report.community && (
              <CommunityTiersSection community={report.community} />
            )}
          </>
        )}
      </Box>
    </Box>
  );
}
