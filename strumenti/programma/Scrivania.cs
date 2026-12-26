// Una scrivania di Windows che non si vede (CreateDesktop): un programma avviato lì ha le sue finestre, il suo schermo intero e il
// suo fuoco, e chi sta usando il computer non si accorge di niente. La usa prova.mjs, attraverso scrivania.ps1. Le finestre di
// una scrivania si vedono e si comandano solo da un filo che le appartiene: per questo ogni comando ne apre uno (Dentro).
// (C# 5, quello che Windows PowerShell compila da sé)
using System; using System.Text; using System.Threading; using System.Collections.Generic; using System.Runtime.InteropServices;
public static class Scrivania {
  const string NOME = "relitto-collaudo";
  [DllImport("user32.dll", SetLastError = true, CharSet = CharSet.Unicode)] static extern IntPtr CreateDesktop(string n, IntPtr a, IntPtr b, int f, uint acc, IntPtr sa);
  [DllImport("user32.dll", SetLastError = true)] static extern bool SetThreadDesktop(IntPtr h);
  [StructLayout(LayoutKind.Sequential, CharSet = CharSet.Unicode)] struct SI { public int cb; public string r, desk, title; public int x, y, xs, ys, xc, yc, fill, flags; public short show, r2; public IntPtr r3, i, o, e; }
  [StructLayout(LayoutKind.Sequential)] struct PI { public IntPtr hp, ht; public int pid, tid; }
  [DllImport("kernel32.dll", SetLastError = true, CharSet = CharSet.Unicode)] static extern bool CreateProcess(string app, StringBuilder cmd, IntPtr pa, IntPtr ta, bool inh, uint fl, IntPtr env, string cwd, ref SI si, out PI pi);
  [DllImport("user32.dll")] static extern uint WaitForInputIdle(IntPtr h, uint ms);
  delegate bool EP(IntPtr h, IntPtr l);
  [DllImport("user32.dll")] static extern bool EnumWindows(EP p, IntPtr l);
  [DllImport("user32.dll")] static extern uint GetWindowThreadProcessId(IntPtr h, out uint p);
  [DllImport("user32.dll")] static extern bool IsWindowVisible(IntPtr h);
  [DllImport("user32.dll")] static extern bool IsIconic(IntPtr h);
  [DllImport("user32.dll", SetLastError = true)] static extern bool PostMessage(IntPtr h, uint m, IntPtr w, IntPtr l);
  [DllImport("user32.dll")] static extern bool ShowWindow(IntPtr h, int c);
  [DllImport("user32.dll", CharSet = CharSet.Unicode)] static extern int GetWindowText(IntPtr h, StringBuilder s, int n);
  [StructLayout(LayoutKind.Sequential)] struct R { public int l, t, r, b; }
  [StructLayout(LayoutKind.Sequential)] struct MI { public int cb; public R m, w; public uint f; }
  [DllImport("user32.dll")] static extern bool GetWindowRect(IntPtr h, out R r);
  [DllImport("dwmapi.dll")] static extern int DwmGetWindowAttribute(IntPtr h, int a, out R r, int n);
  [DllImport("user32.dll")] static extern IntPtr MonitorFromWindow(IntPtr h, uint f);
  [DllImport("user32.dll")] static extern bool GetMonitorInfo(IntPtr h, ref MI m);
  [DllImport("user32.dll")] static extern bool SetProcessDpiAwarenessContext(IntPtr v);
  static string Dentro(Func<string> f) {
    SetProcessDpiAwarenessContext(new IntPtr(-4));
    string r = null; var t = new Thread(() => { var h = CreateDesktop(NOME, IntPtr.Zero, IntPtr.Zero, 0, 0x10000000, IntPtr.Zero); if (!SetThreadDesktop(h)) { r = "scrivania: errore " + Marshal.GetLastWin32Error(); return; } r = f(); });
    t.Start(); t.Join(); return r;
  }
  static List<IntPtr> Di(uint pid) {
    var o = new List<IntPtr>();
    EnumWindows((h, x) => { uint p; GetWindowThreadProcessId(h, out p); var s = new StringBuilder(200); GetWindowText(h, s, 200); if (p == pid && s.ToString().StartsWith("Il Relitto Silente")) o.Add(h); return true; }, IntPtr.Zero);
    return o;
  }
  public static string Avvia(string exe) {
    CreateDesktop(NOME, IntPtr.Zero, IntPtr.Zero, 0, 0x10000000, IntPtr.Zero);
    var si = new SI(); si.cb = Marshal.SizeOf(typeof(SI)); si.desk = "WinSta0\\" + NOME; PI pi;
    if (!CreateProcess(exe, null, IntPtr.Zero, IntPtr.Zero, false, 0, IntPtr.Zero, null, ref si, out pi)) return "errore " + Marshal.GetLastWin32Error();
    // la scrivania vive finché qualcuno la tiene: chi se ne va prima che il programma ci sia entrato gliela toglie da sotto
    WaitForInputIdle(pi.hp, 15000);
    return pi.pid.ToString();
  }
  public static string Chiudi(uint pid) { return Dentro(() => { var d = Di(pid); foreach (var h in d) PostMessage(h, 0x10, IntPtr.Zero, IntPtr.Zero); return "chieste " + d.Count; }); }
  public static string Icona(uint pid) { return Dentro(() => { foreach (var h in Di(pid)) ShowWindow(h, 6); return "a icona"; }); }
  public static string Finestra(uint pid) { return Dentro(() => { var o = ""; foreach (var h in Di(pid)) { R r, v; GetWindowRect(h, out r); if (DwmGetWindowAttribute(h, 9, out v, 16) != 0) v = r; var m = new MI(); m.cb = Marshal.SizeOf(typeof(MI)); GetMonitorInfo(MonitorFromWindow(h, 2), ref m);
    o += "{\"visibile\":" + (IsWindowVisible(h) ? "true" : "false") + ",\"icona\":" + (IsIconic(h) ? "true" : "false") + ",\"finestra\":[" + v.l + "," + v.t + "," + v.r + "," + v.b + "],\"libero\":[" + m.w.l + "," + m.w.t + "," + m.w.r + "," + m.w.b + "],\"schermo\":[" + m.m.l + "," + m.m.t + "," + m.m.r + "," + m.m.b + "]}"; } return o; }); }
}
