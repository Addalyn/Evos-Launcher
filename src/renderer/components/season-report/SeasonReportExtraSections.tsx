/**
 * @fileoverview Additional theme-aware Season Report sections:
 * - Personal Season Snapshot ("My Season")
 * - Catalyst Usage Rates & Top Loadouts (embedded in Section 05)
 * - Section 10: Match Outcomes & Balance (side balance, scorelines, turn length, servers)
 * - Section 11: Meta, Win Rates, KDA & Team Synergies (heroes, roles, duos, comps)
 * - Section 12: Community Commitment Tiers (Casual -> Legend)
 *
 * @author Evos Launcher Team
 */

import React, { useState } from 'react';
import {
  Box,
  Button,
  Chip,
  Paper,
  Stack,
  Tooltip,
  Typography,
} from '@mui/material';
import { alpha, useTheme } from '@mui/material/styles';
import type {
  CatalystExtraData,
  CommunityTiersData,
  HeroRole,
  MatchOutcomesData,
  MetaSynergyData,
  PersonalSeasonSnapshot,
} from 'renderer/lib/seasonReportApi';

interface SectionShellProps {
  id: string;
  num: string;
  title: string;
  description: string;
  accentA: string;
  accentB: string;
  children: React.ReactNode;
}

function ExtraSectionShell({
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

/**
 * Personalized snapshot card for the logged-in user.
 */
export function PersonalSeasonCard({
  personal,
  seasonLabel,
}: {
  personal: PersonalSeasonSnapshot;
  seasonLabel: string;
}): React.ReactElement {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const primary = theme.palette.primary.main;
  const secondary = theme.palette.secondary.main;
  const cardSurface = alpha(
    theme.palette.background.default,
    isDark ? 0.45 : 0.65,
  );

  return (
    <Paper
      elevation={0}
      sx={{
        position: 'relative',
        overflow: 'hidden',
        borderRadius: '18px',
        p: { xs: 2.25, md: 2.75 },
        mb: 2.5,
        backgroundColor: theme.palette.background.paper,
        border: `1px solid ${alpha(secondary, 0.45)}`,
        '&::before': {
          content: '""',
          position: 'absolute',
          left: 0,
          top: 0,
          right: 0,
          height: '4px',
          background: `linear-gradient(90deg, ${secondary}, ${primary})`,
        },
      }}
    >
      <Stack
        direction={{ xs: 'column', sm: 'row' }}
        justifyContent="space-between"
        alignItems={{ xs: 'flex-start', sm: 'center' }}
        spacing={1}
        mb={1.75}
      >
        <Box>
          <Typography variant="h6" sx={{ fontWeight: 800 }}>
            My {seasonLabel} Season Snapshot · {personal.handle}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            Your personal highlights in the selected season database
          </Typography>
        </Box>
        {personal.favoriteLoadout && (
          <Chip
            size="small"
            color="secondary"
            variant="outlined"
            label={`Favorite Loadout: ${personal.favoriteLoadout}`}
            sx={{ fontWeight: 700 }}
          />
        )}
      </Stack>

      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, 1fr)',
            sm: 'repeat(3, 1fr)',
            lg: 'repeat(6, 1fr)',
          },
          gap: 1.25,
          mb: personal.top3Heroes.length > 0 ? 1.75 : 0,
        }}
      >
        {[
          {
            val: personal.totalGames.toLocaleString(),
            label: 'Total Games',
            sub: `${personal.pvpGames.toLocaleString()} PvP`,
          },
          {
            val: `${personal.pvpWinRate.toFixed(1)}%`,
            label: 'PvP Win Rate',
            sub: `${personal.pvpWins}W / ${Math.max(0, personal.pvpGames - personal.pvpWins)}L`,
          },
          {
            val: personal.kda.toFixed(2),
            label: 'PvP KDA',
            sub: `${personal.avgDeaths.toFixed(2)} avg deaths`,
          },
          {
            val: personal.avgDamage.toFixed(0),
            label: 'Avg Damage',
            sub: personal.bestDamage
              ? `Best ${personal.bestDamage.value.toLocaleString()} (${personal.bestDamage.hero})`
              : '—',
          },
          {
            val: personal.avgHealing.toFixed(0),
            label: 'Avg Healing',
            sub: personal.bestHealing
              ? `Best ${personal.bestHealing.value.toLocaleString()} (${personal.bestHealing.hero})`
              : '—',
          },
          {
            val: personal.fourHonorCount.toLocaleString(),
            label: 'Four-Honor Games',
            sub: 'All 4 honors in one match',
          },
        ].map((item) => (
          <Box
            key={item.label}
            sx={{
              p: 1.5,
              borderRadius: '12px',
              background: cardSurface,
              border: `1px solid ${theme.palette.divider}`,
            }}
          >
            <Typography
              variant="h6"
              sx={{
                fontWeight: 800,
                color: 'secondary.main',
                fontVariantNumeric: 'tabular-nums',
              }}
            >
              {item.val}
            </Typography>
            <Typography
              variant="caption"
              sx={{ display: 'block', fontWeight: 700 }}
            >
              {item.label}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              {item.sub}
            </Typography>
          </Box>
        ))}
      </Box>

      {personal.top3Heroes.length > 0 && (
        <Stack
          direction="row"
          spacing={1}
          alignItems="center"
          flexWrap="wrap"
          useFlexGap
        >
          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ fontWeight: 700 }}
          >
            Your Top PvP Heroes:
          </Typography>
          {personal.top3Heroes.map((h, i) => (
            <Chip
              key={h.hero}
              size="small"
              color={i === 0 ? 'primary' : 'default'}
              variant={i === 0 ? 'filled' : 'outlined'}
              label={`#${i + 1} ${h.hero} · ${h.picks} games (${h.winRate.toFixed(1)}% WR)`}
              sx={{ fontWeight: 700 }}
            />
          ))}
        </Stack>
      )}
    </Paper>
  );
}

