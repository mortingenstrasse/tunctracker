package app.tunc;
import java.io.*;
import java.util.*;
public class Test implements Defs {
  static float[] b = new float[384];
  static long ptr;
  static float run(int n) {
    float peak = 0;
    for (int k = 0; k < n; k++) {
      Bridge.render(ptr, b);
      for (float x : b) {
        if (!Float.isFinite(x) || Math.abs(x) > 1)
          throw new Error("bad audio");
        peak = Math.max(peak, Math.abs(x));
      }
    }
    return peak;
  }
  static void yes(boolean b, String s) {
    if (!b)
      throw new Error(s);
  }
  static void send(int op, int id, int... a) {
    Bridge.send(ptr, op, id, a);
  }
  public static void main(String[] args) throws Exception {
    ptr = Bridge.create();
    ArrayList<Song.Sample> list =
        Song.read(new FileInputStream("out/assets/names"), new FileInputStream("out/assets/bank"));
    yes(list.size() == 310, "bank");
    Song s = new Song();
    for (int i = 0; i < 128; i++) yes(s.empty(i), "slot");
    s.sendAll(ptr);
    yes(run(10) == 0, "startup");
    System.out.println("128 empty slots, startup silent");
    for (int i = 1; i < list.size(); i++) {
      Bridge.close(ptr);
      Song.install(ptr, i, list.get(i));
      s.load(0, i, "sample", 0);
      send(2, 0, s.patches[0]);
      send(8, 0, 0, 0, 60, 110, 0);
      yes(run(80) > 0, "sample " + i);
    }
    System.out.println("309/309 sample previews produced audio");
    send(7, 0);
    run(400);
    for (int k = 0; k < 6; k++) {
      s.load(0, k == 0 || k == 5 ? 1 : 0, "inst", k);
      send(2, 0, s.patches[0]);
      send(8, 0, 0, 0, 48, 114, 0);
      float peak = run(100);
      yes(peak > 0, "engine " + k);
      send(9, 0);
      run(120);
      yes(run(20) < .0001, "release " + k);
      System.out.println(ENGINE[k] + " peak " + peak);
    }
    s.load(0, 0, "VA", 3);
    s.master[0] = 150;
    for (int len : new int[] {16, 32, 64, 128}) {
      Song.Pattern a = s.patterns.get(0);
      a.length = len;
      a.cells[0] = 48;
      a.cells[160] = -1;
      s.sendAll(ptr);
      send(6, 0, 0, 0, 0);
      yes(run(24) > .04, "pattern");
      run(60);
      yes(run(2) < .0001, "OFF");
      run(len * 25 - 86);
      yes(Bridge.status(ptr, 0) == len - 1, "length " + len);
      run(1);
      yes(Bridge.status(ptr, 0) == -1, "stop");
    }
    System.out.println("16/32/64/128 timing and note OFF passed");
    Bridge.close(ptr);
    Song.demo().sendAll(ptr);
    send(6, 0, 1, 0, 0);
    long t = System.nanoTime();
    int blocks = 0;
    float peak = 0;
    try (
        BufferedOutputStream f = new BufferedOutputStream(new FileOutputStream("out/native.raw"))) {
      do {
        peak = Math.max(peak, run(1));
        for (float x : b) {
          int q = (int) (32767 * x);
          f.write(q);
          f.write(q >> 8);
        }
        blocks++;
      } while (Bridge.status(ptr, 0) != -1 && blocks < 34000);
    }
    yes(blocks > 30000 && blocks < 32000, "demo");
    System.out.println("Demo " + blocks * .004 + " s, peak " + peak + ", elapsed "
        + (System.nanoTime() - t) * 1e-9);
    Bridge.destroy(ptr);
  }
}
