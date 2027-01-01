import { ChildProcessWithoutNullStreams, spawn } from 'child_process';

export interface TabTrackEvent {
  visible: boolean;
  rect: { x: number; y: number; width: number; height: number } | null;
}

const PS_SCRIPT = `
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

$sb = New-Object System.Text.StringBuilder 256
$lastLine = ""

while ($true) {
  $hwnd = [LFWin32]::GetForegroundWindow()
  $sb.Length = 0 | Out-Null
  [void][LFWin32]::GetWindowText($hwnd, $sb, 256)
  $title = $sb.ToString()

  $isLol = $title -like "*League of Legends (TM) Client*"
  $tabDown = ([LFWin32]::GetAsyncKeyState(0x09) -band 0x8000) -ne 0

  if ($isLol -and $tabDown) {
    $rect = New-Object LFWin32+RECT
    [void][LFWin32]::GetWindowRect($hwnd, [ref]$rect)
    $w = [Math]::Max(1, $rect.Right - $rect.Left)
    $h = [Math]::Max(1, $rect.Bottom - $rect.Top)
    $line = '{"visible":true,"rect":{"x":' + $rect.Left + ',"y":' + $rect.Top + ',"width":' + $w + ',"height":' + $h + '}}'
  } else {
    $line = '{"visible":false,"rect":null}'
  }

  if ($line -ne $lastLine) {
    $lastLine = $line
    [Console]::Out.WriteLine($line)
    [Console]::Out.Flush()
  }

  Start-Sleep -Milliseconds 30
}
`;

export class TabTracker {
  private proc: ChildProcessWithoutNullStreams | null = null;
  private buffer = '';
  private onEvent: (ev: TabTrackEvent) => void;

  constructor(onEvent: (ev: TabTrackEvent) => void) {
    this.onEvent = onEvent;
  }

  start(): void {
    if (this.proc || process.platform !== 'win32') return;
    try {
      this.proc = spawn(
        'powershell.exe',
        ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-WindowStyle', 'Hidden', '-Command', PS_SCRIPT],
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
              const ev = JSON.parse(line) as TabTrackEvent;
              this.onEvent(ev);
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
    this.onEvent({ visible: false, rect: null });
  }
}
