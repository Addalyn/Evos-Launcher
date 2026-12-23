/**
 * @fileoverview Dedicated Logs & Saves viewer for Atlas Rogues
 * Allows browsing, previewing, and opening Atlas Rogues log and save files
 * independently from Atlas Reactor's log directory.
 *
 * @author Evos Launcher Team
 */

/* eslint-disable react/no-array-index-key */
import React, { useCallback, useEffect, useMemo, useState } from 'react';
import {
  Alert,
  Box,
  Button,
  CircularProgress,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Typography,
} from '@mui/material';
import FolderOpenIcon from '@mui/icons-material/FolderOpen';
import RefreshIcon from '@mui/icons-material/Refresh';
import RestartAltIcon from '@mui/icons-material/RestartAlt';
import { DataGrid, GridColDef, GridToolbar } from '@mui/x-data-grid';
import { useTranslation } from 'react-i18next';
import EvosStore from 'renderer/lib/EvosStore';
import { getPathSeparator, withElectron } from 'renderer/utils/electronUtils';
import truncateDynamicPath from 'renderer/utils/pathUtils';

interface LogFile {
  id: string;
  name: string;
  folderName: string;
  fullPath: string;
  lastModified: Date;
  content?: string;
  size?: number;
}

interface LogFolder {
  name: string;
  fullPath: string;
  files: Omit<LogFile, 'id' | 'folderName'>[];
}

function formatLogLines(logContent: string): React.JSX.Element[] {
  return logContent.split('\n').map((line, index) => {
    let color = 'inherit';
    if (/error|exception|fatal|\[err\]/i.test(line)) {
      color = '#ef9a9a';
    } else if (/warn|\[wrn\]/i.test(line)) {
      color = '#ffcc80';
    }
    return (
      <div
        key={index}
        style={{
          paddingLeft: '8px',
          whiteSpace: 'pre-wrap',
          fontFamily: 'monospace',
          fontSize: '0.85rem',
          color,
        }}
      >
        {line}
      </div>
    );
  });
}

/**
 * Computes the default Logs folder path next to the Atlas Rogues executable.
 */
function resolveDefaultRoguesLogsFolder(exePath: string): string {
  if (!exePath) return '';
  const sep = getPathSeparator();
  const normalized = exePath.replace(/\\/g, '/');
  const parts = normalized.split('/');
  parts.pop(); // remove executable name
  if (parts[parts.length - 1]?.toLowerCase() === 'win64') {
    parts.pop(); // step up out of Win64 to Live\Logs
  }
  parts.push('Logs');
  return parts.join(sep);
}

