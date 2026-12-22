using System;
using System.IO;
using System.Drawing;
using System.Drawing.Drawing2D;
using System.Drawing.Imaging;

namespace WZ
{
    public static class AssetGenerator
    {
        private static readonly Random Rng = new Random(20261215);

        private static Color A(int a, int r, int g, int b)
        {
            return Color.FromArgb(a, r, g, b);
        }

        private static Color RGB(int r, int g, int b)
        {
            return Color.FromArgb(255, r, g, b);
        }

        public static void Generate(string resourceRoot)
        {
            Directory.CreateDirectory(Path.Combine(resourceRoot, "img"));
            Directory.CreateDirectory(Path.Combine(resourceRoot, "ui"));
            Directory.CreateDirectory(Path.Combine(resourceRoot, "sound"));

            GenerateArena(Path.Combine(resourceRoot, "img", "arena.png"));
            GenerateHero(Path.Combine(resourceRoot, "img", "hero_ally.png"), false);
            GenerateHero(Path.Combine(resourceRoot, "img", "hero_enemy.png"), true);
            GenerateMinion(Path.Combine(resourceRoot, "img", "minion_ally.png"), false, false);
            GenerateMinion(Path.Combine(resourceRoot, "img", "minion_ally_ranged.png"), false, true);
            GenerateMinion(Path.Combine(resourceRoot, "img", "minion_enemy.png"), true, false);
            GenerateMinion(Path.Combine(resourceRoot, "img", "minion_enemy_ranged.png"), true, true);
            GenerateTower(Path.Combine(resourceRoot, "img", "tower_ally.png"), false);
            GenerateTower(Path.Combine(resourceRoot, "img", "tower_enemy.png"), true);
            GenerateCrystal(Path.Combine(resourceRoot, "img", "crystal_ally.png"), false);
            GenerateCrystal(Path.Combine(resourceRoot, "img", "crystal_enemy.png"), true);

            GenerateEffects(resourceRoot);
            GenerateIcons(Path.Combine(resourceRoot, "ui"));
            GeneratePanels(Path.Combine(resourceRoot, "ui"));
            GeneratePortraits(resourceRoot);
            GenerateSounds(Path.Combine(resourceRoot, "sound"));
        }

        private static Bitmap CreateBitmap(int w, int h)
        {
            Bitmap bmp = new Bitmap(w, h, PixelFormat.Format32bppArgb);
            using (Graphics g = Graphics.FromImage(bmp))
            {
                g.Clear(Color.Transparent);
            }
            return bmp;
        }

        private static Graphics CreateGraphics(Bitmap bmp)
        {
            Graphics g = Graphics.FromImage(bmp);
            g.SmoothingMode = SmoothingMode.AntiAlias;
            g.InterpolationMode = InterpolationMode.HighQualityBicubic;
            g.PixelOffsetMode = PixelOffsetMode.HighQuality;
            g.CompositingQuality = CompositingQuality.HighQuality;
            g.TextRenderingHint = System.Drawing.Text.TextRenderingHint.AntiAliasGridFit;
            return g;
        }

        private static void Save(Bitmap bmp, string path)
        {
            bmp.Save(path, ImageFormat.Png);
            bmp.Dispose();
        }

        private static GraphicsPath RoundRect(RectangleF r, float radius)
        {
            float d = radius * 2f;
            GraphicsPath p = new GraphicsPath();
            p.AddArc(r.X, r.Y, d, d, 180, 90);
            p.AddArc(r.Right - d, r.Y, d, d, 270, 90);
            p.AddArc(r.Right - d, r.Bottom - d, d, d, 0, 90);
            p.AddArc(r.X, r.Bottom - d, d, d, 90, 90);
            p.CloseFigure();
            return p;
        }

        private static void FillRoundRect(Graphics g, Brush brush, RectangleF r, float radius)
        {
            using (GraphicsPath p = RoundRect(r, radius))
            {
                g.FillPath(brush, p);
            }
        }

        private static void DrawRoundRect(Graphics g, Pen pen, RectangleF r, float radius)
        {
            using (GraphicsPath p = RoundRect(r, radius))
            {
                g.DrawPath(pen, p);
            }
        }

        private static void FillCircle(Graphics g, Brush brush, float cx, float cy, float radius)
        {
            g.FillEllipse(brush, cx - radius, cy - radius, radius * 2f, radius * 2f);
        }

        private static void FillGlow(Graphics g, RectangleF rect, Color center)
        {
            using (GraphicsPath p = new GraphicsPath())
            {
                p.AddEllipse(rect);
                using (PathGradientBrush brush = new PathGradientBrush(p))
                {
                    brush.CenterColor = center;
                    brush.SurroundColors = new Color[] { Color.FromArgb(0, center.R, center.G, center.B) };
                    g.FillPath(brush, p);
                }
            }
        }

        private static PointF[] Poly(params float[] xy)
        {
            PointF[] pts = new PointF[xy.Length / 2];
            for (int i = 0; i < pts.Length; i++)
            {
                pts[i] = new PointF(xy[i * 2], xy[i * 2 + 1]);
            }
            return pts;
        }

        private static void DrawStar(Graphics g, float cx, float cy, float outer, float inner, int points, Color color)
        {
            PointF[] pts = new PointF[points * 2];
            for (int i = 0; i < points * 2; i++)
            {
                double ang = -Math.PI / 2.0 + i * Math.PI / points;
                float r = (i % 2 == 0) ? outer : inner;
                pts[i] = new PointF(cx + (float)Math.Cos(ang) * r, cy + (float)Math.Sin(ang) * r);
            }
            using (SolidBrush b = new SolidBrush(color))
            {
                g.FillPolygon(b, pts);
            }
        }

        private static void DrawDiamond(Graphics g, float cx, float cy, float rx, float ry,
            Color top, Color bottom, Color edge, Color highlight)
        {
            PointF[] outer = Poly(cx, cy - ry, cx + rx, cy, cx, cy + ry, cx - rx, cy);
            using (LinearGradientBrush b = new LinearGradientBrush(
                new PointF(cx - rx, cy - ry), new PointF(cx + rx, cy + ry), top, bottom))
            {
                g.FillPolygon(b, outer);
            }
            PointF[] left = Poly(cx, cy - ry, cx - rx, cy, cx, cy + ry);
            using (SolidBrush b = new SolidBrush(A(92, 255, 255, 255)))
            {
                g.FillPolygon(b, left);
            }
            PointF[] facet = Poly(cx, cy - ry, cx + rx, cy, cx, cy + ry);
            using (SolidBrush b = new SolidBrush(A(55, 0, 0, 30)))
            {
                g.FillPolygon(b, facet);
            }
            using (Pen p = new Pen(edge, Math.Max(2f, rx * 0.07f)))
            {
                p.LineJoin = LineJoin.Round;
                g.DrawPolygon(p, outer);
            }
            using (Pen p = new Pen(A(170, 255, 255, 255), Math.Max(1.2f, rx * 0.045f)))
            {
                g.DrawLine(p, cx, cy - ry + 5, cx - rx + 8, cy - 3);
                g.DrawLine(p, cx, cy - ry + 5, cx + rx - 12, cy - 6);
            }
            using (SolidBrush b = new SolidBrush(highlight))
            {
                g.FillEllipse(b, cx - rx * 0.42f, cy - ry * 0.48f, rx * 0.18f, ry * 0.24f);
            }
        }

        // ------------------------------------------------------------------
        // Arena
        // ------------------------------------------------------------------

