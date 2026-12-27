import { useEffect, useState } from 'react';
import { Paper, Alert } from '@mui/material';
import BaseDialog from './BaseDialog';
import { withElectron } from 'renderer/utils/electronUtils';
import { useTranslation } from 'react-i18next';
import EvosStore from 'renderer/lib/EvosStore';
import { Branches, getBranches, getRoguesBranches } from 'renderer/lib/Evos';
import useNavbar from './navbar/useNavbar';

function BranchUpdater() {
  const {
    activeGame,
    setNeedPatching,
    needPatching,
    setLocked,
    locked,
    branch,
    nobranchDownload,
    setNoBranchDownload,
    roguesExePath,
    roguesBranch,
    roguesNeedPatching,
    setRoguesNeedPatching,
    roguesLocked,
    setRoguesLocked,
    roguesNoBranchDownload,
    setRoguesNoBranchDownload,
    activeUser,
  } = EvosStore();

  const isRogues = activeGame === 'atlas-rogues';
  const activeBranch = isRogues ? roguesBranch : branch;
  const activeNeedPatching = isRogues ? roguesNeedPatching : needPatching;
  const activeLocked = isRogues ? roguesLocked : locked;
  const activeNoBranchDownload = isRogues
    ? roguesNoBranchDownload
    : nobranchDownload;
  const setActiveNeedPatching = isRogues
    ? setRoguesNeedPatching
    : setNeedPatching;
  const setActiveLocked = isRogues ? setRoguesLocked : setLocked;
  const setActiveNoBranchDownload = isRogues
    ? setRoguesNoBranchDownload
    : setNoBranchDownload;
  const ipcChannel = isRogues ? 'rogues-branch-message' : 'message';
  const gameKey = isRogues
    ? `atlas-rogues:${activeUser?.user || ''}`
    : (activeUser?.user as string);

  const { activeGames } = useNavbar();
  const [message, setMessage] = useState('');
  const [branchesData, setBranchesData] = useState<Branches>();
  const [branchReady, setBranchReady] = useState(false);
  const { t } = useTranslation();

  useEffect(() => {
    let cancelled = false;
    setBranchesData(undefined);

    const getBranchesInfo = async () => {
      try {
        const response = isRogues
          ? await getRoguesBranches()
          : await getBranches();
        if (!cancelled) {
          setBranchesData(response.data);
        }
      } catch {
        if (!cancelled) {
          setBranchesData(undefined);
        }
      }
    };
    getBranchesInfo();

    return () => {
      cancelled = true;
    };
  }, [activeGame, isRogues, activeBranch]);

  useEffect(() => {
    setMessage('');

    function handleMessage(...args: unknown[]) {
      const event = args[0] as string;
      setMessage(event);
    }

    const removeListener = withElectron(
      (electron) => electron.ipcRenderer.on(ipcChannel, handleMessage),
      null,
    );

    return () => {
      removeListener?.();
    };
  }, [ipcChannel]);

  useEffect(() => {
    // eslint-disable-next-line no-undef
    let intervalId: string | number | NodeJS.Timeout | undefined;
    // eslint-disable-next-line no-undef
    let timeoutId: string | number | NodeJS.Timeout | undefined;

    const shouldCheck =
      activeBranch !== '' && (!isRogues || roguesExePath.trim() !== '');

    if (shouldCheck) {
      const getBranchesInfo = async () => {
        try {
          const response = isRogues
            ? await getRoguesBranches()
            : await getBranches();
          const { data }: { data: Branches } = response;
          if (data && !activeLocked) {
            if (isRogues && !data[activeBranch]) {
              return;
            }
            timeoutId = setTimeout(() => {
              withElectron((electron) =>
                electron.ipcRenderer.checkBranch(
                  data[activeBranch],
                  activeGame,
                ),
              );
            }, 5000);
          }
        } catch {
          // Silently ignore if builds.json is unavailable
        }
      };

      getBranchesInfo();

      // check it every 5 minutes when not in game
      if (!activeGames[gameKey]) {
        intervalId = setInterval(getBranchesInfo, 5 * 60 * 1000);
      } else {
        clearInterval(intervalId);
      }
    }
    return () => {
      clearInterval(intervalId);
      clearTimeout(timeoutId);
    };
  }, [
    activeGame,
    isRogues,
    roguesExePath,
    activeGames,
    gameKey,
    activeBranch,
    activeLocked,
    activeNeedPatching,
    t,
  ]);

  useEffect(() => {
    if (message === 'completed') {
      setMessage('');
      setBranchReady(true);
      setActiveNeedPatching(false);
      setActiveLocked(false);
    }
    if (message.includes('branchOutdated')) {
      if (
        branchesData &&
        branchesData[activeBranch] &&
        !activeLocked &&
        !activeNeedPatching &&
        !activeNoBranchDownload
      ) {
        setActiveNeedPatching(true);
        setActiveLocked(true);
        setTimeout(() => {
          withElectron((electron) =>
            electron.ipcRenderer.updateBranch(
              branchesData[activeBranch],
              activeGame,
            ),
          );
        }, 5000);
      }
    }
    if (message.includes('branchInvalid')) {
      setActiveNeedPatching(true);
    }
    if (message.includes('Downloading:')) {
      setActiveNeedPatching(true);
    }
    if (message.includes('Error')) {
      setActiveLocked(false);
      setActiveNeedPatching(false);
      setActiveNoBranchDownload(true);
    }
  }, [
    message,
    activeGame,
    setActiveNeedPatching,
    setActiveLocked,
    setActiveNoBranchDownload,
    branchesData,
    activeBranch,
    activeLocked,
    activeNeedPatching,
    activeNoBranchDownload,
  ]);

  return (
    <>
      {branchReady && (
        <BaseDialog
          title={t('settings.branchTitle')}
          content={t('settings.branchContent', { branch: activeBranch })}
          dismissText={t('replay.close')}
          onDismiss={() => setBranchReady(!branchReady)}
        />
      )}
      {message === 'branchOutdated' && (
        <Paper elevation={5} sx={{ width: '100%', height: '65px' }}>
          <Alert
            severity="error"
            sx={{ display: 'flex', alignItems: 'center', height: '65px' }}
          >
            <div style={{ display: 'flex', alignItems: 'center' }}>
              {t(`settings.${message}`, { branch: activeBranch })}
            </div>
          </Alert>
        </Paper>
      )}
      {message !== '' &&
        message !== 'updateDownloaded' &&
        message !== 'Update available.' &&
        message !== 'completed' &&
        message !== 'checkUpdate' &&
        message !== 'branchOutdated' && (
          <Paper elevation={5} sx={{ width: '100%', height: '65px' }}>
            <Alert
              severity={
                message === 'branchInvalid' || message === 'branchOutdated'
                  ? 'error'
                  : 'info'
              }
              sx={{ display: 'flex', alignItems: 'center', height: '65px' }}
            >
              <div style={{ display: 'flex', alignItems: 'center' }}>
                {message === 'branchInvalid'
                  ? t(`settings.${message}`, { branch: activeBranch })
                  : message}
              </div>
            </Alert>
          </Paper>
        )}
    </>
  );
}

export default BranchUpdater;