/**
 * Catalyst Usage Rates & Popular Full Loadouts block for Section 05.
 */
export function CatalystHabitsBlock({
  extra,
}: {
  extra: CatalystExtraData;
}): React.ReactElement {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const primary = theme.palette.primary.main;
  const secondary = theme.palette.secondary.main;
  const cardSurface = alpha(
    theme.palette.background.default,
    isDark ? 0.45 : 0.65,
  );
  const cardBorder = `1px solid ${theme.palette.divider}`;
  const trackBg = alpha(theme.palette.text.primary, 0.1);

  return (
    <Box
      sx={{
        display: 'grid',
        gridTemplateColumns: { xs: '1fr', md: '1fr 1.25fr' },
        gap: 1.75,
        mt: 2,
      }}
    >
      {/* Usage Rates + Most Forgetful Heroes */}
      <Box
        sx={{
          p: 2,
          borderRadius: '14px',
          background: cardSurface,
          border: cardBorder,
        }}
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5 }}>
          Catalyst Activation Rate
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block', mb: 1.5 }}
        >
          How often players actually press each catalyst during a PvP match
        </Typography>
        <Stack spacing={1.25}>
          {extra.usageRates.map((u) => (
            <Box key={u.slot}>
              <Stack direction="row" justifyContent="space-between">
                <Typography variant="caption" sx={{ fontWeight: 700 }}>
                  {u.slot}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  <strong>{u.usedRate.toFixed(1)}%</strong> used ·{' '}
                  {u.unusedCount.toLocaleString()} forgotten
                </Typography>
              </Stack>
              <Box
                sx={{
                  height: 8,
                  borderRadius: 99,
                  background: trackBg,
                  overflow: 'hidden',
                  mt: 0.5,
                }}
              >
                <Box
                  sx={{
                    width: `${u.usedRate}%`,
                    height: '100%',
                    borderRadius: 99,
                    background: `linear-gradient(90deg, ${primary}, ${secondary})`,
                  }}
                />
              </Box>
            </Box>
          ))}
        </Stack>

        {extra.forgetfulHeroes.length > 0 && (
          <Box sx={{ mt: 2, pt: 1.5, borderTop: cardBorder }}>
            <Typography
              variant="caption"
              color="text.secondary"
              sx={{ display: 'block', fontWeight: 700, mb: 0.75 }}
            >
              Most Likely to Forget Catalysts (Unused Slot %):
            </Typography>
            <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
              {extra.forgetfulHeroes.map((h) => (
                <Chip
                  key={h.hero}
                  size="small"
                  variant="outlined"
                  label={`${h.hero} (${h.unusedRate.toFixed(1)}%)`}
                  sx={{ fontSize: '0.7rem', fontWeight: 600 }}
                />
              ))}
            </Stack>
          </Box>
        )}
      </Box>

      {/* Top 5 Full Loadouts */}
      <Box
        sx={{
          p: 2,
          borderRadius: '14px',
          background: cardSurface,
          border: cardBorder,
        }}
      >
        <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5 }}>
          Top 5 Full Catalyst Loadouts
        </Typography>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: 'block', mb: 1.5 }}
        >
          Most popular Dash + Combat + Prep combinations across PvP
        </Typography>
        <Stack spacing={1}>
          {(() => {
            const maxL = Math.max(1, ...extra.topLoadouts.map((l) => l.count));
            return extra.topLoadouts.map((l, i) => (
              <Box key={l.combo}>
                <Stack direction="row" justifyContent="space-between" gap={1}>
                  <Typography variant="caption" sx={{ fontWeight: 700 }}>
                    #{i + 1} {l.combo}
                  </Typography>
                  <Typography
                    variant="caption"
                    color="text.secondary"
                    sx={{ whiteSpace: 'nowrap' }}
                  >
                    {l.count.toLocaleString()} ({l.share.toFixed(1)}%)
                  </Typography>
                </Stack>
                <Box
                  sx={{
                    height: 7,
                    borderRadius: 99,
                    background: trackBg,
                    overflow: 'hidden',
                    mt: 0.4,
                  }}
                >
                  <Box
                    sx={{
                      width: `${(l.count / maxL) * 100}%`,
                      height: '100%',
                      borderRadius: 99,
                      background: `linear-gradient(90deg, ${secondary}, ${primary})`,
                    }}
                  />
                </Box>
              </Box>
            ));
          })()}
        </Stack>
      </Box>
    </Box>
  );
}

