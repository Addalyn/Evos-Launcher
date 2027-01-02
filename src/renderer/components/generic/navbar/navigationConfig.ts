/**
 * @fileoverview Navigation configuration for the Navbar component
 * Defines the navigation menu structure with proper localization and icons.
 *
 * @author Evos Launcher Team
 * @since 2.2.6
 */

import {
  AdminPanelSettings,
  Article,
  BarChart,
  Chat,
  Download,
  EmojiEvents,
  Explore,
  GitHub,
  History,
  Home,
  Info,
  Insights,
  People,
  PriceChange,
  Replay,
  Settings,
  TextSnippet,
} from '@mui/icons-material';

import type { NavigationPage } from './types';
import type { GameId } from 'renderer/types/app.types';
import React from 'react';
import { electronFeatures } from 'renderer/utils/electronUtils';

/**
 * Routes shared across all games in the launcher.
 * Staying on these routes when switching games keeps the user in place.
 */
export const SHARED_ROUTES = [
  '/chat',
  '/settings',
  '/discord',
  '/changelog',
  '/about',
  '/login',
  '/register',
  '/add-account',
];

/**
 * Default landing route for each game workspace.
 */
export const GAME_HOME_ROUTES: Record<GameId, string> = {
  'atlas-reactor': '/',
  'atlas-rogues': '/rogues',
};

/**
 * Creates the navigation pages configuration for Atlas Rogues.
 */
const createRoguesNavigationPages = (
  t: (key: string, options?: any) => string,
  hideChat: string,
): NavigationPage[] => {
  const roguesPages: NavigationPage[] = [
    {
      title: t('login'),
      href: '/login',
      icon: React.createElement(Home),
      authentication: false,
      special: true,
    },
    {
      title: t('menuOptions.roguesOverview', 'Overview'),
      href: '/rogues',
      icon: React.createElement(Explore),
      authentication: true,
    },
    ...(process.env.APP_EDITION !== 'lite' && hideChat !== 'true'
      ? [
          {
            title: t('menuOptions.chat', 'Chat'),
            href: '/chat',
            icon: React.createElement(Chat),
            authentication: true,
          },
        ]
      : []),
    ...(electronFeatures.isAvailable
      ? [
          {
            title: t('menuOptions.roguesLogs', 'Logs & Saves'),
            href: '/rogues/logs',
            icon: React.createElement(TextSnippet),
            authentication: false,
          },
          {
            title: t('menuOptions.download'),
            href: '/rogues/download',
            icon: React.createElement(Download),
            authentication: true,
          },
        ]
      : []),
    {
      title: t('menuOptions.settings'),
      href: '/settings',
      icon: React.createElement(Settings),
      authentication: false,
      devider: true,
    },
    {
      title: t('menuOptions.changelog'),
      href: '/changelog',
      icon: React.createElement(GitHub),
      authentication: false,
    },
    {
      title: t('menuOptions.about'),
      href: '/about',
      icon: React.createElement(Info),
      authentication: false,
    },
    {
      title: t('menuOptions.SupportUs'),
      href: '#support',
      icon: React.createElement(PriceChange),
      authentication: false,
      special: true,
    },
  ];

  return roguesPages;
};

/**
 * Creates the navigation pages configuration with proper localization and icons.
 * Returns a game-specific menu depending on the active game workspace.
 *
 * @param {Function} t - Translation function from react-i18next
 * @param {boolean} isDev - Whether the user has developer permissions
 * @param {string} hideChat - Whether chat is hidden in settings
 * @param {GameId} [activeGame='atlas-reactor'] - Active game workspace
 * @returns {NavigationPage[]} Array of navigation page configurations
 */
