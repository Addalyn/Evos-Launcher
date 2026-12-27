/**
 * @fileoverview Custom hooks for Navbar functionality
 * Contains business logic and state management for the navbar component.
 *
 * @author Evos Launcher Team
 * @version 2.2.6
   @since 2.2.6
 */

import React, { useState, useEffect, useCallback } from 'react';
import { useLocation, useNavigate } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  getBranches,
  getRoguesBranches,
  getSpecialNames,
  getTicket,
  logout,
  getPlayerData,
} from 'renderer/lib/Evos';
import type { Branches, PlayerData } from 'renderer/lib/Evos';
import { isValidExePath } from 'renderer/lib/Error';
import EvosStore from 'renderer/lib/EvosStore';
import useWindowDimensions from 'renderer/lib/useWindowDimensions';
import createNavigationPages, {
  GAME_HOME_ROUTES,
  SHARED_ROUTES,
} from './navigationConfig';
import { getPlatform, withElectron } from 'renderer/utils/electronUtils';
import type { GameId } from 'renderer/types/app.types';

/**
 * Splits a raw CLI argument string into an array of arguments, preserving quoted tokens.
 */
export function parseCustomLaunchArgs(rawArgs: string): string[] {
  if (!rawArgs || !rawArgs.trim()) return [];
  const matches = rawArgs.match(/(?:[^\s"]+|"[^"]*")+/g);
  if (!matches) return [];
  return matches.map((token) => token.replace(/^"(.*)"$/, '$1'));
}

/**
 * Validates whether an Atlas Rogues executable path looks usable.
 */
export function isValidRoguesExePath(filePath: string): boolean {
  const trimmed = (filePath || '').trim();
  if (!trimmed) return false;
  if (getPlatform() === 'linux') {
    return trimmed.startsWith('/') || trimmed.startsWith('~');
  }
  return /\.exe$/i.test(trimmed);
}

/**
 * Custom hook for navbar functionality and state management
 * @returns {object} Navbar state and handlers
 */
export default function useNavbar() {
  const evosStore = EvosStore();
  const { t } = useTranslation();
  const location = useLocation();
  const navigate = useNavigate();
  const { width } = useWindowDimensions();

  // Local state
  const [isDev, setIsDev] = useState<boolean>(false);
  const [reactorBranchesData, setReactorBranchesData] = useState<Branches>();
  const [roguesBranchesData, setRoguesBranchesData] = useState<Branches>();
  const [error, setError] = useState();
  const [isPatching] = useState<boolean>(false);
  const [account] = useState<{ locked?: boolean } | undefined>();
  const [playerInfoMap, setPlayerInfoMap] = useState<{
    [key: string]: PlayerData;
  }>({});
  const [supportUs, setSupportUs] = useState<boolean>(false);
  const [activeGames, setActiveGames] = useState<{
    [username: string]: boolean;
  }>({});

  // Fetch branches data on component mount
  useEffect(() => {
    const fetchBranches = async () => {
      try {
        const response = await getBranches();
        setReactorBranchesData(response.data);
      } catch (err) {
        // Silently handle branch fetch error
      }
    };

    const fetchRoguesBranches = async () => {
      try {
        const response = await getRoguesBranches();
        setRoguesBranchesData(response.data);
      } catch (err) {
        // Silently handle Atlas Rogues branch fetch error
      }
    };

    fetchBranches();
    fetchRoguesBranches();
  }, []);

  // Destructured store values
  const {
    exePath,
    ticketEnabled,
    updateAuthenticatedUsers,
    activeUser,
    switchUser,
    authenticatedUsers,
    isDownloading,
    noLogEnabled,
    needPatching,
    branch,
    locked,
    setLocked,
    setBranch,
    setOldBranch,
    oldBranch,
    runAs,
    setNoBranchDownload,
    hideChat,
    activeGame,
    setActiveGame,
    roguesExePath,
    roguesServerIp,
    roguesUsername,
    roguesPassword,
    roguesLaunchArgs,
    roguesRunAs,
    roguesBranch,
    setRoguesBranch,
    roguesOldBranch,
    setRoguesOldBranch,
    roguesNeedPatching,
    roguesLocked,
    setRoguesLocked,
    setRoguesNoBranchDownload,
  } = evosStore;

  const isRogues = activeGame === 'atlas-rogues';
  const branchesData = isRogues ? roguesBranchesData : reactorBranchesData;
  const activeBranch = isRogues ? roguesBranch : branch;
  const activeOldBranch = isRogues ? roguesOldBranch : oldBranch;
  const activeLocked = isRogues ? roguesLocked : locked;
  const activeNeedPatching = isRogues ? roguesNeedPatching : needPatching;

  // Redirect root route to Atlas Rogues overview (or login if logged out) when Atlas Rogues is active
  useEffect(() => {
    if (activeGame === 'atlas-rogues' && location.pathname === '/') {
      const loggedIn =
        activeUser !== null &&
        Object.keys(activeUser).length !== 0 &&
        activeUser.token !== '';
      navigate(loggedIn ? '/rogues' : '/login', { replace: true });
    }
  }, [location.pathname, activeGame, activeUser, navigate]);

  // Check developer status when active user changes
  useEffect(() => {
    const checkDeveloperStatus = async () => {
      if (!activeUser?.handle) {
        setIsDev(false);
        return;
      }

      try {
        const specialNames = await getSpecialNames();
        const isUserDeveloper =
          specialNames?.Developers?.includes(activeUser.handle) || false;
        setIsDev(isUserDeveloper);
      } catch (err) {
        // Silently handle developer status check error
        setIsDev(false);
      }
    };

    checkDeveloperStatus();
  }, [activeUser?.handle]);

  // Fetch player data for authenticated users (Atlas Reactor only)
  useEffect(() => {
    const fetchPlayerData = async () => {
      if (
        activeGame !== 'atlas-reactor' ||
        !activeUser?.token ||
        authenticatedUsers.length === 0
      ) {
        setPlayerInfoMap({});
        return;
      }

      try {
        const playerDataPromises = authenticatedUsers.map(async (user) => {
          try {
            const response = await getPlayerData(activeUser.token, user.handle);
            return { handle: user.handle, data: response.data };
          } catch (fetchError) {
            // If fetching fails for a user, return null to filter it out
            return null;
          }
        });

        const playerDataResults = await Promise.all(playerDataPromises);

        // Filter out null results and create the map
        const newPlayerInfoMap: { [key: string]: PlayerData } = {};
        playerDataResults.forEach((result) => {
          if (result && result.data) {
            newPlayerInfoMap[result.handle] = result.data;
          }
        });

        setPlayerInfoMap(newPlayerInfoMap);
      } catch (generalError) {
        // If there's a general error, reset the map
        setPlayerInfoMap({});
      }
    };

    fetchPlayerData();
  }, [activeGame, activeUser?.token, authenticatedUsers]);

  // Listen for game state changes from main process
  useEffect(() => {
    const handleActiveGameChange = (...args: unknown[]) => {
      const [username, isActive] = args as [string, boolean];

      setActiveGames((prev) => {
        const newState = { ...prev };
        if (isActive) {
          newState[username] = true;
        } else {
          // Remove the game from active games when it's not active
          delete newState[username];
        }
        return newState;
      });
    };

    // Listen for setActiveGame IPC messages
    const removeListener = withElectron(
      (electron) =>
        electron.ipcRenderer.on('setActiveGame', handleActiveGameChange),
      null,
    );

    return () => {
      removeListener?.();
    };
  }, []);

  // Memoized values
  const pages = createNavigationPages(t, isDev, hideChat, activeGame);
  const drawerWidth = width !== null && width < 916 ? 60 : 240;

  // Handler for switching between games in the left rail
  const handleSelectGame = useCallback(
    (game: GameId) => {
      if (isDownloading || game === activeGame) return;
      setActiveGame(game);
      if (!SHARED_ROUTES.includes(location.pathname)) {
        const loggedIn =
          activeUser !== null &&
          Object.keys(activeUser).length !== 0 &&
          activeUser.token !== '';
        if (game === 'atlas-rogues' && !loggedIn) {
          navigate('/login');
        } else {
          navigate(GAME_HOME_ROUTES[game]);
        }
      }
    },
    [
      activeGame,
      activeUser,
      isDownloading,
      location.pathname,
      navigate,
      setActiveGame,
    ],
  );

  // Handlers
  const handleChangeBranch = useCallback(
    (event: React.ChangeEvent<HTMLInputElement>) => {
      const selectedValue = event.target.value;
      if (activeGame === 'atlas-rogues') {
        setRoguesNoBranchDownload(false);
        setRoguesOldBranch(roguesBranch);
        setRoguesBranch(selectedValue);
        setRoguesLocked(true);
        if (roguesBranchesData && roguesBranchesData[selectedValue]) {
          withElectron((electron) => {
            electron.ipcRenderer.updateBranch(
              roguesBranchesData[selectedValue],
              'atlas-rogues',
            );
          });
        }
        return;
      }

      setNoBranchDownload(false);
      setOldBranch(branch);
      setBranch(selectedValue);
      setLocked(true);
      if (reactorBranchesData && reactorBranchesData[selectedValue]) {
        withElectron((electron) => {
          electron.ipcRenderer.updateBranch(
            reactorBranchesData[selectedValue],
            'atlas-reactor',
          );
        });
      }
    },
    [
      activeGame,
      roguesBranchesData,
      roguesBranch,
      setRoguesBranch,
      setRoguesOldBranch,
      setRoguesLocked,
      setRoguesNoBranchDownload,
      reactorBranchesData,
      branch,
      setBranch,
      setOldBranch,
      setLocked,
      setNoBranchDownload,
    ],
  );

  const handleDirectBranchChange = useCallback(
    (branchName: string) => {
      setNoBranchDownload(false);
      setOldBranch(branch);
      setBranch(branchName);
      setLocked(true);
      if (reactorBranchesData && reactorBranchesData[branchName]) {
        withElectron((electron) => {
          electron.ipcRenderer.updateBranch(
            reactorBranchesData[branchName],
            'atlas-reactor',
          );
        });
      }
    },
    [
      reactorBranchesData,
      branch,
      setBranch,
      setOldBranch,
      setLocked,
      setNoBranchDownload,
    ],
  );

  const handleLogOut = useCallback(() => {
    logout(activeUser?.token ?? '');
    updateAuthenticatedUsers(
      activeUser?.user as string,
      '',
      activeUser?.handle as string,
      activeUser?.banner as number,
      activeUser?.configFile as string,
    );
    navigate('/login');
  }, [activeUser, updateAuthenticatedUsers, navigate]);

  const doNavigate = useCallback(
    (href: string) => {
      if (href === '#support') {
        setSupportUs(true);
        return;
      }
      navigate(href);
    },
    [navigate],
  );

  const handleAddUser = useCallback(() => {
    navigate('/add-account');
  }, [navigate]);

  const isAuthenticated = useCallback(() => {
    return (
      activeUser !== null &&
      Object.keys(activeUser).length !== 0 &&
      activeUser.token !== ''
    );
  }, [activeUser]);

  // Handler for switching users (Atlas Reactor UserAccountSelector)
  const handleSwitchUser = useCallback(
    (event: React.MouseEvent<HTMLElement>) => {
      const user = event.currentTarget.innerText.split('#')[0];
      switchUser(user);
      navigate(GAME_HOME_ROUTES[activeGame]);
    },
    [activeGame, switchUser, navigate],
  );

  // Handler for switching users directly by username (Atlas Rogues SimpleUserBadge)
  const handleSwitchUserByName = useCallback(
    (username: string) => {
      switchUser(username);
    },
    [switchUser],
  );

  // Handler for launching or killing the active game
  const handleLaunchGameClick = useCallback(() => {
    if (activeGame === 'atlas-rogues') {
      if (
        !isValidRoguesExePath(roguesExePath) ||
        !activeUser ||
        activeUser.token === ''
      ) {
        return;
      }

      const userName = activeUser.user;
      const gameKey = `atlas-rogues:${userName}`;
      const isGameActive = activeGames[gameKey];

      if (isGameActive) {
        withElectron((electron) => {
          electron.ipcRenderer.sendMessage('close-game', gameKey);
        });
      } else {
        setActiveGames((prev) => ({ ...prev, [gameKey]: true }));
        const customArgs = parseCustomLaunchArgs(roguesLaunchArgs);
        withElectron((electron) => {
          electron.ipcRenderer.sendMessage('launch-game', {
            launchOptions: {
              gameId: 'atlas-rogues',
              exePath: roguesExePath,
              ip: roguesServerIp,
              name: userName,
              runAs: roguesRunAs,
              roguesUsername,
              roguesPassword,
              customArgs,
            },
          });
        });
      }
      return;
    }

    if (!exePath.endsWith('AtlasReactor.exe') || !activeUser) return;

    const userName = activeUser.user;
    const isGameActive = activeGames[userName];

    if (isGameActive) {
      // Game is running, so ask for confirmation to kill it
      // Don't change state immediately - let the IPC handler manage state based on user choice
      withElectron((electron) => {
        electron.ipcRenderer.sendMessage('close-game', userName);
      });
    } else {
      // Game is not running, so launch it
      // Immediately set game as active when launching
      setActiveGames((prev) => ({ ...prev, [userName]: true }));

      if (ticketEnabled === 'true') {
        // Use ticket-based authentication
        getTicket(activeUser.token)
          .then((resp) => {
            withElectron((electron) => {
              electron.ipcRenderer.sendMessage('launch-game', {
                launchOptions: {
                  gameId: 'atlas-reactor',
                  exePath,
                  ip: evosStore.ip,
                  port: evosStore.gamePort,
                  ticket: resp.data,
                  name: userName,
                  runAs,
                  noLogEnabled,
                },
              });
            });
            return resp;
          })
          .catch((err) => {
            // If launch fails, reset the active state
            setActiveGames((prev) => ({ ...prev, [userName]: false }));
            setError(err);
          });
      } else {
        // Use config file authentication
        withElectron((electron) => {
          electron.ipcRenderer.sendMessage('launch-game', {
            launchOptions: {
              gameId: 'atlas-reactor',
              exePath,
              ip: evosStore.ip,
              port: evosStore.gamePort,
              config: activeUser.configFile,
              name: userName,
              runAs,
              noLogEnabled,
            },
          });
        });
      }
    }
  }, [
    activeGame,
    roguesExePath,
    roguesServerIp,
    roguesUsername,
    roguesPassword,
    roguesLaunchArgs,
    roguesRunAs,
    exePath,
    activeUser,
    ticketEnabled,
    noLogEnabled,
    setError,
    evosStore,
    activeGames,
    runAs,
  ]);

  // Handler for canceling download
  const handleCancelDownloadBranch = useCallback(() => {
    withElectron((electron) => {
      electron.ipcRenderer.cancelDownloadBranch();
    });
  }, []);

  // Computed values
  const isValidExe =
    activeGame === 'atlas-rogues'
      ? isValidRoguesExePath(roguesExePath)
      : isValidExePath(exePath);

  const tooltipTitle = (() => {
    if (activeGame === 'atlas-rogues') {
      if (isValidRoguesExePath(roguesExePath)) {
        const gameKey = `atlas-rogues:${activeUser?.user || 'player'}`;
        return activeGames[gameKey]
          ? t('rogues.kill', 'Kill Atlas Rogues')
          : t('rogues.play', 'Play Atlas Rogues');
      }
      return t(
        'rogues.errorExe',
        'Select your Atlas Rogues executable in Settings first',
      );
    }

    if (exePath.endsWith('AtlasReactor.exe')) {
      if (activeGames[activeUser?.user as string]) {
        return `${t('game.kill')} ${activeUser?.handle}`;
      }
      return `${t('game.play')} ${activeUser?.handle}`;
    }
    return t('errors.errorExe');
  })();

  return {
    // State
    isDev,
    branchesData,
    error,
    setError,
    isPatching,
    account,
    playerInfoMap,
    supportUs,
    setSupportUs,
    activeGames,
    location,
    pages,
    drawerWidth,
    tooltipTitle,
    // Store values
    activeGame,
    exePath,
    roguesExePath,
    ticketEnabled,
    activeUser,
    authenticatedUsers,
    isDownloading,
    noLogEnabled,
    needPatching: activeNeedPatching,
    branch: activeBranch,
    locked: activeLocked,
    oldBranch: activeOldBranch,
    // Handlers
    handleSelectGame,
    handleChangeBranch,
    handleDirectBranchChange,
    handleLogOut,
    doNavigate,
    handleAddUser,
    isAuthenticated,
    handleSwitchUser,
    handleSwitchUserByName,
    handleLaunchGameClick,
    handleCancelDownloadBranch,
    // Computed
    isValidExe,
  };
}