/**
 * Section 10: Match Outcomes & Balance.
 */
export function MatchOutcomesSection({
  outcomes,
}: {
  outcomes: MatchOutcomesData;
}): React.ReactElement {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const primary = theme.palette.primary.main;
  const primaryLight = theme.palette.primary.light;
  const secondary = theme.palette.secondary.main;
  const secondaryLight = theme.palette.secondary.light;
  const cardSurface = alpha(
    theme.palette.background.default,
    isDark ? 0.45 : 0.65,
  );
  const cardBorder = `1px solid ${theme.palette.divider}`;
  const trackBg = alpha(theme.palette.text.primary, 0.1);

  const { sideBalance, scores, turnDistribution, servers } = outcomes;

  return (
    <ExtraSectionShell
      id="sr-outcomes"
      num="10"
      title="Match Outcomes & Balance"
      description="Team side balance, final scorelines, match length distribution, and regional server share."
      accentA={primary}
      accentB={secondary}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
          gap: 2,
          mb: 2,
        }}
      >
        {/* Side Balance */}
        <Box
          sx={{
            p: 2,
            borderRadius: '14px',
            background: cardSurface,
            border: cardBorder,
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 0.5 }}>
            Team Side Win Rate (PvP)
          </Typography>
          <Stack
            direction="row"
            justifyContent="space-between"
            alignItems="baseline"
            mt={1}
          >
            <Typography
              variant="body2"
              sx={{ fontWeight: 800, color: 'primary.main' }}
            >
              Team Blue · {sideBalance.teamAWinRate.toFixed(1)}% (
              {sideBalance.teamAWins.toLocaleString()})
            </Typography>
            <Typography
              variant="body2"
              sx={{ fontWeight: 800, color: 'secondary.main' }}
            >
              Team Orange · {sideBalance.teamBWinRate.toFixed(1)}% (
              {sideBalance.teamBWins.toLocaleString()})
            </Typography>
          </Stack>
          <Box
            sx={{
              display: 'flex',
              height: 14,
              borderRadius: 99,
              overflow: 'hidden',
              my: 1.25,
              background: trackBg,
            }}
          >
            <Box
              sx={{
                width: `${sideBalance.teamAWinRate}%`,
                background: primary,
              }}
            />
            <Box
              sx={{
                width: `${sideBalance.teamBWinRate}%`,
                background: secondary,
              }}
            />
          </Box>

          <Stack spacing={0.75} mt={1.5}>
            {sideBalance.byMap.map((m) => (
              <Box key={m.map}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="caption" sx={{ fontWeight: 600 }}>
                    {m.map}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    Blue {m.teamAWinRate.toFixed(1)}% / Orange{' '}
                    {m.teamBWinRate.toFixed(1)}%
                  </Typography>
                </Stack>
                <Box
                  sx={{
                    display: 'flex',
                    height: 6,
                    borderRadius: 99,
                    overflow: 'hidden',
                    mt: 0.3,
                  }}
                >
                  <Box
                    sx={{ width: `${m.teamAWinRate}%`, background: primary }}
                  />
                  <Box
                    sx={{ width: `${m.teamBWinRate}%`, background: secondary }}
                  />
                </Box>
              </Box>
            ))}
          </Stack>
        </Box>

        {/* Scoreline Breakdown */}
        <Box
          sx={{
            p: 2,
            borderRadius: '14px',
            background: cardSurface,
            border: cardBorder,
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.25 }}>
            Final Score Breakdown (PvP)
          </Typography>
          <Box
            sx={{
              display: 'grid',
              gridTemplateColumns: 'repeat(3, 1fr)',
              gap: 1,
              mb: 1.75,
            }}
          >
            {[
              {
                label: 'Nail-biters',
                sub: '1-point margin',
                count: scores.nailBiters,
                color: theme.palette.warning.main,
              },
              {
                label: 'Decisive',
                sub: '2–3 pt margin',
                count: scores.decisive,
                color: primary,
              },
              {
                label: 'Shutouts',
                sub: '≤1 enemy kill',
                count: scores.shutouts,
                color: secondary,
              },
            ].map((s) => (
              <Box
                key={s.label}
                sx={{
                  p: 1.25,
                  borderRadius: '10px',
                  border: cardBorder,
                  borderTop: `3px solid ${s.color}`,
                  textAlign: 'center',
                }}
              >
                <Typography
                  variant="h6"
                  sx={{ fontWeight: 800, color: s.color }}
                >
                  {scores.total > 0
                    ? `${((s.count / scores.total) * 100).toFixed(1)}%`
                    : '0%'}
                </Typography>
                <Typography
                  variant="caption"
                  sx={{ display: 'block', fontWeight: 700 }}
                >
                  {s.label}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {s.count.toLocaleString()} ({s.sub})
                </Typography>
              </Box>
            ))}
          </Box>

          <Typography
            variant="caption"
            color="text.secondary"
            sx={{ display: 'block', fontWeight: 700, mb: 0.75 }}
          >
            Most Common Scorelines
          </Typography>
          <Stack direction="row" spacing={0.75} flexWrap="wrap" useFlexGap>
            {scores.topScorelines.map((sc) => (
              <Chip
                key={sc.score}
                size="small"
                variant="outlined"
                label={`${sc.score} · ${sc.count.toLocaleString()} (${sc.share.toFixed(1)}%)`}
                sx={{ fontWeight: 700 }}
              />
            ))}
          </Stack>
        </Box>
      </Box>

      {/* Bottom row: Match Length Distribution + Servers */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '1.25fr 1fr' },
          gap: 2,
        }}
      >
        <Box
          sx={{
            p: 2,
            borderRadius: '14px',
            background: cardSurface,
            border: cardBorder,
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5 }}>
            Match Length Distribution (PvP Turns)
          </Typography>
          {(() => {
            const maxT = Math.max(1, ...turnDistribution.map((b) => b.count));
            return (
              <Box
                sx={{
                  display: 'flex',
                  alignItems: 'flex-end',
                  gap: 1,
                  height: 150,
                  borderBottom: cardBorder,
                }}
              >
                {turnDistribution.map((b) => {
                  const pct =
                    b.count > 0 ? Math.max(5, (b.count / maxT) * 100) : 2;
                  return (
                    <Tooltip
                      key={b.label}
                      title={`${b.label} turns · ${b.count.toLocaleString()} games (${b.share.toFixed(1)}%)`}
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
                            maxWidth: 42,
                            height: `${pct}%`,
                            borderRadius: '6px 6px 2px 2px',
                            background: `linear-gradient(180deg, ${primaryLight}, ${primary})`,
                          }}
                        />
                        <Typography
                          variant="caption"
                          color="text.secondary"
                          sx={{ fontSize: '0.7rem', mt: 0.5 }}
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
        </Box>

        <Box
          sx={{
            p: 2,
            borderRadius: '14px',
            background: cardSurface,
            border: cardBorder,
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.5 }}>
            Game Server Share (All Modes)
          </Typography>
          <Stack spacing={1}>
            {(() => {
              const maxS = Math.max(1, ...servers.map((s) => s.games));
              return servers.slice(0, 6).map((s) => (
                <Box key={s.server}>
                  <Stack direction="row" justifyContent="space-between">
                    <Typography variant="caption" sx={{ fontWeight: 700 }}>
                      {s.server}
                    </Typography>
                    <Typography variant="caption" color="text.secondary">
                      {s.games.toLocaleString()} ({s.share.toFixed(1)}%)
                    </Typography>
                  </Stack>
                  <Box
                    sx={{
                      height: 7,
                      borderRadius: 99,
                      background: trackBg,
                      overflow: 'hidden',
                      mt: 0.4,
                    }}
                  >
                    <Box
                      sx={{
                        width: `${(s.games / maxS) * 100}%`,
                        height: '100%',
                        borderRadius: 99,
                        background: `linear-gradient(90deg, ${secondaryLight}, ${secondary})`,
                      }}
                    />
                  </Box>
                </Box>
              ));
            })()}
          </Stack>
        </Box>
      </Box>
    </ExtraSectionShell>
  );
}

/**
 * Section 11: Hero Win Rates, KDA & Team Synergies.
 */
export function MetaSynergySection({
  meta,
}: {
  meta: MetaSynergyData;
}): React.ReactElement {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const primary = theme.palette.primary.main;
  const secondary = theme.palette.secondary.main;
  const cardSurface = alpha(
    theme.palette.background.default,
    isDark ? 0.45 : 0.65,
  );
  const cardBorder = `1px solid ${theme.palette.divider}`;
  const trackBg = alpha(theme.palette.text.primary, 0.1);

  const [perfMetric, setPerfMetric] = useState<'winRate' | 'kda' | 'finisher'>(
    'winRate',
  );

  const roleColors: Record<HeroRole, string> = {
    Firepower: secondary,
    Support: theme.palette.success.main,
    Frontline: primary,
  };

  const sortedPerf = [...meta.heroPerformance].sort((a, b) => {
    if (perfMetric === 'kda') return b.kda - a.kda;
    if (perfMetric === 'finisher') return b.finisherRate - a.finisherRate;
    return b.winRate - a.winRate;
  });

  return (
    <ExtraSectionShell
      id="sr-meta"
      num="11"
      title="Hero Win Rates, KDA & Team Synergies"
      description="Top-performing PvP heroes, role win rates, strongest 2-hero duos, and popular team compositions."
      accentA={secondary}
      accentB={primary}
    >
      {/* Role Win Rates */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: 'repeat(3, 1fr)' },
          gap: 1.5,
          mb: 2,
        }}
      >
        {meta.roleWinRates.map((r) => (
          <Box
            key={r.role}
            sx={{
              p: 1.75,
              borderRadius: '14px',
              background: cardSurface,
              border: cardBorder,
              borderLeft: `4px solid ${roleColors[r.role]}`,
            }}
          >
            <Stack
              direction="row"
              justifyContent="space-between"
              alignItems="baseline"
            >
              <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
                {r.role} Win Rate
              </Typography>
              <Typography
                variant="h6"
                sx={{ fontWeight: 800, color: roleColors[r.role] }}
              >
                {r.winRate.toFixed(1)}%
              </Typography>
            </Stack>
            <Typography variant="caption" color="text.secondary">
              {r.wins.toLocaleString()} wins across {r.picks.toLocaleString()}{' '}
              picks
            </Typography>
          </Box>
        ))}
      </Box>

      {/* Hero Performance Leaderboard */}
      <Box
        sx={{
          p: 2,
          borderRadius: '14px',
          background: cardSurface,
          border: cardBorder,
          mb: 2,
        }}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={1}
          mb={1.5}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 800 }}>
            Top 10 PvP Hero Leaderboard
          </Typography>
          <Stack direction="row" spacing={0.75}>
            {(
              [
                ['winRate', 'Win Rate'],
                ['kda', 'KDA Ratio'],
                ['finisher', 'Finisher %'],
              ] as const
            ).map(([k, label]) => (
              <Button
                key={k}
                size="small"
                variant={perfMetric === k ? 'contained' : 'outlined'}
                color="primary"
                onClick={() => setPerfMetric(k)}
                sx={{ borderRadius: '999px', textTransform: 'none' }}
              >
                {label}
              </Button>
            ))}
          </Stack>
        </Stack>

        <Stack spacing={0.85}>
          {sortedPerf.slice(0, 10).map((h, i) => {
            let metricText = `${h.winRate.toFixed(1)}% WR`;
            let barPct = h.winRate;
            if (perfMetric === 'kda') {
              metricText = `${h.kda.toFixed(2)} KDA (${h.avgTakedowns.toFixed(1)} TD)`;
              const maxKda = Math.max(1, sortedPerf[0]?.kda || 1);
              barPct = (h.kda / maxKda) * 100;
            } else if (perfMetric === 'finisher') {
              metricText = `${h.finisherRate.toFixed(1)}% DB/TD`;
              barPct = h.finisherRate;
            }
            return (
              <Box
                key={h.hero}
                sx={{
                  display: 'grid',
                  gridTemplateColumns: '28px 140px 1fr auto',
                  alignItems: 'center',
                  gap: 1.25,
                }}
              >
                <Typography
                  variant="caption"
                  color="text.secondary"
                  sx={{ fontWeight: 800 }}
                >
                  #{i + 1}
                </Typography>
                <Typography variant="body2" sx={{ fontWeight: 700 }}>
                  {h.hero}
                </Typography>
                <Box
                  sx={{
                    height: 8,
                    borderRadius: 99,
                    background: trackBg,
                    overflow: 'hidden',
                  }}
                >
                  <Box
                    sx={{
                      width: `${Math.min(100, barPct)}%`,
                      height: '100%',
                      borderRadius: 99,
                      background: roleColors[h.role],
                    }}
                  />
                </Box>
                <Typography
                  variant="caption"
                  sx={{ fontWeight: 800, whiteSpace: 'nowrap' }}
                >
                  {metricText}
                </Typography>
              </Box>
            );
          })}
        </Stack>
      </Box>

      {/* Duos & Team Comps */}
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: { xs: '1fr', md: '1fr 1fr' },
          gap: 2,
        }}
      >
        <Box
          sx={{
            p: 2,
            borderRadius: '14px',
            background: cardSurface,
            border: cardBorder,
          }}
        >
          <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.25 }}>
            Best Hero Duos (Same Team)
          </Typography>
          <Stack spacing={0.85}>
            {meta.topDuos.map((d, i) => (
              <Stack
                key={`${d.heroA}-${d.heroB}`}
                direction="row"
                justifyContent="space-between"
                alignItems="center"
                sx={{
                  py: 0.6,
                  px: 1,
                  borderRadius: '8px',
                  background: alpha(primary, i === 0 ? 0.14 : 0.04),
                }}
              >
                <Typography variant="caption" sx={{ fontWeight: 700 }}>
                  #{i + 1} {d.heroA} + {d.heroB}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  <strong>{d.winRate.toFixed(1)}%</strong> WR · {d.games} games
                </Typography>
              </Stack>
            ))}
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
          <Typography variant="subtitle2" sx={{ fontWeight: 800, mb: 1.25 }}>
            Most Popular Team Compositions
          </Typography>
          <Stack spacing={1}>
            {meta.topComps.map((c) => (
              <Box key={c.comp}>
                <Stack direction="row" justifyContent="space-between">
                  <Typography variant="caption" sx={{ fontWeight: 700 }}>
                    {c.comp}
                  </Typography>
                  <Typography variant="caption" color="text.secondary">
                    {c.share.toFixed(1)}% pick ·{' '}
                    <strong>{c.winRate.toFixed(1)}% WR</strong>
                  </Typography>
                </Stack>
                <Box
                  sx={{
                    height: 7,
                    borderRadius: 99,
                    background: trackBg,
                    overflow: 'hidden',
                    mt: 0.4,
                  }}
                >
                  <Box
                    sx={{
                      width: `${Math.min(100, c.share)}%`,
                      height: '100%',
                      borderRadius: 99,
                      background: `linear-gradient(90deg, ${primary}, ${secondary})`,
                    }}
                  />
                </Box>
              </Box>
            ))}
          </Stack>
        </Box>
      </Box>
    </ExtraSectionShell>
  );
}

