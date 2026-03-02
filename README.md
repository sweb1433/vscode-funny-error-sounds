# Terminal Error Sound Alert

Randomly plays a bundled custom sound when a VS Code terminal command fails (non-zero exit code).

## Features

- Plays a random sound from the extension `audio/` folder.
- Supports extra custom audio paths via settings.
- Includes a manual test command: `Terminal Error Sound Alert: Test Sound`.
- Works with stable VS Code APIs (no proposed API required).

## Supported Audio Formats

- `.wav`
- `.mp3`
- `.ogg`
- `.m4a`
- `.flac`
- `.aac`

## Project Structure

```text
faextension/
  audio/                 # bundled sounds shipped inside VSIX
  assets/icon.png        # extension icon
  src/extension.js       # main extension logic
  package.json           # manifest, scripts, settings
  README.md
```

## How It Works (Brief)

- The extension listens for terminal shell command completion.
- If exit code is non-zero and alerts are enabled, it triggers sound playback.
- It collects available audio files from:
  1. Bundled `audio/` folder, and
  2. Optional `terminalErrorSoundAlert.audioFilePaths` setting.
- One valid file is selected randomly and played.
- Debounce (`terminalErrorSoundAlert.debounceMs`) prevents rapid repeat playback.

## Configuration

Settings namespace: `terminalErrorSoundAlert`

- `audioFilePaths` (array): optional absolute paths to additional audio files.
- `audioFilePath` (string): deprecated single-file fallback.
- `debounceMs` (number): minimum milliseconds between alert sounds.
- `useShellExitCode` (boolean): enable/disable trigger on non-zero exit code.

Example settings:

```json
{
  "terminalErrorSoundAlert.useShellExitCode": true,
  "terminalErrorSoundAlert.debounceMs": 2000,
  "terminalErrorSoundAlert.audioFilePaths": [
    "/absolute/path/custom1.mp3",
    "/absolute/path/custom2.wav"
  ]
}
```

## Local Development Run (F5)

1. Open this folder in VS Code.
2. Put audio files in `audio/`.
3. Press `F5` to launch an Extension Development Host window.
4. In that new window, run command: `Terminal Error Sound Alert: Test Sound`.
5. Run a failing terminal command, for example:

```bash
ls /path/that/does-not-exist
```

If configured correctly, a random sound should play.

## Local Packaged Test (VSIX)

Build VSIX:

```bash
cd /home/clown/Desktop/faextension
npm install
npm run package
```

Install VSIX in VS Code:

1. Open Extensions panel.
2. Click `...` -> `Install from VSIX...`
3. Select: `terminal-error-sound-alert-0.0.2.vsix`
4. Reload VS Code.
5. Test via command palette and failing terminal command.

## Publish to VS Code Marketplace

Current publisher in manifest: `Sushant121280`

### Option A: CLI publish

```bash
cd /home/clown/Desktop/faextension
npx @vscode/vsce login Sushant121280
npm run publish
```

If version already exists:

```bash
npm version patch --no-git-tag-version
npm run package
npm run publish
```

### Option B: Manual upload (Marketplace UI)

1. Build package:

```bash
npm run package
```

2. Open Publisher page:
   - `https://marketplace.visualstudio.com/manage/publishers/Sushant121280`
3. Click `New extension` -> `Visual Studio Code`.
4. Upload generated `.vsix` file.

## Troubleshooting

- No sound on Linux with `.mp3`:
  Ensure `ffplay` or `cvlc` is installed.
- Test command works but terminal failures do not:
  Ensure terminal command actually exits non-zero.
- Upload rejected due to version:
  Increase `version` in `package.json` and rebuild.

## Possibilities / Future Improvements

- Per-workspace sound packs.
- Separate sounds for warning vs error exit codes.
- Volume control and mute toggle command.
- Status bar indicator for enabled/disabled alert state.
- Telemetry-free counters (how many alerts today).

## License

MIT (see `LICENSE`).
