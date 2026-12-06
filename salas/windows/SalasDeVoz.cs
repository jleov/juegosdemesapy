// Salas de Voz para Windows: instalador y lanzador.
// La primera vez se instala en %LOCALAPPDATA%\SalasDeVoz (sin pedir permisos de administrador),
// crea los accesos directos y se agrega a «Aplicaciones instaladas» para poder desinstalarla.
// Después abre la sala en su propia ventana con el navegador de la PC (Chrome, Brave o Edge),
// así funcionan el micrófono, compartir pantalla y la música con la sesión de YouTube de siempre.
// Compilar: compilar.ps1
using System;
using System.Diagnostics;
using System.IO;
using System.Reflection;
using System.Windows.Forms;
using Microsoft.Win32;

[assembly: AssemblyTitle("Salas de Voz")]
[assembly: AssemblyProduct("Salas de Voz")]
[assembly: AssemblyCompany("Juegos PY")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

static class SalasDeVoz
{
    const string NOMBRE = "Salas de Voz";
    const string URL = "https://juegospy.com/salas/?app=win";
    const string CLAVE = @"Software\Microsoft\Windows\CurrentVersion\Uninstall\SalasDeVoz";

    static string Carpeta { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData), "SalasDeVoz"); } }
    static string ExeInstalado { get { return Path.Combine(Carpeta, "SalasDeVoz.exe"); } }
    static string Escritorio { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.DesktopDirectory), NOMBRE + ".lnk"); } }
    static string Inicio { get { return Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.Programs), NOMBRE + ".lnk"); } }

    [STAThread]
    static void Main(string[] args)
    {
        Application.EnableVisualStyles();
        string a = args.Length > 0 ? args[0].ToLowerInvariant() : "";
        try
        {
            if (a == "/desinstalar") { Desinstalar(args.Length > 1 && args[1] == "/silencio"); return; }
            string yo = Assembly.GetExecutingAssembly().Location;
            bool instalado = string.Equals(Path.GetFullPath(yo), Path.GetFullPath(ExeInstalado), StringComparison.OrdinalIgnoreCase);
            if (!instalado)
            {
                Instalar(yo);
                if (a == "/sinabrir") return;
                MessageBox.Show("¡Listo! Salas de Voz quedó instalada.\n\nTenés el ícono en el escritorio y en el menú Inicio. Ahora se abre la sala.",
                    NOMBRE, MessageBoxButtons.OK, MessageBoxIcon.Information);
            }
            Abrir();
        }
        catch (Exception e)
        {
            MessageBox.Show("No se pudo completar: " + e.Message, NOMBRE, MessageBoxButtons.OK, MessageBoxIcon.Warning);
        }
    }

    static void Instalar(string yo)
    {
        Directory.CreateDirectory(Carpeta);
        File.Copy(yo, ExeInstalado, true);
        Acceso(Escritorio);
        Acceso(Inicio);
        using (RegistryKey k = Registry.CurrentUser.CreateSubKey(CLAVE))
        {
            k.SetValue("DisplayName", NOMBRE);
            k.SetValue("DisplayIcon", ExeInstalado);
            k.SetValue("DisplayVersion", "1.0");
            k.SetValue("Publisher", "Juegos PY");
            k.SetValue("URLInfoAbout", "https://juegospy.com/salas/");
            k.SetValue("InstallLocation", Carpeta);
            k.SetValue("UninstallString", "\"" + ExeInstalado + "\" /desinstalar");
            k.SetValue("QuietUninstallString", "\"" + ExeInstalado + "\" /desinstalar /silencio");
            k.SetValue("NoModify", 1, RegistryValueKind.DWord);
            k.SetValue("NoRepair", 1, RegistryValueKind.DWord);
            k.SetValue("EstimatedSize", (int)(new FileInfo(ExeInstalado).Length / 1024) + 1, RegistryValueKind.DWord);
        }
    }

    static void Acceso(string lnk)
    {
        Type t = Type.GetTypeFromProgID("WScript.Shell");
        dynamic sh = Activator.CreateInstance(t);
        dynamic s = sh.CreateShortcut(lnk);
        s.TargetPath = ExeInstalado;
        s.WorkingDirectory = Carpeta;
        s.IconLocation = ExeInstalado + ",0";
        s.Description = "Hablá con tus amigos, compartí pantalla y escuchen música juntos";
        s.Save();
    }

    static void Desinstalar(bool silencio)
    {
        if (!silencio && MessageBox.Show("¿Desinstalar Salas de Voz de esta PC?", NOMBRE, MessageBoxButtons.YesNo, MessageBoxIcon.Question) != DialogResult.Yes) return;
        foreach (string f in new[] { Escritorio, Inicio }) { try { if (File.Exists(f)) File.Delete(f); } catch { } }
        try { Registry.CurrentUser.DeleteSubKeyTree(CLAVE, false); } catch { }
        // el programa no se puede borrar a sí mismo mientras corre: lo borra una consola apenas se cierra
        try
        {
            Process.Start(new ProcessStartInfo("cmd.exe", "/c ping 127.0.0.1 -n 3 > nul & rmdir /s /q \"" + Carpeta + "\"")
            { CreateNoWindow = true, UseShellExecute = false, WindowStyle = ProcessWindowStyle.Hidden });
        }
        catch { }
        if (!silencio) MessageBox.Show("Salas de Voz se desinstaló.", NOMBRE, MessageBoxButtons.OK, MessageBoxIcon.Information);
    }

    // abre la sala como app (ventana propia, sin pestañas ni barra de direcciones)
    static void Abrir()
    {
        string nav = Navegador();
        if (nav != null)
        {
            Process.Start(new ProcessStartInfo(nav, "--app=\"" + URL + "\"") { UseShellExecute = false });
            return;
        }
        Process.Start(new ProcessStartInfo(URL) { UseShellExecute = true });   // sin Chrome/Brave/Edge: el navegador de siempre
    }

    // primero el navegador predeterminado (ahí está la sesión de YouTube Premium), si es Chrome, Brave o Edge
    static string Navegador()
    {
        string pf = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles);
        string pf86 = Environment.GetFolderPath(Environment.SpecialFolder.ProgramFilesX86);
        string local = Environment.GetFolderPath(Environment.SpecialFolder.LocalApplicationData);
        string[] chrome = { Path.Combine(pf, @"Google\Chrome\Application\chrome.exe"), Path.Combine(pf86, @"Google\Chrome\Application\chrome.exe"), Path.Combine(local, @"Google\Chrome\Application\chrome.exe") };
        string[] brave = { Path.Combine(pf, @"BraveSoftware\Brave-Browser\Application\brave.exe"), Path.Combine(pf86, @"BraveSoftware\Brave-Browser\Application\brave.exe"), Path.Combine(local, @"BraveSoftware\Brave-Browser\Application\brave.exe") };
        string[] edge = { Path.Combine(pf86, @"Microsoft\Edge\Application\msedge.exe"), Path.Combine(pf, @"Microsoft\Edge\Application\msedge.exe") };
        string pred = "";
        try
        {
            using (RegistryKey k = Registry.CurrentUser.OpenSubKey(@"Software\Microsoft\Windows\Shell\Associations\UrlAssociations\https\UserChoice"))
                if (k != null) pred = (k.GetValue("ProgId") as string ?? "").ToLowerInvariant();
        }
        catch { }
        string[][] orden;
        if (pred.StartsWith("brave")) orden = new[] { brave, chrome, edge };
        else if (pred.StartsWith("msedge")) orden = new[] { edge, chrome, brave };
        else orden = new[] { chrome, brave, edge };
        foreach (string[] lista in orden) foreach (string p in lista) if (File.Exists(p)) return p;
        return null;
    }
}
