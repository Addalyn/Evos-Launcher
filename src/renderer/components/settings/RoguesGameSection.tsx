/**
 * @fileoverview Settings section for Atlas Rogues game configuration
 * Configures executable path, Linux runAs command, custom server IP,
 * custom launch arguments, and optional logs/saves directory.
 *
 * @author Evos Launcher Team
 */

import React, { useCallback, useEffect, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  Chip,
  CircularProgress,
  Grid,
  IconButton,
  InputAdornment,
  Stack,
  TextField,
  Typography,
} from '@mui/material';
import DnsIcon from '@mui/icons-material/Dns';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import GppMaybeIcon from '@mui/icons-material/GppMaybe';
import LockIcon from '@mui/icons-material/Lock';
import PersonIcon from '@mui/icons-material/Person';
import TerminalIcon from '@mui/icons-material/Terminal';
import VerifiedUserIcon from '@mui/icons-material/VerifiedUser';
import VisibilityIcon from '@mui/icons-material/Visibility';
import VisibilityOffIcon from '@mui/icons-material/VisibilityOff';
import { useTranslation } from 'react-i18next';
import SectionCard from './SectionCard';
import truncateDynamicPath from 'renderer/utils/pathUtils';
import { getPlatform, withElectron } from 'renderer/utils/electronUtils';
import { isValidRoguesExePath } from '../generic/navbar/useNavbar';

interface CertStatus {
  supported: boolean;
  installed: boolean;
  thumbprint?: string;
  subject?: string;
  validTo?: string;
  certUrl: string;
  error?: string;
}

interface RoguesGameSectionProps {
  exePath: string;
  serverIp: string;
  username: string;
  password: string;
  launchArgs: string;
  runAs: string;
  logsPath: string;
  onSelectExe: () => void;
  onClearExe: () => void;
  onServerIpChange: (value: string) => void;
  onUsernameChange: (value: string) => void;
  onPasswordChange: (value: string) => void;
  onLaunchArgsChange: (value: string) => void;
  onRunAsChange: (value: string) => void;
  onSelectLogsFolder: () => void;
  onClearLogsFolder: () => void;
}