        private static void GenerateArena(string path)
        {
            const int W = 3200;
            const int H = 900;
            Bitmap bmp = CreateBitmap(W, H);
            using (Graphics g = CreateGraphics(bmp))
            {
                Rectangle full = new Rectangle(0, 0, W, H);
                using (LinearGradientBrush bg = new LinearGradientBrush(full,
                    RGB(23, 53, 46), RGB(11, 30, 34), 90f))
                {
                    g.FillRectangle(bg, full);
                }

                // Subtle emerald clearing in the middle.
                FillGlow(g, new RectangleF(750, -180, 1500, 1250), A(90, 62, 136, 91));
                FillGlow(g, new RectangleF(1280, 0, 560, 900), A(105, 33, 118, 142));

                // Forest floor noise and moss pools.
                for (int i = 0; i < 1800; i++)
                {
                    int x = Rng.Next(W);
                    int y = Rng.Next(H);
                    if (y > 325 && y < 750) continue;
                    int s = Rng.Next(4, 18);
                    int r = Rng.Next(22, 56);
                    int gg = Rng.Next(62, 110);
                    int b = Rng.Next(42, 76);
                    using (SolidBrush nb = new SolidBrush(A(Rng.Next(18, 58), r, gg, b)))
                    {
                        g.FillEllipse(nb, x, y, s * 1.8f, s);
                    }
                }

                // The river cuts through the upper and lower jungle.
                using (GraphicsPath river = new GraphicsPath())
                {
                    river.AddBezier(1430, -20, 1510, 140, 1360, 260, 1455, 355);
                    river.AddLine(1455, 355, 1645, 355);
                    river.AddBezier(1645, 355, 1715, 480, 1560, 650, 1648, 920);
                    river.AddLine(1648, 920, 1442, 920);
                    river.AddBezier(1442, 920, 1532, 690, 1352, 515, 1416, 355);
                    river.AddLine(1416, 355, 1268, 355);
                    river.AddBezier(1268, 355, 1330, 220, 1480, 125, 1395, -20);
                    river.CloseFigure();
                    using (LinearGradientBrush rb = new LinearGradientBrush(
                        new Rectangle(1250, 0, 500, H), RGB(20, 76, 108), RGB(11, 39, 74), 0f))
                    {
                        g.FillPath(rb, river);
                    }
                    using (Pen riverEdge = new Pen(A(125, 108, 230, 221), 7f))
                    {
                        g.DrawPath(riverEdge, river);
                    }
                    using (Pen riverInner = new Pen(A(120, 169, 245, 255), 3f))
                    {
                        g.DrawPath(riverInner, river);
                    }
                }

                // River shine ripples.
                for (int i = 0; i < 45; i++)
                {
                    int y = 25 + i * 20;
                    int x = 1430 + (int)(Math.Sin(i * 0.8) * 55) + Rng.Next(-40, 40);
                    if (y > 340 && y < 730) continue;
                    using (Pen shine = new Pen(A(Rng.Next(35, 85), 180, 235, 255), Rng.Next(1, 3)))
                    {
                        g.DrawArc(shine, x, y, Rng.Next(45, 105), 16, 200, 120);
                    }
                }

                // Main lane.
                using (GraphicsPath lane = new GraphicsPath())
                {
                    lane.AddLine(0, 362, 0, 362);
                    lane.AddBezier(0, 362, 300, 342, 820, 380, 1230, 350);
                    lane.AddBezier(1230, 350, 1370, 342, 1510, 356, 1670, 350);
                    lane.AddBezier(1670, 350, 2060, 326, 2470, 385, 2860, 350);
                    lane.AddLine(2860, 350, 3200, 366);
                    lane.AddLine(3200, 707, 3200, 707);
                    lane.AddBezier(3200, 707, 3030, 728, 2700, 737, 1930, 720);
                    lane.AddBezier(1930, 720, 1730, 735, 1550, 730, 1390, 721);
                    lane.AddBezier(1390, 721, 1160, 704, 860, 737, 520, 710);
                    lane.AddLine(520, 710, 0, 728);
                    lane.CloseFigure();
                    using (LinearGradientBrush lb = new LinearGradientBrush(
                        new Rectangle(0, 325, W, 420), RGB(111, 110, 96), RGB(65, 72, 70), 90f))
                    {
                        ColorBlend blend = new ColorBlend();
                        blend.Colors = new Color[] { RGB(84, 96, 78), RGB(129, 123, 106), RGB(102, 102, 90), RGB(70, 76, 72) };
                        blend.Positions = new float[] { 0f, 0.28f, 0.66f, 1f };
                        lb.InterpolationColors = blend;
                        g.FillPath(lb, lane);
                    }
                    using (Pen curb = new Pen(A(155, 34, 52, 40), 16f))
                    {
                        g.DrawPath(curb, lane);
                    }
                    using (Pen curbLight = new Pen(A(95, 196, 183, 134), 3f))
                    {
                        g.DrawPath(curbLight, lane);
                    }
                }

                // Flagstones in the lane.
                for (int row = 0; row < 8; row++)
                {
                    float y = 386 + row * 43;
                    float offset = (row % 2 == 0) ? 0 : 54;
                    for (float x = -40 + offset; x < W; x += 108)
                    {
                        if (x > 1310 && x < 1710) continue;
                        float jitter = (float)(Rng.NextDouble() * 8 - 4);
                        RectangleF tile = new RectangleF(x + jitter, y + Rng.Next(-3, 4), 94, 34);
                        using (SolidBrush tb = new SolidBrush(A(Rng.Next(15, 42), 205, 199, 171)))
                        {
                            FillRoundRect(g, tb, tile, 8f);
                        }
                        using (Pen tp = new Pen(A(Rng.Next(28, 56), 29, 37, 38), 2f))
                        {
                            DrawRoundRect(g, tp, tile, 8f);
                        }
                        if (Rng.Next(0, 5) == 0)
                        {
                            using (Pen crack = new Pen(A(45, 35, 42, 42), 1.5f))
                            {
                                g.DrawLine(crack, tile.X + 14, tile.Y + 8, tile.X + 52, tile.Y + 21);
                                g.DrawLine(crack, tile.X + 52, tile.Y + 21, tile.X + 74, tile.Y + 12);
                            }
                        }
                    }
                }

                // Stone bridge over the river.
                RectangleF bridge = new RectangleF(1328, 355, 372, 368);
                using (LinearGradientBrush bb = new LinearGradientBrush(bridge,
                    A(252, 98, 101, 99), A(252, 57, 66, 70), 90f))
                {
                    FillRoundRect(g, bb, bridge, 22f);
                }
                using (Pen bp = new Pen(A(240, 221, 184, 109), 6f))
                {
                    DrawRoundRect(g, bp, bridge, 22f);
                }
                using (Pen plank = new Pen(A(125, 24, 32, 36), 3f))
                {
                    for (float x = bridge.X + 28; x < bridge.Right - 20; x += 29)
                    {
                        g.DrawLine(plank, x, bridge.Y + 9, x + 4, bridge.Bottom - 9);
                    }
                }
                using (Pen glint = new Pen(A(95, 244, 226, 176), 2f))
                {
                    g.DrawLine(glint, bridge.X + 16, bridge.Y + 18, bridge.Right - 16, bridge.Y + 18);
                    g.DrawLine(glint, bridge.X + 16, bridge.Bottom - 18, bridge.Right - 16, bridge.Bottom - 18);
                }

                // Stone approach to each base.
                DrawBasePad(g, 180, 540, false);
                DrawBasePad(g, 3020, 540, true);
                DrawTowerPad(g, 650, 520, false);
                DrawTowerPad(g, 2550, 520, true);

                // Jungle bushes along lane edges.
                for (int i = 0; i < 74; i++)
                {
                    int x = 55 + i * 43 + Rng.Next(-12, 13);
                    if (x > 1230 && x < 1770) continue;
                    bool top = (i % 2 == 0);
                    int y = top ? 334 + Rng.Next(-18, 20) : 728 + Rng.Next(-16, 22);
                    DrawBush(g, x, y, Rng.Next(24, 38), top);
                }

                // Trees in the upper and lower jungle.
                for (int i = 0; i < 86; i++)
                {
                    int x = Rng.Next(35, W - 35);
                    bool top = Rng.Next(0, 2) == 0;
                    int y = top ? Rng.Next(45, 305) : Rng.Next(790, 872);
                    if (x > 1320 && x < 1685) continue;
                    if ((x < 340 || x > 2860) && y > 330) continue;
                    DrawTree(g, x, y, Rng.Next(38, 70), Rng.Next(0, 4));
                }

                // Scattered rocks and glowing flowers.
                for (int i = 0; i < 58; i++)
                {
                    int x = Rng.Next(35, W - 35);
                    bool top = Rng.Next(0, 2) == 0;
                    int y = top ? Rng.Next(190, 330) : Rng.Next(730, 845);
                    if (x > 1300 && x < 1710) continue;
                    DrawRock(g, x, y, Rng.Next(12, 27));
                }
                for (int i = 0; i < 44; i++)
                {
                    int x = Rng.Next(30, W - 30);
                    int y = Rng.Next(0, 2) == 0 ? Rng.Next(185, 330) : Rng.Next(735, 870);
                    if (x > 1320 && x < 1690) continue;
                    Color c = Rng.Next(0, 2) == 0 ? A(180, 96, 224, 255) : A(180, 255, 198, 94);
                    FillGlow(g, new RectangleF(x - 18, y - 18, 36, 36), A(100, c.R, c.G, c.B));
                    FillCircle(g, new SolidBrush(c), x, y, 2.8f);
                }

                // Mist bands above / below for depth.
                using (LinearGradientBrush mistTop = new LinearGradientBrush(
                    new Rectangle(0, 0, W, 180), A(110, 10, 24, 32), A(0, 10, 24, 32), 90f))
                {
                    g.FillRectangle(mistTop, 0, 0, W, 180);
                }
                using (LinearGradientBrush mistBottom = new LinearGradientBrush(
                    new Rectangle(0, 710, W, 190), A(0, 5, 13, 20), A(130, 5, 13, 20), 90f))
                {
                    g.FillRectangle(mistBottom, 0, 710, W, 190);
                }
            }
            Save(bmp, path);
        }

        private static void DrawTree(Graphics g, int x, int y, int radius, int variant)
        {
            FillGlow(g, new RectangleF(x - radius * 1.65f, y - radius * 1.55f, radius * 3.3f, radius * 3.1f),
                A(58, 1, 15, 13));
            Color dark = variant % 2 == 0 ? RGB(16, 63, 49) : RGB(19, 56, 54);
            Color mid = variant % 2 == 0 ? RGB(27, 93, 60) : RGB(29, 86, 73);
            Color light = variant % 2 == 0 ? RGB(47, 124, 70) : RGB(51, 120, 91);
            FillCircle(g, new SolidBrush(A(145, dark.R, dark.G, dark.B)), x + 4, y + 8, radius * 0.96f);
            FillCircle(g, new SolidBrush(mid), x - radius * 0.18f, y, radius * 0.72f);
            FillCircle(g, new SolidBrush(A(238, mid.R, mid.G, mid.B)), x + radius * 0.38f, y - radius * 0.12f, radius * 0.57f);
            FillCircle(g, new SolidBrush(A(215, light.R, light.G, light.B)), x - radius * 0.26f, y - radius * 0.32f, radius * 0.46f);
            FillCircle(g, new SolidBrush(A(170, 82, 156, 96)), x + radius * 0.2f, y - radius * 0.42f, radius * 0.27f);
        }

