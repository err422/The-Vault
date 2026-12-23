/**
 * @fileoverview Lightweight metadata catalog and Vite dynamic import loaders
 * for all built-in core apps and Vault Original mini-apps.
 * Keeps initial boot bundle minimal by code-splitting every app chunk + CSS.
 * @module os/core/appCatalog
 */

import { VAULTOS_VERSION } from './Version.js';
import { createLazyManifest } from './lazyManifest.js';

export const CORE_APP_MANIFESTS = [
  createLazyManifest(
    {
      id: 'vault-hub',
      name: 'Vault Hub',
      icon: 'vault-hub',
      category: 'Entertainment',
      version: '2.5.0',
      singleton: true,
      defaultSize: { width: 940, height: 640 },
      minSize: { width: 480, height: 380 },
      menus: [
        {
          label: 'Hub',
          items: [
            { label: 'Refresh Catalog', action: 'hub:refresh', shortcut: '⌘R' },
            { label: 'Close Hub', action: 'hub:close' }
          ]
        },
        {
          label: 'View',
          items: [
            { label: 'All Items', action: 'view:all' },
            { label: 'Interactive Apps Only', action: 'view:games' },
            { label: 'Websites Only', action: 'view:websites' }
          ]
        }
      ]
    },
    () => import('../apps/VaultHubApp.js')
  ),

  createLazyManifest(
    {
      id: 'browser',
      name: 'Vault Browser',
      icon: 'browser',
      category: 'Utility',
      version: '3.6.0',
      singleton: false,
      defaultSize: { width: 960, height: 640 },
      minSize: { width: 440, height: 320 },
      menus: [
        {
          label: 'Tab',
          items: [
            { label: 'New Tab', action: 'browser:new-tab', shortcut: 'Alt+T' },
            { label: 'New Incognito Window', action: 'browser:new-incognito', shortcut: 'Alt+Shift+N' },
            { label: 'Close Tab', action: 'browser:close-tab', shortcut: 'Alt+W' },
            { label: 'Reopen Closed Tab', action: 'browser:reopen-tab', shortcut: 'Alt+Shift+T' },
            { label: 'Next Tab', action: 'browser:next-tab', shortcut: 'Alt+Shift+Right' },
            { label: 'Previous Tab', action: 'browser:previous-tab', shortcut: 'Alt+Shift+Left' },
            { label: 'Keyboard Shortcuts', action: 'browser:shortcuts', shortcut: 'Alt+/' }
          ]
        },
        {
          label: 'Navigation',
          items: [
            { label: 'Focus Address Bar', action: 'browser:focus-address', shortcut: 'Alt+L' },
            { label: 'Back', action: 'browser:back', shortcut: 'Alt+Left' },
            { label: 'Forward', action: 'browser:forward', shortcut: 'Alt+Right' },
            { label: 'Reload', action: 'browser:reload', shortcut: 'Alt+R' },
            { label: 'Go Home', action: 'browser:home', shortcut: 'Alt+H' },
            { label: 'Toggle Fullscreen', action: 'browser:fullscreen', shortcut: 'Alt+Enter' },
            { label: 'Toggle Compatibility View', action: 'browser:toggle-mode' }
          ]
        }
      ]
    },
    () => import('../apps/browser/index.js')
  ),

  createLazyManifest(
    {
      id: 'games',
      name: 'Activity Hub',
      icon: 'games',
      category: 'Web Apps',
      version: '4.5.0',
      singleton: true,
      defaultSize: { width: 1060, height: 700 },
      minSize: { width: 600, height: 420 }
    },
    () => import('../apps/games/index.js')
  ),

  createLazyManifest(
    {
      id: 'file-explorer',
      name: 'File Explorer',
      icon: 'file-explorer',
      category: 'System',
      version: '2.0.0',
      singleton: false,
      defaultSize: { width: 780, height: 520 },
      minSize: { width: 440, height: 320 },
      menus: [
        {
          label: 'File',
          items: [
            { label: 'New Folder', action: 'file:new-folder', shortcut: '⇧⌘N' },
            { label: 'New Text File', action: 'file:new-text' },
            { label: 'Import from Computer', action: 'file:import' }
          ]
        },
        {
          label: 'View',
          items: [
            { label: 'Grid View', action: 'view:grid' },
            { label: 'List View', action: 'view:list' }
          ]
        }
      ]
    },
    () => import('../apps/FileExplorerApp.js')
  ),

  createLazyManifest(
    {
      id: 'terminal',
      name: 'Vault Terminal',
      icon: 'terminal',
      category: 'System',
      version: VAULTOS_VERSION,
      singleton: false,
      defaultSize: { width: 680, height: 420 },
      minSize: { width: 380, height: 240 },
      menus: [
        {
          label: 'Terminal',
          items: [
            { label: 'Clear Screen', action: 'term:clear', shortcut: '⌃L' },
            { label: 'Reset Shell', action: 'term:reset' }
          ]
        }
      ]
    },
    () => import('../apps/TerminalApp.js')
  ),

  createLazyManifest(
    {
      id: 'settings',
      name: 'Settings',
      icon: 'settings',
      category: 'System',
      version: VAULTOS_VERSION,
      singleton: true,
      defaultSize: { width: 840, height: 600 },
      minSize: { width: 520, height: 400 },
      menus: [
        {
          label: 'Settings',
          items: [
            { label: 'Reset Settings to Defaults', action: 'settings:reset' },
            { label: 'Export Settings JSON', action: 'settings:export' },
            { label: 'Close', action: 'settings:close' }
          ]
        }
      ]
    },
    () => import('../apps/settings/index.js')
  ),

  createLazyManifest(
    {
      id: 'notes',
      name: 'Vault Notes',
      icon: 'notes',
      category: 'Productivity',
      version: '3.0.0',
      singleton: false,
      defaultSize: { width: 880, height: 580 },
      minSize: { width: 480, height: 340 },
      menus: [
        {
          label: 'Note',
          items: [
            { label: 'New Note', action: 'note:new', shortcut: '⌘N' },
            { label: 'Save Note', action: 'note:save', shortcut: '⌘S' }
          ]
        }
      ]
    },
    () => import('../apps/NotesApp.js')
  ),

  createLazyManifest(
    {
      id: 'calculator',
      name: 'Calculator',
      icon: 'calculator',
      category: 'Utility',
      version: '2.0.0',
      singleton: true,
      defaultSize: { width: 360, height: 500 },
      minSize: { width: 300, height: 420 },
      menus: [
        {
          label: 'Calculator',
          items: [
            { label: 'Clear All', action: 'calc:clear', shortcut: 'Esc' },
            { label: 'Copy Result', action: 'calc:copy', shortcut: '⌘C' }
          ]
        }
      ]
    },
    () => import('../apps/CalculatorApp.js')
  ),

  createLazyManifest(
    {
      id: 'vault-math',
      name: 'VaultMath Studio',
      icon: 'vault-math',
      category: 'Education',
      singleton: false,
      defaultSize: { width: 1060, height: 680 },
      minSize: { width: 420, height: 520 }
    },
    () => import('../apps/math/app/index.js')
  ),

  createLazyManifest(
    {
      id: 'system-monitor',
      name: 'System Monitor',
      icon: 'system-monitor',
      category: 'System',
      version: '2.0.0',
      singleton: true,
      defaultSize: { width: 720, height: 480 },
      minSize: { width: 440, height: 320 },
      menus: [
        {
          label: 'Process',
          items: [{ label: 'Refresh Telemetry', action: 'sysmon:refresh', shortcut: '⌘R' }]
        }
      ]
    },
    () => import('../apps/SystemMonitorApp.js')
  ),

  createLazyManifest(
    {
      id: 'app-store',
      name: 'App Store',
      icon: 'app-store',
      category: 'System',
      defaultSize: { width: 1060, height: 700 },
      minSize: { width: 580, height: 460 },
      singleton: true
    },
    () => import('../apps/app-store/index.js')
  ),

  createLazyManifest(
    {
      id: 'profile',
      name: 'Profile & Friends',
      icon: 'profile',
      category: 'Social',
      version: '2.0.0',
      singleton: true,
      defaultSize: { width: 980, height: 680 },
      minSize: { width: 760, height: 520 }
    },
    () => import('../apps/profile/index.js')
  ),

  createLazyManifest(
    {
      id: 'about',
      name: 'About & Legal',
      icon: 'about',
      category: 'System',
      version: VAULTOS_VERSION,
      singleton: true,
      defaultSize: { width: 600, height: 540 },
      minSize: { width: 380, height: 340 }
    },
    () => import('../apps/AboutApp.js')
  ),

  createLazyManifest(
    {
      id: 'vault-plus-admin',
      name: 'Vault+ Admin',
      icon: 'vault-plus-admin',
      category: 'System',
      version: '1.1.0',
      singleton: true,
      adminOnly: true,
      defaultSize: { width: 680, height: 520 },
      minSize: { width: 420, height: 360 }
    },
    () => import('../apps/VaultPlusAdminApp.js')
  ),

  createLazyManifest(
    {
      id: 'music',
      name: 'Vault Music',
      icon: 'music',
      category: 'Entertainment',
      description: 'Obsidian audio studio with SoundCloud, Live Radio, Local uploads, Focus Beats, 5-band EQ, real-FFT visualizer & ambient mixer.',
      defaultSize: { width: 980, height: 660 },
      minSize: { width: 340, height: 420 },
      singleton: true
    },
    () => import('../apps/music/index.js')
  ),

  createLazyManifest(
    {
      id: 'vault-chat',
      name: 'Vault Chat',
      icon: 'vault-chat',
      category: 'Social',
      version: '1.0.0',
      singleton: true,
      defaultSize: { width: 840, height: 590 },
      minSize: { width: 340, height: 400 }
    },
    () => import('../apps/chat/index.js')
  ),

  createLazyManifest(
    {
      id: 'wallpaper-studio',
      name: 'Wallpaper Studio',
      icon: 'wallpaper-studio',
      category: 'Personalization',
      version: '1.0.0',
      singleton: true,
      defaultSize: { width: 760, height: 600 },
      minSize: { width: 340, height: 420 }
    },
    () => import('../apps/WallpaperStudioApp.js')
  ),

  createLazyManifest(
    {
      id: 'obsidian-casino',
      name: 'Obsidian Casino',
      icon: 'obsidian-casino',
      category: 'Entertainment',
      version: '1.0.0',
      description: 'Luxury virtual-currency (Vault Chips) casino lounge featuring 11 games, live Vault Exchange stock market, WebRTC 1v1 duels, VIP ranks, and global leaderboards.',
      singleton: true,
      defaultSize: { width: 1080, height: 700 },
      minSize: { width: 340, height: 420 }
    },
    () => import('../apps/casino/index.js')
  ),

  createLazyManifest(
    {
      id: 'vault-locker',
      name: 'Vault Locker',
      icon: 'vault-locker',
      category: 'Personalization',
      version: VAULTOS_VERSION,
      description: 'Customize Boot Screen themes & BIOS greeting, Window Borders, Cursor Trails, and 5-to-1 Crate Trade-Up Contracts.',
      singleton: true,
      defaultSize: { width: 960, height: 660 },
      minSize: { width: 520, height: 420 }
    },
    () => import('../apps/vault-locker/index.js')
  ),

  createLazyManifest(
    {
      id: 'vault-versus',
      name: 'Vault Versus',
      icon: 'vault-versus',
      category: 'Entertainment',
      version: VAULTOS_VERSION,
      description: '1v1 WebRTC P2P & Local Pass-and-Play arena featuring Chess, Connect 4, Battleship, Ultimate Tic-Tac-Toe, Live Typing Race, and Reaction Duel.',
      singleton: true,
      defaultSize: { width: 980, height: 680 },
      minSize: { width: 640, height: 480 }
    },
    () => import('../apps/vault-versus/index.js')
  ),

  createLazyManifest(
    {
      id: 'vault-debug',
      name: 'Vault Debug Console',
      icon: 'vault-debug',
      category: 'System',
      version: VAULTOS_VERSION,
      hidden: true,
      singleton: true,
      defaultSize: { width: 920, height: 620 },
      minSize: { width: 420, height: 360 }
    },
    () => import('../apps/debug/index.js')
  )
];

