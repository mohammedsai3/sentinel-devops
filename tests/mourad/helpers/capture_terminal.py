"""Capture réelle d'une fenêtre console Windows pendant l'exécution d'un script.

Usage:
    python tests/mourad/helpers/capture_terminal.py --script <script.ps1> --out <capture.png> --wait 6

Lance un véritable processus PowerShell visible, agrandit la fenêtre avec une police
lisible (Consolas 13x26), attend la fin du script (ou le délai demandé), puis réalise
une capture d'écran réelle via PIL.ImageGrab et recadre précisément sur la fenêtre
de console (sans bordure vide, sans couper le contenu).
"""

import argparse
import ctypes
import os
import subprocess
import time
from ctypes import wintypes

from PIL import Image, ImageChops, ImageGrab

user32 = ctypes.WinDLL("user32", use_last_error=True)
kernel32 = ctypes.WinDLL("kernel32", use_last_error=True)

FONT_HEADER = r"""
$OutputEncoding = [Console]::OutputEncoding = [System.Text.Encoding]::UTF8
Add-Type -TypeDefinition @"
using System;
using System.Runtime.InteropServices;
public class SentinelConsoleFont {
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)]
  public struct CONSOLE_FONT_INFOEX {
    public uint cbSize; public uint nFont; public short dwFontSizeX; public short dwFontSizeY;
    public uint FontFamily; public uint FontWeight;
    [MarshalAs(UnmanagedType.ByValTStr, SizeConst = 32)] public string FaceName;
  }
  [DllImport("kernel32.dll", SetLastError = true)] public static extern IntPtr GetStdHandle(int nStdHandle);
  [DllImport("kernel32.dll", SetLastError = true)] public static extern bool SetCurrentConsoleFontEx(IntPtr h, bool max, ref CONSOLE_FONT_INFOEX f);
  [DllImport("kernel32.dll", SetLastError = true)] public static extern bool SetConsoleScreenBufferSize(IntPtr h, COORD size);
  [DllImport("kernel32.dll", SetLastError = true)] public static extern bool SetConsoleWindowInfo(IntPtr h, bool absolute, ref SMALL_RECT rect);
  [StructLayout(LayoutKind.Sequential)] public struct COORD { public short X; public short Y; }
  [StructLayout(LayoutKind.Sequential)] public struct SMALL_RECT { public short Left; public short Top; public short Right; public short Bottom; }
}
"@
try {
  $h = [SentinelConsoleFont]::GetStdHandle(-11)
  $f = New-Object SentinelConsoleFont+CONSOLE_FONT_INFOEX
  $f.cbSize = [uint32][System.Runtime.InteropServices.Marshal]::SizeOf($f)
  $f.dwFontSizeX = __FONT_X__; $f.dwFontSizeY = __FONT_Y__
  $f.FontFamily = 0x36; $f.FontWeight = 400; $f.FaceName = 'Consolas'
  [SentinelConsoleFont]::SetCurrentConsoleFontEx($h, $false, [ref]$f) | Out-Null
  $buf = New-Object SentinelConsoleFont+COORD
  $buf.X = __COLS__; $buf.Y = __ROWS__
  [SentinelConsoleFont]::SetConsoleScreenBufferSize($h, $buf) | Out-Null
  $rect = New-Object SentinelConsoleFont+SMALL_RECT
  $rect.Left = 0; $rect.Top = 0; $rect.Right = (__COLS__ - 1); $rect.Bottom = (__ROWS__ - 1)
  [SentinelConsoleFont]::SetConsoleWindowInfo($h, $true, [ref]$rect) | Out-Null
} catch {}
try { $Host.UI.RawUI.WindowTitle = '__WINDOW_TITLE__' } catch {}
"""


def find_window_by_pid(pid):
    result = []

    @ctypes.WINFUNCTYPE(wintypes.BOOL, wintypes.HWND, wintypes.LPARAM)
    def enum_cb(hwnd, _):
        proc_id = wintypes.DWORD()
        user32.GetWindowThreadProcessId(hwnd, ctypes.byref(proc_id))
        if proc_id.value == pid and user32.IsWindowVisible(hwnd):
            rect = wintypes.RECT()
            user32.GetWindowRect(hwnd, ctypes.byref(rect))
            if rect.right - rect.left > 300 and rect.bottom - rect.top > 200:
                result.append((hwnd, (rect.left, rect.top, rect.right, rect.bottom)))
        return True

    user32.EnumWindows(enum_cb, 0)
    return result[0] if result else (None, None)