        private static void DrawBush(Graphics g, int x, int y, int size, bool top)
        {
            RectangleF shadow = new RectangleF(x - size * 1.3f, y + size * 0.15f, size * 2.6f, size * 0.82f);
            using (SolidBrush sb = new SolidBrush(A(86, 4, 16, 14)))
            {
                g.FillEllipse(sb, shadow);
            }
            FillCircle(g, new SolidBrush(RGB(27, 83, 53)), x - size * 0.45f, y, size * 0.64f);
            FillCircle(g, new SolidBrush(RGB(37, 105, 60)), x + size * 0.38f, y + 2, size * 0.58f);
            FillCircle(g, new SolidBrush(RGB(50, 126, 69)), x, y - size * 0.25f, size * 0.62f);
            FillCircle(g, new SolidBrush(A(165, 102, 172, 89)), x - size * 0.1f, y - size * 0.42f, size * 0.3f);
            if (!top)
            {
                using (Pen p = new Pen(A(76, 10, 42, 28), 3f))
                {
                    g.DrawArc(p, x - size * 1.3f, y + size * 0.12f, size * 2.6f, size * 0.76f, 12, 156);
                }
            }
        }

        private static void DrawRock(Graphics g, int x, int y, int size)
        {
            PointF[] pts = Poly(
                x - size, y + size * 0.4f,
                x - size * 0.55f, y - size * 0.5f,
                x + size * 0.2f, y - size * 0.68f,
                x + size * 0.82f, y - size * 0.2f,
                x + size, y + size * 0.42f,
                x - size * 0.1f, y + size * 0.58f);
            using (LinearGradientBrush rb = new LinearGradientBrush(
                new PointF(x - size, y - size), new PointF(x + size, y + size),
                RGB(103, 116, 112), RGB(49, 62, 65)))
            {
                g.FillPolygon(rb, pts);
            }
            using (Pen p = new Pen(A(105, 18, 28, 31), 2f))
            {
                g.DrawPolygon(p, pts);
            }
            using (Pen p = new Pen(A(85, 183, 197, 190), 2f))
            {
                g.DrawLine(p, x - size * 0.42f, y - size * 0.38f, x + size * 0.08f, y - size * 0.5f);
            }
        }

        private static void DrawBasePad(Graphics g, float cx, float cy, bool red)
        {
            Color col = red ? RGB(255, 92, 78) : RGB(82, 194, 255);
            FillGlow(g, new RectangleF(cx - 245, cy - 225, 490, 450), A(118, col.R, col.G, col.B));
            using (SolidBrush outer = new SolidBrush(A(218, 43, 52, 58)))
            {
                g.FillEllipse(outer, cx - 148, cy - 118, 296, 236);
            }
            using (Pen p = new Pen(A(210, 215, 186, 112), 9f))
            {
                g.DrawEllipse(p, cx - 128, cy - 100, 256, 200);
            }
            using (Pen p = new Pen(A(180, col.R, col.G, col.B), 4f))
            {
                g.DrawEllipse(p, cx - 108, cy - 83, 216, 166);
            }
            using (Pen rune = new Pen(A(145, 240, 224, 166), 2.5f))
            {
                for (int i = 0; i < 18; i++)
                {
                    double ang = i * Math.PI * 2.0 / 18.0;
                    float x1 = cx + (float)Math.Cos(ang) * 115;
                    float y1 = cy + (float)Math.Sin(ang) * 90;
                    float x2 = cx + (float)Math.Cos(ang) * 126;
                    float y2 = cy + (float)Math.Sin(ang) * 99;
                    g.DrawLine(rune, x1, y1, x2, y2);
                }
            }
        }

        private static void DrawTowerPad(Graphics g, float cx, float cy, bool red)
        {
            Color col = red ? RGB(255, 92, 78) : RGB(78, 187, 255);
            FillGlow(g, new RectangleF(cx - 112, cy - 95, 224, 190), A(82, col.R, col.G, col.B));
            using (SolidBrush b = new SolidBrush(A(188, 42, 52, 58)))
            {
                g.FillEllipse(b, cx - 76, cy - 52, 152, 104);
            }
            using (Pen p = new Pen(A(190, col.R, col.G, col.B), 3.5f))
            {
                g.DrawEllipse(p, cx - 66, cy - 44, 132, 88);
            }
            using (Pen p = new Pen(A(110, 242, 228, 179), 2f))
            {
                g.DrawEllipse(p, cx - 50, cy - 34, 100, 68);
            }
        }

        // ------------------------------------------------------------------
        // Characters and structures
        // ------------------------------------------------------------------

        private static Bitmap RenderHeroFacingRight(bool enemy)
        {
            Bitmap bmp = CreateBitmap(120, 140);
            using (Graphics g = CreateGraphics(bmp))
            {
                Color primary = enemy ? RGB(184, 42, 53) : RGB(54, 123, 245);
                Color primaryLight = enemy ? RGB(255, 114, 83) : RGB(111, 196, 255);
                Color primaryDark = enemy ? RGB(92, 19, 43) : RGB(24, 54, 131);
                Color metal = enemy ? RGB(69, 61, 82) : RGB(205, 216, 232);
                Color metalDark = enemy ? RGB(35, 31, 50) : RGB(97, 111, 140);
                Color gold = enemy ? RGB(253, 180, 72) : RGB(246, 206, 102);
                Color glow = enemy ? RGB(255, 72, 63) : RGB(86, 211, 255);

                FillGlow(g, new RectangleF(14, 20, 94, 108), A(72, glow.R, glow.G, glow.B));
                using (SolidBrush shadow = new SolidBrush(A(140, 2, 10, 14)))
                {
                    g.FillEllipse(shadow, 24, 115, 76, 17);
                }

                // Flowing cape.
                PointF[] cape = Poly(48, 54, 23, 101, 12, 125, 47, 111, 67, 116, 82, 61);
                using (LinearGradientBrush cb = new LinearGradientBrush(
                    new PointF(18, 55), new PointF(80, 118),
                    enemy ? RGB(95, 21, 53) : RGB(190, 42, 66),
                    enemy ? RGB(31, 12, 37) : RGB(83, 21, 52)))
                {
                    g.FillPolygon(cb, cape);
                }
                using (Pen cp = new Pen(A(160, 255, 189, 146), 2f))
                {
                    g.DrawLines(cp, Poly(23, 101, 14, 121, 44, 109, 63, 113));
                }

                // Legs and boots.
                using (SolidBrush leg = new SolidBrush(primaryDark))
                {
                    FillRoundRect(g, leg, new RectangleF(46, 93, 14, 27), 6f);
                    FillRoundRect(g, leg, new RectangleF(66, 93, 14, 27), 6f);
                }
                using (SolidBrush boot = new SolidBrush(metalDark))
                {
                    FillRoundRect(g, boot, new RectangleF(43, 111, 20, 13), 5f);
                    FillRoundRect(g, boot, new RectangleF(64, 111, 21, 13), 5f);
                }
                using (Pen bootTrim = new Pen(gold, 2.5f))
                {
                    g.DrawLine(bootTrim, 45, 115, 60, 115);
                    g.DrawLine(bootTrim, 66, 115, 83, 115);
                }

                // Back arm.
                using (Pen armBack = new Pen(metalDark, 11f))
                {
                    armBack.StartCap = LineCap.Round;
                    armBack.EndCap = LineCap.Round;
                    g.DrawLine(armBack, 48, 65, 37, 88);
                }

                // Torso armor.
                PointF[] torso = Poly(44, 52, 72, 52, 79, 77, 72, 102, 44, 102, 38, 77);
                using (LinearGradientBrush tb = new LinearGradientBrush(
                    new PointF(38, 52), new PointF(80, 104), primaryLight, primaryDark))
                {
                    g.FillPolygon(tb, torso);
                }
                using (Pen bodyEdge = new Pen(A(235, 242, 222, 170), 2.4f))
                {
                    g.DrawPolygon(bodyEdge, torso);
                }
                using (SolidBrush chest = new SolidBrush(gold))
                {
                    DrawStar(g, 58, 72, 12, 5.5f, 4, gold);
                }
                using (SolidBrush belt = new SolidBrush(metalDark))
                {
                    FillRoundRect(g, belt, new RectangleF(41, 92, 37, 9), 4f);
                }
                using (SolidBrush buckle = new SolidBrush(gold))
                {
                    FillRoundRect(g, buckle, new RectangleF(55, 90, 11, 13), 3f);
                }

                // Front arm and pauldron.
                using (Pen arm = new Pen(metal, 11f))
                {
                    arm.StartCap = LineCap.Round;
                    arm.EndCap = LineCap.Round;
                    g.DrawLine(arm, 73, 62, 88, 82);
                }
                using (SolidBrush pauldron = new SolidBrush(gold))
                {
                    FillCircle(g, pauldron, 45, 58, 13);
                    FillCircle(g, pauldron, 74, 57, 12);
                }
                using (Pen pauldronEdge = new Pen(A(235, 255, 239, 165), 2f))
                {
                    g.DrawEllipse(pauldronEdge, 34, 47, 22, 22);
                    g.DrawEllipse(pauldronEdge, 63, 47, 22, 20);
                }

                // Head and hair / helmet.
                using (SolidBrush neck = new SolidBrush(RGB(224, 167, 118)))
                {
                    g.FillEllipse(neck, 53, 44, 14, 16);
                }
                using (SolidBrush face = new SolidBrush(RGB(250, 202, 156)))
                {
                    g.FillEllipse(face, 43, 18, 34, 36);
                }
                using (SolidBrush hair = new SolidBrush(enemy ? RGB(42, 26, 55) : RGB(38, 39, 67)))
                {
                    PointF[] hairPts = Poly(41, 34, 44, 13, 57, 7, 74, 14, 81, 32, 73, 25, 68, 19, 56, 24, 48, 22);
                    g.FillPolygon(hair, hairPts);
                }
                using (Pen hairEdge = new Pen(A(200, 15, 17, 35), 2f))
                {
                    g.DrawLines(hairEdge, Poly(44, 31, 47, 16, 58, 11, 71, 17, 78, 30));
                }
                if (enemy)
                {
                    using (SolidBrush horn = new SolidBrush(RGB(67, 48, 78)))
                    {
                        g.FillPolygon(horn, Poly(43, 20, 33, 4, 52, 12));
                        g.FillPolygon(horn, Poly(75, 18, 89, 2, 80, 23));
                    }
                    using (Pen mask = new Pen(RGB(40, 27, 50), 4f))
                    {
                        g.DrawLine(mask, 47, 34, 74, 33);
                    }
                }
                else
                {
                    using (Pen circlet = new Pen(gold, 3.2f))
                    {
                        g.DrawArc(circlet, 43, 14, 34, 30, 200, 144);
                    }
                    using (SolidBrush gem = new SolidBrush(RGB(89, 213, 255)))
                    {
                        g.FillEllipse(gem, 58, 21, 6, 6);
                    }
                }
                using (SolidBrush eye = new SolidBrush(enemy ? RGB(255, 109, 73) : RGB(42, 52, 88)))
                {
                    g.FillEllipse(eye, 65, 32, 5, 3);
                }
                using (Pen brow = new Pen(enemy ? RGB(70, 19, 35) : RGB(64, 44, 51), 2f))
                {
                    g.DrawLine(brow, 63, 29, 72, 30);
                }

                // Glowing blade.
                using (Pen swordGlow = new Pen(A(105, glow.R, glow.G, glow.B), 16f))
                {
                    swordGlow.StartCap = LineCap.Round;
                    swordGlow.EndCap = LineCap.Round;
                    g.DrawLine(swordGlow, 86, 82, 112, 43);
                }
                using (Pen blade = new Pen(RGB(232, 242, 250), 7f))
                {
                    blade.StartCap = LineCap.Round;
                    blade.EndCap = LineCap.Round;
                    g.DrawLine(blade, 86, 82, 112, 43);
                }
                using (Pen bladeEdge = new Pen(A(240, 255, 255, 255), 2f))
                {
                    g.DrawLine(bladeEdge, 89, 75, 109, 45);
                }
                using (Pen guard = new Pen(gold, 5f))
                {
                    guard.StartCap = LineCap.Round;
                    guard.EndCap = LineCap.Round;
                    g.DrawLine(guard, 79, 78, 93, 87);
                }
                using (SolidBrush grip = new SolidBrush(enemy ? RGB(65, 25, 40) : RGB(63, 43, 57)))
                {
                    FillRoundRect(g, grip, new RectangleF(82, 78, 12, 17), 4f);
                }
            }
            return bmp;
        }