/**
 * Section 12: Community Commitment Tiers.
 */
export function CommunityTiersSection({
  community,
}: {
  community: CommunityTiersData;
}): React.ReactElement {
  const theme = useTheme();
  const isDark = theme.palette.mode === 'dark';
  const primary = theme.palette.primary.main;
  const secondary = theme.palette.secondary.main;
  const cardSurface = alpha(
    theme.palette.background.default,
    isDark ? 0.45 : 0.65,
  );
  const cardBorder = `1px solid ${theme.palette.divider}`;
  const trackBg = alpha(theme.palette.text.primary, 0.1);
  const tierColors = [
    theme.palette.info.main,
    primary,
    secondary,
    theme.palette.warning.main,
  ];

  return (
    <ExtraSectionShell
      id="sr-community"
      num="12"
      title="Community Commitment Tiers"
      description="How players break down by total games played this season (all modes)."
      accentA={primary}
      accentB={secondary}
    >
      <Box
        sx={{
          display: 'grid',
          gridTemplateColumns: {
            xs: 'repeat(2, 1fr)',
            md: 'repeat(4, 1fr)',
          },
          gap: 1.5,
        }}
      >
        {community.tiers.map((tier, idx) => {
          const color = tierColors[idx % tierColors.length];
          return (
            <Box
              key={tier.label}
              sx={{
                p: 2,
                borderRadius: '14px',
                background: cardSurface,
                border: cardBorder,
                borderTop: `4px solid ${color}`,
              }}
            >
              <Typography
                variant="caption"
                sx={{ fontWeight: 800, color, textTransform: 'uppercase' }}
              >
                {tier.label}
              </Typography>
              <Typography variant="h5" sx={{ fontWeight: 800, mt: 0.25 }}>
                {tier.count.toLocaleString()}
              </Typography>
              <Typography variant="caption" color="text.secondary">
                {tier.range} · {tier.share.toFixed(1)}% of players
              </Typography>
              <Box
                sx={{
                  height: 7,
                  borderRadius: 99,
                  background: trackBg,
                  overflow: 'hidden',
                  mt: 1,
                }}
              >
                <Box
                  sx={{
                    width: `${tier.share}%`,
                    height: '100%',
                    borderRadius: 99,
                    background: color,
                  }}
                />
              </Box>
            </Box>
          );
        })}
      </Box>
    </ExtraSectionShell>
  );
}