export default function RoguesGameSection({
  exePath,
  serverIp,
  username,
  password,
  launchArgs,
  runAs,
  logsPath,
  onSelectExe,
  onClearExe,
  onServerIpChange,
  onUsernameChange,
  onPasswordChange,
  onLaunchArgsChange,
  onRunAsChange,
  onSelectLogsFolder,
  onClearLogsFolder,
}: RoguesGameSectionProps): React.ReactElement {
  const { t } = useTranslation();
  const [showPassword, setShowPassword] = useState(false);
  const [certStatus, setCertStatus] = useState<CertStatus | null>(null);
  const [certBusy, setCertBusy] = useState(false);
  const isExeValid = isValidRoguesExePath(exePath);

  const checkCert = useCallback(async () => {
    setCertBusy(true);
    try {
      const result = await withElectron(
        (electron) => electron.ipcRenderer.checkRoguesCert(),
        null,
      );
      if (result) {
        setCertStatus(result as CertStatus);
      }
    } finally {
      setCertBusy(false);
    }
  }, []);

  useEffect(() => {
    checkCert();
  }, [checkCert]);

  const handleInstallCert = async () => {
    setCertBusy(true);
    try {
      const result = await withElectron(
        (electron) => electron.ipcRenderer.installRoguesCert(),
        null,
      );
      if (result) {
        setCertStatus(result as CertStatus);
      }
    } finally {
      setCertBusy(false);
    }
  };

  const handleUninstallCert = async () => {
    setCertBusy(true);
    try {
      const result = await withElectron(
        (electron) => electron.ipcRenderer.uninstallRoguesCert(),
        null,
      );
      if (result) {
        setCertStatus(result as CertStatus);
      }
    } finally {
      setCertBusy(false);
    }
  };

  return (
    <>
      <SectionCard
        title={t('settings.rogues.certTitle', 'Server TLS Certificate')}
      >
        <Stack
          direction={{ xs: 'column', sm: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', sm: 'center' }}
          spacing={2}
          sx={{ mb: 2 }}
        >
          <Box>
            <Stack direction="row" spacing={1} alignItems="center" mb={0.5}>
              {(() => {
                if (!certStatus) {
                  return (
                    <Chip
                      label={t('rogues.cert.checking', 'Checking...')}
                      size="small"
                    />
                  );
                }
                if (!certStatus.supported) {
                  return (
                    <Chip
                      label={t('rogues.cert.manualOnly', 'Manual Setup')}
                      color="info"
                      size="small"
                    />
                  );
                }
                if (certStatus.installed) {
                  return (
                    <Chip
                      icon={<VerifiedUserIcon fontSize="small" />}
                      label={t(
                        'rogues.cert.installedBadge',
                        'Certificate Trusted',
                      )}
                      color="success"
                      size="small"
                    />
                  );
                }
                return (
                  <Chip
                    icon={<GppMaybeIcon fontSize="small" />}
                    label={t(
                      'rogues.cert.missingBadge',
                      'Certificate Required',
                    )}
                    color="warning"
                    size="small"
                  />
                );
              })()}
            </Stack>
            <Typography variant="body2" color="text.secondary">
              {t(
                'settings.rogues.certDescription',
                'Installs atlasrogues.cer into your Current User Trusted Root Certification Authorities store.',
              )}
            </Typography>
          </Box>

          <Stack direction="row" spacing={1}>
            {certStatus?.supported && !certStatus.installed && (
              <Button
                variant="contained"
                color="warning"
                disabled={certBusy}
                startIcon={
                  certBusy ? (
                    <CircularProgress size={16} color="inherit" />
                  ) : null
                }
                onClick={handleInstallCert}
              >
                {certBusy
                  ? t('rogues.cert.installing', 'Installing...')
                  : t('rogues.cert.installButton', 'Install Certificate')}
              </Button>
            )}
            {certStatus?.supported && certStatus.installed && (
              <Button
                variant="outlined"
                color="error"
                disabled={certBusy}
                onClick={handleUninstallCert}
              >
                {t('rogues.cert.uninstallButton', 'Remove Certificate')}
              </Button>
            )}
            {certStatus && !certStatus.supported && (
              <Button
                variant="contained"
                onClick={() =>
                  withElectron((electron) =>
                    electron.ipcRenderer.sendMessage(
                      'openUrl',
                      certStatus.certUrl,
                    ),
                  )
                }
              >
                {t('rogues.cert.downloadManual', 'Download .cer')}
              </Button>
            )}
            <Button variant="outlined" disabled={certBusy} onClick={checkCert}>
              {t('rogues.refresh', 'Refresh')}
            </Button>
          </Stack>
        </Stack>

        {certStatus?.error && (
          <Alert severity="error" sx={{ mt: 1 }}>
            {certStatus.error}
          </Alert>
        )}
      </SectionCard>

      <SectionCard
        title={t('settings.rogues.gamePathTitle', 'Atlas Rogues Executable')}
      >
        {!isExeValid && (
          <Alert severity="info" sx={{ mb: 2 }}>
            {t(
              'settings.rogues.selectExeHint',
              'Select the Atlas Rogues executable (.exe) to enable launching from the launcher.',
            )}
          </Alert>
        )}

        {getPlatform() === 'linux' && (
          <TextField
            label={t('settings.runAs', 'Run As')}
            placeholder={t(
              'settings.runAsPlaceholder',
              'Command to launch game (e.g. wine)',
            )}
            fullWidth
            sx={{ mb: 2 }}
            value={runAs}
            onChange={(e) => onRunAsChange(e.target.value)}
          />
        )}

        <TextField
          label={t('settings.rogues.exePathLabel', 'Atlas Rogues Path')}
          fullWidth
          sx={{ mb: 2 }}
          disabled
          value={exePath ? truncateDynamicPath(exePath, 55) : ''}
          placeholder={t(
            'settings.rogues.exePathPlaceholder',
            'No executable selected',
          )}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <Box
                  sx={{
                    width: 34,
                    height: 34,
                    borderRadius: '8px',
                    background:
                      'linear-gradient(135deg, #bf360c 0%, #ff8f00 100%)',
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                  }}
                >
                  <Typography
                    sx={{
                      fontWeight: 900,
                      fontSize: '0.8rem',
                      color: '#ffffff',
                    }}
                  >
                    AR
                  </Typography>
                </Box>
              </InputAdornment>
            ),
          }}
        />

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: exePath ? 8 : 12 }}>
            <Button variant="contained" fullWidth onClick={onSelectExe}>
              {t(
                'settings.rogues.selectExeButton',
                'Select Atlas Rogues Executable',
              )}
            </Button>
          </Grid>
          {exePath && (
            <Grid size={{ xs: 12, sm: 4 }}>
              <Button
                variant="outlined"
                color="error"
                fullWidth
                onClick={onClearExe}
              >
                {t('settings.rogues.clearButton', 'Clear')}
              </Button>
            </Grid>
          )}
        </Grid>
      </SectionCard>

      <SectionCard
        title={t(
          'settings.rogues.launchConfigTitle',
          'Server & Launch Arguments',
        )}
      >
        <TextField
          label={t('settings.rogues.serverIpLabel', 'Server (Host:Port)')}
          placeholder={t(
            'settings.rogues.serverIpPlaceholder',
            'rouges.evos.live:6051',
          )}
          fullWidth
          sx={{ mb: 2.5 }}
          value={serverIp}
          onChange={(e) => onServerIpChange(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <DnsIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />

        <Grid container spacing={2} sx={{ mb: 2.5 }}>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label={t('settings.rogues.usernameLabel', 'Username')}
              placeholder={t('settings.rogues.usernamePlaceholder', 'Username')}
              fullWidth
              value={username}
              onChange={(e) => onUsernameChange(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <PersonIcon fontSize="small" />
                  </InputAdornment>
                ),
              }}
            />
          </Grid>
          <Grid size={{ xs: 12, sm: 6 }}>
            <TextField
              label={t('settings.rogues.passwordLabel', 'Password')}
              placeholder={t('settings.rogues.passwordPlaceholder', 'Password')}
              type={showPassword ? 'text' : 'password'}
              fullWidth
              value={password}
              onChange={(e) => onPasswordChange(e.target.value)}
              InputProps={{
                startAdornment: (
                  <InputAdornment position="start">
                    <LockIcon fontSize="small" />
                  </InputAdornment>
                ),
                endAdornment: (
                  <InputAdornment position="end">
                    <IconButton
                      aria-label={t(
                        'settings.rogues.togglePassword',
                        'Toggle password visibility',
                      )}
                      onClick={() => setShowPassword((prev) => !prev)}
                      edge="end"
                      size="small"
                    >
                      {showPassword ? (
                        <VisibilityOffIcon fontSize="small" />
                      ) : (
                        <VisibilityIcon fontSize="small" />
                      )}
                    </IconButton>
                  </InputAdornment>
                ),
              }}
            />
          </Grid>
        </Grid>

        <TextField
          label={t(
            'settings.rogues.launchArgsLabel',
            'Additional Launch Arguments',
          )}
          placeholder={t(
            'settings.rogues.launchArgsPlaceholder',
            'e.g. -windowed -nolog',
          )}
          fullWidth
          value={launchArgs}
          onChange={(e) => onLaunchArgsChange(e.target.value)}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <TerminalIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />
      </SectionCard>

      <SectionCard
        title={t('settings.rogues.logsFolderTitle', 'Logs & Saves Folder')}
      >
        <TextField
          label={t(
            'settings.rogues.logsFolderLabel',
            'Custom Logs / Saves Directory (Optional)',
          )}
          fullWidth
          sx={{ mb: 2 }}
          disabled
          value={logsPath ? truncateDynamicPath(logsPath, 55) : ''}
          placeholder={t(
            'settings.rogues.logsFolderPlaceholder',
            'Auto-detected from game executable folder',
          )}
          InputProps={{
            startAdornment: (
              <InputAdornment position="start">
                <FolderOpenIcon fontSize="small" />
              </InputAdornment>
            ),
          }}
        />

        <Grid container spacing={2}>
          <Grid size={{ xs: 12, sm: logsPath ? 8 : 12 }}>
            <Button variant="contained" fullWidth onClick={onSelectLogsFolder}>
              {t(
                'settings.rogues.selectLogsFolder',
                'Select Logs/Saves Folder',
              )}
            </Button>
          </Grid>
          {logsPath && (
            <Grid size={{ xs: 12, sm: 4 }}>
              <Button
                variant="outlined"
                color="secondary"
                fullWidth
                onClick={onClearLogsFolder}
              >
                {t('settings.rogues.resetAuto', 'Reset to Auto')}
              </Button>
            </Grid>
          )}
        </Grid>
      </SectionCard>
    </>
  );
}
