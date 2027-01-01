import { ChildProcessWithoutNullStreams, spawn } from 'child_process';

export interface WinRect {
  x: number;
  y: number;
  width: number;
  height: number;
}

export interface TabTrackEvent {
  type: 'tab';
  visible: boolean;
  rect: WinRect | null;
}

export interface HotkeyTrackEvent {
  type: 'hotkey';
  isLol: boolean;
  isOverlay: boolean;
  rect: WinRect | null;
}

export type InputTrackEvent = TabTrackEvent | HotkeyTrackEvent;

function parseAcceleratorToVk(hotkey: string): { modVk: number; keyVk: number } {
  const parts = String(hotkey || 'CommandOrControl+Z')
    .split('+')
    .map((p) => p.trim().toLowerCase());

  let modVk = 0;
  let keyVk = 0x5a; // default Z

  for (const p of parts) {
    if (p === 'commandorcontrol' || p === 'ctrl' || p === 'control') modVk = 0x11; // VK_CONTROL
    else if (p === 'alt' || p === 'option') modVk = 0x12; // VK_MENU
    else if (p === 'shift') modVk = 0x10; // VK_SHIFT
    else if (p.length === 1 && p >= 'a' && p <= 'z') keyVk = p.toUpperCase().charCodeAt(0);
    else if (p.length === 1 && p >= '0' && p <= '9') keyVk = p.charCodeAt(0);
    else if (/^f([1-9]|1[0-2])$/.test(p)) keyVk = 0x6f + Number(p.slice(1)); // F1=0x70
  }

  return { modVk, keyVk };
}

function buildPsScript(modVk: number, keyVk: number): string {
  return `
Add-Type @"
using System;
using System.Text;
using System.Runtime.InteropServices;

public class LFWin32 {
  [StructLayout(LayoutKind.Sequential)]
  public struct RECT { public int Left; public int Top; public int Right; public int Bottom; }

  [DllImport("user32.dll")]
  public static extern short GetAsyncKeyState(int vKey);

  [DllImport("user32.dll")]
  public static extern IntPtr GetForegroundWindow();

  [DllImport("user32.dll", CharSet = CharSet.Unicode)]
  public static extern int GetWindowText(IntPtr hWnd, StringBuilder text, int count);

  [DllImport("user32.dll")]
  public static extern bool GetWindowRect(IntPtr hWnd, out RECT lpRect);

  [DllImport("user32.dll")]
  public static extern bool SetProcessDpiAwarenessContext(IntPtr dpiContext);
}
"@

try {
  [void][LFWin32]::SetProcessDpiAwarenessContext([IntPtr](-4))
} catch {}

$modVk = ${modVk}
$keyVk = ${keyVk}
$sb = New-Object System.Text.StringBuilder 256
$lastTabLine = ""
$prevHotkeyDown = $false

while ($true) {
  $hwnd = [LFWin32]::GetForegroundWindow()
  $sb.Length = 0 | Out-Null
  [void][LFWin32]::GetWindowText($hwnd, $sb, 256)
  $title = $sb.ToString()

  $isLol = $title -like "*League of Legends (TM) Client*"
  $isOverlay = $title -eq "LeagueFriendly Overlay"
  $tabDown = ([LFWin32]::GetAsyncKeyState(0x09) -band 0x8000) -ne 0

  if ($isLol -and $tabDown) {
    $rect = New-Object LFWin32+RECT
    [void][LFWin32]::GetWindowRect($hwnd, [ref]$rect)
    $w = [Math]::Max(1, $rect.Right - $rect.Left)
    $h = [Math]::Max(1, $rect.Bottom - $rect.Top)
    $tabLine = '{"type":"tab","visible":true,"rect":{"x":' + $rect.Left + ',"y":' + $rect.Top + ',"width":' + $w + ',"height":' + $h + '}}'
  } else {
    $tabLine = '{"type":"tab","visible":false,"rect":null}'
  }

  if ($tabLine -ne $lastTabLine) {
    $lastTabLine = $tabLine
    [Console]::Out.WriteLine($tabLine)
    [Console]::Out.Flush()
  }

  $modDown = ($modVk -eq 0) -or (([LFWin32]::GetAsyncKeyState($modVk) -band 0x8000) -ne 0)
  $keyDown = ([LFWin32]::GetAsyncKeyState($keyVk) -band 0x8000) -ne 0
  $hotkeyDown = $modDown -and $keyDown

  if ($hotkeyDown -and -not $prevHotkeyDown) {
    if ($isLol -or $isOverlay) {
      if ($isLol) {
        $rect = New-Object LFWin32+RECT
        [void][LFWin32]::GetWindowRect($hwnd, [ref]$rect)
        $w = [Math]::Max(1, $rect.Right - $rect.Left)
        $h = [Math]::Max(1, $rect.Bottom - $rect.Top)
        $hkLine = '{"type":"hotkey","isLol":true,"isOverlay":false,"rect":{"x":' + $rect.Left + ',"y":' + $rect.Top + ',"width":' + $w + ',"height":' + $h + '}}'
      } else {
        $hkLine = '{"type":"hotkey","isLol":false,"isOverlay":true,"rect":null}'
      }
      [Console]::Out.WriteLine($hkLine)
      [Console]::Out.Flush()
    }
  }
  $prevHotkeyDown = $hotkeyDown

  Start-Sleep -Milliseconds 30
}
`;
}

