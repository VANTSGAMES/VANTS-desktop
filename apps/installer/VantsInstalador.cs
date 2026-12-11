// VANTS — instalador web (estilo launcher).
// Ventana con arte, botón «Instalar» y «Opciones avanzadas». Al pulsar Instalar
// pide permisos de administrador (aviso de Windows), descarga la última versión
// de VANTS PC desde el espejo público feispla/Vants-Releases, comprueba su
// SHA-512 y ejecuta el instalador NSIS en silencio. Sin dependencias: se compila
// con el csc de .NET Framework 4.x que trae Windows (ver build.ps1).

using System;
using System.ComponentModel;
using System.Diagnostics;
using System.IO;
using System.Net;
using System.Reflection;
using System.Security.Cryptography;
using System.Security.Principal;
using System.Threading.Tasks;
using System.Windows;
using System.Windows.Controls;
using System.Windows.Controls.Primitives;
using System.Windows.Input;
using System.Windows.Media;
using System.Windows.Media.Effects;
using System.Windows.Media.Imaging;
using System.Windows.Shapes;

[assembly: AssemblyTitle("Install VANTS")]
[assembly: AssemblyProduct("VANTS")]
[assembly: AssemblyCompany("VANTS GAMES")]
[assembly: AssemblyCopyright("© VANTS GAMES")]
[assembly: AssemblyVersion("1.0.0.0")]
[assembly: AssemblyFileVersion("1.0.0.0")]

namespace Vants.Instalador
{
    public static class Programa
    {
        public static bool AbrirOpciones; // solo para pruebas: arranca con las opciones avanzadas abiertas
        public static string Prueba; // ruta del PNG de resultado en el modo de prueba
        public const string Espejo = "https://github.com/feispla/Vants-Releases/releases/latest/download/";

        [STAThread]
        public static int Main(string[] args)
        {
            ServicePointManager.SecurityProtocol = (SecurityProtocolType)3072 | (SecurityProtocolType)12288; // TLS 1.2 + 1.3
            string destino = null, captura = null;
            if (Array.IndexOf(args, "--abrir-opciones") >= 0) AbrirOpciones = true;
            for (int i = 0; i < args.Length - 1; i++)
            {
                if (args[i] == "--instalar") destino = args[i + 1];
                if (args[i] == "--captura") captura = args[i + 1]; // solo para pruebas: guarda la ventana en PNG
                if (args[i] == "--prueba-descarga") { destino = Programa.RutaPorDefecto(); Prueba = args[i + 1]; } // descarga y verifica, sin instalar
            }

            var app = new Application();
            var v = new Ventana(destino);
            if (captura != null)
                v.ContentRendered += (s, e) =>
                {
                    v.Dispatcher.BeginInvoke(new Action(() =>
                    {
                        v.GuardarCaptura(captura);
                        v.Close();
                    }), System.Windows.Threading.DispatcherPriority.ApplicationIdle);
                };
            return app.Run(v);
        }

        public static bool EsAdmin()
        {
            using (var id = WindowsIdentity.GetCurrent())
                return new WindowsPrincipal(id).IsInRole(WindowsBuiltInRole.Administrator);
        }

        public static string RutaPorDefecto()
        {
            return System.IO.Path.Combine(Environment.GetFolderPath(Environment.SpecialFolder.ProgramFiles), "VANTS");
        }
    }

    public class Ventana : Window
    {
        static readonly Color Rojo = Color.FromRgb(0xE8, 0x1F, 0x3A);
        static readonly Color RojoOscuro = Color.FromRgb(0xB0, 0x12, 0x28);

        readonly Grid capaInferior = new Grid();
        readonly Button botonInstalar;
        readonly TextBlock enlaceOpciones;
        readonly Border panelOpciones;
        readonly TextBox cajaRuta;
        readonly Border panelProgreso;
        readonly Border barraRelleno;
        readonly TextBlock textoEstado;
        readonly TextBlock textoPorcentaje;
        readonly TextBlock textoInfo;
        string rutaInstalada;