const createNavigationPages = (
  t: (key: string, options?: any) => string,
  isDev: boolean,
  hideChat: string,
  activeGame: GameId = 'atlas-reactor',
): NavigationPage[] => {
  if (activeGame === 'atlas-rogues') {
    return createRoguesNavigationPages(t, hideChat);
  }
  const basePages: NavigationPage[] = [
    {
      title: t('login'),
      href: '/login',
      icon: React.createElement(Home),
      authentication: false, // No authentication required for login page
      special: true,
    },
    {
      title: t('menuOptions.status'),
      href: '/',
      icon: React.createElement(Home),
      authentication: false, // No authentication required for status page
    },
    ...(process.env.APP_EDITION !== 'lite'
      ? [
          ...(hideChat !== 'true'
            ? [
                {
                  title: t('menuOptions.chat', 'Chat'),
                  href: '/chat',
                  icon: React.createElement(Chat),
                  authentication: true,
                },
              ]
            : []),
          {
            title: t('menuOptions.gstats'),
            href: '/stats',
            icon: React.createElement(BarChart),
            authentication: true, // Requires authentication for game stats
          },
          {
            title: t('menuOptions.seasonReport', 'Season Report'),
            href: '/season-report',
            icon: React.createElement(Insights),
            authentication: true, // Requires authentication for season report
          },
          {
            title: t('menuOptions.pstats'),
            href: '/playerstats',
            icon: React.createElement(BarChart),
            authentication: true, // Requires authentication for player stats
          },
          {
            title: t('menuOptions.quests'),
            href: '/quests',
            icon: React.createElement(EmojiEvents),
            authentication: true, // Requires authentication for quests players
          },
          {
            title: t('menuOptions.previousGames'),
            href: '/previousgames',
            icon: React.createElement(History),
            authentication: true, // Requires authentication for previous games
          },
          {
            title: t('menuOptions.folowedPlayers'),
            href: '/followed-players',
            icon: React.createElement(People),
            authentication: true, // Requires authentication for followed players
          },
        ]
      : []),
    {
      title: t('menuOptions.tournament', 'Tournament'),
      href: '/tournament',
      icon: React.createElement(EmojiEvents),
      authentication: false, // No authentication required for tournament page
    },
    // Electron-only navigation items
    ...(electronFeatures.isAvailable
      ? [
          {
            title: t('menuOptions.gameLogs'),
            href: '/logs',
            icon: React.createElement(TextSnippet),
            authentication: true, // Requires authentication for game logs
          },
          {
            title: t('menuOptions.replays', 'Replays'),
            href: '/replays',
            icon: React.createElement(Replay),
            authentication: true, // Requires authentication for replays
          },
          {
            title: t('menuOptions.download'),
            href: '/download',
            icon: React.createElement(Download),
            authentication: true, // Requires authentication for downloads
          },
        ]
      : []),
    {
      title: t('menuOptions.settings'),
      href: '/settings',
      icon: React.createElement(Settings),
      authentication: false, // Requires authentication for settings
      devider: true,
    },
    {
      title: t('menuOptions.wiki'),
      href: '/wiki',
      icon: React.createElement(Article),
      authentication: false, // No authentication required for wiki
    },
    {
      title: t('menuOptions.changelog'),
      href: '/changelog',
      icon: React.createElement(GitHub),
      authentication: false, // No authentication required for changelog
    },
    {
      title: t('menuOptions.about'),
      href: '/about',
      icon: React.createElement(Info),
      authentication: false, // No authentication required for about
    },
  ];

  // Add developer tools if user has developer permissions AND app is in development mode
  if (
    isDev &&
    process.env.NODE_ENV === 'development' &&
    electronFeatures.isAvailable
  ) {
    basePages.push({
      title: 'Developer Tools',
      href: '/dev',
      icon: React.createElement(Article),
      authentication: true, // Requires authentication for developer tools
      devider: true,
    });
  }

  // Add Tournament Admin console if user has developer permissions
  if (isDev) {
    basePages.push({
      title: t('menuOptions.tournamentAdmin', 'Tournament Admin'),
      href: '/tournament-admin',
      icon: React.createElement(AdminPanelSettings),
      authentication: true,
      devider: true,
    });
  }

  // Add support option as special item
  basePages.push({
    title: t('menuOptions.SupportUs'),
    href: '#support',
    icon: React.createElement(PriceChange),
    authentication: false, // No authentication required for support
    special: true,
  });

  return basePages;
};

export default createNavigationPages;
