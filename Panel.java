package app.tunc;
import static java.lang.Math.*;

import android.app.*;
import android.graphics.*;
import android.os.*;
import android.view.*;
import android.widget.*;
import java.io.*;
import java.util.*;
import java.util.function.IntConsumer;
class Panel extends View implements Defs {
  static final int BG = 0xff101216, KEY = 0xff242932, FG = 0xffe8edf3, DIM = 0xff97a4b4,
                   A = 0xff6fe6c6, B = 0xffffad60, C = 0xffc3a4ff, G = 0xff25473f, RED = 0xffff7867;
  static final String[] TABS = {"PATT", "FX", "SYNTH", "SMP", "MIX", "MSTR", "SONG", "PERF"};
  static final String[] NOTES = {"C", "C#", "D", "D#", "E", "F", "F#", "G", "G#", "A", "A#", "B"};
  static final String[] folders = {"KICK", "SNARE", "CYMBALS", "PERCS", "BASS", "PLUCK", "USER"};
  static final String[] scales = {"CHROM", "MINOR", "MAJOR", "PENTA", "PHRYG"};
  static final int[][] intervals = {{0, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11}, {0, 2, 3, 5, 7, 8, 10},
      {0, 2, 4, 5, 7, 9, 11}, {0, 3, 5, 7, 10}, {0, 1, 3, 5, 7, 8, 10}};
  Main a;
  Paint pen = new Paint(Paint.ANTI_ALIAS_FLAG);
  Canvas cv;
  float zoom, H, bottom;
  int page, tr, pi, row, first, skip = 1, oct = 3, root = 5, scale = 1, keys = 0, vel = 110, tab,
                                tableRow, folder, selected, samplePage, orderPage, takeType = 0,
                                sub, anchor = -1, anchorTr = -1;
  int[] clip;
  int clipW, clipH;
  boolean running, rec, live, songMode, loop = true, fx = true, follow = true, large;
  long started, hintEnd;
  String message = "";
  static class Hit {
    RectF box;
    Runnable tap;
    IntConsumer slide;
    int note = -1, slot, track = -1, r;
    Runnable up;
    Hit(RectF b, Runnable f) {
      box = b;
      tap = f;
    }
  }
  ArrayList<Hit> hits = new ArrayList<>();
  Hit[] held = new Hit[32];
  float[] dx = new float[32], dy = new float[32];
  long[] pressed = new long[32];
  int[] written = new int[32], heldInst = new int[32];
  RectF flash;
  long flashed;
  ArrayDeque<Song.Pattern> undo = new ArrayDeque<>(), redo = new ArrayDeque<>();
  Panel(Main main) {
    super(main);
    a = main;
    pen.setTypeface(Typeface.create(Typeface.MONOSPACE, Typeface.BOLD));
    setFocusable(true);
    Arrays.fill(written, -1);
  }
  Song p() {
    return a.song;
  }
  Song.Pattern pat() {
    return p().patterns.get(pi);
  }
  int ins() {
    return p().slots[tr];
  }
  int[] h() {
    return p().patches[ins()];
  }
  int index() {
    return (row * 16 + tr) * 10;
  }
  int[] cells() {
    return pat().cells;
  }
  void hint(String s) {
    message = s;
    hintEnd = SystemClock.uptimeMillis() + 3300;
    invalidate();
    postInvalidateDelayed(3350);
  }
  void reset() {
    page = tr = pi = row = first = selected = folder = samplePage = orderPage = 0;
    anchor = -1;
    running = rec = large = false;
    undo.clear();
    redo.clear();
  }
  void go(int i) {
    page = i;
    sub = 0;
    large = false;
    invalidate();
  }
  String num(int i) {
    return i < 10 ? "0" + i : "" + i;
  }
  String note(int n) {
    return n < 0 ? "OFF" : n == 0 ? "···" : NOTES[n % 12] + (n / 12 - 1);
  }
  int clamp(int v, int l, int r) {
    return max(l, min(v, r));
  }
  void rect(float x, float y, float w, float h, int color) {
    pen.setColor(color);
    cv.drawRect(x, y, x + w, y + h, pen);
  }
  void text(String label, float x, float y, float w, float h, int color, float size) {
    if (w <= 0 || h <= 0)
      return;
    label = label.toUpperCase(Locale.ROOT);
    pen.setTextSize(size);
    pen.setColor(color);
    pen.setTextAlign(Paint.Align.CENTER);
    float need = pen.measureText(label);
    if (need > w - 1)
      pen.setTextScaleX(max(.65f, (w - 1) / need));
    cv.save();
    cv.clipRect(x, y, x + w, y + h);
    cv.drawText(label, x + w / 2, y + h / 2 - (pen.ascent() + pen.descent()) / 2, pen);
    cv.restore();
    pen.setTextScaleX(1);
  }
  Hit hit(float x, float y, float w, float h, Runnable f) {
    Hit b = new Hit(new RectF(x, y, x + w, y + h), f);
    hits.add(b);
    return b;
  }
  Hit key(float x, float y, float w, float h, String label, int col, Runnable f) {
    rect(x + 1, y + 1, w - 2, h - 2, col);
    text(label, x, y, w, h, col == A || col == B || col == RED || col == FG ? BG : FG, 9);
    return hit(x, y, w, h, f);
  }
  Hit btn(int i, int n, float y, float height, String label, int col, Runnable f) {
    float w = 360f / n;
    return key(w * i, y, w, height, label, col, f);
  }
  void menu(String title, String[] labels, IntConsumer fn) {
    new AlertDialog.Builder(a)
        .setTitle(title)
        .setItems(labels,
            (d, i) -> {
              fn.accept(i);
              invalidate();
            })
        .setNegativeButton("CANCEL", null)
        .show();
  }
  void confirm(String s, Runnable yes) {
    new AlertDialog.Builder(a)
        .setMessage(s)
        .setPositiveButton("OK",
            (d, i) -> {
              yes.run();
              invalidate();
            })
        .setNegativeButton("CANCEL", null)
        .show();
  }
  void slider(float y, float height, String name, int[] arr, int k, int lo, int hi, Runnable send) {
    int value = arr[k];
    float amount = (value - lo) / (float) max(1, hi - lo);
    rect(1, y + 1, 358, height - 2, 0xff191e25);
    text(name, 1, y, 85, height, FG, 9);
    rect(92, y + height / 2 - 2, 191, 4, KEY);
    rect(92, y + height / 2 - 2, 191 * amount, 4, A);
    rect(90 + 191 * amount, y + height / 2 - 6, 5, 12, FG);
    String v = String.valueOf(value);
    if ((name.equals("RATE") || name.equals("RATE2") || name.equals("TIME")) && value >= 0
        && value < 10)
      v = RATES[value];
    if (name.equals("FILTER"))
      v = new String[] {"LP", "HP", "BP"}[value];
    if (name.equals("SHAPE"))
      v = new String[] {"TRI", "SAW", "SQUARE", "SINE"}[value];
    if (name.equals("LOOP"))
      v = new String[] {"OFF", "LOOP", "PING PONG"}[value];
    text("−", 65, y, 24, height, DIM, 13);
    text(v, 284, y, 50, height, B, 10);
    text("+", 334, y, 24, height, DIM, 13);
    hit(0, y, 360, height, null).slide = x -> {
      int val = x < 90 ? arr[k] - 1
          : x > 285    ? arr[k] + 1
                       : round(lo + (hi - lo) * (x - 92) / 191f);
      arr[k] = clamp(val, lo, hi);
      send.run();
    };
  }
  void track(int t) {
    tr = (t + 16) % 16;
    selected = 0;
    invalidate();
  }
  void chooseTrack() {
    String[] labels = new String[16];
    for (int i = 0; i < 16; i++) labels[i] = num(i + 1) + "  " + p().names[p().slots[i]];
    menu("TRACK", labels, this::track);
  }
  void chooseSlot() {
    String[] labels = new String[128];
    for (int i = 0; i < 128; i++) labels[i] = num(i + 1) + "  " + p().names[i];
    menu("INSTRUMENT", labels, i -> {
      p().slots[tr] = i;
      selected = 0;
      if (page == 0 && cells()[index()] > 0) {
        snapshot();
        cells()[index() + 1] = i;
        updateCell(index());
      }
      if (p().empty(i))
        go(3);
    });
  }
  void updateCell(int off) {
    a.send(13, pi * 2048 + off / 10, Arrays.copyOfRange(cells(), off, off + 10));
  }
  void patch() {
    a.send(2, ins(), h());
  }
  void selectPattern(int i) {
    pi = i;
    row = first = 0;
    anchor = -1;
    undo.clear();
    redo.clear();
  }
  void patternList() {
    int n = p().patterns.size();
    String[] l = new String[n + 2];
    l[0] = "+ NEW";
    l[1] = "+ CLONE";
    for (int j = 0; j < n; j++) l[j + 2] = "P" + num(j + 1) + "   " + p().patterns.get(j).length;
    menu("PATTERN", l, k -> {
      if (k < 2) {
        if (n >= 256)
          return;
        p().patterns.add(k == 0 ? new Song.Pattern() : pat().copy());
        a.send(4, n, p().patterns.get(n).length);
        p().sendPattern(a.ptr, n);
        selectPattern(n);
      } else
        selectPattern(k - 2);
    });
  }
  void snapshot() {
    undo.addLast(pat().copy());
    if (undo.size() > 36)
      undo.removeFirst();
    redo.clear();
  }
  void undo(boolean back) {
    ArrayDeque<Song.Pattern> x = back ? undo : redo, y = back ? redo : undo;
    if (x.isEmpty())
      return;
    y.addLast(pat());
    p().patterns.set(pi, x.removeLast());
    row = min(row, pat().length - 1);
    anchor = -1;
    patSync();
  }
  void patSync() {
    p().sendPattern(a.ptr, pi);
  }
  void writeStep(int n, int inst, int pointer) {
    int at = row, which = pi, now = a.status(0);
    if (live && running) {
      if (now < 0)
        return;
      which = now / 128;
      at = now % 128;
    }
    if (which == pi)
      snapshot();
    int offset = (at * 16 + tr) * 10;
    int[] d = p().patterns.get(which).cells;
    d[offset] = n;
    d[offset + 1] = inst;
    if (n > 0 && vel != 110)
      putFx(d, offset, VEL, vel);
    if (n < 0)
      Arrays.fill(d, offset + 2, offset + 10, 0);
    a.send(13, which * 2048 + offset / 10, Arrays.copyOfRange(d, offset, offset + 10));
    if (pointer >= 0 && live)
      written[pointer] = which * 2048 + offset / 10;
    if (!live)
      row = (row + skip) % pat().length;
    invalidate();
  }
  void putFx(int[] d, int o, int key, int v) {
    for (int i = 2; i < 10; i += 2)
      if (d[o + i] == key) {
        d[o + i + 1] = v;
        return;
      }
    for (int i = 2; i < 10; i += 2)
      if (d[o + i] == 0) {
        d[o + i] = key;
        d[o + i + 1] = v;
        return;
      }
  }
  void start() {
    a.connect();
    follow = true;
    running = true;
    started = SystemClock.uptimeMillis();
    a.send(6, pi, songMode ? 1 : 0, loop ? 1 : 0, rec ? p().master[29] * 16 : 0);
  }
  void stop() {
    running = false;
    a.send(7, 0);
  }
  void mainBar() {
    btn(0, 4, 0, 28, "TUNC / 02", G, () -> hint(a.device));
    btn(1, 4, 0, 28, p().master[0] + " BPM", KEY, () -> go(5));
    btn(2, 4, 0, 28, a.recording ? "END REC" : "MIC", a.recording ? RED : KEY, () -> {
      if (a.recording)
        a.mic();
      else
        go(8);
    });
    btn(3, 4, 0, 28, "FILE", KEY, this::file);
    for (int i = 0; i < 8; i++) {
      int j = i;
      btn(j, 8, 28, 35, TABS[j], page == i ? A : KEY, () -> go(j));
    }
    float y = H - 42;
    btn(0, 7, y, 42, "UNDO", KEY, () -> undo(true));
    btn(1, 7, y, 42, "REDO", KEY, () -> undo(false));
    btn(2, 7, y, 42, "REC", rec ? RED : KEY, () -> rec = !rec);
    btn(3, 7, y, 42, "STOP", KEY, this::stop);
    btn(4, 7, y, 42, running ? "RESTART" : "PLAY", running ? A : FG, this::start);
    btn(5, 7, y, 42, songMode ? "SONG" : "PATT", songMode ? G : KEY, () -> songMode = !songMode);
    btn(6, 7, y, 42, "LOOP", loop ? G : KEY, () -> loop = !loop);
    String info = SystemClock.uptimeMillis() < hintEnd ? message
                                                       : a.device + "   /   P" + num(pi + 1) + "   "
            + num(row + 1) + "   TR " + num(tr + 1) + "   I" + num(ins() + 1);
    text(info, 0, bottom, 360, 21, A, 9);
  }
  protected void onDraw(Canvas c) {
    super.onDraw(c);
    cv = c;
    zoom = getWidth() / 360f;
    H = getHeight() / zoom;
    bottom = H - 63;
    hits.clear();
    c.drawColor(BG);
    c.save();
    c.scale(zoom, zoom);
    if (!a.ready) {
      text(a.device, 0, H / 2 - 20, 360, 40, A, 12);
      c.restore();
      return;
    }
    mainBar();
    switch (page) {
      case 0:
        pattern();
        break;
      case 1:
        effects();
        break;
      case 2:
        synth();
        break;
      case 3:
        samplePage();
        break;
      case 4:
      case 5:
        mixer();
        break;
      case 6:
        song();
        break;
      case 7:
        perform();
        break;
      case 8:
        mic();
        break;
    }
    long age = SystemClock.uptimeMillis() - flashed;
    if (flash != null && age < 140) {
      pen.setColor(0x00b5ffe7 | ((int) (70 * (1 - age / 140f)) << 24));
      c.drawRect(flash, pen);
      postInvalidateOnAnimation();
    }
    for (Hit b : held)
      if (b != null && b.note >= 0) {
        pen.setColor(0x77ffb263);
        c.drawRect(b.box, pen);
      }
    c.restore();
  }
  float keyHeight() {
    return min(195, max(110, (bottom - 140) * .36f));
  }
  void pattern() {
    int now = running ? a.status(0) : -1;
    if (now >= 0 && follow && songMode && pi != now / 128)
      selectPattern(now / 128);
    int n = fx ? 4 : 8, base = tr / n * n;
    btn(0, 7, 64, 33, fx ? "FX ON" : "FX OFF", fx ? G : KEY, () -> fx = !fx);
    btn(1, 7, 64, 33, "‹", KEY, () -> track(tr - n));
    btn(2, 7, 64, 33, "TR " + num(tr + 1), KEY, this::chooseTrack);
    btn(3, 7, 64, 33, "›", KEY, () -> track(tr + n));
    btn(4, 7, 64, 33, "P" + num(pi + 1), KEY, this::patternList);
    btn(5, 7, 64, 33, "LEN " + pat().length, KEY,
        () -> menu("STEPS", new String[] {"16", "32", "64", "128"}, j -> {
          snapshot();
          pat().length = 16 << j;
          row = first = 0;
          anchor = -1;
          a.send(4, pi, pat().length);
        }));
    btn(6, 7, 64, 33, "I" + num(ins() + 1), KEY, this::chooseSlot);
    float kY = large ? 98 : bottom - keyHeight();
    if (!large) {
      float dy = 19, w = 338f / n;
      int lines = max(1, (int) ((kY - 176) / dy)),
          cursor = now >= 0 && now / 128 == pi && follow ? now % 128 : row;
      if (follow && (cursor < first || cursor >= first + lines))
        first = cursor / lines * lines;
      first = clamp(first, 0, max(0, pat().length - lines));
      for (int i = 0; i < n; i++) {
        int t = base + i;
        String name = p().names[p().slots[t]];
        key(22 + i * w, 98, w, 24,
            num(t + 1) + " "
                + (name.equals("EMPTY") ? "—" : name.substring(0, min(fx ? 9 : 4, name.length()))),
            t == tr ? A : KEY, () -> track(t));
      }
      for (int l = 0; l < lines && l + first < pat().length; l++) {
        int r = first + l;
        float y = 122 + l * dy;
        boolean play = now == pi * 128 + r;
        rect(0, y, 360, dy - 1, play ? 0xff513522 : r % 4 == 0 ? 0xff1e242c : BG);
        text("" + (r + 1), 0, y, 21, dy, play ? B : DIM, 8);
        for (int j = 0; j < n; j++) {
          int t = base + j, o = (r * 16 + t) * 10;
          float x = 22 + j * w;
          boolean focus = r == row && t == tr;
          if (focus
              || anchor >= 0 && r >= min(row, anchor) && r <= max(row, anchor)
                  && t >= min(tr, anchorTr) && t <= max(tr, anchorTr))
            rect(x, y, w - 1, dy - 1, focus ? 0xff215649 : G);
          rect(x, y, 1, dy, KEY);
          int[] data = cells();
          float unit = w / (fx ? 6 : 2);
          text(note(data[o]), x, y, unit * 1.15f, dy, data[o] == 0 ? 0xff596271 : A, 9);
          text(data[o] > 0 ? num(data[o + 1] + 1) : "··", x + unit * 1.15f, y, .85f * unit, dy,
              data[o] > 0 ? C : 0xff49545f, 8);
          if (fx)
            for (int f = 0; f < 4; f++) {
              int ix = o + 2 + 2 * f, v = data[ix];
              text(v == 0 ? "··" : FX[v].substring(0, 1) + Integer.toHexString(data[ix + 1] & 255),
                  x + (2 + f) * unit, y, unit, dy, v == 0 ? 0xff46505b : B, 8);
            }
          Hit b = hit(x, y, w, dy, null);
          b.r = r;
          b.track = t;
        }
      }
      float y = kY - 34;
      String info = "I" + num(ins() + 1) + " " + p().names[ins()];
      for (int i = 2; i < 10; i += 2)
        if (cells()[index() + i] != 0)
          info += " / " + FX[cells()[index() + i]] + " " + cells()[index() + i + 1];
      text(info, 0, y - 20, 360, 20, B, 9);
      hit(0, y - 20, 360, 20, () -> go(1));
      btn(0, 7, y, 34, live ? "LIVE" : "STEP", live ? G : KEY, () -> live = !live);
      btn(1, 7, y, 34, "+" + skip, KEY,
          ()
              -> menu("STEP", new String[] {"0", "1", "2", "4", "8", "16"},
                  j -> skip = j == 0 ? 0 : 1 << (j - 1)));
      btn(2, 7, y, 34, "AREA", anchor >= 0 ? A : KEY, () -> {
        anchor = anchor < 0 ? row : -1;
        anchorTr = tr;
      });
      btn(3, 7, y, 34, "EDIT", KEY, this::edit);
      btn(4, 7, y, 34, "OFF", KEY, () -> writeStep(-1, ins(), -1));
      btn(5, 7, y, 34, "DEL", KEY, () -> block(0));
      btn(6, 7, y, 34, "KEYS", KEY, this::keyMenu);
    }
    keyboard(kY);
  }
  void keyMenu() {
    menu("KEYS", new String[] {"PADS", "PIANO", "DRUM", "48 PADS", "ROOT", "SCALE", "VELOCITY"},
        j -> {
          if (j < 3) {
            keys = j;
            large = false;
          }
          if (j == 3) {
            keys = 0;
            large = true;
            page = 0;
          }
          if (j == 4)
            menu("ROOT", NOTES, k -> root = k);
          if (j == 5)
            menu("SCALE", scales, k -> scale = k);
          if (j == 6)
            menu("VELOCITY", new String[] {"32", "64", "80", "96", "110", "127"},
                k -> vel = new int[] {32, 64, 80, 96, 110, 127}[k]);
        });
  }
  void keyboard(float y) {
    btn(0, 5, y, 32, "OCT −", KEY, () -> oct = max(0, oct - 1));
    btn(1, 5, y, 32, NOTES[root] + oct, KEY, () -> menu("ROOT", NOTES, j -> root = j));
    btn(2, 5, y, 32, "OCT +", KEY, () -> oct = min(6, oct + 1));
    btn(3, 5, y, 32, scales[scale], KEY, () -> menu("SCALE", scales, j -> scale = j));
    btn(4, 5, y, 32, large ? "BACK" : new String[] {"PADS", "PIANO", "DRUM"}[keys], KEY, () -> {
      if (large)
        large = false;
      else
        keyMenu();
    });
    y += 32;
    if (keys == 1) {
      float w = 360f / 7;
      int[] ns = {0, 2, 4, 5, 7, 9, 11, 1, 3, 6, 8, 10}, ls = {1, 2, 4, 5, 6};
      for (int i = 0; i < 12; i++) {
        int n = (oct + 1) * 12 + ns[i];
        Hit b = key(i < 7 ? i * w : (ls[i - 7] - .33f) * w, y, i < 7 ? w : .66f * w,
            (bottom - y) * (i < 7 ? 1 : .56f), note(n), i < 7 ? FG : KEY, null);
        b.note = n;
        b.slot = ins();
      }
      return;
    }
    int cols = keys == 2 ? 4 : 6, rows = large ? 8 : keys == 2 ? 4 : 3;
    float h = (bottom - y) / rows;
    int[] ints = intervals[scale];
    for (int i = 0; i < cols * rows; i++) {
      int idx = (rows - 1 - i / cols) * cols + i % cols,
          n = keys == 2
          ? 60
          : min(127, (oct + 1) * 12 + root + idx / ints.length * 12 + ints[idx % ints.length]),
          slot = keys == 2 ? i : ins();
      Hit b = key(i % cols * 360f / cols, y + i / cols * h, 360f / cols, h,
          keys == 2 ? num(i + 1) + " " + p().names[slot] : note(n), n % 12 == root ? G : KEY, null);
      b.note = n;
      b.slot = slot;
    }
  }
  void edit() {
    menu("BLOCK",
        new String[] {"DELETE", "COPY", "PASTE", "DUPLICATE", "FILL", "QUANTIZE", "HUMANIZE",
            "RAMP FX1", "+1", "-1", "+12", "-12", "CLEAR FX", "ALL"},
        this::block);
  }
  void block(int action) {
    if (action == 13) {
      anchor = 0;
      anchorTr = 0;
      row = pat().length - 1;
      tr = 15;
      return;
    }
    int r = anchor < 0 ? row : min(anchor, row), t = anchor < 0 ? tr : min(anchorTr, tr),
        last = anchor < 0 ? row : max(anchor, row), end = anchor < 0 ? tr : max(anchorTr, tr);
    int[] c = cells();
    if (action != 1)
      snapshot();
    if (action == 1 || action == 3) {
      clipW = end - t + 1;
      clipH = last - r + 1;
      clip = new int[clipW * clipH * 10];
      for (int i = 0; i < clipH; i++)
        System.arraycopy(c, ((r + i) * 16 + t) * 10, clip, i * clipW * 10, clipW * 10);
    }
    if ((action == 2 || action == 3) && clip != null) {
      int start = action == 2 ? row : last + 1, left = action == 2 ? tr : t;
      for (int i = 0; i < clipH && start + i < pat().length; i++)
        System.arraycopy(
            clip, i * clipW * 10, c, ((start + i) * 16 + left) * 10, min(clipW, 16 - left) * 10);
    }
    for (int i = r; i <= last; i++)
      for (int j = t; j <= end; j++) {
        int o = (i * 16 + j) * 10, s = (r * 16 + j) * 10, e = (last * 16 + j) * 10;
        if (action == 0)
          Arrays.fill(c, o, o + 10, 0);
        if (action == 4 && (i - r) % max(1, skip) == 0)
          System.arraycopy(c, s, c, o, 10);
        if (action == 5 || action == 6)
          for (int k = 2; k < 10; k += 2)
            if (c[o + k] == MOVE)
              c[o + k] = c[o + k + 1] = 0;
        if (action == 6 && c[o] > 0)
          putFx(c, o, MOVE, (int) (random() * 17) - 8);
        if (action == 7 && last > r && c[s + 2] > 0 && c[s + 2] == c[e + 2]) {
          c[o + 2] = c[s + 2];
          c[o + 3] = c[s + 3] + (i - r) * (c[e + 3] - c[s + 3]) / (last - r);
        }
        if (action >= 8 && action <= 11 && c[o] > 0)
          c[o] = clamp(c[o] + new int[] {1, -1, 12, -12}[action - 8], 1, 127);
        if (action == 12)
          Arrays.fill(c, o + 2, o + 10, 0);
      }
    anchor = -1;
    patSync();
    invalidate();
  }
  void effects() {
    btn(0, 3, 65, 34, "‹ STEP", KEY, () -> row = max(0, row - 1));
    btn(1, 3, 65, 34, "TR " + num(tr + 1) + " / " + (row + 1), G, () -> go(0));
    btn(2, 3, 65, 34, "STEP ›", KEY, () -> row = min(pat().length - 1, row + 1));
    float ht = min(79, (bottom - 100) / 4);
    for (int i = 0; i < 4; i++) {
      int o = index() + 2 + 2 * i, k = cells()[o];
      float y = 100 + i * ht;
      key(0, y, 270, ht * .46f, "FX" + (i + 1) + "   " + FX[k], k == 0 ? KEY : G,
          () -> menu("FX COMMAND", Arrays.copyOf(FX, M8 + 10), j -> {
            snapshot();
            cells()[o] = j;
            cells()[o + 1] = clamp(h()[j], LO[j], HI[j]);
            if (j >= M1 && j <= M8)
              cells()[o + 1] = 50;
            updateCell(index());
          }));
      key(270, y, 90, ht * .46f, "CLEAR", KEY, () -> {
        snapshot();
        cells()[o] = cells()[o + 1] = 0;
        updateCell(index());
      });
      if (k != 0)
        slider(y + ht * .46f, ht * .54f, FX[k], cells(), o + 1, LO[k], HI[k],
            () -> updateCell(index()));
    }
    if (bottom > 100 + 4 * ht + 128)
      keyboard(max(100 + 4 * ht, bottom - keyHeight()));
  }
  void instBar() {
    btn(0, 4, 64, 36, "I" + num(ins() + 1), KEY, this::chooseSlot);
    btn(1, 4, 64, 36, ENGINE[h()[TYPE]], G, () -> menu("ENGINE", ENGINE, j -> {
      h()[TYPE] = j;
      if (p().names[ins()].equals("EMPTY") || h()[SOURCE] == 0)
        p().names[ins()] = ENGINE[j];
      patch();
      if (p().empty(ins()))
        go(3);
    }));
    btn(2, 4, 64, 36, "PRESET", KEY, () -> menu("PRESETS", PN, j -> {
      int i = ins(), source = h()[SOURCE];
      p().patches[i] = PRESETS[j].clone();
      if (h()[TYPE] == 5)
        h()[SOURCE] = source;
      p().map(i);
      p().names[i] = PN[j];
      patch();
      go(p().empty(i) ? 3 : 2);
    }));
    btn(3, 4, 64, 36, p().names[ins()], KEY, () -> go(3));
  }
  static final int[][] groups = {{WAVE, FM, RATIO, SUB, DETUNE, NOISE, PITCH, FINE, GLIDE, VIB},
      {CUT, RES, FILTER, ENV, DRIVE, FOLD, CRUSH, WIDTH, GAIN}, {ATT, DEC, SUS, REL},
      {RATE, DEPTH, SHAPE, PHASE, SYNC, FREQ, RATE2, DEPTH2},
      {SIZE, DENS, SPRAY, SPEED, START, END, ROOT, FADE, REV, LOOP},
      {VOL, PAN, REVERB, DELAY, DUCK}};
  void synth() {
    instBar();
    String[] names = {"OSC", "FILTER", "ENV", "LFO", "SOURCE", "SEND", "TABLE", "MAC"};
    for (int i = 0; i < 8; i++) {
      int j = i;
      btn(j, 8, 101, 32, names[j], tab == j ? A : KEY, () -> tab = j);
    }
    float y = 135, kY = max(y + 145, bottom - keyHeight());
    if (tab < 6) {
      if (tab == 3)
        for (int j = 0; j < 2; j++) {
          int d = DEST + j;
          btn(j, 2, y, 31, "LFO " + (j + 1) + " → " + FX[h()[d]], G,
              () -> menu("DESTINATION", new String[] {"CUT", "WAVE", "PITCH", "FM", "DRIVE"}, i -> {
                h()[d] = new int[] {CUT, WAVE, PITCH, FM, DRIVE}[i];
                patch();
              }));
        }
      if (tab == 3)
        y += 32;
      float ht = min(45, (kY - y) / groups[tab].length);
      for (int k : groups[tab]) {
        slider(y, ht, FX[k], h(), k, LO[k], HI[k], this::patch);
        y += ht;
      }
    } else if (tab == 6) {
      btn(0, 4, y, 32, h()[TABLE] > 0 ? "ON" : "OFF", h()[TABLE] > 0 ? A : KEY, () -> {
        h()[TABLE] ^= 1;
        patch();
      });
      btn(1, 4, y, 32, "LEN " + h()[STEPS], KEY, () -> {
        h()[STEPS] = 48 - h()[STEPS];
        tableRow %= h()[STEPS];
        patch();
      });
      btn(2, 4, y, 32, "DIV " + h()[DIV], KEY, () -> {
        h()[DIV] = h()[DIV] % 8 + 1;
        patch();
      });
      btn(3, 4, y, 32, "ROW " + (tableRow + 1), G,
          () -> menu("TABLE ROW", numberList(h()[STEPS]), j -> tableRow = j));
      y += 34;
      int[] table = p().tables[ins()];
      float ht = min(74, (kY - y) / 3);
      for (int i = 0; i < 3; i++) {
        int o = tableRow * 6 + i * 2, k = table[o];
        btn(0, 1, y, ht / 2, FX[k], KEY, () -> menu("TABLE FX", Arrays.copyOf(FX, M1), j -> {
          table[o] = j;
          table[o + 1] = clamp(h()[j], LO[j], HI[j]);
          a.send(12, ins(), table);
        }));
        if (k > 0)
          slider(y + ht / 2, ht / 2, FX[k], table, o + 1, LO[k], HI[k],
              () -> a.send(12, ins(), table));
        y += ht;
      }
    } else {
      int[] target = {
          RATE, DEPTH, CUT, DRIVE, WAVE, FM, DELAY, REVERB, SUB, RES, DETUNE, FOLD, SPRAY};
      String[] l = new String[target.length];
      for (int i = 0; i < l.length; i++) l[i] = FX[target[i]];
      for (int i = 0; i < 8; i++) {
        int k = M1 + i;
        btn(i % 2, 2, y + (i / 2) * 39, 38, "M" + (i + 1) + " → " + FX[h()[k]], G,
            () -> menu("MACRO", l, j -> {
              h()[k] = target[j];
              patch();
            }));
      }
    }
    if (bottom > kY + 75)
      keyboard(kY);
  }
  String[] numberList(int count) {
    String[] l = new String[count];
    for (int j = 0; j < count; j++) l[j] = num(j + 1);
    return l;
  }
  void load(int idx, int type) {
    if (idx <= 0 || idx >= a.bank.size()) {
      hint("SELECT A SAMPLE FIRST");
      return;
    }
    String name = a.bank.get(idx).name;
    p().load(ins(), idx, name.substring(name.indexOf('/') + 1), type);
    patch();
    selected = idx;
    hint("I" + num(ins() + 1) + " / " + name);
  }
  void audition(int idx) {
    a.send(8, 15, tr, ins(), 60, 110, idx);
  }
  void waveform(Song.Sample clip, float y, float height) {
    rect(0, y, 360, height, 0xff181f27);
    short[] x = clip.pcm;
    int count = x.length / clip.channels;
    float start = 3.6f * h()[START], end = 3.6f * h()[END];
    rect(start, y, max(1, end - start), height, G);
    for (int i = 0; i < 360; i++) {
      int peak = 0;
      for (int k = i * count / 360; k < (i + 1) * count / 360; k += max(1, count / 72000))
        peak = max(peak, abs((int) x[k * clip.channels]));
      float r = max(1, peak * height / 65536f);
      rect(i, y + height / 2 - r, .9f, r * 2, A);
    }
    int lo = clamp((int) (count * .01 * h()[START]), 0, count - 1),
        hi = clamp((int) (count * .01 * h()[END]), lo + 1, count), n = min(1024, hi - lo);
    float pos = lo + (hi - lo - n) * h()[WAVE] * .01f;
    rect(360 * pos / count, y, 1.5f, height, B);
    y += height + 3;
    rect(0, y, 360, height, 0xff171c23);
    for (int j = 0; j <= 8; j++) {
      float offset = j == 8 ? pos : lo + (hi - lo - n) * j / 7f,
            base = y + height * (.23f + .54f * (j == 8 ? h()[WAVE] * .01f : j / 7f));
      float prev = 0;
      pen.setColor(j == 8 ? B : 0x606de5c6);
      pen.setStrokeWidth(j == 8 ? 1.4f : .5f);
      int z = (int) offset;
      float delta = x[(z + n - 1) * clip.channels] - x[z * clip.channels];
      for (int k = 0; k <= 300; k++) {
        float q = k / 300f;
        float v = base
            - height * .2f * (x[(z + (int) ((n - 1) * q)) * clip.channels] - delta * (q - .5f))
                / 32768f;
        if (k > 0)
          cv.drawLine(k + 29, prev, k + 30, v, pen);
        prev = v;
      }
    }
    pen.setStrokeWidth(1);
    hit(0, y, 360, height, null).slide = v -> {
      h()[WAVE] = clamp(v * 100 / 360, 0, 100);
      patch();
    };
  }
  void samplePage() {
    instBar();
    float y = 101;
    btn(0, 4, y, 34, "BANK", sub == 0 ? A : KEY, () -> sub = 0);
    btn(1, 4, y, 34, "EDIT", sub == 1 ? A : KEY, () -> sub = 1);
    btn(2, 4, y, 34, "IMPORT", KEY, a::importWave);
    btn(3, 4, y, 34, "MIC", KEY, () -> go(8));
    y += 36;
    if (sub == 0) {
      for (int i = 0; i < folders.length; i++) {
        int j = i;
        btn(i, 7, y, 32, folders[i], folder == i ? G : KEY, () -> {
          folder = j;
          samplePage = 0;
          selected = 0;
        });
      }
      y += 34;
      ArrayList<Integer> list = new ArrayList<>();
      for (int i = 1; i < a.bank.size(); i++)
        if (a.bank.get(i).name.startsWith(folders[folder] + "/"))
          list.add(i);
      int rows = max(1, (int) ((bottom - y - 77) / 36)), size = rows * 2,
          pages = max(1, (list.size() + size - 1) / size);
      samplePage = clamp(samplePage, 0, pages - 1);
      for (int j = 0; j < size && j + samplePage * size < list.size(); j++) {
        int idx = list.get(j + samplePage * size);
        String name = a.bank.get(idx).name;
        btn(j % 2, 2, y + 36 * (j / 2), 36, name.substring(name.indexOf('/') + 1),
            idx == selected          ? B
                : idx == h()[SOURCE] ? A
                                     : KEY,
            () -> {
              selected = idx;
              audition(idx);
            });
      }
      if (list.isEmpty())
        text("MIC OR IMPORT TO ADD A SAMPLE", 0, y + 20, 360, 32, DIM, 10);
      y = bottom - 75;
      btn(0, 3, y, 32, "‹", KEY, () -> samplePage = (samplePage + pages - 1) % pages);
      btn(1, 3, y, 32, (samplePage + 1) + " / " + pages + "   " + list.size() + " WAV", G,
          () -> {});
      btn(2, 3, y, 32, "›", KEY, () -> samplePage = (samplePage + 1) % pages);
      btn(0, 2, y + 33, 41, "PREVIEW", KEY, () -> {
        if (selected > 0)
          audition(selected);
      });
      btn(1, 2, y + 33, 41, "LOAD → I" + num(ins() + 1), A, () -> {
        if (selected > 0) {
          load(selected, 0);
          go(0);
        } else
          hint("TAP A SAMPLE FIRST");
      });
      return;
    }
    if (h()[SOURCE] == 0) {
      btn(0, 1, y, 50, "CHOOSE A SAMPLE", G, () -> sub = 0);
      return;
    }
    Song.Sample clip = a.bank.get(h()[SOURCE]);
    float ht = min(105, (bottom - y) * .19f);
    waveform(clip, y, ht);
    y += 2 * ht + 4;
    for (int j = 0; j < 3; j++) {
      int type = new int[] {0, 1, 5}[j];
      btn(j, 4, y, 33, ENGINE[type], h()[TYPE] == type ? A : KEY, () -> {
        h()[TYPE] = type;
        patch();
      });
    }
    Hit aud = btn(3, 4, y, 33, "HOLD", B, null);
    aud.note = 60;
    aud.slot = ins();
    y += 34;
    int[] options = {WAVE, START, END, ROOT, FINE, LOOP, REV, FADE};
    float hgt = min(39, (bottom - y - 36) / options.length);
    for (int k : options) {
      slider(y, hgt, FX[k], h(), k, LO[k], HI[k], () -> {
        if (k == START)
          h()[END] = max(h()[START] + 1, h()[END]);
        if (k == END)
          h()[START] = min(h()[END] - 1, h()[START]);
        patch();
      });
      y += hgt;
    }
    String[] actions = {"TRIM", "NORM", "REVERSE", "SLICE", "DESIGN"};
    for (int j = 0; j < 5; j++) {
      int mode = j;
      btn(j, 5, y, 35, actions[j], KEY, () -> transform(mode, clip));
    }
  }
  void transform(int op, Song.Sample s) {
    if (op == 4) {
      tab = 4;
      go(2);
      return;
    }
    if (op == 3) {
      menu("SLICE", numberList(16), k -> {
        h()[START] = k * 100 / 16;
        h()[END] = (k + 1) * 100 / 16;
        patch();
      });
      return;
    }
    int ch = s.channels, n = s.pcm.length / ch, start = (int) (n * .01 * h()[START]),
        end = (int) (n * .01 * h()[END]);
    if (end <= start)
      return;
    short[] x = Arrays.copyOfRange(s.pcm, start * ch, end * ch);
    if (op == 1) {
      int peak = 1;
      for (short v : x) peak = max(peak, abs((int) v));
      for (int i = 0; i < x.length; i++) x[i] = (short) (x[i] * 32000 / peak);
    }
    if (op == 2)
      for (int i = 0; i < x.length / 2; i += ch)
        for (int j = 0; j < ch; j++) {
          int u = x.length - i - ch + j;
          short v = x[i + j];
          x[i + j] = x[u];
          x[u] = v;
        }
    a.addSample(new Song.Sample("USER/EDIT " + a.bank.size(), x, ch, s.hz), ins(), h()[TYPE]);
    sub = 1;
  }
  void mixer() {
    boolean master = page == 5;
    if (master) {
      btn(0, 3, 65, 33, "MASTER", sub == 0 ? G : KEY, () -> sub = 0);
      btn(1, 3, 65, 33, "DYNAMICS", sub == 1 ? G : KEY, () -> sub = 1);
      btn(2, 3, 65, 33, "BUS / FX", sub == 2 ? G : KEY, () -> sub = 2);
      rect(5, 101, 350, 4, KEY);
      rect(5, 101, 3.5f * a.status(20), 4, B);
      int[][] groups = {{0, 1, 2, 3, 4, 5, 10, 11, 12, 28, 29},
          {6, 7, 8, 9, 16, 17, 18, 19, 20, 21, 22, 23}, {13, 14, 15, 24, 25, 26, 27}};
      int[] ids = groups[sub];
      float ht = min(48, (bottom - 110) / ids.length);
      int j = 0;
      for (int k : ids)
        slider(109 + ht * j++, ht, Song.MASTER[k], p().master, k, Song.LOW[k], Song.HIGH[k],
            () -> a.send(0, 0, p().master));
    } else {
      for (int i = 0; i < 16; i++) {
        int t = i;
        btn(i % 8, 8, 64 + i / 8 * 34, 32, num(i + 1), tr == i ? G : KEY, () -> track(t));
        rect(i % 8 * 45 + 1, 93 + i / 8 * 34, min(43, .43f * a.status(4 + i)), 3, A);
      }
      float ht = min(45, (bottom - 134) / 14);
      for (int i = 0; i < 14; i++)
        slider(134 + i * ht, ht, Song.MIX[i], p().mix[tr], i, Song.ML[i], Song.MH[i],
            () -> a.send(1, tr, p().mix[tr]));
    }
  }
  void song() {
    ArrayList<Integer> order = p().order;
    int rows = max(1, (int) ((bottom - 147) / 39)), pages = (order.size() + rows - 1) / rows;
    orderPage = clamp(orderPage, 0, pages - 1);
    btn(0, 3, 66, 36, "LINK P" + num(pi + 1), KEY, () -> {
      if (order.size() < 640) {
        order.add(pi);
        p().sendOrder(a.ptr);
        orderPage = (order.size() - 1) / rows;
      }
    });
    btn(1, 3, 66, 36, "CLONE", KEY, () -> {
      if (p().patterns.size() < 256 && order.size() < 640) {
        p().patterns.add(pat().copy());
        selectPattern(p().patterns.size() - 1);
        order.add(pi);
        patSync();
        p().sendOrder(a.ptr);
      }
    });
    btn(2, 3, 66, 36, "PLAY SONG", A, () -> {
      songMode = true;
      start();
    });
    for (int j = 0; j < rows && orderPage * rows + j < order.size(); j++) {
      int i = orderPage * rows + j, id = order.get(i);
      float y = 105 + j * 39;
      key(0, y, 144, 38,
          num(i + 1) + "   P" + num(id + 1) + "   " + p().patterns.get(id).length + " STEPS",
          running && a.status(1) == i ? G : KEY, () -> {
            selectPattern(id);
            go(0);
          });
      key(144, y, 72, 38, "CHANGE", KEY,
          () -> menu("PATTERN", numberList(p().patterns.size()), k -> {
            order.set(i, k);
            p().sendOrder(a.ptr);
          }));
      key(216, y, 72, 38, "UP", KEY, () -> {
        if (i > 0) {
          Collections.swap(order, i, i - 1);
          p().sendOrder(a.ptr);
        }
      });
      key(288, y, 72, 38, "DEL", KEY, () -> {
        if (order.size() > 1) {
          order.remove(i);
          p().sendOrder(a.ptr);
        }
      });
    }
    btn(0, 2, bottom - 36, 36, "‹", KEY, () -> orderPage = max(0, orderPage - 1));
    btn(1, 2, bottom - 36, 36, "›", KEY, () -> orderPage = min(pages - 1, orderPage + 1));
  }
  void perform() {
    String[] name = {"LP", "BRIGHT", "DIRT", "CLEAN", "−12", "+12", "+7", "−5", "1/2", "1/8",
        "1/16", "1/32", "SPACE", "DUB", "DRY", "NO ECHO", "REPEAT", "STUTTER", "BACK", "TAPE",
        "FREEZE", "MID CUT", "1/4", "1/8T"};
    int[] k = {CUT, CUT, DRIVE, DRIVE, PITCH, PITCH, PITCH, PITCH, RATE, RATE, RATE, RATE, REVERB,
              DELAY, REVERB, DELAY, STUT, STUT, BACK, TAPE, FREEZE, CUT, RATE, RATE},
          v = {27, 95, 94, 0, -12, 12, 7, -5, 1, 4, 6, 8, 98, 95, 0, 0, 2, 4, 1, 1, 1, 48, 2, 5};
    float ht = (bottom - keyHeight() - 66) / 6;
    for (int j = 0; j < 24; j++) {
      int i = j;
      Hit b = btn(i % 4, 4, 65 + i / 4 * ht, ht, name[i], i / 4 % 2 == 0 ? G : KEY, () -> {
        a.send(10, k[i], v[i]);
        if (rec && running)
          perfFx(k[i], v[i], 0);
      });
      b.up = () -> {
        a.send(10, k[i], -999);
        if (rec && running && k[i] >= STUT)
          perfFx(k[i], 0, 1);
      };
    }
    keyboard(bottom - keyHeight());
  }
  void perfFx(int k, int v, int ahead) {
    int now = a.status(0);
    if (now < 0)
      return;
    int i = now / 128;
    Song.Pattern pat = p().patterns.get(i);
    int off = ((now % 128 + ahead) % pat.length * 16 + tr) * 10;
    putFx(pat.cells, off, k, v);
    a.send(13, i * 2048 + off / 10, Arrays.copyOfRange(pat.cells, off, off + 10));
  }
  void mic() {
    float mid = 65 + (bottom - 65) * .25f;
    int color = a.recording ? RED : A;
    pen.setColor(color);
    pen.setStyle(Paint.Style.STROKE);
    pen.setStrokeWidth(2);
    cv.drawCircle(180, mid, 43, pen);
    cv.drawRoundRect(171, mid - 24, 189, mid + 6, 9, 9, pen);
    cv.drawArc(164, mid - 17, 196, mid + 15, 0, 180, false, pen);
    cv.drawLine(180, mid + 15, 180, mid + 23, pen);
    cv.drawLine(171, mid + 23, 189, mid + 23, pen);
    pen.setStyle(Paint.Style.FILL);
    pen.setStrokeWidth(1);
    text(a.recording ? "RECORDING" : "MICROPHONE", 0, mid + 48, 360, 23, color, 11);
    text(String.format(Locale.US, "%02d:%02d.%02d", a.samples / 2880000, (a.samples / 48000) % 60,
             a.samples / 480 % 100),
        0, mid + 72, 360, 31, FG, 23);
    float y = mid + 112;
    rect(10, y, 340, 4, KEY);
    rect(10, y, 340 * a.peak / 32768f, 4, color);
    short[] x = a.take;
    int n = a.samples;
    if (x != null && n > 0)
      for (int j = 0; j < 340; j++) {
        int m = 0;
        for (int k = (int) (j * (long) n / 340); k < (j + 1) * (long) n / 340;
             k += max(1, n / 45000))
          m = max(m, abs((int) x[k]));
        float z = m * .0012f;
        rect(10 + j, y + 54 - z, 1, max(1, z * 2), color);
      }
    btn(0, 3, bottom - 130, 37, "SAMPLE", takeType == 0 ? G : KEY, () -> takeType = 0);
    btn(1, 3, bottom - 130, 37, "WAVETABLE", takeType == 1 ? G : KEY, () -> takeType = 1);
    btn(2, 3, bottom - 130, 37, "GRANULAR", takeType == 5 ? G : KEY, () -> takeType = 5);
    btn(0, 1, bottom - 91, 51, a.recording ? "STOP & EDIT" : "START RECORDING", RED, a::mic);
    btn(0, 1, bottom - 39, 38, "RESAMPLE SONG → CURRENT SLOT", KEY,
        () -> confirm("Render song into current slot?", () -> a.bounce(-1, true)));
  }
  void file() {
    menu("TUNC TRACKER 0.2 / " + a.device,
        new String[] {"NEW", "SAVE", "OPEN", "DEMO · FAULT LINE", "EXPORT SONG WAV",
            "EXPORT TRACK WAV", "AUDIO TEST", "RESTART AUDIO"},
        i -> {
          if (i == 0 || i == 3)
            confirm("Replace current unsaved pattern and song?", () -> {
              a.replace(i == 3 ? Song.demo() : new Song());
              songMode = i == 3;
              hint(i == 3 ? "FAULT LINE / PRESS PLAY" : "EMPTY / CHOOSE SMP OR SYNTH");
            });
          if (i == 1 || i == 2) {
            String[] names = numberList(16);
            for (int j = 0; j < 16; j++)
              names[j] += a.getFileStreamPath("project" + (j + 1) + ".tt").exists() ? "   SAVED"
                                                                                    : "   EMPTY";
            menu(i == 1 ? "SAVE" : "OPEN", names, k -> {
              if (i == 2)
                a.loadProject(k + 1);
              else if (names[k].endsWith("SAVED"))
                confirm("Overwrite slot " + (k + 1) + "?", () -> a.save(k + 1));
              else
                a.save(k + 1);
            });
          }
          if (i == 4 || i == 5)
            a.bounce(i == 4 ? -1 : tr, false);
          if (i == 6) {
            audition(1);
            hint("TEST / " + a.bank.get(1).name);
          }
          if (i == 7) {
            a.disconnect();
            a.connect();
            hint(a.device);
          }
        });
  }
  public boolean onTouchEvent(MotionEvent e) {
    int ix = e.getActionIndex(), id = e.getPointerId(ix), action = e.getActionMasked();
    float x = e.getX(ix) / zoom, y = e.getY(ix) / zoom;
    if (action == MotionEvent.ACTION_CANCEL) {
      for (int i = 0; i < 32; i++) release(i);
      return true;
    }
    if (action == MotionEvent.ACTION_DOWN || action == MotionEvent.ACTION_POINTER_DOWN) {
      for (int j = hits.size() - 1; j >= 0; j--) {
        Hit b = hits.get(j);
        if (!b.box.contains(x, y))
          continue;
        held[id] = b;
        dx[id] = x;
        dy[id] = y;
        pressed[id] = flashed = SystemClock.uptimeMillis();
        flash = b.box;
        if (a.finishingTake && page != 8 && !a.recording)
          break;
        if (a.recording && !(y < 28 && x >= 180 && x < 270)
            && !(y >= bottom - 91 && y < bottom - 40)) {
          held[id] = null;
          break;
        }
        if (b.note >= 0) {
          if (p().empty(b.slot)) {
            held[id] = null;
            p().slots[tr] = b.slot;
            go(3);
            hint("EMPTY SLOT / TAP A SAMPLE THEN LOAD");
            break;
          }
          heldInst[id] = b.slot;
          a.send(8, id % 15, tr, b.slot, b.note, vel, 0);
          if (rec && (!live || running))
            writeStep(b.note, b.slot, id);
        } else if (b.up != null)
          b.tap.run();
        else if (b.slide != null)
          b.slide.accept((int) x);
        break;
      }
    } else if (action == MotionEvent.ACTION_MOVE) {
      for (int j = 0; j < e.getPointerCount(); j++) {
        int q = e.getPointerId(j);
        Hit b = held[q];
        if (b == null)
          continue;
        float xx = e.getX(j) / zoom, yy = e.getY(j) / zoom;
        if (b.slide != null && xx >= 90 && xx <= 285)
          b.slide.accept((int) xx);
        if (b.track >= 0 && abs(yy - dy[q]) >= 16) {
          follow = false;
          first = clamp(first + round((dy[q] - yy) / 19), 0, pat().length - 1);
          dy[q] = yy;
          b.r = -1;
        }
      }
    } else if (action == MotionEvent.ACTION_UP || action == MotionEvent.ACTION_POINTER_UP) {
      Hit b = held[id];
      if (b != null && b.note < 0 && b.up == null) {
        if (b.track >= 0) {
          if (abs(x - dx[id]) > 48)
            track(tr + (x < dx[id] ? 1 : -1) * (fx ? 4 : 8));
          else if (b.r >= 0) {
            boolean same = tr == b.track && row == b.r;
            row = b.r;
            track(b.track);
            follow = false;
            if (cells()[index()] > 0)
              p().slots[tr] = cells()[index() + 1];
            if (SystemClock.uptimeMillis() - pressed[id] > 450) {
              anchor = row;
              anchorTr = tr;
            } else if (same && anchor < 0) {
              float f = (x - b.box.left) / b.box.width();
              if (fx && f > .33f)
                go(1);
              else
                chooseSlot();
            }
          }
        } else if (b.tap != null && b.box.contains(x, y))
          b.tap.run();
      }
      release(id);
    }
    invalidate();
    return true;
  }
  void release(int id) {
    Hit b = held[id];
    held[id] = null;
    if (b == null)
      return;
    if (b.up != null)
      b.up.run();
    if (b.note >= 0) {
      int[] h = p().patches[heldInst[id]];
      if (h[TYPE] != 0 || h[LOOP] != 0)
        a.send(9, id % 15);
      if (written[id] >= 0) {
        int at = written[id];
        written[id] = -1;
        if (at / 2048 < p().patterns.size() && h[TYPE] != 0) {
          int[] d = p().patterns.get(at / 2048).cells;
          int o = at % 2048 * 10;
          putFx(d, o, GATE,
              clamp(round((SystemClock.uptimeMillis() - pressed[id]) * p().master[0] / 15000f), 1,
                  128));
          a.send(13, at, Arrays.copyOfRange(d, o, o + 10));
        }
      }
    }
  }
}