        public Ventana(string destinoElevado)
        {
            Title = "Instalar VANTS";
            Width = 880; Height = 500;
            WindowStyle = WindowStyle.None;
            ResizeMode = ResizeMode.NoResize;
            AllowsTransparency = true;
            Background = Brushes.Transparent;
            WindowStartupLocation = WindowStartupLocation.CenterScreen;
            UseLayoutRounding = true;
            TextOptions.SetTextFormattingMode(this, TextFormattingMode.Display);
            try { Icon = Recurso("icono.png"); } catch { }

            var raiz = new Grid { ClipToBounds = true };
            var marco = new Border
            {
                Background = new SolidColorBrush(Color.FromRgb(8, 8, 10)),
                BorderBrush = new SolidColorBrush(Color.FromArgb(90, 232, 31, 58)),
                BorderThickness = new Thickness(1),
                Child = raiz,
                Margin = new Thickness(14),
                Effect = new DropShadowEffect { BlurRadius = 24, ShadowDepth = 0, Opacity = 0.75, Color = Colors.Black }
            };
            Content = marco;
            Width += 28; Height += 28;
            raiz.MouseLeftButtonDown += (s, e) => { try { DragMove(); } catch { } };

            // Fondo: agente de VANTS a la izquierda, arena a la derecha, corte en diagonal
            raiz.Children.Add(new Image { Source = Recurso("arte.jpg"), Stretch = Stretch.UniformToFill });
            Decoraciones(raiz);

            var negra = new FontFamily("Segoe UI Black");
            var bahn = new FontFamily("Bahnschrift SemiBold, Segoe UI Semibold");
            var sombra = new DropShadowEffect { BlurRadius = 14, ShadowDepth = 0, Opacity = 0.9, Color = Colors.Black };

            // Logo arriba a la izquierda
            var logo = new TextBlock { FontFamily = negra, FontSize = 30, Margin = new Thickness(26, 22, 0, 0), HorizontalAlignment = HorizontalAlignment.Left, VerticalAlignment = VerticalAlignment.Top, Effect = sombra };
            logo.Inlines.Add(new System.Windows.Documents.Run("VANT") { Foreground = Brushes.White });
            logo.Inlines.Add(new System.Windows.Documents.Run("S") { Foreground = new SolidColorBrush(Rojo) });
            raiz.Children.Add(logo);

            // Minimizar y cerrar
            var botones = new StackPanel { Orientation = Orientation.Horizontal, HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Top, Margin = new Thickness(0, 8, 8, 0) };
            var minimizar = BotonVentana("\uE921"); minimizar.Click += (s, e) => WindowState = WindowState.Minimized;
            var cerrar = BotonVentana("\uE8BB"); cerrar.Click += (s, e) => Close();
            botones.Children.Add(minimizar); botones.Children.Add(cerrar);
            raiz.Children.Add(botones);

            // Sello de la editora, arriba a la derecha
            raiz.Children.Add(new Border
            {
                Background = Brushes.White, Padding = new Thickness(12, 4, 12, 4),
                HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Top, Margin = new Thickness(0, 50, 28, 0),
                Child = new TextBlock { Text = "VANTS GAMES", FontFamily = bahn, FontSize = 15, Foreground = new SolidColorBrush(Color.FromRgb(8, 8, 10)) }
            });

            // Título centrado
            var titulo = new StackPanel { HorizontalAlignment = HorizontalAlignment.Center, VerticalAlignment = VerticalAlignment.Top, Margin = new Thickness(0, 58, 0, 0), Effect = sombra };
            var nombre = new TextBlock { FontFamily = negra, FontSize = 50, HorizontalAlignment = HorizontalAlignment.Center };
            nombre.Inlines.Add(new System.Windows.Documents.Run("VANTS ") { Foreground = Brushes.White });
            nombre.Inlines.Add(new System.Windows.Documents.Run("PC") { Foreground = new SolidColorBrush(Rojo) });
            titulo.Children.Add(nombre);
            titulo.Children.Add(new TextBlock { Text = "INSTALLER / INSTALADOR", FontFamily = bahn, FontSize = 19, Foreground = Brushes.White, HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, -4, 0, 0) });
            titulo.Children.Add(new Border
            {
                Background = new SolidColorBrush(Color.FromArgb(200, 8, 8, 10)), BorderBrush = new SolidColorBrush(Rojo), BorderThickness = new Thickness(1),
                Padding = new Thickness(12, 3, 12, 4), Margin = new Thickness(0, 10, 0, 0), HorizontalAlignment = HorizontalAlignment.Center,
                Child = new TextBlock { Text = "PARA VALORANT Y CS2", FontFamily = bahn, FontSize = 13, Foreground = Brushes.White }
            });
            raiz.Children.Add(titulo);