        private static void GenerateHero(string path, bool enemy)
        {
            Bitmap drawn = RenderHeroFacingRight(enemy);
            if (!enemy)
            {
                drawn.Save(path, ImageFormat.Png);
                drawn.Dispose();
                return;
            }
            drawn.RotateFlip(RotateFlipType.RotateNoneFlipX);
            drawn.Save(path, ImageFormat.Png);
            drawn.Dispose();
        }

        private static Bitmap RenderMinionFacingRight(bool enemy, bool ranged)
        {
            Bitmap bmp = CreateBitmap(64, 78);
            using (Graphics g = CreateGraphics(bmp))
            {
                Color team = enemy ? RGB(201, 49, 56) : RGB(48, 117, 235);
                Color teamLight = enemy ? RGB(255, 120, 94) : RGB(100, 186, 255);
                Color teamDark = enemy ? RGB(91, 20, 43) : RGB(22, 51, 119);
                Color gold = RGB(239, 194, 88);
                Color glow = enemy ? RGB(255, 86, 65) : RGB(76, 207, 255);

                FillGlow(g, new RectangleF(4, 4, 58, 68), A(64, glow.R, glow.G, glow.B));
                using (SolidBrush shadow = new SolidBrush(A(140, 2, 10, 14)))
                {
                    g.FillEllipse(shadow, 12, 66, 43, 10);
                }
                using (SolidBrush legs = new SolidBrush(teamDark))
                {
                    FillRoundRect(g, legs, new RectangleF(22, 56, 8, 15), 3f);
                    FillRoundRect(g, legs, new RectangleF(35, 56, 8, 15), 3f);
                }
                PointF[] robe = Poly(20, 31, 43, 31, 48, 61, 17, 61);
                using (LinearGradientBrush rb = new LinearGradientBrush(
                    new PointF(20, 30), new PointF(45, 63), teamLight, teamDark))
                {
                    g.FillPolygon(rb, robe);
                }
                using (Pen edge = new Pen(A(220, 238, 220, 168), 2f))
                {
                    g.DrawPolygon(edge, robe);
                }
                using (SolidBrush belt = new SolidBrush(gold))
                {
                    FillRoundRect(g, belt, new RectangleF(19, 50, 29, 5), 2f);
                }
                using (SolidBrush face = new SolidBrush(RGB(241, 193, 149)))
                {
                    g.FillEllipse(face, 22, 17, 23, 23);
                }
                using (SolidBrush hood = new SolidBrush(teamDark))
                {
                    PointF[] hp = Poly(19, 31, 20, 14, 31, 8, 45, 14, 48, 33, 40, 24, 30, 23, 24, 29);
                    g.FillPolygon(hood, hp);
                }
                using (Pen trim = new Pen(teamLight, 2.2f))
                {
                    g.DrawLines(trim, Poly(21, 24, 23, 14, 32, 10, 43, 15, 46, 25));
                }
                using (SolidBrush eye = new SolidBrush(enemy ? RGB(255, 132, 70) : RGB(97, 222, 255)))
                {
                    g.FillEllipse(eye, 35, 27, 5, 3);
                }

                if (ranged)
                {
                    using (Pen staff = new Pen(gold, 4f))
                    {
                        staff.StartCap = LineCap.Round;
                        staff.EndCap = LineCap.Round;
                        g.DrawLine(staff, 48, 68, 55, 18);
                    }
                    FillGlow(g, new RectangleF(43, 5, 28, 28), A(210, glow.R, glow.G, glow.B));
                    FillCircle(g, new SolidBrush(glow), 55, 17, 5.5f);
                    FillCircle(g, new SolidBrush(RGB(245, 251, 255)), 54, 16, 2.4f);
                }
                else
                {
                    using (Pen spear = new Pen(RGB(104, 80, 66), 3.5f))
                    {
                        spear.StartCap = LineCap.Round;
                        spear.EndCap = LineCap.Round;
                        g.DrawLine(spear, 47, 61, 56, 16);
                    }
                    using (SolidBrush tip = new SolidBrush(RGB(217, 232, 241)))
                    {
                        g.FillPolygon(tip, Poly(56, 7, 61, 21, 54, 18));
                    }
                    using (Pen arm = new Pen(teamDark, 6f))
                    {
                        arm.StartCap = LineCap.Round;
                        arm.EndCap = LineCap.Round;
                        g.DrawLine(arm, 43, 40, 48, 48);
                    }
                }
            }
            return bmp;
        }

        private static void GenerateMinion(string path, bool enemy, bool ranged)
        {
            Bitmap drawn = RenderMinionFacingRight(enemy, ranged);
            if (enemy) drawn.RotateFlip(RotateFlipType.RotateNoneFlipX);
            drawn.Save(path, ImageFormat.Png);
            drawn.Dispose();
        }