export class TabTracker {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private buffer = '';
  private hotkey = 'CommandOrControl+Z';
  private onTabEvent: (ev: TabTrackEvent) => void;
  private onHotkeyEvent: (ev: HotkeyTrackEvent) => void;

  constructor(
    onTabEvent: (ev: TabTrackEvent) => void,
    onHotkeyEvent?: (ev: HotkeyTrackEvent) => void
  ) {
    this.onTabEvent = onTabEvent;
    this.onHotkeyEvent = onHotkeyEvent || (() => {});
  }

  setHotkey(hotkey: string): void {
    const next = hotkey || 'CommandOrControl+Z';
    if (next === this.hotkey && this.proc) return;
    this.hotkey = next;
    if (this.proc) {
      this.stop();
      this.start();
    }
  }

  start(): void {
    if (this.proc || process.platform !== 'win32') return;
    try {
      const { modVk, keyVk } = parseAcceleratorToVk(this.hotkey);
      const script = buildPsScript(modVk, keyVk);
      this.proc = spawn(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', script],
        { stdio: ['pipe', 'pipe', 'pipe'], windowsHide: true }
      );
      this.proc.stdout.setEncoding('utf-8');
      this.proc.stdout.on('data', (chunk: string) => {
        this.buffer += chunk;
        let idx = this.buffer.indexOf('\n');
        while (idx !== -1) {
          const line = this.buffer.slice(0, idx).trim();
          this.buffer = this.buffer.slice(idx + 1);
          if (line.startsWith('{')) {
            try {
              const ev = JSON.parse(line) as InputTrackEvent;
              if (ev.type === 'hotkey') {
                this.onHotkeyEvent(ev);
              } else {
                this.onTabEvent({ type: 'tab', visible: Boolean(ev.visible), rect: ev.rect ?? null });
              }
            } catch {
              // Ignore malformed line
            }
          }
          idx = this.buffer.indexOf('\n');
        }
      });
      this.proc.on('exit', () => {
        this.proc = null;
      });
      this.proc.on('error', () => {
        this.proc = null;
      });
    } catch {
      this.proc = null;
    }
  }

  stop(): void {
    if (this.proc) {
      try {
        this.proc.kill();
      } catch {
        // Ignore
      }
      this.proc = null;
    }
    this.buffer = '';
    this.onTabEvent({ type: 'tab', visible: false, rect: null });
  }
}