            // «+ CLIPPER» en el lado derecho (como el logo del segundo juego)
            raiz.Children.Add(new TextBlock
            {
                Text = "+ CLIPPER", FontFamily = new FontFamily("Bahnschrift"), FontWeight = FontWeights.Bold, FontStyle = FontStyles.Italic, FontSize = 30,
                Foreground = new SolidColorBrush(Color.FromRgb(0xFF, 0x7A, 0x1A)),
                HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(0, 60, 30, 0), Effect = sombra
            });

            // Parte inferior centrada
            capaInferior.VerticalAlignment = VerticalAlignment.Bottom;
            capaInferior.HorizontalAlignment = HorizontalAlignment.Center;
            capaInferior.Width = 400;
            capaInferior.Margin = new Thickness(0, 0, 0, 22);
            raiz.Children.Add(capaInferior);
            var pila = new StackPanel();
            capaInferior.Children.Add(pila);

            botonInstalar = new Button
            {
                Content = "Instalar", Width = 300, Height = 68, Cursor = Cursors.Hand,
                FontFamily = bahn, FontSize = 22, Foreground = Brushes.White, Template = PlantillaBoton(),
                Effect = new DropShadowEffect { BlurRadius = 22, ShadowDepth = 0, Opacity = 0.55, Color = Rojo }
            };
            botonInstalar.Click += AlPulsarInstalar;
            pila.Children.Add(botonInstalar);

            // Progreso (sustituye al botón mientras instala)
            barraRelleno = new Border { Background = new SolidColorBrush(Rojo), HorizontalAlignment = HorizontalAlignment.Left, Width = 0, CornerRadius = new CornerRadius(3) };
            textoEstado = new TextBlock { Foreground = Brushes.White, FontSize = 14, FontFamily = new FontFamily("Bahnschrift, Segoe UI"), Margin = new Thickness(0, 0, 0, 10) };
            textoPorcentaje = new TextBlock { Foreground = new SolidColorBrush(Rojo), FontSize = 14, FontFamily = bahn, HorizontalAlignment = HorizontalAlignment.Right };
            var cabProgreso = new Grid(); cabProgreso.Children.Add(textoEstado); cabProgreso.Children.Add(textoPorcentaje);
            var pista = new Border { Height = 8, CornerRadius = new CornerRadius(4), Background = new SolidColorBrush(Color.FromArgb(60, 255, 255, 255)), Child = barraRelleno };
            var pilaProgreso = new StackPanel { Margin = new Thickness(0, 10, 0, 18) };
            pilaProgreso.Children.Add(cabProgreso); pilaProgreso.Children.Add(pista);
            panelProgreso = new Border { Child = pilaProgreso, Visibility = Visibility.Collapsed, Effect = sombra };
            pila.Children.Add(panelProgreso);

            enlaceOpciones = new TextBlock
            {
                Text = "OPCIONES AVANZADAS", Foreground = Brushes.White, FontFamily = bahn, FontSize = 14,
                Cursor = Cursors.Hand, HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 14, 0, 0), Effect = sombra
            };
            enlaceOpciones.MouseEnter += (s, e) => enlaceOpciones.Foreground = new SolidColorBrush(Rojo);
            enlaceOpciones.MouseLeave += (s, e) => enlaceOpciones.Foreground = Brushes.White;
            // Opciones avanzadas abre directamente la ventana de Windows para elegir la carpeta
            enlaceOpciones.MouseLeftButtonUp += (s, e) => ElegirCarpeta();
            pila.Children.Add(enlaceOpciones);
            pila.Children.Add(textoInfo = new TextBlock
            {
                Text = "VANTS PC + Clipper   |   Descarga aprox. 160 MB", FontFamily = new FontFamily("Bahnschrift, Segoe UI"), FontSize = 13,
                Foreground = new SolidColorBrush(Color.FromRgb(0xC9, 0xC9, 0xD1)), HorizontalAlignment = HorizontalAlignment.Center, Margin = new Thickness(0, 6, 0, 0), Effect = sombra
            });