        private static void GenerateTower(string path, bool enemy)
        {
            Bitmap bmp = CreateBitmap(136, 190);
            using (Graphics g = CreateGraphics(bmp))
            {
                Color col = enemy ? RGB(255, 79, 72) : RGB(67, 189, 255);
                Color colLight = enemy ? RGB(255, 178, 130) : RGB(167, 237, 255);
                Color stoneLight = RGB(126, 137, 138);
                Color stoneDark = RGB(45, 57, 65);
                Color gold = RGB(221, 183, 99);

                FillGlow(g, new RectangleF(22, 4, 92, 103), A(100, col.R, col.G, col.B));
                using (SolidBrush shadow = new SolidBrush(A(150, 2, 9, 13)))
                {
                    g.FillEllipse(shadow, 18, 163, 100, 22);
                }
                using (SolidBrush baseBrush = new SolidBrush(RGB(58, 68, 74)))
                {
                    FillRoundRect(g, baseBrush, new RectangleF(16, 153, 104, 27), 7f);
                }
                using (Pen baseEdge = new Pen(A(220, 199, 172, 106), 3f))
                {
                    DrawRoundRect(g, baseEdge, new RectangleF(16, 153, 104, 27), 7f);
                }

                PointF[] body = Poly(44, 70, 92, 70, 104, 164, 32, 164);
                using (LinearGradientBrush bb = new LinearGradientBrush(
                    new PointF(32, 70), new PointF(104, 164), stoneLight, stoneDark))
                {
                    g.FillPolygon(bb, body);
                }
                using (Pen bodyEdge = new Pen(A(220, 23, 35, 42), 3f))
                {
                    g.DrawPolygon(bodyEdge, body);
                }
                using (Pen mortar = new Pen(A(95, 29, 41, 49), 2f))
                {
                    g.DrawLine(mortar, 46, 102, 94, 102);
                    g.DrawLine(mortar, 41, 130, 101, 130);
                    g.DrawLine(mortar, 61, 74, 57, 101);
                    g.DrawLine(mortar, 81, 102, 85, 129);
                }
                using (SolidBrush crown = new SolidBrush(RGB(77, 88, 93)))
                {
                    g.FillRectangle(crown, 38, 58, 60, 16);
                    g.FillRectangle(crown, 38, 47, 12, 18);
                    g.FillRectangle(crown, 59, 43, 18, 20);
                    g.FillRectangle(crown, 86, 47, 12, 18);
                }
                using (Pen crownEdge = new Pen(gold, 3f))
                {
                    g.DrawLines(crownEdge, Poly(38, 58, 38, 47, 50, 47, 50, 58, 60, 58, 60, 44, 76, 44, 76, 58, 86, 58, 86, 47, 98, 47, 98, 59));
                }

                // Rune slit.
                FillGlow(g, new RectangleF(48, 88, 40, 62), A(160, col.R, col.G, col.B));
                using (Pen rune = new Pen(colLight, 3.2f))
                {
                    g.DrawLine(rune, 68, 94, 68, 135);
                    g.DrawLine(rune, 57, 108, 79, 108);
                    g.DrawLine(rune, 59, 123, 77, 123);
                }

                // Floating crystal and halo.
                FillGlow(g, new RectangleF(37, 3, 62, 62), A(170, col.R, col.G, col.B));
                DrawDiamond(g, 68, 33, 17, 26, colLight, col, RGB(223, 246, 255), RGB(255, 255, 255));
                using (Pen halo = new Pen(A(150, colLight.R, colLight.G, colLight.B), 2.4f))
                {
                    g.DrawEllipse(halo, 46, 16, 44, 34);
                }
                using (SolidBrush golden = new SolidBrush(gold))
                {
                    DrawStar(g, 68, 66, 11, 4, 4, gold);
                }
            }
            Save(bmp, path);
        }

        private static void GenerateCrystal(string path, bool enemy)
        {
            Bitmap bmp = CreateBitmap(160, 186);
            using (Graphics g = CreateGraphics(bmp))
            {
                Color col = enemy ? RGB(255, 68, 69) : RGB(59, 183, 255);
                Color colLight = enemy ? RGB(255, 164, 126) : RGB(136, 229, 255);
                Color colDark = enemy ? RGB(142, 25, 49) : RGB(24, 74, 161);
                Color gold = RGB(230, 191, 100);

                FillGlow(g, new RectangleF(11, 4, 138, 164), A(126, col.R, col.G, col.B));
                using (SolidBrush shadow = new SolidBrush(A(160, 2, 9, 13)))
                {
                    g.FillEllipse(shadow, 17, 157, 126, 25);
                }
                using (LinearGradientBrush baseBrush = new LinearGradientBrush(
                    new Rectangle(27, 147, 106, 31), RGB(104, 115, 119), RGB(37, 48, 58), 90f))
                {
                    FillRoundRect(g, baseBrush, new RectangleF(27, 143, 106, 30), 9f);
                }
                using (Pen baseGold = new Pen(gold, 4f))
                {
                    DrawRoundRect(g, baseGold, new RectangleF(27, 143, 106, 30), 9f);
                }
                using (SolidBrush step = new SolidBrush(A(230, 63, 75, 81)))
                {
                    FillRoundRect(g, step, new RectangleF(48, 132, 64, 20), 7f);
                }
                using (Pen stepTrim = new Pen(A(185, colLight.R, colLight.G, colLight.B), 2.4f))
                {
                    g.DrawLine(stepTrim, 55, 143, 105, 143);
                }

                // Ornate cradle.
                using (Pen cradle = new Pen(gold, 5f))
                {
                    g.DrawArc(cradle, 42, 119, 76, 42, 200, 140);
                }
                using (Pen innerCradle = new Pen(A(190, colLight.R, colLight.G, colLight.B), 2.5f))
                {
                    g.DrawArc(innerCradle, 52, 127, 56, 28, 200, 140);
                }

                // Orbiting shards.
                DrawDiamond(g, 40, 73, 8, 16, colLight, col, gold, RGB(255, 255, 255));
                DrawDiamond(g, 121, 75, 8, 16, colLight, col, gold, RGB(255, 255, 255));
                DrawDiamond(g, 52, 117, 6, 11, colLight, col, gold, RGB(255, 255, 255));
                DrawDiamond(g, 111, 115, 6, 11, colLight, col, gold, RGB(255, 255, 255));

                // Great central gem.
                FillGlow(g, new RectangleF(35, 14, 90, 119), A(135, colLight.R, colLight.G, colLight.B));
                DrawDiamond(g, 80, 70, 35, 56, colLight, colDark, gold, RGB(255, 255, 255));
                using (Pen inner = new Pen(A(150, 255, 255, 255), 2f))
                {
                    g.DrawLine(inner, 80, 18, 80, 123);
                    g.DrawLine(inner, 48, 70, 112, 70);
                }
                using (Pen halo = new Pen(A(170, colLight.R, colLight.G, colLight.B), 3f))
                {
                    g.DrawEllipse(halo, 44, 22, 72, 96);
                }
                using (SolidBrush sparkle = new SolidBrush(A(215, 255, 255, 255)))
                {
                    DrawStar(g, 64, 47, 6, 2, 4, Color.FromArgb(215, 255, 255, 255));
                    DrawStar(g, 96, 87, 5, 1.8f, 4, Color.FromArgb(180, 255, 255, 255));
                }
            }
            Save(bmp, path);
        }

        // ------------------------------------------------------------------
        // Effects
        // ------------------------------------------------------------------

