/**
 * @fileoverview Certificate management service for Atlas Rogues
 * Downloads, inspects, checks, installs, and removes the Atlas Rogues TLS certificate
 * in the Windows CurrentUser Trusted Root store (Cert:\CurrentUser\Root).
 *
 * @author Evos Launcher Team
 */

import crypto from 'crypto';
import { execFile } from 'child_process';
import fs from 'fs';
import http from 'http';
import https from 'https';
import path from 'path';
import { app } from 'electron';
import log from 'electron-log';

export const ROGUES_CERT_URL =
  'http://rouges.evos.live/linux-x64/certs/atlasrogues.cer';

const FALLBACK_ROGUES_CERT_THUMBPRINT =
  'E4C247B814943B21A04E0C8847877E58CD6EEE44';

export interface RoguesCertStatus {
  supported: boolean;
  installed: boolean;
  thumbprint?: string;
  subject?: string;
  validTo?: string;
  certUrl: string;
  error?: string;
}

interface ParsedCertInfo {
  certPath: string;
  thumbprint: string;
  subject: string;
  validTo: string;
}

function getLocalCertPath(): string {
  const certsDir = path.join(app.getPath('userData'), 'certs');
  if (!fs.existsSync(certsDir)) {
    fs.mkdirSync(certsDir, { recursive: true });
  }
  return path.join(certsDir, 'atlasrogues.cer');
}

function downloadBuffer(url: string, redirectsLeft = 3): Promise<Buffer> {
  return new Promise((resolve, reject) => {
    const client = url.startsWith('https://') ? https : http;
    const req = client.get(url, { timeout: 10000 }, (res) => {
      if (
        res.statusCode &&
        res.statusCode >= 300 &&
        res.statusCode < 400 &&
        res.headers.location &&
        redirectsLeft > 0
      ) {
        res.resume();
        downloadBuffer(res.headers.location, redirectsLeft - 1)
          .then(resolve)
          .catch(reject);
        return;
      }

      if (res.statusCode !== 200) {
        res.resume();
        reject(
          new Error(
            `Failed to download certificate (HTTP ${res.statusCode ?? 'unknown'})`,
          ),
        );
        return;
      }

      const chunks: Buffer[] = [];
      res.on('data', (chunk: Buffer) => chunks.push(chunk));
      res.on('end', () => resolve(Buffer.concat(chunks)));
      res.on('error', reject);
    });

    req.on('timeout', () => {
      req.destroy(new Error('Certificate download timed out'));
    });
    req.on('error', reject);
  });
}

function parseCertificateBuffer(
  buffer: Buffer,
  certPath: string,
): ParsedCertInfo {
  const cert = new crypto.X509Certificate(buffer);
  const thumbprint = cert.fingerprint.replace(/:/g, '').toUpperCase();
  if (!/^[A-F0-9]{40}$/.test(thumbprint)) {
    throw new Error('Invalid certificate thumbprint');
  }
  return {
    certPath,
    thumbprint,
    subject: cert.subject,
    validTo: cert.validTo,
  };
}

async function fetchAndCacheCert(): Promise<ParsedCertInfo> {
  const certPath = getLocalCertPath();
  const buffer = await downloadBuffer(ROGUES_CERT_URL);
  const parsed = parseCertificateBuffer(buffer, certPath);
  fs.writeFileSync(certPath, buffer);
  return parsed;
}

function readCachedCert(): ParsedCertInfo | null {
  try {
    const certPath = getLocalCertPath();
    if (!fs.existsSync(certPath)) return null;
    const buffer = fs.readFileSync(certPath);
    return parseCertificateBuffer(buffer, certPath);
  } catch (err) {
    log.warn('Failed to parse cached Atlas Rogues certificate:', err);
    return null;
  }
}

function runPowerShell(
  args: string[],
  extraEnv?: Record<string, string>,
): Promise<{ stdout: string; stderr: string }> {
  return new Promise((resolve, reject) => {
    execFile(
      'powershell.exe',
      args,
      {
        windowsHide: true,
        timeout: 60000,
        env: extraEnv ? { ...process.env, ...extraEnv } : process.env,
      },
      (error, stdout, stderr) => {
        if (error) {
          reject(new Error(stderr?.trim() || error.message));
          return;
        }
        resolve({ stdout: stdout || '', stderr: stderr || '' });
      },
    );
  });
}

async function isCertInstalledWindows(thumbprint: string): Promise<boolean> {
  if (!/^[A-F0-9]{40}$/.test(thumbprint)) {
    return false;
  }

  const command = `(Test-Path 'Cert:\\CurrentUser\\Root\\${thumbprint}') -or (Test-Path 'Cert:\\LocalMachine\\Root\\${thumbprint}')`;
  const { stdout } = await runPowerShell([
    '-NoProfile',
    '-NonInteractive',
    '-Command',
    command,
  ]);
  return stdout.trim().toLowerCase() === 'true';
}

/**
 * Checks whether the Atlas Rogues TLS certificate is installed in the Windows Root store.
 */