export default function RoguesLogsPage(): React.JSX.Element {
  const { t } = useTranslation();
  const { roguesExePath, roguesLogsPath, setRoguesLogsPath } = EvosStore();

  const [logFolders, setLogFolders] = useState<LogFolder[]>([]);
  const [selectedLog, setSelectedLog] = useState<LogFile | null>(null);
  const [openDialog, setOpenDialog] = useState<boolean>(false);
  const [loadingContent, setLoadingContent] = useState<boolean>(false);

  const effectiveFolder = useMemo(() => {
    if (roguesLogsPath && roguesLogsPath.trim() !== '') {
      return roguesLogsPath.trim();
    }
    return resolveDefaultRoguesLogsFolder(roguesExePath);
  }, [roguesExePath, roguesLogsPath]);

  const fetchLogs = useCallback(async () => {
    if (!effectiveFolder) {
      setLogFolders([]);
      return;
    }

    try {
      const data = await withElectron(
        (electron) => electron.ipcRenderer.getRoguesLogData(effectiveFolder),
        null,
      );
      if (data && Array.isArray(data)) {
        const normalized = (data as LogFolder[]).map((folder) => ({
          ...folder,
          files: folder.files.map((file) => ({
            ...file,
            lastModified: new Date(file.lastModified),
          })),
        }));
        setLogFolders(normalized);
      } else {
        setLogFolders([]);
      }
    } catch {
      setLogFolders([]);
    }
  }, [effectiveFolder]);

  useEffect(() => {
    fetchLogs();
    const intervalId = setInterval(fetchLogs, 10000);
    return () => clearInterval(intervalId);
  }, [fetchLogs]);

  const handleSelectFolder = async () => {
    const selected = await withElectron(
      (electron) => electron.ipcRenderer.getSelectedFolder(),
      null,
    );
    if (selected) {
      setRoguesLogsPath(selected);
    }
  };

  const handleOpenFolder = (folderPath: string) => {
    if (!folderPath) return;
    withElectron((electron) => electron.ipcRenderer.openFolder(folderPath));
  };

  const handleOpenLog = async (file: LogFile) => {
    setSelectedLog(file);
    setOpenDialog(true);
    setLoadingContent(true);
    try {
      const content = await withElectron(
        (electron) => electron.ipcRenderer.getLogContent(file.fullPath),
        null,
      );
      setSelectedLog((prev) =>
        prev ? { ...prev, content: content ?? '' } : null,
      );
    } finally {
      setLoadingContent(false);
    }
  };

  const rows: LogFile[] = useMemo(() => {
    return logFolders.flatMap((folder) =>
      folder.files.map((file) => ({
        ...file,
        id: file.fullPath,
        folderName: folder.name,
      })),
    );
  }, [logFolders]);

  const columns: GridColDef<LogFile>[] = [
    {
      field: 'folderName',
      headerName: t('rogues.logsFolderColumn', 'Folder'),
      width: 180,
    },
    {
      field: 'name',
      headerName: t('logs.logName', 'Log Name'),
      flex: 1,
      minWidth: 240,
    },
    {
      field: 'lastModified',
      headerName: t('logs.logDate', 'Date'),
      width: 200,
      valueGetter: (_value, row) =>
        row.lastModified ? new Date(row.lastModified).toLocaleString() : '',
    },
    {
      field: 'size',
      headerName: t('logs.logSize', 'Size (KB)'),
      width: 120,
      valueGetter: (_value, row) => `${Math.ceil((row.size || 0) / 1024)}KB`,
    },
    {
      field: 'action',
      headerName: t('logs.logAction', 'Action'),
      width: 140,
      sortable: false,
      renderCell: (params) => (
        <Button
          variant="contained"
          size="small"
          onClick={() => handleOpenLog(params.row)}
          sx={{
            background: 'linear-gradient(135deg, #e65100 0%, #ff9800 100%)',
            color: '#ffffff',
            fontWeight: 600,
            textTransform: 'none',
            borderRadius: '8px',
            '&:hover': {
              background: 'linear-gradient(135deg, #ef6c00 0%, #ffa726 100%)',
            },
          }}
        >
          {t('logs.logOpen', 'Open')}
        </Button>
      ),
    },
  ];

  return (
    <Box sx={{ p: { xs: 2, md: 3 }, minHeight: '100vh' }}>
      {/* Header */}
      <Box
        sx={{
          background: 'linear-gradient(135deg, #bf360c 0%, #ff8f00 100%)',
          borderRadius: '16px 16px 0 0',
          p: { xs: 2.5, md: 3 },
          boxShadow: '0 4px 20px rgba(230, 81, 0, 0.3)',
        }}
      >
        <Stack
          direction={{ xs: 'column', md: 'row' }}
          justifyContent="space-between"
          alignItems={{ xs: 'flex-start', md: 'center' }}
          spacing={2}
        >
          <Box>
            <Typography
              variant="h5"
              sx={{ fontWeight: 700, color: '#ffffff', mb: 0.5 }}
            >
              {t('rogues.logsTitle', 'Atlas Rogues Logs & Saves')}
            </Typography>
            <Typography
              variant="body2"
              sx={{ color: 'rgba(255, 255, 255, 0.88)' }}
            >
              {effectiveFolder
                ? truncateDynamicPath(effectiveFolder, 70)
                : t(
                    'rogues.logsNoFolder',
                    'Select an Atlas Rogues executable or choose a logs/saves folder.',
                  )}
            </Typography>
          </Box>

          <Stack direction="row" spacing={1} flexWrap="wrap" useFlexGap>
            <Button
              variant="contained"
              size="small"
              startIcon={<FolderOpenIcon />}
              onClick={handleSelectFolder}
              sx={{
                bgcolor: 'rgba(0,0,0,0.28)',
                color: '#fff',
                textTransform: 'none',
                '&:hover': { bgcolor: 'rgba(0,0,0,0.45)' },
              }}
            >
              {t('rogues.chooseLogsFolder', 'Choose Folder')}
            </Button>
            {roguesLogsPath && (
              <Button
                variant="outlined"
                size="small"
                startIcon={<RestartAltIcon />}
                onClick={() => setRoguesLogsPath('')}
                sx={{
                  borderColor: 'rgba(255,255,255,0.5)',
                  color: '#fff',
                  textTransform: 'none',
                }}
              >
                {t('rogues.resetLogsFolder', 'Auto')}
              </Button>
            )}
            {effectiveFolder && (
              <Button
                variant="outlined"
                size="small"
                onClick={() => handleOpenFolder(effectiveFolder)}
                sx={{
                  borderColor: 'rgba(255,255,255,0.5)',
                  color: '#fff',
                  textTransform: 'none',
                }}
              >
                {t('logs.openLogsFolder', 'Open Folder')}
              </Button>
            )}
            <Button
              variant="outlined"
              size="small"
              startIcon={<RefreshIcon />}
              onClick={fetchLogs}
              sx={{
                borderColor: 'rgba(255,255,255,0.5)',
                color: '#fff',
                textTransform: 'none',
              }}
            >
              {t('rogues.refresh', 'Refresh')}
            </Button>
          </Stack>
        </Stack>
      </Box>

      {!effectiveFolder && (
        <Alert severity="info" sx={{ borderRadius: 0 }}>
          {t(
            'rogues.logsHint',
            'No folder selected yet. Choose your Atlas Rogues logs or saves directory above, or configure the Atlas Rogues executable in Settings.',
          )}
        </Alert>
      )}

      <Paper
        elevation={0}
        sx={{
          width: '100%',
          overflow: 'hidden',
          borderRadius: '0 0 16px 16px',
          background: 'rgba(255, 255, 255, 0.04)',
          border: '1px solid rgba(255, 255, 255, 0.1)',
        }}
      >
        <DataGrid
          rows={rows}
          columns={columns}
          initialState={{
            pagination: { paginationModel: { pageSize: 25 } },
          }}
          density="compact"
          pageSizeOptions={[10, 25, 50, 100]}
          autoHeight
          slots={{ toolbar: GridToolbar }}
          localeText={{
            noRowsLabel: t(
              'rogues.noLogFiles',
              'No log or save files found in this folder.',
            ),
            paginationRowsPerPage: t('logs.rowsPerPage', 'Rows per page'),
            paginationDisplayedRows: ({ from, to, count }) =>
              `${from}-${to} ${t('logs.of', 'of')} ${count}`,
          }}
          sx={{
            border: 'none',
            '& .MuiDataGrid-cell': {
              borderColor: 'rgba(255, 255, 255, 0.08)',
            },
            '& .MuiDataGrid-columnHeaders': {
              background: 'rgba(255, 152, 0, 0.08)',
              borderColor: 'rgba(255, 255, 255, 0.08)',
            },
          }}
        />
      </Paper>

      {selectedLog && (
        <Dialog
          open={openDialog}
          onClose={() => setOpenDialog(false)}
          fullWidth
          maxWidth="xl"
          PaperProps={{
            sx: {
              borderRadius: '16px',
              bgcolor: '#14161f',
              border: '1px solid rgba(255, 152, 0, 0.25)',
            },
          }}
        >
          <DialogTitle
            sx={{
              background: 'linear-gradient(135deg, #bf360c 0%, #ff8f00 100%)',
              color: '#ffffff',
              fontWeight: 600,
            }}
          >
            {selectedLog.name}
          </DialogTitle>
          <DialogContent
            sx={{
              overflowY: 'auto',
              maxHeight: '70vh',
              p: 2,
              bgcolor: '#0e1017',
            }}
          >
            {loadingContent ? (
              <Box sx={{ textAlign: 'center', p: 3 }}>
                <CircularProgress color="warning" />
              </Box>
            ) : (
              formatLogLines(selectedLog.content || '')
            )}
          </DialogContent>
          <DialogActions sx={{ p: 2 }}>
            <Button
              onClick={() => {
                const sep = getPathSeparator();
                const dir = selectedLog.fullPath.substring(
                  0,
                  selectedLog.fullPath.lastIndexOf(sep),
                );
                handleOpenFolder(dir);
              }}
              variant="contained"
              sx={{
                background: 'linear-gradient(135deg, #e65100 0%, #ff9800 100%)',
                textTransform: 'none',
              }}
            >
              {t('logs.openLogsFolder', 'Open Folder')}
            </Button>
            <Button
              onClick={() => setOpenDialog(false)}
              sx={{ textTransform: 'none' }}
            >
              {t('replay.close', 'Close')}
            </Button>
          </DialogActions>
        </Dialog>
      )}
    </Box>
  );
}