        private static void GenerateEffects(string resourceRoot)
        {
            string img = Path.Combine(resourceRoot, "img");

            // Sword slash arc.
            using (Bitmap bmp = CreateBitmap(128, 96))
            {
                using (Graphics g = CreateGraphics(bmp))
                {
                    using (GraphicsPath arc = new GraphicsPath())
                    {
                        arc.AddArc(10, 4, 108, 110, 206, 142);
                        using (Pen glow = new Pen(A(95, 255, 255, 255), 25f))
                        {
                            glow.StartCap = LineCap.Round;
                            glow.EndCap = LineCap.Round;
                            g.DrawPath(glow, arc);
                        }
                        using (Pen mid = new Pen(A(205, 255, 255, 255), 14f))
                        {
                            mid.StartCap = LineCap.Round;
                            mid.EndCap = LineCap.Round;
                            g.DrawPath(mid, arc);
                        }
                        using (Pen core = new Pen(A(255, 255, 255, 255), 5f))
                        {
                            core.StartCap = LineCap.Round;
                            core.EndCap = LineCap.Round;
                            g.DrawPath(core, arc);
                        }
                    }
                }
                Save(bmp, Path.Combine(img, "fx_slash.png"));
            }

            // Shockwave ring.
            using (Bitmap bmp = CreateBitmap(128, 128))
            {
                using (Graphics g = CreateGraphics(bmp))
                {
                    using (Pen glow = new Pen(A(70, 255, 255, 255), 18f)) g.DrawEllipse(glow, 9, 9, 110, 110);
                    using (Pen ring = new Pen(A(235, 255, 255, 255), 7f)) g.DrawEllipse(ring, 9, 9, 110, 110);
                    using (Pen inner = new Pen(A(125, 255, 255, 255), 2f)) g.DrawEllipse(inner, 24, 24, 80, 80);
                    DrawStar(g, 64, 64, 10, 4, 4, A(170, 255, 255, 255));
                }
                Save(bmp, Path.Combine(img, "fx_ring.png"));
            }

            // Target / telegraph ring.
            using (Bitmap bmp = CreateBitmap(128, 128))
            {
                using (Graphics g = CreateGraphics(bmp))
                {
                    using (Pen outer = new Pen(A(220, 255, 255, 255), 4f))
                    {
                        outer.DashStyle = DashStyle.Dash;
                        g.DrawEllipse(outer, 12, 12, 104, 104);
                    }
                    using (Pen cross = new Pen(A(150, 255, 255, 255), 2.2f))
                    {
                        g.DrawLine(cross, 64, 2, 64, 22);
                        g.DrawLine(cross, 64, 106, 64, 126);
                        g.DrawLine(cross, 2, 64, 22, 64);
                        g.DrawLine(cross, 106, 64, 126, 64);
                    }
                }
                Save(bmp, Path.Combine(img, "fx_target.png"));
            }

            // Lightning pillar.
            using (Bitmap bmp = CreateBitmap(72, 360))
            {
                using (Graphics g = CreateGraphics(bmp))
                {
                    using (LinearGradientBrush glow = new LinearGradientBrush(
                        new Rectangle(0, 0, 72, 360),
                        A(0, 255, 255, 255), A(255, 255, 255, 255), 90f))
                    {
                        ColorBlend blend = new ColorBlend();
                        blend.Colors = new Color[] {
                            A(0, 255, 255, 255), A(78, 255, 255, 255),
                            A(230, 255, 255, 255), A(125, 255, 255, 255),
                            A(0, 255, 255, 255)
                        };
                        blend.Positions = new float[] { 0f, 0.14f, 0.68f, 0.87f, 1f };
                        glow.InterpolationColors = blend;
                        FillRoundRect(g, glow, new RectangleF(11, 0, 50, 360), 24f);
                    }
                    using (LinearGradientBrush core = new LinearGradientBrush(
                        new Rectangle(0, 0, 72, 360),
                        A(0, 255, 255, 255), A(255, 255, 255, 255), 90f))
                    {
                        ColorBlend blend = new ColorBlend();
                        blend.Colors = new Color[] {
                            A(0, 255, 255, 255), A(135, 255, 255, 255),
                            A(255, 255, 255, 255), A(155, 255, 255, 255),
                            A(0, 255, 255, 255)
                        };
                        blend.Positions = new float[] { 0f, 0.16f, 0.68f, 0.9f, 1f };
                        core.InterpolationColors = blend;
                        FillRoundRect(g, core, new RectangleF(26, 0, 20, 360), 10f);
                    }
                }
                Save(bmp, Path.Combine(img, "fx_beam.png"));
            }

            // Projectile orb.
            using (Bitmap bmp = CreateBitmap(64, 64))
            {
                using (Graphics g = CreateGraphics(bmp))
                {
                    FillGlow(g, new RectangleF(2, 2, 60, 60), A(255, 255, 255, 255));
                    FillCircle(g, new SolidBrush(A(255, 255, 255, 245)), 32, 32, 13);
                    FillCircle(g, new SolidBrush(A(255, 255, 255, 255)), 32, 32, 6.5f);
                }
                Save(bmp, Path.Combine(img, "fx_projectile.png"));
            }

            // Spark particle.
            using (Bitmap bmp = CreateBitmap(32, 32))
            {
                using (Graphics g = CreateGraphics(bmp))
                {
                    FillGlow(g, new RectangleF(1, 1, 30, 30), A(255, 255, 255, 255));
                    FillCircle(g, new SolidBrush(RGB(255, 255, 255)), 16, 16, 3.6f);
                }
                Save(bmp, Path.Combine(img, "fx_spark.png"));
            }

            // Impact burst.
            using (Bitmap bmp = CreateBitmap(96, 96))
            {
                using (Graphics g = CreateGraphics(bmp))
                {
                    FillGlow(g, new RectangleF(6, 6, 84, 84), A(210, 255, 255, 255));
                    using (Pen p = new Pen(A(230, 255, 255, 255), 3f))
                    {
                        p.StartCap = LineCap.Round;
                        p.EndCap = LineCap.Round;
                        for (int i = 0; i < 10; i++)
                        {
                            double a = i * Math.PI * 2.0 / 10.0 + 0.18;
                            float r1 = (i % 2 == 0) ? 12 : 17;
                            float r2 = (i % 2 == 0) ? 43 : 34;
                            g.DrawLine(p,
                                48 + (float)Math.Cos(a) * r1, 48 + (float)Math.Sin(a) * r1,
                                48 + (float)Math.Cos(a) * r2, 48 + (float)Math.Sin(a) * r2);
                        }
                    }
                }
                Save(bmp, Path.Combine(img, "fx_hit.png"));
            }
        }

        // ------------------------------------------------------------------
        // UI
        // ------------------------------------------------------------------

        private static void DrawCircleFrame(Graphics g, RectangleF r, Color outer, Color inner)
        {
            using (LinearGradientBrush b = new LinearGradientBrush(r, outer, inner, 90f))
            {
                g.FillEllipse(b, r);
            }
            using (Pen rim = new Pen(A(245, 244, 213, 151), 5f))
            {
                g.DrawEllipse(rim, r);
            }
            using (Pen dark = new Pen(A(210, 20, 28, 42), 2f))
            {
                g.DrawEllipse(dark, r.X + 5, r.Y + 5, r.Width - 10, r.Height - 10);
            }
        }

        private static void GenerateIcons(string uiRoot)
        {
            // Attack icon: golden blade.
            DrawSkillIcon(Path.Combine(uiRoot, "icon_atk.png"), RGB(31, 87, 158), RGB(78, 166, 245), delegate(Graphics g)
            {
                using (Pen glow = new Pen(A(100, 255, 225, 145), 12f))
                {
                    glow.StartCap = LineCap.Round; glow.EndCap = LineCap.Round;
                    g.DrawLine(glow, 31, 68, 68, 27);
                }
                using (Pen blade = new Pen(RGB(249, 243, 219), 7f))
                {
                    blade.StartCap = LineCap.Round; blade.EndCap = LineCap.Round;
                    g.DrawLine(blade, 31, 68, 68, 27);
                }
                using (Pen gold = new Pen(RGB(248, 201, 89), 4f))
                {
                    gold.StartCap = LineCap.Round; gold.EndCap = LineCap.Round;
                    g.DrawLine(gold, 24, 62, 38, 74);
                    g.DrawLine(gold, 26, 75, 35, 66);
                }
            });

            // Q icon: forward dash.
            DrawSkillIcon(Path.Combine(uiRoot, "icon_q.png"), RGB(134, 52, 35), RGB(255, 132, 71), delegate(Graphics g)
            {
                using (Pen trail = new Pen(A(220, 255, 239, 203), 5f))
                {
                    trail.StartCap = LineCap.Round; trail.EndCap = LineCap.Round;
                    g.DrawLine(trail, 20, 65, 57, 29);
                    g.DrawLine(trail, 27, 73, 66, 36);
                }
                using (SolidBrush arrow = new SolidBrush(RGB(255, 244, 214)))
                {
                    g.FillPolygon(arrow, Poly(72, 20, 45, 28, 64, 47));
                }
                using (Pen arc = new Pen(RGB(255, 216, 130), 4f))
                {
                    g.DrawArc(arc, 17, 22, 60, 54, 205, 112);
                }
            });

            // E icon: swirling blades.
            DrawSkillIcon(Path.Combine(uiRoot, "icon_e.png"), RGB(24, 92, 105), RGB(58, 203, 196), delegate(Graphics g)
            {
                using (Pen swirl = new Pen(RGB(226, 255, 247), 7f))
                {
                    swirl.StartCap = LineCap.Round; swirl.EndCap = LineCap.Round;
                    g.DrawArc(swirl, 21, 21, 54, 54, 35, 125);
                    g.DrawArc(swirl, 21, 21, 54, 54, 215, 125);
                }
                using (SolidBrush blade = new SolidBrush(RGB(255, 217, 104)))
                {
                    g.FillPolygon(blade, Poly(65, 22, 74, 34, 61, 36));
                    g.FillPolygon(blade, Poly(31, 74, 20, 62, 34, 59));
                }
                FillCircle(g, new SolidBrush(RGB(255, 244, 207)), 48, 48, 6);
            });

            // R icon: descending sky judgment.
            DrawSkillIcon(Path.Combine(uiRoot, "icon_r.png"), RGB(96, 54, 148), RGB(226, 156, 85), delegate(Graphics g)
            {
                using (SolidBrush bolt = new SolidBrush(RGB(255, 243, 178)))
                {
                    g.FillPolygon(bolt, Poly(54, 16, 34, 48, 49, 48, 38, 80, 68, 40, 52, 40));
                }
                using (Pen rays = new Pen(A(210, 255, 231, 164), 3f))
                {
                    rays.StartCap = LineCap.Round; rays.EndCap = LineCap.Round;
                    g.DrawLine(rays, 22, 29, 30, 36);
                    g.DrawLine(rays, 74, 29, 66, 36);
                    g.DrawLine(rays, 19, 53, 28, 53);
                    g.DrawLine(rays, 77, 53, 68, 53);
                }
            });
        }

        private delegate void IconPainter(Graphics g);

        private static void DrawSkillIcon(string path, Color top, Color bottom, IconPainter painter)
        {
            using (Bitmap bmp = CreateBitmap(96, 96))
            {
                using (Graphics g = CreateGraphics(bmp))
                {
                    FillGlow(g, new RectangleF(2, 2, 92, 92), A(90, bottom.R, bottom.G, bottom.B));
                    using (LinearGradientBrush fill = new LinearGradientBrush(
                        new Rectangle(10, 10, 76, 76), top, bottom, 90f))
                    {
                        g.FillEllipse(fill, 9, 9, 78, 78);
                    }
                    using (Pen outer = new Pen(RGB(46, 47, 59), 8f))
                    {
                        g.DrawEllipse(outer, 7, 7, 82, 82);
                    }
                    using (Pen gold = new Pen(RGB(244, 208, 119), 4f))
                    {
                        g.DrawEllipse(gold, 8, 8, 80, 80);
                    }
                    using (Pen inner = new Pen(A(130, 255, 255, 255), 1.6f))
                    {
                        g.DrawEllipse(inner, 15, 15, 66, 66);
                    }
                    painter(g);
                    using (Pen glare = new Pen(A(90, 255, 255, 255), 11f))
                    {
                        glare.StartCap = LineCap.Round;
                        g.DrawArc(glare, 17, 17, 62, 62, 205, 76);
                    }
                }
                Save(bmp, path);
            }
        }