            // Opciones avanzadas: carpeta de instalación
            cajaRuta = new TextBox
            {
                Text = destinoElevado ?? Programa.RutaPorDefecto(),
                Background = new SolidColorBrush(Color.FromArgb(220, 20, 20, 24)), Foreground = Brushes.White,
                BorderBrush = new SolidColorBrush(Color.FromArgb(120, 255, 255, 255)), CaretBrush = Brushes.White,
                Padding = new Thickness(8, 6, 8, 6), FontSize = 13, VerticalContentAlignment = VerticalAlignment.Center
            };
            var examinar = new Button { Content = "Examinar", Margin = new Thickness(8, 0, 0, 0), Cursor = Cursors.Hand, Foreground = Brushes.White, FontSize = 13, Template = PlantillaSecundaria() };
            examinar.Click += (s, e) =>
            {
                using (var d = new System.Windows.Forms.FolderBrowserDialog { Description = "Carpeta donde instalar VANTS", SelectedPath = cajaRuta.Text })
                    if (d.ShowDialog() == System.Windows.Forms.DialogResult.OK)
                        cajaRuta.Text = d.SelectedPath.EndsWith("VANTS", StringComparison.OrdinalIgnoreCase) ? d.SelectedPath : System.IO.Path.Combine(d.SelectedPath, "VANTS");
            };
            var filaRuta = new DockPanel();
            DockPanel.SetDock(examinar, Dock.Right);
            filaRuta.Children.Add(examinar); filaRuta.Children.Add(cajaRuta);
            var pilaOpc = new StackPanel();
            pilaOpc.Children.Add(new TextBlock { Text = "CARPETA DE INSTALACIÓN", Foreground = Brushes.White, FontFamily = bahn, FontSize = 13 });
            pilaOpc.Children.Add(new TextBlock { Text = "Elige dónde se guardará VANTS en tu PC.", Foreground = new SolidColorBrush(Color.FromRgb(0xC9, 0xC9, 0xD1)), FontSize = 12, Margin = new Thickness(0, 2, 0, 8) });
            pilaOpc.Children.Add(filaRuta);
            var restablecer = new TextBlock { Text = "Usar la carpeta por defecto", Foreground = new SolidColorBrush(Rojo), FontSize = 12, Cursor = Cursors.Hand, Margin = new Thickness(0, 6, 0, 0) };
            restablecer.MouseLeftButtonUp += (s, e) => cajaRuta.Text = Programa.RutaPorDefecto();
            pilaOpc.Children.Add(restablecer);
            panelOpciones = new Border
            {
                Child = pilaOpc, Margin = new Thickness(0, 10, 0, 0), Padding = new Thickness(14, 10, 14, 10), Visibility = Visibility.Collapsed,
                Background = new SolidColorBrush(Color.FromArgb(225, 12, 12, 16)), BorderBrush = new SolidColorBrush(Color.FromArgb(110, 232, 31, 58)), BorderThickness = new Thickness(1)
            };
            pila.Children.Add(panelOpciones);

