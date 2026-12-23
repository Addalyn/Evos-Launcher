/**
 * @fileoverview Far-left vertical game switcher rail (Battle.net / Discord style)
 * Allows switching between Atlas Reactor and Atlas Rogues workspaces.
 *
 * @author Evos Launcher Team
 */

import React from 'react';
import { Avatar, Box, Divider, Tooltip, Typography } from '@mui/material';
import { useTranslation } from 'react-i18next';
import { logoSmall } from 'renderer/lib/Resources';
import type { GameId } from 'renderer/types/app.types';

export const GAME_RAIL_WIDTH = 64;

interface GameRailProps {
  /** Currently active game workspace */
  activeGame: GameId;
  /** Whether a download is in progress (locks switching) */
  isDownloading: boolean;
  /** Handler called when user selects a game */
  onSelectGame: (game: GameId) => void;
}

interface GameRailEntry {
  id: GameId;
  label: string;
  accentGradient: string;
  accentColor: string;
  glowColor: string;
  renderIcon: () => React.ReactElement;
}

/**
 * Far-left vertical rail for switching between supported games.
 * Keeps a fixed column so the navigation drawer and main view align seamlessly.
 */
export default function GameRail({
  activeGame,
  isDownloading,
  onSelectGame,
}: GameRailProps): React.ReactElement {
  const { t } = useTranslation();

  const games: GameRailEntry[] = [
    {
      id: 'atlas-reactor',
      label: t('games.atlasReactor', 'Atlas Reactor'),
      accentGradient: 'linear-gradient(135deg, #1976d2 0%, #42a5f5 100%)',
      accentColor: '#42a5f5',
      glowColor: 'rgba(25, 118, 210, 0.45)',
      renderIcon: () => (
        <Avatar
          alt="Atlas Reactor"
          variant="rounded"
          src={logoSmall()}
          sx={{ width: 32, height: 32, borderRadius: '8px' }}
        />
      ),
    },
    {
      id: 'atlas-rogues',
      label: t('games.atlasRogues', 'Atlas Rogues'),
      accentGradient: 'linear-gradient(135deg, #d84315 0%, #ff9800 100%)',
      accentColor: '#ff9800',
      glowColor: 'rgba(255, 112, 67, 0.45)',
      renderIcon: () => (
        <Box
          sx={{
            width: 34,
            height: 34,
            borderRadius: '8px',
            background: 'linear-gradient(135deg, #bf360c 0%, #ff6f00 100%)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            boxShadow: 'inset 0 1px 2px rgba(255, 255, 255, 0.35)',
          }}
        >
          <Typography
            sx={{
              fontWeight: 900,
              fontSize: '0.85rem',
              letterSpacing: '0.5px',
              color: '#ffffff',
              lineHeight: 1,
              userSelect: 'none',
            }}
          >
            AR
          </Typography>
        </Box>
      ),
    },
  ];

  return (
    <Box
      component="nav"
      aria-label={t('games.switcherLabel', 'Game Switcher')}
      sx={{
        width: GAME_RAIL_WIDTH,
        minWidth: GAME_RAIL_WIDTH,
        flexShrink: 0,
      }}
    >
      <Box
        sx={{
          position: 'fixed',
          top: 0,
          left: 0,
          bottom: 0,
          width: GAME_RAIL_WIDTH,
          pt: '84px',
          pb: 2,
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          gap: 1.5,
          zIndex: (theme) => theme.zIndex.drawer,
          background: (theme) =>
            theme.palette.mode === 'dark'
              ? 'rgba(10, 12, 18, 0.96)'
              : 'rgba(238, 240, 246, 0.95)',
          backdropFilter: 'blur(20px) saturate(180%)',
          WebkitBackdropFilter: 'blur(20px) saturate(180%)',
          borderRight: (theme) =>
            theme.palette.mode === 'dark'
              ? '1px solid rgba(255, 255, 255, 0.08)'
              : '1px solid rgba(0, 0, 0, 0.08)',
        }}
      >
        {games.map((game) => {
          const isActive = activeGame === game.id;
          return (
            <Box
              key={game.id}
              sx={{
                position: 'relative',
                width: '100%',
                display: 'flex',
                justifyContent: 'center',
                alignItems: 'center',
              }}
            >
              {/* Left active indicator pill */}
              <Box
                sx={{
                  position: 'absolute',
                  left: 0,
                  width: '4px',
                  height: isActive ? '28px' : '0px',
                  borderRadius: '0 4px 4px 0',
                  background: game.accentGradient,
                  transition: 'height 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                }}
              />

              <Tooltip title={game.label} placement="right" arrow>
                <span>
                  <Box
                    role="button"
                    tabIndex={isDownloading ? -1 : 0}
                    aria-label={game.label}
                    aria-pressed={isActive}
                    onClick={() => {
                      if (!isDownloading && !isActive) {
                        onSelectGame(game.id);
                      }
                    }}
                    onKeyDown={(e) => {
                      if (
                        !isDownloading &&
                        !isActive &&
                        (e.key === 'Enter' || e.key === ' ')
                      ) {
                        e.preventDefault();
                        onSelectGame(game.id);
                      }
                    }}
                    sx={{
                      width: 44,
                      height: 44,
                      borderRadius: isActive ? '12px' : '22px',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'center',
                      cursor: isDownloading ? 'not-allowed' : 'pointer',
                      opacity: isDownloading && !isActive ? 0.45 : 1,
                      background: isActive
                        ? 'rgba(255, 255, 255, 0.1)'
                        : 'rgba(255, 255, 255, 0.04)',
                      border: isActive
                        ? `2px solid ${game.accentColor}`
                        : '1px solid rgba(255, 255, 255, 0.1)',
                      boxShadow: isActive
                        ? `0 0 16px ${game.glowColor}`
                        : 'none',
                      transition: 'all 0.2s cubic-bezier(0.4, 0, 0.2, 1)',
                      '&:hover': !isDownloading
                        ? {
                            borderRadius: '12px',
                            borderColor: game.accentColor,
                            transform: 'translateY(-1px)',
                            boxShadow: `0 4px 14px ${game.glowColor}`,
                          }
                        : undefined,
                    }}
                  >
                    {game.renderIcon()}
                  </Box>
                </span>
              </Tooltip>
            </Box>
          );
        })}

        <Divider
          sx={{
            width: '32px',
            my: 0.5,
            borderColor: (theme) =>
              theme.palette.mode === 'dark'
                ? 'rgba(255, 255, 255, 0.1)'
                : 'rgba(0, 0, 0, 0.1)',
          }}
        />
      </Box>
    </Box>
  );
}