def trim_empty_borders(img, pad=10):
    """Retire uniquement les marges uniformes (fond de console) sans rogner le texte."""
    bg = img.getpixel((img.width - 3, img.height - 3))
    bg_img = Image.new("RGB", img.size, bg)
    diff = ImageChops.difference(img.convert("RGB"), bg_img)
    # Seuil tolérant aux légères variations de couleur de fond
    mask = diff.convert("L").point(lambda v: 255 if v > 12 else 0)
    bbox = mask.getbbox()
    if not bbox:
        return img
    left = max(0, bbox[0] - pad)
    top = max(0, bbox[1] - pad)
    right = min(img.width, bbox[2] + pad)
    bottom = min(img.height, bbox[3] + pad)
    return img.crop((left, top, right, bottom))


def grab_console(rect, out_path):
    img = ImageGrab.grab()
    if rect:
        left, top, right, bottom = rect
        left, top = max(0, left), max(0, top)
        right, bottom = min(img.width, right), min(img.height, bottom)
        cropped = img.crop((left, top, right, bottom))
    else:
        cropped = img
    cropped = trim_empty_borders(cropped)
    os.makedirs(os.path.dirname(os.path.abspath(out_path)), exist_ok=True)
    cropped.save(out_path)
    return cropped.size


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--script", required=True, help="Script PowerShell à exécuter dans la console visible")
    p.add_argument("--out", required=True, help="Chemin du PNG de sortie")
    p.add_argument("--wait", type=float, default=6, help="Attente en secondes avant capture")
    p.add_argument("--title", default="Sentinel DevOps - Capture QA Mourad")
    p.add_argument("--keep", action="store_true", help="Laisser la fenêtre ouverte après capture")
    p.add_argument("--full-desktop", action="store_true", help="Sauvegarder aussi le bureau complet")
    p.add_argument("--also-out", default=None, help="Chemin d'une seconde capture réelle sur la même fenêtre")
    p.add_argument("--second-wait", type=float, default=40, help="Délai avant la seconde capture")
    p.add_argument("--font-x", type=int, default=13)
    p.add_argument("--font-y", type=int, default=26)
    p.add_argument("--cols", type=int, default=108)
    p.add_argument("--rows", type=int, default=38)
    args = p.parse_args()

    script_path = os.path.abspath(args.script)
    with open(script_path, "r", encoding="utf-8") as fh:
        body = fh.read()

    wrapper = os.path.join(os.path.dirname(script_path), "_wrapper_" + os.path.basename(script_path))
    title = args.title.replace("'", "''")
    header = (FONT_HEADER.replace("__WINDOW_TITLE__", title)
              .replace("__FONT_X__", str(args.font_x))
              .replace("__FONT_Y__", str(args.font_y))
              .replace("__COLS__", str(args.cols))
              .replace("__ROWS__", str(args.rows)))
    with open(wrapper, "w", encoding="utf-8") as fh:
        fh.write(header)
        fh.write("\n")
        fh.write(body)
        fh.write("\n")

    cmd = [
        "powershell.exe",
        "-NoExit",
        "-NoProfile",
        "-ExecutionPolicy",
        "Bypass",
        "-File",
        wrapper,
    ]
    proc = subprocess.Popen(cmd, creationflags=subprocess.CREATE_NEW_CONSOLE)
    hwnd, rect = None, None
    for _ in range(12):
        time.sleep(0.5)
        hwnd, rect = find_window_by_pid(proc.pid)
        if hwnd:
            break
    if hwnd:
        user32.SetForegroundWindow(hwnd)
        time.sleep(0.6)
        _, rect = find_window_by_pid(proc.pid)

    time.sleep(max(0.5, args.wait - 1.5))

    if args.full_desktop:
        ImageGrab.grab().save(os.path.splitext(os.path.abspath(args.out))[0] + "_desktop.png")

    size = grab_console(rect, args.out)
    print(f"CAPTURE OK: {args.out} ({size[0]}x{size[1]}) pid={proc.pid}")

    if args.also_out:
        time.sleep(args.second_wait)
        size2 = grab_console(rect, args.also_out)
        print(f"CAPTURE OK: {args.also_out} ({size2[0]}x{size2[1]}) pid={proc.pid}")

    if not args.keep:
        subprocess.run(["taskkill", "/PID", str(proc.pid), "/F"], capture_output=True)


if __name__ == "__main__":
    main()