const MINI_APP_LIST = [
  createLazyManifest(
    {
      id: 'focus-pomodoro',
      name: 'Focus Pomodoro',
      icon: 'focus-pomodoro',
      category: 'Productivity',
      version: '1.0.0',
      singleton: true,
      defaultSize: { width: 540, height: 610 },
      minSize: { width: 420, height: 500 }
    },
    () => import('../apps/FocusPomodoroApp.js')
  ),
  createLazyManifest(
    {
      id: 'pixel-canvas',
      name: 'Pixel Canvas',
      icon: 'pixel-canvas',
      category: 'Creative',
      version: '1.0.0',
      singleton: true,
      defaultSize: { width: 840, height: 610 },
      minSize: { width: 540, height: 420 }
    },
    () => import('../apps/PixelCanvasApp.js')
  ),
  createLazyManifest(
    {
      id: 'synth-soundboard',
      name: 'Synth & Soundboard',
      icon: 'synth-soundboard',
      category: 'Entertainment',
      version: '1.0.0',
      singleton: true,
      defaultSize: { width: 680, height: 590 },
      minSize: { width: 460, height: 460 }
    },
    () => import('../apps/SynthSoundboardApp.js')
  ),
  createLazyManifest(
    {
      id: 'quick-tasks',
      name: 'Quick Tasks',
      icon: 'quick-tasks',
      category: 'Productivity',
      defaultSize: { width: 880, height: 580 },
      minSize: { width: 540, height: 420 },
      singleton: true
    },
    () => import('../apps/QuickTasksApp.js')
  ),
  createLazyManifest(
    {
      id: 'vault-cards',
      name: 'VaultCards',
      icon: 'vault-cards',
      category: 'Education',
      version: '1.0.0',
      singleton: true,
      defaultSize: { width: 920, height: 620 },
      minSize: { width: 580, height: 420 }
    },
    () => import('../apps/vault-cards/index.js')
  ),
  createLazyManifest(
    {
      id: 'grade-lab',
      name: 'GradeLab',
      icon: 'grade-lab',
      category: 'Education',
      version: '1.0.0',
      singleton: true,
      defaultSize: { width: 880, height: 610 },
      minSize: { width: 560, height: 420 }
    },
    () => import('../apps/GradeLabApp.js')
  ),
  createLazyManifest(
    {
      id: 'science-lab',
      name: 'ScienceLab',
      icon: 'science-lab',
      category: 'Education',
      version: '1.0.0',
      singleton: true,
      defaultSize: { width: 980, height: 660 },
      minSize: { width: 640, height: 460 }
    },
    () => import('../apps/ScienceLabApp.js')
  ),
  createLazyManifest(
    {
      id: 'essay-forge',
      name: 'EssayForge',
      icon: 'essay-forge',
      category: 'Education',
      version: '1.0.0',
      singleton: true,
      defaultSize: { width: 960, height: 640 },
      minSize: { width: 620, height: 440 }
    },
    () => import('../apps/EssayForgeApp.js')
  ),
  createLazyManifest(
    {
      id: 'bit-lab',
      name: 'BitLab',
      icon: 'bit-lab',
      category: 'Education',
      version: '1.0.0',
      singleton: true,
      defaultSize: { width: 880, height: 610 },
      minSize: { width: 580, height: 430 }
    },
    () => import('../apps/BitLabApp.js')
  )
];

export const MINI_APP_MANIFESTS = new Map(MINI_APP_LIST.map((m) => [m.id, m]));
