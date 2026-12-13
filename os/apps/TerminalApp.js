/**
 * @fileoverview Terminal Shell Application for The Web Vault WebOS.
 *
 * Implements a full UNIX-style virtual command line interface:
 * - Tab autocomplete for VFS paths and commands
 * - History stack with Up/Down arrows
 * - Built-in commands:
 *   - help, ls, cd, pwd, cat, mkdir, touch, rm, mv, echo, open <appId>, whoami, neofetch, clear
 *
 * @module os/apps/TerminalApp
 */

import virtualFS from '../core/VirtualFS.js';
import store from '../core/Store.js';
import appRegistry from '../core/AppRegistry.js';
import { getChaosChance, setChaosChance, triggerChaos } from '../core/VaultChaos.js';
import { triggerFullScreenPanic } from '../ui/VaultPanicScreen.js';
import { VAULTOS_VERSION, VAULTOS_VERSION_LABEL } from '../core/Version.js';
import settingsManager from '../core/SettingsManager.js';
import musicEngine from '../core/MusicEngine.js';
import soundEngine from '../core/SoundEngine.js';
import holidayManager, {
  isHolidaySeason,
  isHolidayEnabled,
  setHolidayOverride,
  getChristmasCountdown
} from '../core/HolidayManager.js';

export const AppManifest = {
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
  ],

  mount(containerEl, context) {
    let cwd = '/Desktop';
    let history = [];
    let histIdx = -1;

    containerEl.innerHTML = `
      <div class="terminal-root" style="display:flex; flex-direction:column; height:100%; background:#09090f; color:#d4d4e0; font-family:var(--vault-font-mono, 'Menlo', 'Monaco', 'Courier New', monospace); font-size:12.5px; padding:12px; overflow-y:auto; line-height:1.45;">
        <div id="term-output" style="display:flex; flex-direction:column; gap:4px; margin-bottom:8px;">
          <div style="color:#8b5cf6; font-weight:bold;">Welcome to The Web Vault OS Terminal [Version ${VAULTOS_VERSION}]</div>
          <div style="color:#7c6f9f;">Type <span style="color:#a855f7;">help</span> for a list of commands. Press <span style="color:#a855f7;">Tab</span> for path completion.</div>
          <div style="margin-bottom:6px;"></div>
        </div>
        <div style="display:flex; align-items:center; gap:6px;">
          <span id="term-prompt" style="color:#10b981; font-weight:600; white-space:nowrap;">guest@vault:${cwd}$</span>
          <input type="text" id="term-input" autocomplete="off" spellcheck="false" style="flex:1; background:transparent; border:none; outline:none; color:#f5f3ff; font-family:inherit; font-size:inherit; padding:0; margin:0;">
        </div>
      </div>
    `;

    const output = containerEl.querySelector('#term-output');
    const input = containerEl.querySelector('#term-input');
    const promptEl = containerEl.querySelector('#term-prompt');
    const root = containerEl.querySelector('.terminal-root');

    // Click anywhere in terminal focuses input
    root.addEventListener('click', () => input.focus());

    const updatePrompt = () => {
      const user = store.getState('session.displayName') || 'guest';
      promptEl.textContent = `${user.toLowerCase()}@vault:${cwd}$`;
    };

    const println = (text, color = '#f5f3ff') => {
      const line = document.createElement('div');
      line.style.color = color;
      line.style.wordBreak = 'break-word';
      line.style.whiteSpace = 'pre-wrap';
      line.textContent = String(text ?? '');
      output.appendChild(line);
      root.scrollTop = root.scrollHeight;
    };

    const printSafeHtml = (html, color = '#f5f3ff') => {
      const line = document.createElement('div');
      line.style.color = color;
      line.style.wordBreak = 'break-word';
      line.innerHTML = html;
      output.appendChild(line);
      root.scrollTop = root.scrollHeight;
    };

    const resolvePath = (p) => {
      if (!p) return cwd;
      if (p === '~') return '/Desktop';
      if (p.startsWith('/')) return p;
      if (p === '..') {
        if (cwd === '/') return '/';
        const parts = cwd.split('/').filter(Boolean);
        parts.pop();
        return parts.length === 0 ? '/' : '/' + parts.join('/');
      }
      return cwd === '/' ? '/' + p : `${cwd}/${p}`;
    };

    const executeCommand = async (cmdLine) => {
      const trimmed = cmdLine.trim();
      if (!trimmed) return;

      history.push(trimmed);
      histIdx = history.length;

      // Echo command safely
      const echoLine = document.createElement('div');
      echoLine.style.wordBreak = 'break-word';
      const promptSpan = document.createElement('span');
      promptSpan.style.color = '#10b981';
      promptSpan.textContent = promptEl.textContent;
      const cmdSpan = document.createElement('span');
      cmdSpan.style.color = '#fff';
      cmdSpan.textContent = ' ' + trimmed;
      echoLine.append(promptSpan, cmdSpan);
      output.appendChild(echoLine);
      root.scrollTop = root.scrollHeight;

      const [cmd, ...args] = trimmed.split(/\s+/);

      switch (cmd.toLowerCase()) {
        case 'chaos': {
          const subcommand = (args[0] || 'status').toLowerCase();
          if (subcommand === 'status') {
            println(`Secret-code chaos chance on this computer: ${getChaosChance()}% per desktop shortcut launch.`, '#c4b5fd');
          } else if (subcommand === 'chance') {
            const raw = args[1];
            const chance = Number(raw);
            if (raw === undefined || raw.trim() === '' || !Number.isFinite(chance) || chance < 0 || chance > 100) {
              println('Usage: chaos chance <0-100> (use 0 to disable random triggers)', '#ef4444');
            } else {
              setChaosChance(chance);
              println(`Chaos chance set to ${chance}% on this computer.`, '#10b981');
            }
          } else if (subcommand === 'trigger') {
            triggerChaos();
            println('Celebration sequence initiated.', '#c084fc');
          } else {
            println('Usage: chaos [status | chance <0-100> | trigger]', '#ef4444');
          }
          break;
        }

        case 'bsod':
        case 'panic': {
          const reason = args.length ? args.join(' ') : 'User typed "' + cmd.toLowerCase() + '" and tempted fate.';
          println('Triggering VaultOS panic screen... (press ESC to come back)', '#a78bfa');
          triggerFullScreenPanic({ source: 'TERMINAL_' + cmd.toUpperCase(), reason });
          break;
        }

        case 'debug':
        case 'vault-debug': {
          if (appRegistry.hasApp('vault-debug')) {
            appRegistry.launch('vault-debug');
            println('Launching Vault Debug Console...', '#22d3ee');
          } else {
            println('Debug Console module is not registered.', '#ef4444');
          }
          break;
        }

        case 'help':
          printSafeHtml(`
            <div style="display:grid; grid-template-columns:130px 1fr; gap:6px; margin:4px 0;">
              <span style="color:#a855f7;">help</span><span>Show this command reference</span>
              <span style="color:#a855f7;">ls [path]</span><span>List files and directories</span>
              <span style="color:#a855f7;">cd [dir]</span><span>Change directory</span>
              <span style="color:#a855f7;">pwd</span><span>Print current working directory</span>
              <span style="color:#a855f7;">cat &lt;file&gt;</span><span>View file contents</span>
              <span style="color:#a855f7;">mkdir &lt;dir&gt;</span><span>Create a new directory</span>
              <span style="color:#a855f7;">touch &lt;file&gt;</span><span>Create an empty file</span>
              <span style="color:#a855f7;">rm &lt;path&gt;</span><span>Remove a file or folder</span>
              <span style="color:#a855f7;">echo &lt;text&gt;</span><span>Print text to terminal</span>
              <span style="color:#a855f7;">open &lt;appId&gt;</span><span>Launch an application</span>
              <span style="color:#a855f7;">whoami</span><span>Display active user status</span>
              <span style="color:#a855f7;">neofetch</span><span>Display system specs &amp; ASCII logo</span>
              <span style="color:#a855f7;">bsod [msg]</span><span>Test-drive the Vault ( ._.) error screen</span>
              <span style="color:#a855f7;">clear</span><span>Clear the terminal screen</span>
              <span style="color:#a855f7;">chaos chance &lt;0-100&gt;</span><span>Set this computer's Easter egg trigger chance</span>
              <span style="color:#a855f7;">chaos status</span><span>Show the current local trigger chance</span>
              <span style="color:#a855f7;">chaos trigger</span><span>Manually launch the celebration</span>
              ${isHolidaySeason() ? `
              <span style="color:#fbbf24;">tree</span><span>Print a cozy evergreen holiday tree</span>
              <span style="color:#fbbf24;">snow</span><span>Trigger a desktop snowfall flurry</span>
              <span style="color:#fbbf24;">fireplace</span><span>Toggle Cozy Hearth lofi &amp; fireplace</span>
              <span style="color:#fbbf24;">countdown</span><span>Live countdown to Christmas morning</span>
              <span style="color:#fbbf24;">sleigh</span><span>Send a starlit sleigh across the desktop</span>
              <span style="color:#fbbf24;">holiday [mode]</span><span>status | on | off | force | auto</span>
              ` : `
              <span style="color:#a855f7;">holiday [mode]</span><span>Inspect or preview December mode (status|auto|force|off)</span>
              `}
            </div>
          `);
          break;

        case 'clear':
          output.replaceChildren();
          break;

        case 'pwd':
          println(cwd, '#c4b5fd');
          break;

        case 'whoami': {
          const session = store.getState('session');
          if (session?.isLoggedIn) {
            println(`User: @${session.displayName} (UID: ${session.uid || 'auth'}) ${session.isAdmin ? '[ADMIN]' : ''}`, '#10b981');
          } else {
            println('Guest User (Local Session)', '#f59e0b');
          }
          break;
        }

        case 'cd': {
          const target = resolvePath(args[0] || '/Desktop');
          try {
            const stat = await virtualFS.stat(target);
            if (!stat || stat.type !== 'dir') {
              println(`cd: not a directory: ${args[0]}`, '#ef4444');
            } else {
              cwd = stat.path;
              updatePrompt();
            }
          } catch (err) {
            println(`cd: ${err.message}`, '#ef4444');
          }
          break;
        }

        case 'ls': {
          const target = resolvePath(args[0] || cwd);
          try {
            const entries = await virtualFS.list(target);
            if (entries.length === 0) {
              println('(empty directory)', '#7c6f9f');
            } else {
              const row = document.createElement('div');
              row.style.wordBreak = 'break-word';
              entries.forEach((entry, idx) => {
                if (idx > 0) row.appendChild(document.createTextNode('   '));
                const span = document.createElement('span');
                if (entry.type === 'dir') {
                  span.style.color = '#8b5cf6';
                  span.style.fontWeight = 'bold';
                  span.textContent = `${entry.name}/`;
                } else if (entry.name.endsWith('.lnk')) {
                  span.style.color = '#06b6d4';
                  span.textContent = entry.name;
                } else {
                  span.style.color = '#f5f3ff';
                  span.textContent = entry.name;
                }
                row.appendChild(span);
              });
              output.appendChild(row);
              root.scrollTop = root.scrollHeight;
            }
          } catch (err) {
            println(`ls: ${err.message}`, '#ef4444');
          }
          break;
        }

        case 'cat': {
          if (!args[0]) {
            println('cat: missing file operand', '#ef4444');
            break;
          }
          const target = resolvePath(args[0]);
          try {
            const content = await virtualFS.readFile(target);
            println(content);
          } catch (err) {
            println(`cat: ${err.message}`, '#ef4444');
          }
          break;
        }

        case 'mkdir': {
          if (!args[0]) {
            println('mkdir: missing operand', '#ef4444');
            break;
          }
          const target = resolvePath(args[0]);
          try {
            await virtualFS.mkdir(target);
            println(`Created directory "${args[0]}"`, '#10b981');
          } catch (err) {
            println(`mkdir: ${err.message}`, '#ef4444');
          }
          break;
        }

        case 'touch': {
          if (!args[0]) {
            println('touch: missing file operand', '#ef4444');
            break;
          }
          const target = resolvePath(args[0]);
          try {
            await virtualFS.writeFile(target, '', 'text/plain');
            println(`Created file "${args[0]}"`, '#10b981');
          } catch (err) {
            println(`touch: ${err.message}`, '#ef4444');
          }
          break;
        }

        case 'rm': {
          if (!args[0]) {
            println('rm: missing operand', '#ef4444');
            break;
          }
          const target = resolvePath(args[0]);
          try {
            await virtualFS.remove(target);
            println(`Removed "${args[0]}"`, '#10b981');
          } catch (err) {
            println(`rm: ${err.message}`, '#ef4444');
          }
          break;
        }

        case 'echo': {
          const text = args.join(' ');
          println(text);
          break;
        }

        case 'open': {
          if (!args[0]) {
            println('open: specify an appId, URL, or file path (e.g., file-explorer, notes, browser, https://google.com, /Documents/Notes/Welcome.md)', '#ef4444');
            break;
          }
          const targetArg = args[0];
          if (/^https?:\/\//i.test(targetArg)) {
            appRegistry.launch('browser', { url: targetArg, title: targetArg });
            println(`Opening ${targetArg} in Vault Browser...`, '#10b981');
            break;
          }
          const appId = targetArg.toLowerCase();
          const app = appRegistry.getApp(appId);
          if (app) {
            appRegistry.launch(appId);
            println(`Launched ${app.name}`, '#10b981');
          } else {
            // Check if it's a VFS file path
            const resolved = resolvePath(targetArg);
            try {
              const stat = await virtualFS.stat(resolved);
              if (stat) {
                if (stat.type === 'dir') {
                  appRegistry.launch('file-explorer', { path: stat.path });
                  println(`Opened folder ${stat.path} in File Explorer`, '#10b981');
                } else if (stat.name.endsWith('.md') || stat.name.endsWith('.txt')) {
                  appRegistry.launch('notes', { filePath: stat.path });
                  println(`Opened file ${stat.path} in Vault Notes`, '#10b981');
                } else {
                  println(`open: no default application associated with ${stat.name}`, '#ef4444');
                }
              } else {
                println(`open: "${targetArg}" is neither an app ID nor an existing file.`, '#ef4444');
              }
            } catch (err) {
              println(`open: app or file "${appId}" not found.`, '#ef4444');
            }
          }
          break;
        }

        case 'holiday': {
          const sub = (args[0] || 'status').toLowerCase();
          if (sub === 'status') {
            const st = holidayManager.getState();
            println(
              `Holiday Season: ${st.season ? 'ACTIVE (December)' : 'INACTIVE (outside December)'} | Override: ${st.override} | Visuals: ${st.enabled ? 'ON' : 'OFF'} (Snow: ${st.snow ? 'ON' : 'OFF'}, Lights: ${st.lights ? 'ON' : 'OFF'})`,
              '#fde68a'
            );
            println(`Countdown: ${st.countdown.days}d ${st.countdown.hours}h ${st.countdown.minutes}m ${st.countdown.seconds}s — ${st.countdown.subtitle}`, '#a7f3d0');
          } else if (sub === 'on') {
            settingsManager.set('holidayModeEnabled', true);
            println('Holiday Mode visuals enabled.', '#34d399');
          } else if (sub === 'off') {
            if (args[1] === 'override') {
              setHolidayOverride('off');
              println('Holiday season override set to OFF (simulating non-December).', '#f59e0b');
            } else {
              settingsManager.set('holidayModeEnabled', false);
              println('Holiday Mode visuals paused. Run "holiday on" to re-enable.', '#f59e0b');
            }
          } else if (sub === 'force') {
            setHolidayOverride('force');
            settingsManager.set('holidayModeEnabled', true);
            println('Holiday season preview FORCED ON (works any month for testing). Run "holiday auto" to restore December-only gate.', '#34d399');
          } else if (sub === 'auto') {
            setHolidayOverride('auto');
            println(`Holiday season reset to AUTO (strictly December only). Currently: ${isHolidaySeason() ? 'ACTIVE' : 'DORMANT'}.`, '#bae6fd');
          } else {
            println('Usage: holiday [status | on | off | force | auto]', '#ef4444');
          }
          break;
        }

        case 'tree': {
          if (!isHolidaySeason()) {
            println('The evergreen tree only sprouts in December (tip: run "holiday force" to preview).', '#94a3b8');
            break;
          }
          soundEngine.playHolidayChime?.(4);
          printSafeHtml(`
<pre style="margin:4px 0; font-family:inherit; line-height:1.3;">
         <span style="color:#fde68a;">*</span>
        <span style="color:#34d399;">/</span><span style="color:#f87171;">o</span><span style="color:#34d399;">\\</span>
       <span style="color:#34d399;">/</span><span style="color:#fef3c7;">*</span> <span style="color:#34d399;">*\\</span>
      <span style="color:#34d399;">/</span> <span style="color:#fbbf24;">o</span> <span style="color:#34d399;">/\\</span><span style="color:#bae6fd;">o</span><span style="color:#34d399;">\\</span>
     <span style="color:#34d399;">/</span><span style="color:#bae6fd;">*</span> <span style="color:#34d399;">/</span><span style="color:#f87171;">o</span> <span style="color:#34d399;">*</span> <span style="color:#fbbf24;">*</span><span style="color:#34d399;">\\</span>
    <span style="color:#34d399;">/</span> <span style="color:#fbbf24;">o</span> <span style="color:#34d399;">*</span> <span style="color:#fef3c7;">*</span> <span style="color:#f87171;">o</span> <span style="color:#34d399;">*\\</span>
   <span style="color:#34d399;">/</span><span style="color:#fef3c7;">*</span> <span style="color:#34d399;">*</span> <span style="color:#bae6fd;">o</span> <span style="color:#34d399;">*</span> <span style="color:#fbbf24;">o</span> <span style="color:#34d399;">*</span> <span style="color:#f87171;">o</span><span style="color:#34d399;">\\</span>
        <span style="color:#b45309;">[___]</span>
  <span style="color:#fde68a;">VaultOS Winter Edition</span>
</pre>
          `);
          break;
        }

        case 'snow': {
          if (!isHolidayEnabled()) {
            println('Snowfall daemon is dormant outside December or while Holiday Mode is off.', '#94a3b8');
            break;
          }
          soundEngine.playHolidayChime?.(6);
          holidayManager.triggerSnowFlurry(1.5);
          println('  *   .    *      .   *    .    *   .', '#bae6fd');
          println('    .    *    .    *    .    *     .', '#e0f2fe');
          println('Fresh snowfall flurry dispatched to the desktop.', '#fde68a');
          break;
        }

        case 'fireplace':
        case 'hearth': {
          const playing = musicEngine.toggleCozyHearthPreset();
          soundEngine.playHolidayChime?.(playing ? 3 : 0);
          println(
            playing
              ? 'Cozy Hearth Mode started: Winter Hearth lofi + crackling fireplace active.'
              : 'Cozy Hearth Mode paused.',
            playing ? '#fbbf24' : '#94a3b8'
          );
          break;
        }

        case 'sleigh': {
          if (!isHolidayEnabled()) {
            println('Sleigh dispatch is only active during December Holiday Mode.', '#94a3b8');
            break;
          }
          soundEngine.playHolidayChime?.(7);
          holidayManager.triggerSleighFlyby();
          println('Look up across the desktop sky...', '#fde68a');
          break;
        }

        case 'countdown':
        case 'xmas': {
          const cd = getChristmasCountdown();
          const filled = Math.round(cd.progressPct / 5);
          const bar = '#'.repeat(Math.max(0, Math.min(20, filled))) + '-'.repeat(Math.max(0, 20 - filled));
          if (cd.isChristmasDay) {
            println('Merry Christmas from VaultOS!', '#fde68a');
          } else {
            println(`Christmas ${cd.year}: ${cd.days}d ${cd.hours}h ${cd.minutes}m ${cd.seconds}s remaining`, '#fde68a');
          }
          println(`[${bar}] ${Math.round(cd.progressPct)}% — ${cd.subtitle}`, '#a7f3d0');
          break;
        }

        case 'neofetch': {
          const user = store.getState('session.displayName') || 'Guest';
          const windows = store.getState('windows');
          const windowCount = windows ? (windows instanceof Map ? windows.size : Object.keys(windows).length) : 0;
          const heap = performance?.memory ? `${Math.round(performance.memory.usedJSHeapSize / 1048576)} MB` : 'Browser Sandboxed';

          printSafeHtml(`
            <pre style="margin:0; font-family:inherit; color:#c4b5fd;">
   <span style="color:#8b5cf6;">  ██████╗ ███████╗   </span>  <strong style="color:#fff;">${escapeHtml(user)}@thewebvault.org</strong>
   <span style="color:#8b5cf6;"> ██╔═══██╗██╔════╝   </span>  ---------------------------
   <span style="color:#a855f7;"> ██║   ██║███████╗   </span>  <span style="color:#8b5cf6;">OS:</span> The Web Vault ${VAULTOS_VERSION_LABEL}
   <span style="color:#a855f7;"> ██║   ██║╚════██║   </span>  <span style="color:#8b5cf6;">Kernel:</span> VirtualFS / ES6 Reactive
   <span style="color:#c084fc;"> ╚██████╔╝███████║   </span>  <span style="color:#8b5cf6;">Shell:</span> Vault Glass (Purple &amp; Black)
   <span style="color:#c084fc;">  ╚═════╝ ╚══════╝   </span>  <span style="color:#8b5cf6;">Uptime:</span> ${Math.round(performance.now() / 1000)}s
                         <span style="color:#8b5cf6;">Active Windows:</span> ${windowCount}
                         <span style="color:#8b5cf6;">JS Heap:</span> ${escapeHtml(heap)}
                         <span style="color:#8b5cf6;">Resolution:</span> ${window.innerWidth}x${window.innerHeight}${isHolidayEnabled() ? `\n                         <span style="color:#fbbf24;">Season:</span> Cozy December (${escapeHtml(getChristmasCountdown().badge)})` : ''}
            </pre>
          `);
          break;
        }

        default:
          printSafeHtml(`zsh: command not found: ${escapeHtml(cmd)}. Type <span style="color:#a855f7;">help</span> for available commands.`, '#ef4444');
      }
    };

    const escapeHtml = (str) => {
      return String(str || '')
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    };

    // Keyboard bindings
    input.addEventListener('keydown', async (e) => {
      if (e.key === 'Enter') {
        const val = input.value;
        input.value = '';
        await executeCommand(val);
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        if (histIdx > 0) {
          histIdx--;
          input.value = history[histIdx] || '';
        }
      } else if (e.key === 'ArrowDown') {
        e.preventDefault();
        if (histIdx < history.length - 1) {
          histIdx++;
          input.value = history[histIdx] || '';
        } else {
          histIdx = history.length;
          input.value = '';
        }
      } else if (e.key === 'Tab') {
        e.preventDefault();
        const tokens = input.value.split(/\s+/);
        const lastToken = tokens[tokens.length - 1];
        if (lastToken) {
          try {
            const list = await virtualFS.list(cwd);
            const matches = list.filter(item => item.name.toLowerCase().startsWith(lastToken.toLowerCase()));
            if (matches.length === 1) {
              tokens[tokens.length - 1] = matches[0].name;
              input.value = tokens.join(' ') + (matches[0].type === 'dir' ? '/' : ' ');
            } else if (matches.length > 1) {
              println(matches.map(m => m.name).join('   '), '#7c6f9f');
            }
          } catch {}
        }
      }
    });

    updatePrompt();
    setTimeout(() => input.focus(), 50);
  }
};

export default AppManifest;