export async function checkRoguesCertificate(): Promise<RoguesCertStatus> {
  if (process.platform !== 'win32') {
    return {
      supported: false,
      installed: false,
      certUrl: ROGUES_CERT_URL,
    };
  }

  let certInfo: ParsedCertInfo | null = readCachedCert();
  if (!certInfo) {
    try {
      certInfo = await fetchAndCacheCert();
    } catch (err) {
      log.warn(
        'Could not fetch Atlas Rogues certificate for status check, using fallback thumbprint:',
        err,
      );
    }
  }

  const thumbprint = certInfo?.thumbprint || FALLBACK_ROGUES_CERT_THUMBPRINT;

  try {
    const installed = await isCertInstalledWindows(thumbprint);
    return {
      supported: true,
      installed,
      thumbprint,
      subject: certInfo?.subject,
      validTo: certInfo?.validTo,
      certUrl: ROGUES_CERT_URL,
    };
  } catch (err) {
    log.error('Failed checking Atlas Rogues certificate status:', err);
    return {
      supported: true,
      installed: false,
      thumbprint,
      subject: certInfo?.subject,
      validTo: certInfo?.validTo,
      certUrl: ROGUES_CERT_URL,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}

/**
 * Downloads atlasrogues.cer and imports it into Cert:\CurrentUser\Root via PowerShell.
 * Windows displays its native confirmation dialog before trusting the certificate.
 */
export async function installRoguesCertificate(): Promise<RoguesCertStatus> {
  if (process.platform !== 'win32') {
    return {
      supported: false,
      installed: false,
      certUrl: ROGUES_CERT_URL,
      error: 'Automatic certificate installation is only supported on Windows.',
    };
  }

  let certInfo: ParsedCertInfo | null = null;
  try {
    certInfo = await fetchAndCacheCert();
  } catch (downloadErr) {
    log.warn(
      'Failed to download fresh atlasrogues.cer, checking local cache:',
      downloadErr,
    );
    certInfo = readCachedCert();
    if (!certInfo) {
      return {
        supported: true,
        installed: false,
        certUrl: ROGUES_CERT_URL,
        error:
          downloadErr instanceof Error
            ? downloadErr.message
            : 'Failed to download atlasrogues.cer',
      };
    }
  }

  try {
    await runPowerShell(
      [
        '-NoProfile',
        '-Command',
        "Import-Certificate -FilePath $env:EVOS_CERT_PATH -CertStoreLocation 'Cert:\\CurrentUser\\Root' | Out-Null",
      ],
      { EVOS_CERT_PATH: certInfo.certPath },
    );

    const installed = await isCertInstalledWindows(certInfo.thumbprint);
    return {
      supported: true,
      installed,
      thumbprint: certInfo.thumbprint,
      subject: certInfo.subject,
      validTo: certInfo.validTo,
      certUrl: ROGUES_CERT_URL,
      error: installed
        ? undefined
        : 'Certificate installation was cancelled or did not complete.',
    };
  } catch (err) {
    log.error('Failed to install Atlas Rogues certificate:', err);
    const installed = await isCertInstalledWindows(certInfo.thumbprint).catch(
      () => false,
    );
    let errorMessage: string | undefined;
    if (!installed) {
      errorMessage = err instanceof Error ? err.message : String(err);
    }
    return {
      supported: true,
      installed,
      thumbprint: certInfo.thumbprint,
      subject: certInfo.subject,
      validTo: certInfo.validTo,
      certUrl: ROGUES_CERT_URL,
      error: errorMessage,
    };
  }
}

/**
 * Removes the Atlas Rogues TLS certificate from Cert:\CurrentUser\Root.
 */
export async function uninstallRoguesCertificate(): Promise<RoguesCertStatus> {
  if (process.platform !== 'win32') {
    return {
      supported: false,
      installed: false,
      certUrl: ROGUES_CERT_URL,
      error: 'Certificate removal is only supported on Windows.',
    };
  }

  const certInfo = readCachedCert();
  const thumbprint = certInfo?.thumbprint || FALLBACK_ROGUES_CERT_THUMBPRINT;

  try {
    const command = `if (Test-Path 'Cert:\\CurrentUser\\Root\\${thumbprint}') { Remove-Item -Path 'Cert:\\CurrentUser\\Root\\${thumbprint}' -ErrorAction Stop }`;
    await runPowerShell(['-NoProfile', '-Command', command]);

    const installed = await isCertInstalledWindows(thumbprint);
    return {
      supported: true,
      installed,
      thumbprint,
      subject: certInfo?.subject,
      validTo: certInfo?.validTo,
      certUrl: ROGUES_CERT_URL,
    };
  } catch (err) {
    log.error('Failed to uninstall Atlas Rogues certificate:', err);
    const installed = await isCertInstalledWindows(thumbprint).catch(
      () => false,
    );
    return {
      supported: true,
      installed,
      thumbprint,
      subject: certInfo?.subject,
      validTo: certInfo?.validTo,
      certUrl: ROGUES_CERT_URL,
      error: err instanceof Error ? err.message : String(err),
    };
  }
}