        private static void GeneratePanels(string uiRoot)
        {
            // Generic panel.
            using (Bitmap bmp = CreateBitmap(256, 128))
            {
                using (Graphics g = CreateGraphics(bmp))
                {
                    RectangleF r = new RectangleF(5, 5, 246, 118);
                    using (LinearGradientBrush fill = new LinearGradientBrush(
                        r, A(238, 16, 26, 45), A(238, 7, 13, 29), 90f))
                    {
                        FillRoundRect(g, fill, r, 18f);
                    }
                    using (Pen border = new Pen(A(235, 224, 188, 107), 4f))
                    {
                        DrawRoundRect(g, border, r, 18f);
                    }
                    using (Pen inner = new Pen(A(95, 114, 199, 255), 2f))
                    {
                        DrawRoundRect(g, inner, new RectangleF(12, 12, 232, 104), 13f);
                    }
                    using (LinearGradientBrush shine = new LinearGradientBrush(
                        new Rectangle(12, 12, 232, 36), A(65, 255, 255, 255), A(0, 255, 255, 255), 90f))
                    {
                        FillRoundRect(g, shine, new RectangleF(13, 13, 230, 34), 11f);
                    }
                }
                Save(bmp, Path.Combine(uiRoot, "panel.png"));
            }

            // Gold button.
            using (Bitmap bmp = CreateBitmap(256, 80))
            {
                using (Graphics g = CreateGraphics(bmp))
                {
                    RectangleF r = new RectangleF(4, 4, 248, 72);
                    using (LinearGradientBrush fill = new LinearGradientBrush(
                        r, RGB(255, 214, 113), RGB(176, 92, 34), 90f))
                    {
                        FillRoundRect(g, fill, r, 22f);
                    }
                    using (Pen dark = new Pen(A(245, 57, 33, 23), 5f))
                    {
                        DrawRoundRect(g, dark, r, 22f);
                    }
                    using (Pen light = new Pen(A(165, 255, 250, 213), 2.4f))
                    {
                        g.DrawLine(light, 30, 16, 226, 16);
                    }
                    using (LinearGradientBrush shine = new LinearGradientBrush(
                        new Rectangle(12, 10, 232, 26), A(105, 255, 255, 255), A(0, 255, 255, 255), 90f))
                    {
                        FillRoundRect(g, shine, new RectangleF(14, 11, 228, 26), 12f);
                    }
                }
                Save(bmp, Path.Combine(uiRoot, "button_gold.png"));
            }

            // Blue button.
            using (Bitmap bmp = CreateBitmap(256, 80))
            {
                using (Graphics g = CreateGraphics(bmp))
                {
                    RectangleF r = new RectangleF(4, 4, 248, 72);
                    using (LinearGradientBrush fill = new LinearGradientBrush(
                        r, RGB(64, 152, 235), RGB(24, 63, 148), 90f))
                    {
                        FillRoundRect(g, fill, r, 22f);
                    }
                    using (Pen dark = new Pen(A(245, 12, 28, 55), 5f))
                    {
                        DrawRoundRect(g, dark, r, 22f);
                    }
                    using (Pen light = new Pen(A(165, 207, 245, 255), 2.4f))
                    {
                        g.DrawLine(light, 30, 16, 226, 16);
                    }
                }
                Save(bmp, Path.Combine(uiRoot, "button_blue.png"));
            }

            // Minimap frame.
            using (Bitmap bmp = CreateBitmap(280, 96))
            {
                using (Graphics g = CreateGraphics(bmp))
                {
                    RectangleF r = new RectangleF(3, 3, 274, 90);
                    using (LinearGradientBrush bg = new LinearGradientBrush(
                        r, A(242, 13, 30, 39), A(242, 5, 13, 21), 90f))
                    {
                        FillRoundRect(g, bg, r, 14f);
                    }
                    using (Pen border = new Pen(A(240, 224, 189, 106), 3.5f))
                    {
                        DrawRoundRect(g, border, r, 14f);
                    }
                    using (Pen lane = new Pen(A(115, 165, 177, 168), 20f))
                    {
                        lane.StartCap = LineCap.Round; lane.EndCap = LineCap.Round;
                        g.DrawLine(lane, 30, 52, 250, 50);
                    }
                    using (Pen river = new Pen(A(135, 43, 130, 177), 10f))
                    {
                        g.DrawLine(river, 140, 14, 140, 82);
                    }
                    using (Pen route = new Pen(A(90, 227, 213, 143), 1.5f))
                    {
                        route.DashStyle = DashStyle.Dash;
                        g.DrawLine(route, 25, 50, 255, 50);
                    }
                    FillGlow(g, new RectangleF(15, 28, 48, 48), A(90, 70, 190, 255));
                    FillGlow(g, new RectangleF(215, 28, 48, 48), A(90, 255, 80, 80));
                }
                Save(bmp, Path.Combine(uiRoot, "minimap.png"));
            }

            // Title crest: shield, wings and sword.
            using (Bitmap bmp = CreateBitmap(192, 192))
            {
                using (Graphics g = CreateGraphics(bmp))
                {
                    FillGlow(g, new RectangleF(6, 6, 180, 180), A(150, 74, 181, 255));
                    using (SolidBrush wing = new SolidBrush(A(235, 222, 185, 105)))
                    {
                        g.FillPolygon(wing, Poly(92, 70, 38, 36, 23, 54, 43, 62, 24, 78, 50, 84, 38, 101, 82, 105));
                        g.FillPolygon(wing, Poly(100, 70, 154, 36, 169, 54, 149, 62, 168, 78, 142, 84, 154, 101, 110, 105));
                    }
                    using (LinearGradientBrush shield = new LinearGradientBrush(
                        new Rectangle(50, 42, 92, 112), RGB(40, 97, 190), RGB(13, 32, 82), 90f))
                    {
                        g.FillPolygon(shield, Poly(96, 40, 144, 58, 140, 119, 96, 158, 52, 119, 48, 58));
                    }
                    using (Pen gold = new Pen(RGB(242, 206, 117), 6f))
                    {
                        g.DrawPolygon(gold, Poly(96, 42, 142, 59, 138, 118, 96, 154, 54, 118, 50, 59));
                    }
                    using (SolidBrush blade = new SolidBrush(RGB(247, 245, 226)))
                    {
                        g.FillPolygon(blade, Poly(96, 52, 104, 68, 101, 123, 91, 123, 88, 68));
                    }
                    using (Pen hilt = new Pen(RGB(247, 201, 91), 6f))
                    {
                        hilt.StartCap = LineCap.Round; hilt.EndCap = LineCap.Round;
                        g.DrawLine(hilt, 80, 104, 112, 104);
                        g.DrawLine(hilt, 96, 104, 96, 132);
                    }
                    FillCircle(g, new SolidBrush(RGB(102, 218, 255)), 96, 86, 7);
                }
                Save(bmp, Path.Combine(uiRoot, "title_crest.png"));
            }
        }

        private static void GeneratePortraits(string resourceRoot)
        {
            string img = Path.Combine(resourceRoot, "img");
            string ui = Path.Combine(resourceRoot, "ui");
            GeneratePortrait(Path.Combine(img, "hero_ally.png"), Path.Combine(ui, "portrait_ally.png"), false);
            GeneratePortrait(Path.Combine(img, "hero_enemy.png"), Path.Combine(ui, "portrait_enemy.png"), true);
        }

        private static void GeneratePortrait(string heroPath, string outPath, bool enemy)
        {
            using (Bitmap source = new Bitmap(heroPath))
            using (Bitmap bmp = CreateBitmap(112, 112))
            using (Graphics g = CreateGraphics(bmp))
            {
                RectangleF outer = new RectangleF(4, 4, 104, 104);
                using (LinearGradientBrush bg = new LinearGradientBrush(
                    outer, enemy ? RGB(100, 29, 46) : RGB(26, 71, 143),
                    enemy ? RGB(35, 15, 35) : RGB(10, 26, 66), 90f))
                {
                    g.FillEllipse(bg, outer);
                }
                using (GraphicsPath clip = new GraphicsPath())
                {
                    clip.AddEllipse(7, 7, 98, 98);
                    g.SetClip(clip);
                    g.DrawImage(source, new Rectangle(4, 3, 104, 122));
                    using (LinearGradientBrush lower = new LinearGradientBrush(
                        new Rectangle(0, 62, 112, 50), A(0, 0, 0, 0), A(145, 3, 9, 20), 90f))
                    {
                        g.FillRectangle(lower, 0, 62, 112, 50);
                    }
                    g.ResetClip();
                }
                DrawCircleFrame(g, outer, enemy ? RGB(255, 125, 95) : RGB(113, 211, 255),
                    enemy ? RGB(91, 19, 38) : RGB(22, 64, 137));
            }
        }

        // ------------------------------------------------------------------
        // Audio
        // ------------------------------------------------------------------

