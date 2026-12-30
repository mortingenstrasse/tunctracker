package app.tunc;
import java.io.*;
import java.util.*;
class Song implements Defs, Serializable {
  static final long serialVersionUID = 2;
  static class Pattern implements Serializable {
    static final long serialVersionUID = 2;
    int length = 64;
    int[] cells = new int[128 * 160];
    Pattern copy() {
      Pattern a = new Pattern();
      a.length = length;
      a.cells = cells.clone();
      return a;
    }
  }
  static class Sample implements Serializable {
    static final long serialVersionUID = 2;
    short[] pcm;
    String name;
    int channels, hz;
    Sample(String s, short[] x, int c, int r) {
      pcm = x;
      name = s;
      channels = c;
      hz = r;
    }
  }
  static final String[] MIX = {"VOL", "PAN", "LOW", "MID", "HIGH", "DELAY", "REVERB", "KEY TR",
      "DUCK", "MUTE", "SOLO", "DRIVE", "CUT", "BUS"};
  static final int[] ML = {0, -100, -12, -12, -12, 0, 0, 0, 0, 0, 0, 0, 0, 0},
                     MH = {150, 100, 12, 12, 12, 100, 100, 16, 100, 1, 1, 100, 100, 3};
  static final String[] MASTER = {"BPM", "SWING", "GAIN", "LOW", "MID", "HIGH", "THRESH", "RATIO",
      "ATTACK", "RELEASE", "SAT", "WIDTH", "LIMIT", "FEEDBACK", "TIME", "ROOM", "SIDE", "TRIGGER",
      "COMP", "CLIP", "MULTI", "LOW THR", "MID THR", "HIGH THR", "MAIN", "DRUM", "BASS", "MUSIC",
      "CLICK", "COUNT"};
  static final int[] LOW = {45, 0, 0, -12, -12, -12, 1, 1, 1, 10, 0, 0, 10, 0, 0, 0, 0, 0, 0, 0, 0,
      1, 1, 1, 0, 0, 0, 0, 0, 0};
  static final int[] HIGH = {250, 60, 180, 12, 12, 12, 100, 20, 100, 1200, 100, 180, 100, 90, 9, 98,
      1, 1, 1, 1, 1, 100, 100, 100, 150, 150, 150, 150, 1, 2};
  int[] master = {140, 0, 85, 0, 0, 0, 35, 3, 4, 150, 6, 100, 92, 36, 3, 65, 1, 0, 1, 1, 0, 50, 40,
      30, 100, 100, 100, 100, 0, 0};
  int[][] patches = new int[128][], mix = new int[16][], tables = new int[128][32 * 6];
  String[] names = new String[128];
  int[] slots = new int[16];
  ArrayList<Pattern> patterns = new ArrayList<>();
  ArrayList<Integer> order = new ArrayList<>();
  ArrayList<Sample> recorded = new ArrayList<>();
  Song() {
    for (int i = 0; i < 128; i++) {
      patches[i] = INIT.clone();
      names[i] = "EMPTY";
      map(i);
    }
    for (int i = 0; i < 16; i++) {
      mix[i] = new int[] {78, 0, 0, 0, 0, 0, 0, 0, 65, 0, 0, 0, 100, 0};
      slots[i] = i;
    }
    patterns.add(new Pattern());
    order.add(0);
  }
  void map(int i) {
    int[] dest = {RATE, DEPTH, CUT, DRIVE, WAVE, FM, REVERB, DELAY};
    System.arraycopy(dest, 0, patches[i], M1, 8);
  }
  boolean empty(int i) {
    int[] h = patches[i];
    return (h[TYPE] == 0 || h[TYPE] == 5) && h[SOURCE] == 0;
  }
  void load(int i, int src, String name, int type) {
    patches[i] = INIT.clone();
    map(i);
    int[] h = patches[i];
    h[TYPE] = type;
    h[SOURCE] = src;
    h[ATT] = type == 0 ? 0 : 3;
    h[SUS] = 100;
    names[i] = name;
  }
  static Song demo() {
    Song p = new Song();
    p.patterns.clear();
    p.order.clear();
    for (int i = 0; i < 16; i++) {
      p.patches[i] = DEMO[i].clone();
      p.map(i);
      p.names[i] = DN[i];
      p.mix[i][0] = VOLUMES[i];
      if (" 3 4 5 6 11 12 13 ".contains(" " + i + " ")) {
        p.mix[i][7] = 1;
        p.mix[i][8] = 72;
        p.mix[i][13] = 2;
      }
    }
    for (int[] rows : Defs.demoRows()) {
      Pattern a = new Pattern();
      for (int k = 0; k < rows.length; k += 11)
        System.arraycopy(rows, k + 1, a.cells, rows[k] * 10, 10);
      p.patterns.add(a);
    }
    for (int i : ORDER) p.order.add(i);
    return p;
  }
  static ArrayList<Sample> read(InputStream labels, InputStream data) throws IOException {
    ArrayList<Sample> out = new ArrayList<>();
    out.add(null);
    try (BufferedReader r = new BufferedReader(new InputStreamReader(labels, "UTF-8"));
         DataInputStream d = new DataInputStream(new BufferedInputStream(data))) {
      String s;
      while ((s = r.readLine()) != null) {
        int n = d.readInt(), c = d.readInt(), hz = d.readInt();
        byte[] b = new byte[n];
        d.readFully(b);
        short[] x = new short[n / 2];
        java.nio.ByteBuffer.wrap(b).order(java.nio.ByteOrder.LITTLE_ENDIAN).asShortBuffer().get(x);
        out.add(new Sample(s, x, c, hz));
      }
    }
    return out;
  }
  static void install(long ptr, int i, Sample s) {
    Bridge.sample(ptr, i, s.pcm, s.channels, s.hz);
  }
  void sendOrder(long ptr) {
    int[] a = new int[order.size()];
    for (int i = 0; i < a.length; i++) a[i] = order.get(i);
    Bridge.send(ptr, 5, 0, a);
  }
  void sendPattern(long ptr, int i) {
    Pattern a = patterns.get(i);
    Bridge.send(ptr, 4, i, new int[] {a.length});
    for (int r = 0; r < 128; r += 4)
      Bridge.send(ptr, 3, i * 128 + r, Arrays.copyOfRange(a.cells, r * 160, (r + 4) * 160));
  }
  void sendAll(long ptr) {
    Bridge.send(ptr, 0, 0, master);
    for (int i = 0; i < 16; i++) Bridge.send(ptr, 1, i, mix[i]);
    for (int i = 0; i < 128; i++) {
      Bridge.send(ptr, 2, i, patches[i]);
      Bridge.send(ptr, 12, i, tables[i]);
    }
    for (int i = 0; i < patterns.size(); i++) sendPattern(ptr, i);
    sendOrder(ptr);
  }
}
