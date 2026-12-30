// Host harness for Panel.java. Android services are replaced by deterministic test doubles.
// Real pointer dispatch, score edits and native C++ rendering run on the host.
package app.tunc;
import java.awt.image.BufferedImage;
import java.io.*;
import java.util.*;
class RectF {
  float x, y, w, h;
  RectF(float l, float t, float r, float b) {
    x = l;
    y = t;
    w = r - l;
    h = b - t;
  }
  float width() {
    return w;
  }
  float left;
  boolean contains(float a, float b) {
    left = x;
    return a >= x && a < x + w && b >= y && b < y + h;
  }
}
class Paint {
  static int ANTI_ALIAS_FLAG = 1;
  enum Align { CENTER }
  enum Style { FILL, STROKE }
  int color;
  float size = 9, scale = 1, stroke = 1;
  Paint(int i) {}
  void setColor(int c) {
    color = c;
  }
  void setTypeface(int i) {}
  void setTextAlign(Align a) {}
  void setStyle(Style s) {}
  void setTextSize(float v) {
    size = v;
  }
  void setTextScaleX(float x) {
    scale = x;
  }
  void setStrokeWidth(float v) {
    stroke = v;
  }
  float measureText(String s) {
    return s.length() * .61f * size;
  }
  float ascent() {
    return -.8f * size;
  }
  float descent() {
    return .2f * size;
  }
}
class Typeface {
  static int MONOSPACE = 0, BOLD = 1;
  static int create(int f, int s) {
    return 0;
  }
}
class Canvas {
  BufferedImage b = new BufferedImage(1080, 2160, BufferedImage.TYPE_INT_RGB);
  java.awt.Graphics2D g = b.createGraphics();
  ArrayList<String> text = new ArrayList<>();
  Stack<java.awt.Graphics2D> st = new Stack<>();
  void save() {
    st.push(g);
    g = (java.awt.Graphics2D) g.create();
  }
  void restore() {
    g.dispose();
    g = st.pop();
  }
  void scale(float x, float y) {
    g.scale(x, y);
  }
  void drawColor(int c) {
    g.setColor(new java.awt.Color(c));
    g.fillRect(0, 0, 1080, 2160);
  }
  void clipRect(float x, float y, float u, float v) {
    g.clip(new java.awt.geom.Rectangle2D.Float(x, y, u - x, v - y));
  }
  void set(Paint p) {
    g.setColor(new java.awt.Color(p.color, true));
    g.setStroke(new java.awt.BasicStroke(p.stroke));
  }
  void drawRect(float x, float y, float u, float v, Paint p) {
    set(p);
    g.fill(new java.awt.geom.Rectangle2D.Float(x, y, u - x, v - y));
  }
  void drawRect(RectF b, Paint p) {
    drawRect(b.x, b.y, b.x + b.w, b.y + b.h, p);
  }
  void drawText(String s, float x, float y, Paint p) {
    text.add(s);
    set(p);
    g.setFont(new java.awt.Font("Monospaced", 1, (int) p.size));
    g.translate(x, y);
    g.scale(p.scale, 1);
    g.drawString(s, -g.getFontMetrics().stringWidth(s) / 2, 0);
  }
  void drawLine(float x, float y, float u, float v, Paint p) {
    set(p);
    g.draw(new java.awt.geom.Line2D.Float(x, y, u, v));
  }
  void drawCircle(float x, float y, float r, Paint p) {
    set(p);
    g.draw(new java.awt.geom.Ellipse2D.Float(x - r, y - r, r * 2, r * 2));
  }
  void drawRoundRect(float x, float y, float u, float v, float a, float b, Paint p) {
    set(p);
    g.draw(new java.awt.geom.RoundRectangle2D.Float(x, y, u - x, v - y, a, b));
  }
  void drawArc(float x, float y, float u, float v, int i, int j, boolean f, Paint p) {}
}
class MotionEvent {
  static final int ACTION_DOWN = 0, ACTION_UP = 1, ACTION_MOVE = 2, ACTION_CANCEL = 3,
                   ACTION_POINTER_DOWN = 5, ACTION_POINTER_UP = 6;
  int a;
  float x, y;
  MotionEvent(int k, float x, float y) {
    a = k;
    this.x = x * 3;
    this.y = y * 3;
  }
  int getPointerCount() {
    return 1;
  }
  int getActionIndex() {
    return 0;
  }
  int getPointerId(int i) {
    return 0;
  }
  int getActionMasked() {
    return a;
  }
  float getX(int i) {
    return x;
  }
  float getY(int i) {
    return y;
  }
}
class SystemClock {
  static long uptimeMillis() {
    return System.currentTimeMillis();
  }
}
class View {
  View(Main a) {}
  void setFocusable(boolean b) {}
  void invalidate() {}
  void postInvalidateDelayed(int i) {}
  void postInvalidateOnAnimation() {}
  int getWidth() {
    return 1080;
  }
  int getHeight() {
    return 2160;
  }
  protected void onDraw(Canvas c) {}
}
class AlertDialog {
  interface Fn {
    void call(Object o, int i);
  }
  static class Builder {
    Builder(Main m) {}
    Builder setTitle(String s) {
      return this;
    }
    Builder setMessage(String s) {
      return this;
    }
    Builder setItems(String[] l, Fn f) {
      return this;
    }
    Builder setNegativeButton(String s, Fn f) {
      return this;
    }
    Builder setPositiveButton(String s, Fn f) {
      return this;
    }
    void show() {}
  }
}
class Main {
  long ptr = Bridge.create();
  boolean ready = true, recording, finishingTake;
  String device = "TEST";
  Song song = new Song();
  ArrayList<Song.Sample> bank;
  short[] take;
  int samples, peak;
  int status(int i) {
    return Bridge.status(ptr, i);
  }
  void send(int op, int id, int... d) {
    Bridge.send(ptr, op, id, d);
  }
  void connect() {}
  void disconnect() {}
  void importWave() {}
  void replace(Song p) {}
  void save(int k) {}
  void loadProject(int k) {}
  void bounce(int s, boolean r) {}
  void mic() {
    recording = !recording;
  }
  void addSample(Song.Sample s, int i, int t) {}
  File getFileStreamPath(String s) {
    return new File(s);
  }
}
public class ScreenTest {
  static Panel v;
  static Main a;
  static Canvas c = new Canvas();
  static void draw() {
    c.text.clear();
    v.onDraw(c);
    for (String s : c.text)
      if (s.contains("İ"))
        throw new Error(s);
  }
  static void tap(float x, float y) {
    v.onTouchEvent(new MotionEvent(0, x, y));
    v.onTouchEvent(new MotionEvent(1, x, y));
    draw();
  }
  static void check(boolean b, String why) {
    if (!b)
      throw new Error(why);
  }
  static void save(String path) throws Exception {
    v.flash = null;
    draw();
    javax.imageio.ImageIO.write(c.b, "png", new File("out/" + path + ".png"));
  }
  public static void main(String[] args) throws Exception {
    Locale.setDefault(Locale.forLanguageTag("tr-TR"));
    a = new Main();
    v = new Panel(a);
    a.bank =
        Song.read(new FileInputStream("out/assets/names"), new FileInputStream("out/assets/bank"));
    for (int i = 1; i < a.bank.size(); i++) Song.install(a.ptr, i, a.bank.get(i));
    a.song.sendAll(a.ptr);
    Test.ptr = a.ptr;
    Bridge.open(a.ptr);
    draw();
    save("pattern");
    tap(155, 46);
    check(v.page == 3, "SMP");
    save("samples");
    tap(62, 181);
    check(v.selected > 0, "selection");
    check(Test.run(40) > 0, "preview");
    tap(256, 630);
    check(v.page == 0 && !a.song.empty(0), "load");
    tap(124, 695);
    check(v.rec, "REC");
    tap(21, 627);
    check(v.cells()[0] > 0, "step");
    tap(234, 444);
    check(v.cells()[160] == -1 && v.row == 2, "off");
    tap(230, 700);
    check(v.running, "PLAY");
    check(Test.run(28) > 0, "pattern audio");
    tap(182, 698);
    Test.run(1);
    check(!v.running && a.status(0) == -1, "STOP");
    tap(17, 84);
    check(!v.fx, "8 tracks");
    save("eight");
    tap(215, 11);
    check(v.page == 8, "mic");
    save("mic");
    tap(150, 591);
    check(a.recording, "record button");
    a.recording = false;
    for (int i = 0; i <= 8; i++) {
      v.go(i);
      draw();
      if (i == 2)
        for (int j = 0; j < 8; j++) {
          v.tab = j;
          draw();
        }
      if (i == 3) {
        v.sub = 1;
        draw();
        save("wave");
      }
    }
    System.out.println("UI passed on tr-TR: empty > sample > preview > load > REC > pad > OFF > "
                       + "PLAY > STOP > 8 tracks > MIC and all 9 pages");
    Bridge.destroy(a.ptr);
  }
}