        private static void GenerateSounds(string soundRoot)
        {
            const int SR = 22050;
            WriteClick(Path.Combine(soundRoot, "click.wav"), SR);
            WriteSwing(Path.Combine(soundRoot, "attack.wav"), SR);
            WriteHit(Path.Combine(soundRoot, "hit.wav"), SR);
            WriteSweep(Path.Combine(soundRoot, "skill_q.wav"), SR, 900, 180, 0.28);
            WriteSwirl(Path.Combine(soundRoot, "skill_e.wav"), SR);
            WriteThunder(Path.Combine(soundRoot, "skill_r.wav"), SR);
            WriteArpeggio(Path.Combine(soundRoot, "levelup.wav"), SR, new double[] { 523.25, 659.25, 783.99, 1046.5 }, 0.13);
            WriteArpeggio(Path.Combine(soundRoot, "victory.wav"), SR, new double[] { 523.25, 659.25, 783.99, 1046.5, 1318.5 }, 0.19);
            WriteArpeggio(Path.Combine(soundRoot, "defeat.wav"), SR, new double[] { 392.0, 329.63, 261.63, 196.0 }, 0.25);
            WriteAmbient(Path.Combine(soundRoot, "music.wav"), SR);
        }

        private static void SaveWav(string path, float[] samples, int sampleRate)
        {
            using (FileStream fs = new FileStream(path, FileMode.Create))
            using (BinaryWriter bw = new BinaryWriter(fs))
            {
                int dataLen = samples.Length * 4;
                bw.Write((byte)'R'); bw.Write((byte)'I'); bw.Write((byte)'F'); bw.Write((byte)'F');
                bw.Write(36 + dataLen);
                bw.Write((byte)'W'); bw.Write((byte)'A'); bw.Write((byte)'V'); bw.Write((byte)'E');
                bw.Write((byte)'f'); bw.Write((byte)'m'); bw.Write((byte)'t'); bw.Write((byte)' ');
                bw.Write(16);
                bw.Write((short)1);
                bw.Write((short)2);
                bw.Write(sampleRate);
                bw.Write(sampleRate * 4);
                bw.Write((short)4);
                bw.Write((short)16);
                bw.Write((byte)'d'); bw.Write((byte)'a'); bw.Write((byte)'t'); bw.Write((byte)'a');
                bw.Write(dataLen);
                for (int i = 0; i < samples.Length; i++)
                {
                    double v = Math.Max(-1.0, Math.Min(1.0, samples[i]));
                    short sample = (short)(v * 32760.0);
                    bw.Write(sample);
                    bw.Write(sample);
                }
            }
        }

        private static void Normalize(float[] s, float peak)
        {
            float max = 0.0001f;
            for (int i = 0; i < s.Length; i++) max = Math.Max(max, Math.Abs(s[i]));
            float scale = peak / max;
            for (int i = 0; i < s.Length; i++) s[i] *= scale;
        }

        private static void WriteClick(string path, int sr)
        {
            int n = (int)(sr * 0.075);
            float[] s = new float[n];
            float phase = 0;
            for (int i = 0; i < n; i++)
            {
                double t = (double)i / sr;
                double env = Math.Exp(-t * 42);
                double freq = 980 - 430 * (t / 0.075);
                phase += (float)(freq / sr);
                s[i] = (float)(Math.Sin(phase * Math.PI * 2) * env * 0.6 + Math.Sin(phase * Math.PI * 4) * env * 0.12);
            }
            Normalize(s, 0.55f);
            SaveWav(path, s, sr);
        }

        private static void WriteSwing(string path, int sr)
        {
            int n = (int)(sr * 0.18);
            float[] s = new float[n];
            Random r = new Random(19);
            float lp = 0;
            for (int i = 0; i < n; i++)
            {
                double t = (double)i / sr;
                double env = Math.Sin(Math.PI * t / 0.18) * Math.Exp(-t * 10);
                lp = lp * 0.62f + ((float)r.NextDouble() * 2f - 1f) * 0.38f;
                s[i] = (float)(lp * env * 0.75 + Math.Sin(2 * Math.PI * (180 * t - 520 * t * t)) * env * 0.22);
            }
            Normalize(s, 0.6f);
            SaveWav(path, s, sr);
        }

        private static void WriteHit(string path, int sr)
        {
            int n = (int)(sr * 0.13);
            float[] s = new float[n];
            Random r = new Random(23);
            for (int i = 0; i < n; i++)
            {
                double t = (double)i / sr;
                double env = Math.Exp(-t * 36);
                double noise = r.NextDouble() * 2 - 1;
                s[i] = (float)(noise * env * 0.35 + Math.Sin(2 * Math.PI * 132 * t) * env * 0.62
                    + Math.Sin(2 * Math.PI * 264 * t) * env * 0.22);
            }
            Normalize(s, 0.68f);
            SaveWav(path, s, sr);
        }

        private static void WriteSweep(string path, int sr, double f0, double f1, double duration)
        {
            int n = (int)(sr * duration);
            float[] s = new float[n];
            Random r = new Random(29);
            float lp = 0;
            for (int i = 0; i < n; i++)
            {
                double t = (double)i / sr;
                double p = t / duration;
                double env = Math.Sin(Math.PI * p);
                double freq = f0 + (f1 - f0) * p * p;
                lp = lp * 0.72f + ((float)r.NextDouble() * 2f - 1f) * 0.28f;
                s[i] = (float)(Math.Sin(2 * Math.PI * freq * t) * env * 0.45 + lp * env * 0.48);
            }
            Normalize(s, 0.7f);
            SaveWav(path, s, sr);
        }

        private static void WriteSwirl(string path, int sr)
        {
            int durationMs = 420;
            int n = sr * durationMs / 1000;
            float[] s = new float[n];
            double phase = 0;
            for (int i = 0; i < n; i++)
            {
                double t = (double)i / sr;
                double p = t / 0.42;
                double env = Math.Sin(Math.PI * p);
                double freq = 180 + 420 * p + 45 * Math.Sin(2 * Math.PI * 11 * t);
                phase += freq / sr;
                s[i] = (float)(Math.Sin(phase * 2 * Math.PI) * env * 0.48
                    + Math.Sin(phase * 4 * Math.PI) * env * 0.16);
            }
            Normalize(s, 0.68f);
            SaveWav(path, s, sr);
        }

        private static void WriteThunder(string path, int sr)
        {
            int n = (int)(sr * 0.9);
            float[] s = new float[n];
            Random r = new Random(31);
            float lp = 0;
            for (int i = 0; i < n; i++)
            {
                double t = (double)i / sr;
                double env = Math.Exp(-t * 3.1) * (0.6 + 0.4 * Math.Exp(-t * 20));
                float white = (float)r.NextDouble() * 2f - 1f;
                lp = lp * 0.93f + white * 0.07f;
                double crack = white * Math.Exp(-t * 28) * 0.55;
                double rumble = Math.Sin(2 * Math.PI * 62 * t) * Math.Exp(-t * 4.0) * 0.5;
                s[i] = (float)((lp * 0.9 + crack + rumble) * env);
            }
            Normalize(s, 0.82f);
            SaveWav(path, s, sr);
        }

        private static void WriteArpeggio(string path, int sr, double[] notes, double step)
        {
            double total = notes.Length * step + 0.35;
            int n = (int)(sr * total);
            float[] s = new float[n];
            for (int k = 0; k < notes.Length; k++)
            {
                int start = (int)(k * step * sr);
                double freq = notes[k];
                for (int i = start; i < n; i++)
                {
                    double t = (double)(i - start) / sr;
                    double env = Math.Exp(-t * 5.5) * Math.Min(1.0, t * 80);
                    double v = Math.Sin(2 * Math.PI * freq * t) * 0.42
                        + Math.Sin(2 * Math.PI * freq * 2 * t) * 0.11
                        + Math.Sin(2 * Math.PI * freq * 3 * t) * 0.04;
                    s[i] += (float)(v * env);
                }
            }
            Normalize(s, 0.68f);
            SaveWav(path, s, sr);
        }

        private static void WriteAmbient(string path, int sr)
        {
            double duration = 12.0;
            int n = (int)(sr * duration);
            float[] s = new float[n];
            double[] notes = new double[] { 146.83, 196.0, 220.0, 293.66, 329.63, 220.0 };
            Random r = new Random(37);
            float wind = 0;
            for (int i = 0; i < n; i++)
            {
                double t = (double)i / sr;
                double loopFade = Math.Min(1.0, t / 0.8) * Math.Min(1.0, (duration - t) / 0.8);
                float white = (float)r.NextDouble() * 2f - 1f;
                wind = wind * 0.995f + white * 0.005f;
                double v = wind * 0.22;
                for (int k = 0; k < notes.Length; k++)
                {
                    double start = k * 2.0;
                    double local = t - start;
                    if (local >= 0 && local < 3.0)
                    {
                        double env = Math.Sin(Math.PI * local / 3.0);
                        v += Math.Sin(2 * Math.PI * notes[k] * t) * env * 0.085;
                        v += Math.Sin(2 * Math.PI * notes[k] * 2.0 * t) * env * 0.018;
                    }
                }
                s[i] = (float)(v * loopFade);
            }
            Normalize(s, 0.35f);
            SaveWav(path, s, sr);
        }
    }
}
