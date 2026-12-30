package app.tunc;
import android.app.*;
import android.content.*;
import android.content.pm.PackageManager;
import android.media.*;
import android.net.Uri;
import android.os.*;
import android.provider.MediaStore;
import android.view.*;
import java.io.*;
import java.nio.*;
import java.util.*;
import java.util.concurrent.*;
public class Main extends Activity implements Defs {
  Panel ui;
  Song song = new Song();
  ArrayList<Song.Sample> bank;
  long ptr;
  boolean ready, foreground, opened;
  volatile boolean quit, recording;
  boolean finishingTake, exporting;
  volatile int samples, peak;
  volatile short[] take;
  Thread output;
  String device = "LOADING 309 SAMPLES";
  int target, recordSlot;
  final ExecutorService files = Executors.newSingleThreadExecutor();
  public void onCreate(Bundle state) {
    super.onCreate(state);
    setVolumeControlStream(AudioManager.STREAM_MUSIC);
    getWindow().addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON);
    ui = new Panel(this);
    setContentView(ui);
    files.execute(() -> {
      try {
        ArrayList<Song.Sample> list =
            Song.read(getAssets().open("names"), getAssets().open("bank"));
        long engine = Bridge.create();
        for (int i = 1; i < list.size(); i++) Song.install(engine, i, list.get(i));
        runOnUiThread(() -> {
          if (isDestroyed()) {
            Bridge.destroy(engine);
            return;
          }
          bank = list;
          ptr = engine;
          ready = true;
          song.sendAll(ptr);
          connect();
          ui.hint("SMP > SELECT SAMPLE > LOAD   /   FILE > DEMO");
        });
      } catch (Throwable e) {
        error("LOAD", e);
      }
    });
  }
  void error(String s, Throwable e) {
    runOnUiThread(() -> {
      if (!isDestroyed()) {
        ui.hint(s + " " + e);
        new AlertDialog.Builder(this)
            .setTitle(s)
            .setMessage(e.toString())
            .setPositiveButton("OK", null)
            .show();
      }
    });
  }
  void send(int op, int id, int... data) {
    if (ptr != 0)
      Bridge.send(ptr, op, id, data);
  }
  int status(int i) {
    return ptr == 0 ? -1 : Bridge.status(ptr, i);
  }
  void connect() {
    if (!ready || !foreground || opened)
      return;
    song.sendAll(ptr);
    int burst = Bridge.open(ptr);
    opened = true;
    quit = false;
    if (burst > 0) {
      device = "AAUDIO 48K / " + burst + " FRAMES";
      return;
    }
    device = "AUDIOTRACK 48K";
    output = new Thread(() -> {
      AudioTrack a = null;
      try {
        android.os.Process.setThreadPriority(android.os.Process.THREAD_PRIORITY_URGENT_AUDIO);
        int bytes = Math.max(4096,
            AudioTrack.getMinBufferSize(
                48000, AudioFormat.CHANNEL_OUT_STEREO, AudioFormat.ENCODING_PCM_FLOAT));
        a = new AudioTrack.Builder()
                .setAudioAttributes(new AudioAttributes.Builder()
                                        .setContentType(AudioAttributes.CONTENT_TYPE_MUSIC)
                                        .setUsage(AudioAttributes.USAGE_MEDIA)
                                        .build())
                .setAudioFormat(new AudioFormat.Builder()
                                    .setChannelMask(AudioFormat.CHANNEL_OUT_STEREO)
                                    .setEncoding(AudioFormat.ENCODING_PCM_FLOAT)
                                    .setSampleRate(48000)
                                    .build())
                .setBufferSizeInBytes(bytes)
                .setPerformanceMode(AudioTrack.PERFORMANCE_MODE_LOW_LATENCY)
                .setTransferMode(AudioTrack.MODE_STREAM)
                .build();
        float[] data = new float[384];
        a.play();
        while (!quit) {
          Bridge.render(ptr, data);
          int j = 0;
          while (j < data.length && !quit) {
            int n = a.write(data, j, data.length - j, AudioTrack.WRITE_BLOCKING);
            if (n <= 0)
              throw new IOException("AudioTrack " + n);
            j += n;
          }
        }
      } catch (Throwable e) {
        if (!quit)
          error("OUTPUT", e);
      } finally {
        if (a != null)
          a.release();
      }
    }, "TuncAudio");
    output.start();
  }
  void disconnect() {
    if (!opened)
      return;
    quit = true;
    if (output != null) {
      try {
        output.join();
      } catch (InterruptedException ignored) {
      }
      output = null;
    }
    Bridge.close(ptr);
    opened = false;
  }
  void replace(Song p) {
    disconnect();
    song = p;
    while (bank.size() > 310) bank.remove(bank.size() - 1);
    for (Song.Sample a : p.recorded) {
      Song.install(ptr, bank.size(), a);
      bank.add(a);
    }
    p.sendAll(ptr);
    ui.reset();
    connect();
    ui.invalidate();
  }
  protected void onResume() {
    super.onResume();
    foreground = true;
    connect();
    ui.post(ticker);
  }
  Runnable ticker = new Runnable() {
    public void run() {
      if (!foreground)
        return;
      if (ready && status(2) < 0) {
        disconnect();
        connect();
      }
      if (ready && ui.running && status(0) == -1 && SystemClock.uptimeMillis() - ui.started > 300)
        ui.running = false;
      if (ready && (ui.running || recording || ui.page == 4 || ui.page == 5))
        ui.invalidate();
      ui.postDelayed(this, 33);
    }
  };
  protected void onPause() {
    foreground = false;
    ui.removeCallbacks(ticker);
    recording = false;
    disconnect();
    ui.running = false;
    super.onPause();
  }
  protected void onDestroy() {
    disconnect();
    if (ptr != 0)
      Bridge.destroy(ptr);
    ptr = 0;
    files.shutdown();
    super.onDestroy();
  }
  public void onBackPressed() {
    if (ui.page != 0)
      ui.go(0);
    else
      super.onBackPressed();
  }
  void mic() {
    if (recording) {
      recording = false;
      return;
    }
    if (finishingTake)
      return;
    if (checkSelfPermission(android.Manifest.permission.RECORD_AUDIO)
        != PackageManager.PERMISSION_GRANTED) {
      requestPermissions(new String[] {android.Manifest.permission.RECORD_AUDIO}, 7);
      return;
    }
    recordSlot = ui.ins();
    target = ui.takeType;
    if (!song.empty(recordSlot)) {
      recordSlot = 0;
      while (recordSlot < 128 && !song.empty(recordSlot)) recordSlot++;
      if (recordSlot >= 128) {
        ui.hint("NO EMPTY SLOT");
        return;
      }
    }
    recording = finishingTake = true;
    samples = peak = 0;
    take = new short[48000 * 120];
    new Thread(() -> {
      AudioRecord a = null;
      Throwable failure = null;
      try {
        int min = AudioRecord.getMinBufferSize(
            48000, AudioFormat.CHANNEL_IN_MONO, AudioFormat.ENCODING_PCM_16BIT);
        a = new AudioRecord(MediaRecorder.AudioSource.MIC, 48000, AudioFormat.CHANNEL_IN_MONO,
            AudioFormat.ENCODING_PCM_16BIT, Math.max(min * 2, 8192));
        a.startRecording();
        if (a.getRecordingState() != AudioRecord.RECORDSTATE_RECORDING)
          throw new IOException("Microphone unavailable");
        while (recording && samples < take.length) {
          int start = samples, n = a.read(take, start, Math.min(960, take.length - start));
          if (n < 0)
            throw new IOException("AudioRecord " + n);
          int p = 0;
          for (int i = start; i < start + n; i++) p = Math.max(p, Math.abs((int) take[i]));
          peak = p;
          samples = start + n;
        }
      } catch (Throwable ex) {
        failure = ex;
      } finally {
        if (a != null)
          a.release();
      }
      Throwable err = failure;
      runOnUiThread(() -> {
        recording = finishingTake = false;
        if (isDestroyed())
          return;
        if (err != null)
          error("MIC", err);
        else if (samples > 32)
          addSample(new Song.Sample("USER/MIC " + (song.recorded.size() + 1),
                        Arrays.copyOf(take, samples), 1, 48000),
              recordSlot, target);
        else
          ui.hint("NO INPUT");
        take = null;
        ui.invalidate();
      });
    }, "Mic").start();
  }
  public void onRequestPermissionsResult(int code, String[] names, int[] results) {
    if (code == 7 && results.length > 0 && results[0] == PackageManager.PERMISSION_GRANTED)
      mic();
    else
      ui.hint("MIC PERMISSION REQUIRED");
  }
  void addSample(Song.Sample s, int slot, int type) {
    if (bank.size() >= 512) {
      ui.hint("USER BANK FULL");
      return;
    }
    int i = bank.size();
    bank.add(s);
    song.recorded.add(s);
    Song.install(ptr, i, s);
    song.slots[ui.tr] = slot;
    ui.load(i, type);
    ui.go(3);
    ui.sub = 1;
  }
  void importWave() {
    Intent i = new Intent(Intent.ACTION_OPEN_DOCUMENT)
                   .setType("audio/*")
                   .addCategory(Intent.CATEGORY_OPENABLE);
    startActivityForResult(i, 8);
  }
  protected void onActivityResult(int code, int result, Intent data) {
    super.onActivityResult(code, result, data);
    if (code != 8 || result != RESULT_OK || data == null)
      return;
    Uri u = data.getData();
    int slot = ui.ins();
    Song dest = song;
    files.execute(() -> {
      try (DataInputStream in = new DataInputStream(getContentResolver().openInputStream(u))) {
        if (in.readInt() != 0x52494646)
          throw new IOException("Choose PCM WAV");
        in.readInt();
        if (in.readInt() != 0x57415645)
          throw new IOException("WAVE expected");
        int hz = 0, ch = 0;
        for (;;) {
          int tag = in.readInt(), n = Integer.reverseBytes(in.readInt());
          if (n < 0 || n > 24000000)
            throw new IOException("Max 24 MB");
          byte[] b = new byte[n];
          in.readFully(b);
          if (n % 2 > 0)
            in.readByte();
          ByteBuffer bb = ByteBuffer.wrap(b).order(ByteOrder.LITTLE_ENDIAN);
          if (tag == 0x666d7420) {
            if (bb.getShort() != 1 || bb.getShort(14) != 16)
              throw new IOException("16-bit PCM WAV required");
            ch = bb.getShort();
            hz = bb.getInt();
          }
          if (tag == 0x64617461) {
            if (ch < 1 || ch > 2 || hz < 8000 || hz > 192000 || n < 64)
              throw new IOException("Invalid WAV");
            short[] x = new short[n / 2];
            bb.asShortBuffer().get(x);
            Song.Sample a = new Song.Sample("USER/WAV " + (dest.recorded.size() + 1), x, ch, hz);
            runOnUiThread(() -> {
              if (!isDestroyed() && song == dest)
                addSample(a, slot, 0);
            });
            break;
          }
        }
      } catch (Exception ex) {
        error("IMPORT", ex);
      }
    });
  }
  void save(int slot) {
    File f = new File(getFilesDir(), "project" + slot + ".tt");
    File tmp = new File(f + ".tmp");
    try {
      try (ObjectOutputStream d =
               new ObjectOutputStream(new BufferedOutputStream(new FileOutputStream(tmp)))) {
        d.writeObject(song);
      }
      if (!tmp.renameTo(f))
        throw new IOException("Save failed");
      ui.hint("SAVED / " + slot);
    } catch (Exception e) {
      error("SAVE", e);
    }
  }
  void loadProject(int slot) {
    try (ObjectInputStream d = new ObjectInputStream(
             new BufferedInputStream(openFileInput("project" + slot + ".tt")))) {
      replace((Song) d.readObject());
      ui.hint("OPEN / " + slot);
    } catch (Exception e) {
      error("OPEN", e);
    }
  }
  void bounce(int stem, boolean resample) {
    if (exporting)
      return;
    exporting = true;
    Song project = song;
    ArrayList<Song.Sample> sources = new ArrayList<>(bank);
    ui.hint("RENDERING...");
    int slot = ui.ins();
    ui.running = false;
    send(7, 0);
    long e = Bridge.create();
    project.sendAll(e);
    Bridge.send(e, 11, stem, new int[0]);
    Bridge.send(e, 6, 0, new int[] {1, 0, 0});
    files.execute(() -> {
      File temp = new File(getCacheDir(), "render.wav");
      try {
        for (int i = 1; i < sources.size(); i++) Song.install(e, i, sources.get(i));
        float[] frames = new float[2048];
        byte[] buf = new byte[4096];
        int tail = 94, bytes = 0;
        try (RandomAccessFile f = new RandomAccessFile(temp, "rw")) {
          f.setLength(0);
          f.seek(44);
          do {
            Bridge.render(e, frames);
            for (int j = 0; j < frames.length; j++) {
              int v = Math.round(frames[j] * 32767);
              buf[2 * j] = (byte) v;
              buf[2 * j + 1] = (byte) (v >> 8);
            }
            f.write(buf);
            bytes += 4096;
            if (bytes > 115200000)
              throw new IOException("10 MIN LIMIT");
          } while (Bridge.status(e, 0) != -1 || tail-- > 0);
          f.seek(0);
          f.writeBytes("RIFF");
          f.writeInt(Integer.reverseBytes(bytes + 36));
          f.writeBytes("WAVEfmt ");
          f.writeInt(Integer.reverseBytes(16));
          f.writeShort(256);
          f.writeShort(512);
          f.writeInt(Integer.reverseBytes(48000));
          f.writeInt(Integer.reverseBytes(192000));
          f.writeShort(1024);
          f.writeShort(4096);
          f.writeBytes("data");
          f.writeInt(Integer.reverseBytes(bytes));
          if (resample) {
            if (bytes > 23040000)
              throw new IOException("RESAMPLE MAX 120 S");
            byte[] raw = new byte[bytes];
            f.readFully(raw);
            short[] x = new short[bytes / 2];
            ByteBuffer.wrap(raw).order(ByteOrder.LITTLE_ENDIAN).asShortBuffer().get(x);
            runOnUiThread(() -> {
              if (!isDestroyed() && project == song)
                addSample(
                    new Song.Sample("USER/RESAMPLE " + (project.recorded.size() + 1), x, 2, 48000),
                    slot, 0);
            });
            return;
          }
        }
        saveDownload(temp,
            "Tunc-" + (stem < 0 ? "Mix" : "Tr" + (stem + 1)) + "-" + System.currentTimeMillis()
                + ".wav",
            "audio/wav");
      } catch (Throwable ex) {
        error("EXPORT", ex);
      } finally {
        Bridge.destroy(e);
        temp.delete();
        runOnUiThread(() -> exporting = false);
      }
    });
  }
  void saveDownload(File f, String name, String mime) throws IOException {
    ContentValues v = new ContentValues();
    v.put(MediaStore.MediaColumns.DISPLAY_NAME, name);
    v.put(MediaStore.MediaColumns.MIME_TYPE, mime);
    v.put(MediaStore.MediaColumns.IS_PENDING, 1);
    Uri u = getContentResolver().insert(MediaStore.Downloads.EXTERNAL_CONTENT_URI, v);
    if (u == null)
      throw new IOException("No Downloads");
    try (InputStream in = new FileInputStream(f);
         OutputStream out = getContentResolver().openOutputStream(u)) {
      byte[] b = new byte[32768];
      int n;
      while ((n = in.read(b)) > 0) out.write(b, 0, n);
    }
    v.clear();
    v.put(MediaStore.MediaColumns.IS_PENDING, 0);
    getContentResolver().update(u, v, null, null);
    runOnUiThread(() -> ui.hint("DOWNLOADS / " + name));
  }
}
