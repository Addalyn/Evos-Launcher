![Build Status](https://github.com/Addalyn/Evos-Launcher/actions/workflows/publish.yml/badge.svg 'Build Status') ![Test Status](https://github.com/Addalyn/Evos-Launcher/actions/workflows/test.yml/badge.svg 'Test') ![CodeQL Status](https://github.com/Addalyn/Evos-Launcher/actions/workflows/codeql-analysis.yml/badge.svg 'CodeQL')

[![Support Us](<https://img.shields.io/badge/Support%20Us-PayPal%20(BabyAddalyn)-green.svg>)](https://paypal.me/BabyAddalyn) [![Support Us](<https://img.shields.io/badge/Support%20Us-boosty%20(Zheneq)-green.svg>)](https://boosty.to/zheneq)

[Join the Discord](https://evos.live/discord) • [Latest Releases](https://github.com/Addalyn/Evos-Launcher/releases/latest) • [Lobby Server (EvoS)](https://github.com/Zheneq/EvoS) • [Game Server (HC)](https://github.com/Zheneq/hc) • [Report an Issue](https://github.com/Addalyn/Evos-Launcher/issues)

# Evos Launcher

**Evos Launcher** is an Electron-based desktop launcher and community companion client for the revived **Atlas Reactor** and **Atlas Rogues** ecosystem. It lets you manage accounts, switch between both games from a single interface, launch and patch clients, view real-time lobby activity, browse stats and tournaments, and manage logs and certificates across Windows and Linux (via Wine).

---

## Table of Contents

- [Features](#features)
  - [Multi-Game Workspace & Shared Features](#multi-game-workspace--shared-features)
  - [Atlas Reactor](#atlas-reactor)
  - [Atlas Rogues](#atlas-rogues)
- [Getting Started](#getting-started)
  - [1. Download & Install](#1-download--install)
  - [2. Login or Register](#2-login-or-register)
  - [3. Setting Up Atlas Reactor](#3-setting-up-atlas-reactor)
  - [4. Setting Up Atlas Rogues](#4-setting-up-atlas-rogues)
  - [Linux / Wine Notes](#linux--wine-notes)
- [How It Works](#how-it-works)
- [Development & Building](#development--building)
- [Good to Know](#good-to-know)
- [License & Credits](#license--credits)

---

## Features

### Multi-Game Workspace & Shared Features
- **Game Switcher Rail**: Switch seamlessly between **Atlas Reactor** and **Atlas Rogues** from the far-left vertical game rail. Each game has its own sidebar menu, top-bar branding, Play/Kill button, and game-specific Settings tab.
- **Shared Multi-Account Login**: Log in once and add/switch between multiple accounts from the top-right account menu. Both games share your saved login session, while Atlas Rogues uses a lightweight username badge instead of Atlas Reactor player cards.
- **Community Chat**: Real-time launcher chat page and floating unread-count widget (Full Edition, optional hide setting).
- **Customization & Localization**: Light/Dark themes with custom accent/surface colors, system tray minimize/close options, and 10 languages (`EN`, `NL`, `FR`, `RU`, `DE`, `ES`, `IT`, `PT-BR`, `ZH`, `TR`).
- **Two Editions**: **Full Edition** (all social, stats, quests, chat, and tournament features) and **Lite Edition** (`Evos-Launcher-Lite`, streamlined for low overhead).
- **Auto-Updates**: Built-in `electron-updater` checks and installs new launcher releases automatically.

### Atlas Reactor
- **Real-Time Lobby Status**: Live view of online players, groups, active matches, servers, matchmaking queues (including asymmetric queues), Trust War progress, and Matchmaking Interest bar.
- **Automated Launching & Patching**:
  - Ticket-based authentication (`-t authTicket.xml`) with optional traditional config file (`-c`) mode.
  - Steam auto-detection to locate `AtlasReactor.exe` automatically.
  - Branch selector (`Stable`, `Beta`, etc.) with checksum verification and automatic client patching.
  - Windows All-Chat registry toggle and configurable branch launch arguments.
- **Downloader & Repair**: Built-in game downloader/verifier (requires linked Discord account with server access).
- **Stats, History & Progression**: Global stats, personal stats, previous games, followed players, quests & achievements, and in-launcher Wiki.
- **Tournaments**: Interactive live bracket viewer (Google-style rounds view & full SVG tree view), Hall of Fame champions showcase, tournament match history, and developer Tournament Admin panel.
- **Logs & Replays**: Built-in game log viewer (with level highlighting) and replay browser/downloader.
- **Discord Integration**: Discord OAuth account linking and live Discord Rich Presence showing your character, map, and score.

### Atlas Rogues
- **Dedicated Workspace**: Separate **Overview** page, **Logs & Saves** viewer, **Atlas Rogues** settings tab, and top-bar **Play / Kill Atlas Rogues** button (requires launcher login).
- **Independent Launch Configuration**:
  - Separate executable path (`AtlasRogues.exe` or custom binary on Linux).
  - Configurable server host & port (defaults to `rouges.evos.live:6051`), Platform Username & Password, and additional custom launch arguments.
  - Launches with `-s <host> -o DirectoryServerPort=<port> -o PlatformUserName=<user> -o PlatformPassword=<pass>` plus any extra arguments.
- **Automatic Local Config Creation**: Before launching Atlas Rogues, if `Config/AtlasRoguesConfig.local.json` (one folder up from `Win64`) does not exist yet, the launcher automatically creates it with `AllowRequestTickets` and `AllowFakeTickets` enabled.
- **1-Click Server TLS Certificate Setup**:
  - Automatically checks whether `atlasrogues.cer` is trusted in Windows' `CurrentUser\Root` (or `LocalMachine\Root`) store.
  - One-click **Install Certificate** button downloads `atlasrogues.cer` and imports it into `Cert:\CurrentUser\Root` (triggers Windows' standard user confirmation prompt — no administrator privileges required), plus a **Remove Certificate** option in Settings.
- **Dedicated Logs & Saves Viewer**: Auto-detects the `Logs` folder from your Atlas Rogues install or lets you pick any custom logs/saves directory to browse and inspect files.

---

## Getting Started

### 1. Download & Install
1. Download the latest installer for your platform from [GitHub Releases](https://github.com/Addalyn/Evos-Launcher/releases/latest) (Windows NSIS installer, Linux AppImage).
2. Run the installer and open **Evos Launcher**.

### 2. Login or Register
1. Select your server/proxy on the login screen if needed.
2. **Register** using your username, password, and the registration code received via Discord DM, or **Login** with an existing EvoS account.
3. To add more accounts later, click your account selector in the top-right corner and choose **Add Account**.

### 3. Setting Up Atlas Reactor
1. Make sure **Atlas Reactor** (top icon) is selected in the far-left game rail.
2. Open **Settings → Game**:
   - Click **Search** to auto-detect a Steam installation, or click **Select Atlas Reactor.exe** manually.
   - Keep **Ticket System** enabled (recommended) unless you specifically use a custom JSON config file.
3. Open **Settings → Branch** (or use the sidebar branch dropdown) and choose **Stable** (recommended) so the launcher patches your client automatically.
4. Click **Play Atlas Reactor** in the top bar.

### 4. Setting Up Atlas Rogues
1. Click the **Atlas Rogues** (`AR`) icon in the far-left game rail.
2. **Install the TLS Certificate (one-time setup)**:
   - On Windows, click **Install Certificate** on the Atlas Rogues Overview banner (or in **Settings → Atlas Rogues → Server TLS Certificate**) and click **Yes** on the Windows security confirmation dialog.
   - *Manual alternative (PowerShell)*: download `atlasrogues.cer` from `http://rouges.evos.live/linux-x64/certs/atlasrogues.cer` and run:
     ```powershell
     Import-Certificate -FilePath ".\atlasrogues.cer" -CertStoreLocation Cert:\CurrentUser\Root
     ```
   - *Manual alternative (Windows GUI)*: double-click `atlasrogues.cer` → **Install Certificate** → **Current User** → **Place all certificates in the following store** → **Trusted Root Certification Authorities** → **Finish** → **Yes**.
3. Open **Settings → Atlas Rogues**:
   - Click **Select Atlas Rogues Executable** and pick `AtlasRogues.exe` (e.g. `...\Games\AtlasRogues\Live\Win64\AtlasRogues.exe`).
   - Confirm the server (`rouges.evos.live:6051` by default), enter your **Username** and **Password**, and optionally add extra launch arguments or a custom Logs/Saves folder.
4. Click **Play Atlas Rogues** from the top bar or Overview page. The launcher automatically ensures `..\Config\AtlasRoguesConfig.local.json` exists before starting the game.

### Linux / Wine Notes
- Both games support a **Run As** setting (defaulting to `wine`) in their respective Game Settings tabs on Linux.
- For Atlas Rogues on Linux, automatic Windows certificate installation is skipped; click **Download .cer** in the Overview banner or Settings to trust `atlasrogues.cer` in your system/Wine certificate store manually.

---

## How It Works

Evos Launcher is built on **Electron**, **React 19**, **TypeScript**, **Material UI (MUI v7)**, and **Zustand**:

- **Main Process (`src/main/`)**:
  - **Process Management (`services/gameService.ts`)**: Spawns and tracks running game processes independently by key (`<username>` for Atlas Reactor and `atlas-rogues:<username>` for Atlas Rogues), handles Atlas Reactor ticket/registry setup, and creates `AtlasRoguesConfig.local.json` before launching Atlas Rogues. Passwords are masked before logging.
  - **Certificate Management (`services/certService.ts`)**: Downloads and validates `atlasrogues.cer` with Node's `crypto.X509Certificate`, checks installation status by SHA-1 thumbprint, and imports/removes it in `Cert:\CurrentUser\Root` via PowerShell on Windows.
  - **Downloads & Patching (`services/downloadService.ts`, `handlers/ipcHandlers.ts`)**: Manages threaded game downloads, Steam VDF/registry lookups, branch SHA-1 checksum checks, log/replay file reads, and Discord OAuth/RPC.
  - **Secure Context Bridge (`preload.ts`)**: Exposes typed IPC methods under `window.electron` with context isolation enabled.
- **Renderer Process (`src/renderer/`)**:
  - **Global State (`lib/EvosStore.ts`)**: Persists accounts, `activeGame`, themes, and separate settings for Atlas Reactor and Atlas Rogues via the Electron config store (`config.json` in `userData`, with `localStorage` fallback in browser mode).
  - **Multi-Game Navigation (`components/generic/navbar/`)**: `GameRail` switches `activeGame`, which swaps `navigationConfig`, `NavigationDrawer`, `Navbar` branding, `GameLaunchButton`, `UserAccountSelector` vs `SimpleUserBadge`, and game-specific tabs in `SettingsPage`.
  - **Real-Time Connections**: Connects to EvoS lobby WebSocket (`wss://launcher.evos.live/websocket`), community chat WebSocket, EvoS REST APIs, and Strapi for stats, banners, and tournaments.

---

## Development & Building

### Prerequisites
- Node.js (`>=14.x`, recommended Node 20/22 LTS) and npm (`>=7.x`)

### Setup & Local Development
```bash
# Install dependencies
npm install

# Start renderer dev server (webpack-dev-server)
npm start

# Run Electron main process with hot reload (in a second terminal)
npm run start:main

# Optional: run preload watcher or Lite Edition in dev mode
npm run start:preload
npm run start:lite
```

### Production Build & Packaging
```bash
# Build main & renderer production bundles
npm run build
npm run build:lite

# Package desktop installers with electron-builder
npm run package
npm run package:lite
```

### Quality Checks
```bash
# Run ESLint across TypeScript/JavaScript files
npm run lint

# Type-check with TypeScript
npx tsc --noEmit

# Run Jest tests
npm test
```

---

## Good to Know

- **Closing the Launcher**: If Atlas Reactor or Atlas Rogues is still running when you close the launcher, you will be prompted before terminating active game processes (unless **Close to tray** is enabled in Settings).
- **Auto-Updates**: New releases are downloaded and applied automatically via GitHub Releases.
- **Feedback & Bug Reports**: Please open an issue at [Evos Launcher Issues](https://github.com/Addalyn/Evos-Launcher/issues) or reach out on [Discord](https://evos.live/discord).

---

## License & Credits

Licensed under the **MIT License**.

Created by [BabyAddalyn](https://github.com/Addalyn) with contributions from [Zheneq](https://github.com/zheneq) and the Atlas Reactor / Atlas Rogues community.