            if (destinoElevado != null)
                Loaded += async (s, e) => await Instalar(destinoElevado);
        }

        void ElegirCarpeta()
        {
            using (var d = new System.Windows.Forms.FolderBrowserDialog
            {
                Description = "Elige la carpeta donde se instalará VANTS",
                SelectedPath = System.IO.Path.GetDirectoryName(cajaRuta.Text.TrimEnd('\\')) ?? cajaRuta.Text,
                ShowNewFolderButton = true
            })
            {
                if (d.ShowDialog() != System.Windows.Forms.DialogResult.OK) return;
                cajaRuta.Text = d.SelectedPath.TrimEnd('\\').EndsWith("VANTS", StringComparison.OrdinalIgnoreCase)
                    ? d.SelectedPath : System.IO.Path.Combine(d.SelectedPath, "VANTS");
                textoInfo.Text = "Se instalará en: " + cajaRuta.Text;
            }
        }

        // ── Instalación ────────────────────────────────────────────────

        void AlPulsarInstalar(object sender, RoutedEventArgs e)
        {
            if (rutaInstalada != null) { Abrir(rutaInstalada); Close(); return; }
            string destino = cajaRuta.Text.Trim();
            if (destino.Length == 0) destino = Programa.RutaPorDefecto();
            if (Programa.EsAdmin()) { var t = Instalar(destino); return; }
            try
            {
                Process.Start(new ProcessStartInfo
                {
                    FileName = Assembly.GetExecutingAssembly().Location,
                    Arguments = "--instalar \"" + destino.TrimEnd('\\') + "\"",
                    Verb = "runas",
                    UseShellExecute = true
                });
                Close();
            }
            catch (Win32Exception ex)
            {
                // 1223: el usuario dijo «No» en el aviso de Windows; no hacemos nada.
                if (ex.NativeErrorCode != 1223) MessageBox.Show(this, ex.Message, "VANTS", MessageBoxButton.OK, MessageBoxImage.Warning);
            }
        }

        async Task Instalar(string destino)
        {
            botonInstalar.Visibility = Visibility.Collapsed;
            enlaceOpciones.Visibility = Visibility.Collapsed;
            panelOpciones.Visibility = Visibility.Collapsed;
            panelProgreso.Visibility = Visibility.Visible;
            string temporal = null;
            try
            {
                Estado("Buscando la última versión…", -1);
                string yml;
                using (var wc = Cliente()) yml = await wc.DownloadStringTaskAsync(Programa.Espejo + "latest.yml");
                string version = Campo(yml, "version"), archivo = Campo(yml, "path"), sha = Campo(yml, "sha512");
                if (archivo == null || sha == null) throw new Exception("No se pudo leer la versión publicada.");

                temporal = System.IO.Path.Combine(System.IO.Path.GetTempPath(), "VANTS-" + Guid.NewGuid().ToString("N").Substring(0, 8) + ".exe");
                using (var wc = Cliente())
                {
                    wc.DownloadProgressChanged += (s, e) =>
                    {
                        double mb = e.BytesReceived / 1048576.0, total = e.TotalBytesToReceive / 1048576.0;
                        Estado(string.Format("Descargando VANTS {0} · {1:0} / {2:0} MB", version, mb, total), e.ProgressPercentage / 100.0);
                    };
                    await wc.DownloadFileTaskAsync(new Uri(Programa.Espejo + archivo), temporal);
                }

                Estado("Comprobando el archivo…", 1);
                string calculado = await Task.Run(() =>
                {
                    using (var f = File.OpenRead(temporal)) using (var h = SHA512.Create()) return Convert.ToBase64String(h.ComputeHash(f));
                });
                if (calculado != sha) throw new Exception("El archivo descargado no coincide con la versión publicada. Inténtalo de nuevo.");

                if (Programa.Prueba != null)
                {
                    Estado("Prueba: VANTS " + version + " descargado y verificado", 1);
                    GuardarCaptura(Programa.Prueba); Close(); return;
                }
                Estado("Instalando VANTS " + version + "…", -1);
                string dir = destino.TrimEnd('\\');
                int codigo = await Task.Run(() =>
                {
                    var p = Process.Start(new ProcessStartInfo { FileName = temporal, Arguments = "/S /D=" + dir, UseShellExecute = false });
                    p.WaitForExit();
                    return p.ExitCode;
                });
                if (codigo != 0) throw new Exception("El instalador terminó con el código " + codigo + ".");

                rutaInstalada = System.IO.Path.Combine(dir, "VANTS.exe");
                Estado("VANTS " + version + " está instalado", 1);
                textoPorcentaje.Text = "✓";
                botonInstalar.Content = "Jugar";
                botonInstalar.Visibility = Visibility.Visible;
            }
            catch (Exception ex)
            {
                panelProgreso.Visibility = Visibility.Collapsed;
                botonInstalar.Content = "Reintentar";
                botonInstalar.Visibility = Visibility.Visible;
                enlaceOpciones.Visibility = Visibility.Visible;
                if (Programa.Prueba != null) { File.WriteAllText(Programa.Prueba + ".error.txt", ex.ToString()); Close(); return; }
                MessageBox.Show(this, ex.Message, "VANTS", MessageBoxButton.OK, MessageBoxImage.Warning);
            }
            finally
            {
                try { if (temporal != null && File.Exists(temporal)) File.Delete(temporal); } catch { }
            }
        }

        public void GuardarCaptura(string ruta)
        {
            var el = (FrameworkElement)((Border)Content).Child;
            el.UpdateLayout();
            var rtb = new RenderTargetBitmap((int)el.ActualWidth * 2, (int)el.ActualHeight * 2, 192, 192, PixelFormats.Pbgra32);
            rtb.Render(el);
            var enc = new PngBitmapEncoder(); enc.Frames.Add(BitmapFrame.Create(rtb));
            using (var f = File.Create(ruta)) enc.Save(f);
        }

        // Abre VANTS sin permisos de administrador (a través del Explorador).
        static void Abrir(string exe)
        {
            try { Process.Start("explorer.exe", "\"" + exe + "\""); } catch { }
        }

        void Estado(string texto, double fraccion)
        {
            textoEstado.Text = texto;
            if (fraccion < 0) { textoPorcentaje.Text = ""; return; }
            textoPorcentaje.Text = Math.Round(fraccion * 100) + "%";
            double ancho = ((FrameworkElement)barraRelleno.Parent).ActualWidth;
            barraRelleno.Width = Math.Max(0, ancho * fraccion);
        }

        static WebClient Cliente()
        {
            var wc = new WebClient();
            wc.Headers.Add("User-Agent", "VANTS-Instalador/1.0");
            return wc;
        }

        static string Campo(string yml, string clave)
        {
            foreach (var linea in yml.Split('\n'))
            {
                var l = linea.TrimEnd('\r');
                if (l.StartsWith(clave + ":")) return l.Substring(clave.Length + 1).Trim().Trim('\'', '"');
            }
            return null;
        }

        // ── Aspecto ───────────────────────────────────────────────────

        static ImageSource Recurso(string nombre)
        {
            var s = Assembly.GetExecutingAssembly().GetManifestResourceStream(nombre);
            var b = new BitmapImage();
            b.BeginInit(); b.StreamSource = s; b.CacheOption = BitmapCacheOption.OnLoad; b.EndInit();
            return b;
        }

        void Decoraciones(Grid raiz)
        {
            var rojo = new SolidColorBrush(Rojo);
            Action<HorizontalAlignment, VerticalAlignment, Thickness, double, double> cuadro = (h, v, m, w, alto) =>
                raiz.Children.Add(new Rectangle { Fill = rojo, Width = w, Height = alto, HorizontalAlignment = h, VerticalAlignment = v, Margin = m, IsHitTestVisible = false });
            // Puntos y barras del lado izquierdo, como en el diseño
            cuadro(HorizontalAlignment.Left, VerticalAlignment.Top, new Thickness(330, 32, 0, 0), 5, 5);
            cuadro(HorizontalAlignment.Left, VerticalAlignment.Top, new Thickness(340, 32, 0, 0), 5, 5);
            cuadro(HorizontalAlignment.Left, VerticalAlignment.Top, new Thickness(330, 42, 0, 0), 5, 5);
            cuadro(HorizontalAlignment.Left, VerticalAlignment.Top, new Thickness(340, 42, 0, 0), 5, 5);
            cuadro(HorizontalAlignment.Left, VerticalAlignment.Top, new Thickness(28, 130, 0, 0), 5, 5);
            cuadro(HorizontalAlignment.Left, VerticalAlignment.Top, new Thickness(38, 130, 0, 0), 5, 5);
            cuadro(HorizontalAlignment.Left, VerticalAlignment.Bottom, new Thickness(28, 0, 0, 60), 5, 5);
            cuadro(HorizontalAlignment.Left, VerticalAlignment.Bottom, new Thickness(28, 0, 0, 34), 60, 2);
            // Emblema de VANTS en un cuadro rojo (a la izquierda, a media altura)
            raiz.Children.Add(new Border
            {
                Width = 40, Height = 40, Background = rojo,
                HorizontalAlignment = HorizontalAlignment.Left, VerticalAlignment = VerticalAlignment.Center,
                Margin = new Thickness(28, 60, 0, 0), IsHitTestVisible = false,
                Child = new Image { Source = Recurso("icono.png"), Margin = new Thickness(6) }
            });
            cuadro(HorizontalAlignment.Left, VerticalAlignment.Center, new Thickness(28, 120, 0, 0), 40, 3);
            // Líneas finas del lado derecho
            var linea = new SolidColorBrush(Color.FromArgb(90, 255, 255, 255));
            raiz.Children.Add(new Rectangle { Fill = linea, Width = 1, Height = 150, HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Top, Margin = new Thickness(0, 30, 250, 0), RenderTransform = new RotateTransform(28), IsHitTestVisible = false });
            raiz.Children.Add(new Rectangle { Fill = linea, Width = 1, Height = 150, HorizontalAlignment = HorizontalAlignment.Right, VerticalAlignment = VerticalAlignment.Center, Margin = new Thickness(0, 0, 40, 0), RenderTransform = new RotateTransform(28), IsHitTestVisible = false });
        }

        static Button BotonVentana(string glifo)
        {
            var b = new Button
            {
                Content = glifo, Width = 34, Height = 30, Cursor = Cursors.Hand,
                FontFamily = new FontFamily("Segoe MDL2 Assets, Segoe Fluent Icons"), FontSize = 11,
                Foreground = Brushes.White
            };
            var plantilla = new ControlTemplate(typeof(Button));
            var fondo = new FrameworkElementFactory(typeof(Border), "fondo");
            fondo.SetValue(Border.BackgroundProperty, Brushes.Transparent);
            var cp = new FrameworkElementFactory(typeof(ContentPresenter));
            cp.SetValue(HorizontalAlignmentProperty, HorizontalAlignment.Center);
            cp.SetValue(VerticalAlignmentProperty, VerticalAlignment.Center);
            fondo.AppendChild(cp);
            plantilla.VisualTree = fondo;
            var t = new Trigger { Property = UIElement.IsMouseOverProperty, Value = true };
            t.Setters.Add(new Setter(Border.BackgroundProperty, new SolidColorBrush(Color.FromArgb(60, 255, 255, 255)), "fondo"));
            plantilla.Triggers.Add(t);
            b.Template = plantilla;
            return b;
        }

        static ControlTemplate PlantillaBoton()
        {
            var plantilla = new ControlTemplate(typeof(Button));
            var fondo = new FrameworkElementFactory(typeof(Border), "fondo");
            fondo.SetValue(Border.BackgroundProperty, new SolidColorBrush(Rojo));
            fondo.SetValue(Border.CornerRadiusProperty, new CornerRadius(12));
            var cp = new FrameworkElementFactory(typeof(ContentPresenter));
            cp.SetValue(HorizontalAlignmentProperty, HorizontalAlignment.Center);
            cp.SetValue(VerticalAlignmentProperty, VerticalAlignment.Center);
            fondo.AppendChild(cp);
            plantilla.VisualTree = fondo;
            var encima = new Trigger { Property = UIElement.IsMouseOverProperty, Value = true };
            encima.Setters.Add(new Setter(Border.BackgroundProperty, new SolidColorBrush(Color.FromRgb(0xFF, 0x33, 0x4E)), "fondo"));
            var pulsado = new Trigger { Property = ButtonBase.IsPressedProperty, Value = true };
            pulsado.Setters.Add(new Setter(Border.BackgroundProperty, new SolidColorBrush(RojoOscuro), "fondo"));
            plantilla.Triggers.Add(encima); plantilla.Triggers.Add(pulsado);
            return plantilla;
        }

        static ControlTemplate PlantillaSecundaria()
        {
            var plantilla = new ControlTemplate(typeof(Button));
            var fondo = new FrameworkElementFactory(typeof(Border), "fondo");
            fondo.SetValue(Border.BackgroundProperty, new SolidColorBrush(Color.FromArgb(60, 255, 255, 255)));
            fondo.SetValue(Border.PaddingProperty, new Thickness(12, 0, 12, 0));
            var cp = new FrameworkElementFactory(typeof(ContentPresenter));
            cp.SetValue(VerticalAlignmentProperty, VerticalAlignment.Center);
            fondo.AppendChild(cp);
            plantilla.VisualTree = fondo;
            var encima = new Trigger { Property = UIElement.IsMouseOverProperty, Value = true };
            encima.Setters.Add(new Setter(Border.BackgroundProperty, new SolidColorBrush(Color.FromArgb(110, 232, 31, 58)), "fondo"));
            plantilla.Triggers.Add(encima);
            return plantilla;
        }
    }
}
