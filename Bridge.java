package app.tunc;
class Bridge {
  static {
    System.loadLibrary("tunc");
  }
  static native long create();
  static native void destroy(long ptr);
  static native int open(long ptr);
  static native void close(long ptr);
  static native void sample(long ptr, int index, short[] pcm, int channels, int hz);
  static native void send(long ptr, int op, int id, int[] data);
  static native int status(long ptr, int index);
  static native void render(long ptr, float[] out);
}
