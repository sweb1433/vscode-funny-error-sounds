const vscode = require('vscode');
const fs = require('fs');
const path = require('path');
const cp = require('child_process');

const CONFIG_SECTION = 'terminalErrorSoundAlert';
const AUDIO_EXTENSIONS = new Set([
  '.wav',
  '.mp3',
  '.ogg',
  '.m4a',
  '.flac',
  '.aac'
]);
let lastPlayAt = 0;
let bundledAudioDir = '';

function getConfig() {
  return vscode.workspace.getConfiguration(CONFIG_SECTION);
}

function getAudioPathCandidates() {
  const configured = getConfig().get('audioFilePaths', []);
  const candidates = [];

  if (Array.isArray(configured)) {
    for (const value of configured) {
      const path = String(value || '').trim();
      if (path) {
        candidates.push(path);
      }
    }
  }

  // Backward-compatible fallback for users with the old single-path setting.
  if (candidates.length === 0) {
    const singlePath = String(getConfig().get('audioFilePath') || '').trim();
    if (singlePath) {
      candidates.push(singlePath);
    }
  }

  for (const bundledPath of getBundledAudioPaths()) {
    candidates.push(bundledPath);
  }

  return candidates;
}

function getBundledAudioPaths() {
  if (!bundledAudioDir || !fs.existsSync(bundledAudioDir)) {
    return [];
  }

  const entries = fs.readdirSync(bundledAudioDir, { withFileTypes: true });
  const files = [];

  for (const entry of entries) {
    if (!entry.isFile()) {
      continue;
    }

    const ext = path.extname(entry.name).toLowerCase();
    if (!AUDIO_EXTENSIONS.has(ext)) {
      continue;
    }

    files.push(path.join(bundledAudioDir, entry.name));
  }

  return files;
}

function pickRandomAudioPath() {
  const validCandidates = getAudioPathCandidates().filter((path) => fs.existsSync(path));
  if (validCandidates.length === 0) {
    return '';
  }

  const index = Math.floor(Math.random() * validCandidates.length);
  return validCandidates[index];
}

function nowMs() {
  return Date.now();
}

function shouldDebounce() {
  const debounceMs = Number(getConfig().get('debounceMs', 2000));
  const elapsed = nowMs() - lastPlayAt;
  return elapsed < debounceMs;
}

function runPlayerCommand(audioPath) {
  const platform = process.platform;
  const ext = path.extname(audioPath).toLowerCase();

  if (platform === 'darwin') {
    return cp.spawn('afplay', [audioPath], { detached: true, stdio: 'ignore' });
  }

  if (platform === 'win32') {
    const script = [
      "$player = New-Object System.Media.SoundPlayer",
      `$player.SoundLocation = '${audioPath.replace(/'/g, "''")}'`,
      '$player.Load()',
      '$player.PlaySync()'
    ].join('; ');

    return cp.spawn('powershell', ['-NoProfile', '-Command', script], {
      detached: true,
      stdio: 'ignore'
    });
  }

  // Linux/Unix fallback chain
  const compressedExtensions = new Set(['.mp3', '.m4a', '.aac', '.ogg', '.flac']);
  const candidates = compressedExtensions.has(ext)
    ? [
        { cmd: 'ffplay', args: ['-nodisp', '-autoexit', '-loglevel', 'quiet', audioPath] },
        { cmd: 'cvlc', args: ['--intf', 'dummy', '--play-and-exit', audioPath] },
        { cmd: 'paplay', args: [audioPath] },
        { cmd: 'aplay', args: [audioPath] }
      ]
    : [
        { cmd: 'paplay', args: [audioPath] },
        { cmd: 'aplay', args: [audioPath] },
        { cmd: 'ffplay', args: ['-nodisp', '-autoexit', '-loglevel', 'quiet', audioPath] },
        { cmd: 'cvlc', args: ['--intf', 'dummy', '--play-and-exit', audioPath] }
      ];

  for (const c of candidates) {
    try {
      const proc = cp.spawn(c.cmd, c.args, { detached: true, stdio: 'ignore' });
      proc.unref();
      return proc;
    } catch {
      // Try the next player.
    }
  }

  return null;
}

function playSound(triggerReason) {
  const audioPath = pickRandomAudioPath();

  if (!audioPath) {
    vscode.window.showWarningMessage(
      'Terminal Error Sound Alert: no audio files found. Add files to the extension audio folder or configure terminalErrorSoundAlert.audioFilePaths.'
    );
    return;
  }

  if (shouldDebounce()) {
    return;
  }

  try {
    const proc = runPlayerCommand(audioPath);
    if (!proc) {
      vscode.window.showErrorMessage(
        'Terminal Error Sound Alert: no compatible audio player found on this system.'
      );
      return;
    }

    proc.unref?.();
    lastPlayAt = nowMs();
  } catch (err) {
    vscode.window.showErrorMessage(
      `Terminal Error Sound Alert failed (${triggerReason}): ${String(err?.message || err)}`
    );
  }
}

function registerShellExecutionDetection(context) {
  const maybeOnDidEndTerminalShellExecution = vscode.window.onDidEndTerminalShellExecution;

  if (typeof maybeOnDidEndTerminalShellExecution !== 'function') {
    return false;
  }

  const disposable = maybeOnDidEndTerminalShellExecution((event) => {
    const enabled = Boolean(getConfig().get('useShellExitCode', true));
    if (!enabled) {
      return;
    }

    if (typeof event.exitCode === 'number' && event.exitCode !== 0) {
      playSound(`non-zero-exit:${event.exitCode}`);
    }
  });

  context.subscriptions.push(disposable);
  return true;
}

function activate(context) {
  bundledAudioDir = path.join(context.extensionPath, 'audio');

  const testCmd = vscode.commands.registerCommand('terminalErrorSoundAlert.testSound', () => {
    playSound('manual-test');
  });
  context.subscriptions.push(testCmd);

  const hasShellDetection = registerShellExecutionDetection(context);

  if (!hasShellDetection) {
    vscode.window.showWarningMessage(
      'Terminal Error Sound Alert: your VS Code version does not expose terminal shell execution events needed for detection.'
    );
  }
}

function deactivate() {}

module.exports = {
  activate,
  deactivate
};
