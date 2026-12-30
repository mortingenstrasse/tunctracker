#include <jni.h>

#include <algorithm>
#include <atomic>
#include <cmath>
#include <cstring>
#include <vector>
#ifdef __ANDROID__
#include <aaudio/AAudio.h>
#endif
#include "defs.h"
using namespace std;
constexpr float tau = 6.28318530718f;
float rate[] = {4, 2, 1, .75f, .5f, 1.f / 3, .25f, 1.f / 6, .125f, .0625f};
inline float unit(float x) { return clamp(x, 0.f, 1.f); }
inline float frac(float x) { return x - floorf(x); }
inline float sine(float x) { return sinf(tau * x); }
inline float sat(float x) { return x / (1 + fabsf(x)); }
inline float saw(float p, float d) {
  float y = 2 * p - 1;
  if (p < d) {
    float t = p / d - 1;
    y += t * t;
  } else if (p > 1 - d) {
    float t = (p - 1) / d + 1;
    y -= t * t;
  }
  return y;
}
struct Sample {
  vector<short> pcm;
  int ch = 1, n = 0, sr = 48000;
  float at(double x, int c = 0) const {
    if (x < 0 || x >= n) return 0;
    int j = int(x), i = j * ch + c % ch;
    float a = pcm[i];
    return (a + (pcm[j + 1 < n ? i + ch : i] - a) * (x - j)) / 32768.f;
  }
};
struct Grain {
  double x = 0;
  int k = 0, life = 0;
  float pan = 0;
};
struct Voice {
  bool on = false, releasing = false;
  int t = 0, i = 0, n = 0, h[NP]{}, age = 0, end = 0, dir = 1, grain = 0,
      tab = -1;
  float g = 0, dr = 0, p = 0, q = 0, z = 0, a = 0, b = 0, hz = 0, inc = 0,
        ratio = 1, co = 0, w = 0, fm = 0, drive = 1, lp[2]{}, bp[2]{};
  double pos = 0;
  int lo = 0, hi = 0;
  Grain grains[16];
  Sample *s = nullptr;
  void off() {
    if (!releasing) {
      releasing = true;
      dr = max(g, .0001f) / max(1, h[REL] * 48);
    }
  }
  void range(bool reset) {
    if (!s || !s->n) return;
    lo = clamp(int(s->n * .01 * h[START]), 0, s->n - 1);
    hi = clamp(int(s->n * .01 * h[END]), lo + 1, s->n);
    if (reset || pos < lo || pos >= hi) {
      dir = h[REV] ? -1 : 1;
      pos = dir < 0 ? hi - 1 : lo;
    }
  }
};
struct Eq {
  float l[2]{}, m[2]{};
  float process(float x, int c, const int *k) {
    l[c] += .017f * (x - l[c]);
    m[c] += .35f * (x - m[c]);
    return x + .065f * (l[c] * k[0] + (m[c] - l[c]) * k[1] + (x - m[c]) * k[2]);
  }
};
struct Cmd {
  int op, id, n, d[640];
};
struct Event {
  double time;
  int t, c[10];
};
struct Engine {
  static constexpr int sr = 48000, buf = 96000;
  Sample samples[512];
  Voice voices[48];
  Eq eq[17];
  int m[30]{}, mix[16][14]{}, patch[128][NP]{}, tables[128][192]{},
      length[256]{}, order[640]{}, count = 1;
  int cells[256 * 128 * 160]{}, perf[NP]{}, cycle = 0, pi = 0, si = 0, row = 0,
                                            click = 0, pre = 0, stem = -1;
  bool playing = false, song = false, loop = false, initial = false,
       finish = false;
  double next = 0;
  long long tick = 0, freeze = -1;
  float delay[2][buf]{}, tape[2][buf]{}, room[4][5000]{}, env[16]{}, trig[16]{},
      lp[16][2]{}, meter[16]{}, gain = 1, band[4]{}, bg[3]{1, 1, 1};
  atomic<int> status[32]{};
  Cmd queue[1024];
  atomic<int> rd{0}, wr{0};
  bool realtime = false;
  Event events[1024];
  int eventCount = 0;
  unsigned seed = 123;
  float random() {
    seed = seed * 1664525u + 1013904223u;
    return (seed >> 8) / 16777216.f;
  }
  double step() const { return 720000. / max(45, m[0]); }
#ifdef __ANDROID__
  AAudioStream *stream = nullptr;
#endif
  Engine() {
    fill_n(perf, NP, -999);
    status[0] = -1;
  }
  void stop() {
    playing = false;
    eventCount = 0;
    status[0] = -1;
    click = 0;
    for (auto &v : voices) v.off();
  }
  void effect(Voice &v, int key, int value) {
    if (key <= 0 || key >= TYPE) return;
    auto h = v.h;
    if (key >= M1 && key <= M8) {
      key = h[key];
      if (key < 1 || key >= M1) return;
      if (key == RATE || key == RATE2) value = value * 9 / 100;
    }
    switch (key) {
      case BPM:
        m[0] = value;
        break;
      case SWING:
        m[1] = value;
        break;
      case TIME:
        m[14] = value;
        break;
      case SEND:
        m[13] = value;
        break;
      case JUMP:
        if (length[value]) {
          pi = value;
          row = 0;
          finish = false;
        }
        break;
      case BREAK:
        row = min(value, max(0, length[pi] - 1));
        break;
      case STUT:
      case BACK:
      case TAPE:
      case FREEZE:
        perf[key] = value;
        break;
      case MORPH:
        h[WAVE] = h[FM] = value;
        h[DRIVE] = value * 3 / 5;
        break;
      case RANDOM:
        h[CUT] = int(random() * value);
        break;
      case BEND:
        h[PITCH] = value;
        break;
      case PHASE:
        v.a = value * .01f;
        break;
      case GATE:
        v.end = v.age + int(step() * value);
        break;
      case SLICE:
        h[START] = value * 100 / 16;
        h[END] = (value + 1) * 100 / 16;
        v.range(true);
        break;
      case START:
      case END:
        h[key] = value;
        v.range(key == START);
        break;
      case REV:
        h[key] = value;
        v.dir = value ? -1 : 1;
        break;
      default:
        h[key] = value;
    }
  }
  void note(int idx, int t, const int *c, int raw = 0) {
    Voice &v = voices[idx];
    if (c[0] < 0) {
      v.off();
      return;
    }
    if (c[0]) {
      float prev = v.on ? v.hz : 0;
      if (v.on && idx < 16) {
        Voice &old = voices[32 + t];
        old = v;
        old.releasing = false;
        old.h[REL] = 6;
        old.off();
      }
      v = Voice{};
      v.hz = prev;
      v.on = true;
      v.n = c[0];
      v.i = c[1];
      v.t = t;
      memcpy(v.h, patch[v.i], sizeof(v.h));
      if (raw) {
        v.h[TYPE] = 0;
        v.h[SOURCE] = raw;
        v.h[START] = 0;
        v.h[END] = 100;
        v.h[ROOT] = 60;
        v.h[REV] = v.h[LOOP] = 0;
        v.h[GAIN] = v.h[VEL] = v.h[VOL] = v.h[CUT] = 100;
      }
      v.s = &samples[clamp(v.h[SOURCE], 0, 511)];
      v.range(true);
      v.a = v.h[PHASE] * .01f;
      trig[t] = 1;
    }
    for (int k = 2; k < 10; k += 2) effect(v, c[k], c[k + 1]);
    if (v.on) control(v);
  }
  void apply(const Cmd &x) {
    int i = x.id;
    auto d = x.d;
    int bytes = x.n * 4;
    switch (x.op) {
      case 0:
        memcpy(m, d, sizeof(m));
        break;
      case 1:
        memcpy(mix[i], d, sizeof(mix[i]));
        break;
      case 2:
        memcpy(patch[i], d, sizeof(patch[i]));
        for (auto &v : voices)
          if (v.on && v.i == i) {
            memcpy(v.h, d, sizeof(v.h));
            v.s = &samples[clamp(v.h[SOURCE], 0, 511)];
            v.range(false);
          }
        break;
      case 3:
        memcpy(cells + i * 160, d, bytes);
        break;
      case 4:
        length[i] = d[0];
        break;
      case 5:
        count = x.n;
        memcpy(order, d, bytes);
        break;
      case 6:
        stop();
        playing = true;
        initial = true;
        finish = false;
        song = d[0];
        loop = d[1];
        pi = song ? order[0] : i;
        si = row = cycle = 0;
        pre = d[2];
        next = tick;
        status[0] = -2;
        break;
      case 7:
        stop();
        fill_n(perf, NP, -999);
        break;
      case 8: {
        int c[10] = {d[2], d[1], VEL, d[3]};
        note(16 + i, d[0], c, d[4]);
        break;
      }
      case 9:
        voices[16 + i].off();
        break;
      case 10:
        perf[i] = d[0];
        break;
      case 11:
        stem = i;
        break;
      case 12:
        memcpy(tables[i], d, sizeof(tables[i]));
        break;
      case 13:
        memcpy(cells + i * 10, d, 40);
        break;
    }
  }
  void schedule(int mode) {
    for (int t = 0; t < 16; t++) {
      int *c = cells + ((pi * 128 + row) * 16 + t) * 10;
      if (!c[0] && !c[2] && !c[4] && !c[6] && !c[8]) continue;
      int move = 0, roll = 1, chance = 100, every = 1;
      for (int k = 2; k < 10; k += 2) switch (c[k]) {
          case MOVE:
            move = c[k + 1];
            break;
          case ROLL:
            roll = c[k + 1];
            break;
          case CHANCE:
            chance = c[k + 1];
            break;
          case EVERY:
            every = c[k + 1];
            break;
        }
      if ((mode == 1 && move < 0) || (mode == -1 && move >= 0) ||
          cycle % max(1, every) || (chance < 100 && random() * 100 >= chance))
        continue;
      for (int k = 0; k < roll && eventCount < 1024; k++) {
        double time = next + step() * (move * .01 + double(k) / roll);
        int j = eventCount++;
        while (j > 0 && events[j - 1].time < time) {
          events[j] = events[j - 1];
          j--;
        }
        auto &e = events[j];
        e.time = time;
        e.t = t;
        memcpy(e.c, c, 40);
      }
    }
  }
  void advance() {
    if (pre > 0) {
      if (pre % 4 == 0) click = 900;
      --pre;
      next += step();
      return;
    }
    if (finish) {
      stop();
      return;
    }
    if (row >= length[pi]) row = 0;
    status[0] = pi * 128 + row;
    status[1] = si;
    if (m[28] && row % 4 == 0) click = 900;
    schedule(initial ? 0 : 1);
    initial = false;
    next += step() * (1 + (row % 2 ? 1 : -1) * (-.01 * m[1]));
    if (++row >= length[pi]) {
      row = 0;
      cycle++;
      if (song) {
        if (++si >= count) {
          si = 0;
          finish = !loop;
        }
        pi = order[si];
      } else
        finish = !loop;
    }
    if (!finish) schedule(-1);
  }
  void control(Voice &v) {
    auto h = v.h;
    if (h[TABLE]) {
      int j = int(v.age / (step() * max(1, h[DIV]))) % clamp(h[STEPS], 1, 32);
      if (j != v.tab) {
        v.tab = j;
        auto a = tables[v.i] + j * 6;
        for (int k = 0; k < 6; k += 2) effect(v, a[k], a[k + 1]);
      }
    }
    auto val = [&](int k) { return perf[k] == -999 ? h[k] : perf[k]; };
    v.a = frac(v.a + 32.f / sr *
                         (h[SYNC] ? m[0] / 60.f / rate[clamp(val(RATE), 0, 9)]
                                  : h[FREQ] * .1f));
    v.b = frac(v.b + 32.f / sr * m[0] / 60.f / rate[clamp(h[RATE2], 0, 9)]);
    float l = h[SHAPE] == 1   ? v.a
              : h[SHAPE] == 2 ? (v.a < .5)
              : h[SHAPE] == 3 ? .5f + .5f * sine(v.a)
                              : 1 - fabsf(2 * v.a - 1);
    auto mod = [&](int k) {
      return val(k) + (k == h[DEST] ? l * h[DEPTH] : 0) +
             (k == h[DEST2] ? (.5f + .5f * sine(v.b)) * h[DEPTH2] : 0);
    };
    float pitch = v.n + mod(PITCH) + h[FINE] * .01f +
                  h[SLIDE] * unit(v.age / step()) +
                  .03f * h[VIB] * sine(v.age * 5.f / sr);
    float hz = 440 * exp2f((pitch - 69) / 12);
    v.hz = (h[GLIDE] && v.hz > 0)
               ? v.hz + (hz - v.hz) * min(1.f, 32.f / (48 * h[GLIDE]))
               : hz;
    v.inc = clamp(v.hz / sr, .000001f, .44f);
    v.ratio = clamp(v.s->sr / 48000.f * exp2f((pitch - h[ROOT]) / 12), .00001f,
                    1024.f);
    float cut = clamp(
        mod(CUT) + h[ENV] * expf(-v.age / (48.f * max(1, h[DEC]))), 0.f, 100.f);
    v.co = 2 * sinf(3.14159f * min(.15f, 35 * exp2f(cut * .09f) / sr));
    v.w = unit(mod(WAVE) * .01f);
    v.fm = mod(FM) * .085f;
    v.drive = 1 + mod(DRIVE) * .06f;
  }
  void sound(Voice &v, float &L, float &R) {
    if (v.end && v.age >= v.end) v.off();
    if (!(v.age & 31)) control(v);
    int *h = v.h;
    Sample &s = *v.s;
    if (v.releasing) {
      v.g -= v.dr;
      if (v.g <= 0) {
        v.on = false;
        return;
      }
    } else if (v.age < max(1, h[ATT] * 48))
      v.g = unit((v.age + 1.f) / max(1, h[ATT] * 48));
    else
      v.g =
          max(h[SUS] * .01f, v.g - (1 - h[SUS] * .01f) / (48 * max(h[DEC], 1)));
    float x = 0, y = 0, p = v.p;
    int len = v.hi - v.lo;
    if ((h[TYPE] == 0 || h[TYPE] == 5) && len <= 0) {
      v.on = false;
      return;
    }
    if (h[TYPE] == 0) {
      float fade =
          h[FADE]
              ? unit(min(v.pos - v.lo, v.hi - v.pos) / (len * h[FADE] * .01f))
              : 1;
      x = s.at(v.pos) * fade;
      y = s.at(v.pos, 1) * fade;
      v.pos += v.dir * v.ratio;
      if (v.pos >= v.hi || v.pos < v.lo) {
        if (!h[LOOP])
          v.on = false;
        else {
          if (h[LOOP] == 2) v.dir *= -1;
          v.pos = v.dir > 0 ? v.lo : v.hi - 1;
        }
      }
    } else if (h[TYPE] == 5) {
      int life = max(1, h[SIZE] * 48), dens = clamp(h[DENS], 1, 16);
      if (v.grain-- <= 0) {
        for (auto &a : v.grains)
          if (!a.life) {
            a = {v.pos + (random() - .5) * h[SPRAY] * .01 * len, 0, life,
                 .2f + random() * .6f};
            break;
          }
        v.grain = life / dens;
      }
      for (auto &a : v.grains)
        if (a.life) {
          float w = (1 - cosf(tau * a.k / a.life)) / sqrtf(dens);
          double pos = v.lo + frac((a.x - v.lo) / len) * len;
          x += s.at(pos) * w * a.pan;
          y += s.at(pos, 1) * w * (1 - a.pan);
          a.x += v.dir * v.ratio;
          if (++a.k >= a.life) a.life = 0;
        }
      v.pos += v.dir * h[SPEED] * .01 * s.sr / sr;
      if (v.pos >= v.hi) v.pos = v.lo;
      if (v.pos < v.lo) v.pos = v.hi - 1;
    } else {
      if (h[TYPE] == 1 && len > 1) {
        int N = min(len, 1024);
        double j = v.lo + (len - N) * v.w;
        x = s.at(j + p * (N - 1)) - (s.at(j + N - 1) - s.at(j)) * (p - .5f);
      } else if (h[TYPE] == 1)
        x = sine(p) * (1 - v.w) +
            v.w * (saw(p, v.inc) + .35f * sine(p * 3) + .2f * sine(p * 5));
      else if (h[TYPE] == 2)
        x = sinf(tau * p + v.fm * sine(p * h[RATIO]));
      else if (h[TYPE] == 3) {
        float e = v.inc * (1 + h[DETUNE] * .00065f);
        x = .55f * saw(p, v.inc) + .45f * saw(v.q, e);
        v.q = frac(v.q + e);
      } else {
        float a = v.age / 48000.f;
        x = (sine(p) + .52f * sine(a * v.hz * 2.71f) * expf(-5 * a) +
             .3f * sine(a * v.hz * 5.33f) * expf(-9 * a)) *
            expf(-2.5f * a);
      }
      x = y = .55f * (x + .01f * h[SUB] * sine(v.z));
    }
    v.age++;
    v.p = frac(p + v.inc);
    v.z = frac(v.z + v.inc * .5f);
    float noise = (random() - .5f) * h[NOISE] * .01f;
    auto filter = [&](float a, int c) {
      v.lp[c] += v.co * v.bp[c];
      float high = a + noise - v.lp[c] - (1.35f - .011f * h[RES]) * v.bp[c];
      v.bp[c] += v.co * high;
      float b = h[FILTER] == 1 ? high : h[FILTER] == 2 ? v.bp[c] : v.lp[c];
      if (h[FOLD]) b = sinf(b * (1 + h[FOLD] * .1f));
      if (v.drive > 1) b = sat(b * v.drive);
      if (h[CRUSH]) {
        int k = 1 << (16 - clamp(h[CRUSH], 0, 15));
        b = roundf(b * k) / k;
      }
      return b;
    };
    x = filter(x, 0);
    y = filter(y, 1);
    float mid = (x + y) * .5f, side = (x - y) * .005f * h[WIDTH],
          g = v.g * h[VEL] * h[VOL] * h[GAIN] / 1270000.f;
    L += (mid + side) * g * unit(1 - h[PAN] * .01f);
    R += (mid - side) * g * unit(1 + h[PAN] * .01f);
  }
  float compression(float peak, float threshold, float &g) {
    float goal =
        peak > threshold ? powf(threshold / peak, 1 - 1.f / max(m[7], 1)) : 1;
    return g += (goal - g) / (1 + 48 * (goal < g ? m[8] : m[9]));
  }
  void render(float *out, int n) {
    int r = rd.load(), w = wr.load();
    while (r != w) {
      apply(queue[r]);
      r = (r + 1) % 1024;
    }
    rd.store(r);
    bool solo = false;
    for (auto &x : mix) solo |= x[10] != 0;
    for (int j = 0; j < n; j++, tick++) {
      if (playing && tick >= next) advance();
      while (eventCount && events[eventCount - 1].time <= tick) {
        auto &e = events[--eventCount];
        note(e.t, e.t, e.c);
      }
      float X[16]{}, Y[16]{}, L = 0, R = 0, dl = 0, dr = 0, rv = 0;
      int *params[16]{};
      for (auto &v : voices)
        if (v.on) {
          sound(v, X[v.t], Y[v.t]);
          if (!params[v.t]) params[v.t] = v.h;
        }
      for (int t = 0; t < 16; t++) {
        float x = X[t], y = Y[t],
              level = m[17] ? trig[t] : max(fabsf(x), fabsf(y));
        trig[t] *= .9993f;
        env[t] += (level - env[t]) / (1 + 48 * (level > env[t] ? m[8] : m[9]));
        int *a = mix[t], *h = params[t];
        if (!h || a[9] || (solo && !a[10]) || (stem >= 0 && stem != t))
          continue;
        float g = .0001f * a[0] * m[24 + clamp(a[13], 0, 3)];
        if (a[7] && m[16])
          g *= 1 - unit(env[a[7] - 1] * 3) * .01f * (h[DUCK] ? h[DUCK] : a[8]);
        float k = a[12] * .01f;
        k = .003f + .95f * k * k * k;
        auto channel = [&](float v, int c) {
          if (a[12] < 100) v = lp[t][c] += k * (v - lp[t][c]);
          v = eq[t].process(v, c, a + 2);
          if (a[11]) v = sat(v * (1 + .1f * a[11]));
          return g * v * unit(1 + (c ? 1 : -1) * a[1] * .01f);
        };
        x = channel(x, 0);
        y = channel(y, 1);
        meter[t] = max(meter[t], max(fabsf(x), fabsf(y)));
        L += x;
        R += y;
        float d = .01f * (perf[DELAY] >= 0 ? perf[DELAY] : a[5] + h[DELAY]);
        dl += d * x;
        dr += d * y;
        rv += (x + y) * .005f *
              (perf[REVERB] >= 0 ? perf[REVERB] : a[6] + h[REVERB]);
      }
      int p = tick % buf,
          back =
              (p + buf -
               clamp(int(step() * 4 * rate[clamp(m[14], 0, 9)]), 1, buf - 1)) %
              buf;
      float u = delay[0][back], v = delay[1][back], fb = m[13] * .01f;
      delay[0][p] = perf[FREEZE] > 0 ? v : dl + v * fb;
      delay[1][p] = perf[FREEZE] > 0 ? u : dr + u * fb;
      L += u * .56f;
      R += v * .56f;
      constexpr int lens[] = {1973, 2579, 3413, 4313};
      for (int i = 0; i < 4; i++) {
        float &z = room[i][tick % lens[i]];
        (i & 1 ? L : R) += z * .24f;
        z = rv + z * m[15] * .0096f;
      }
      L = eq[16].process(L, 0, m + 3);
      R = eq[16].process(R, 1, m + 3);
      if (perf[STUT] > 0 || perf[BACK] > 0 || perf[TAPE] > 0) {
        if (freeze < 0) freeze = tick;
        int len = min(buf, int(4 * step() / (1 << clamp(perf[STUT], 0, 4)))),
            dt = int(tick - freeze);
        int b =
            perf[TAPE] > 0 ? int(33600 * (1 - expf(-dt / 33600.f))) : dt % len;
        int ix = (freeze + 2 * buf - (perf[BACK] > 0 ? 1 + b : len - b)) % buf;
        float amp = perf[TAPE] > 0 ? unit(1 - dt / 48000.f) : 1;
        L = tape[0][ix] * amp;
        R = tape[1][ix] * amp;
      } else {
        freeze = -1;
        tape[0][p] = L;
        tape[1][p] = R;
      }
      if (m[20]) {
        band[0] += .018f * (L - band[0]);
        band[1] += .018f * (R - band[1]);
        band[2] += .32f * (L - band[2]);
        band[3] += .32f * (R - band[3]);
        float a[] = {band[0], band[2] - band[0], L - band[2]},
              b[] = {band[1], band[3] - band[1], R - band[3]};
        L = R = 0;
        for (int i = 0; i < 3; i++) {
          float c = compression(max(fabsf(a[i]), fabsf(b[i])), m[21 + i] * .01f,
                                bg[i]);
          L += c * a[i];
          R += c * b[i];
        }
      }
      float mid = (L + R) * .5f, side = (L - R) * .005f * m[11];
      L = mid + side;
      R = mid - side;
      float g = (m[18] ? compression(max(fabsf(L), fabsf(R)), m[6] * .01f, gain)
                       : 1) *
                m[2] * .01f * (1 + m[10] * .03f);
      L *= g;
      R *= g;
      if (click) {
        float a = sine(click * .026f) * .00021f * click;
        L += a;
        R += a;
        --click;
      }
      if (m[19]) {
        L = tanhf(L);
        R = tanhf(R);
      }
      float lim = m[12] * .01f;
      out[2 * j] = clamp(L, -lim, lim);
      out[2 * j + 1] = clamp(R, -lim, lim);
    }
    for (int t = 0; t < 16; t++) {
      status[4 + t] = int(meter[t] * 100);
      meter[t] *= .94f;
    }
    status[20] = int(100 * (1 - gain));
    status[21] = int(tick % 1000000000);
  }
  void disconnect() {
#ifdef __ANDROID__
    if (stream) {
      AAudioStream_requestStop(stream);
      AAudioStream_close(stream);
      stream = nullptr;
    }
#endif
    realtime = false;
    rd = wr.load();
    stop();
    for (auto &v : voices) v.on = false;
  }
};
#define JNI(ret, name) \
  extern "C" JNIEXPORT ret JNICALL Java_app_tunc_Bridge_##name
JNI(jlong, create)(JNIEnv *, jclass) {
  return reinterpret_cast<jlong>(new Engine());
}
JNI(void, destroy)(JNIEnv *, jclass, jlong p) {
  auto e = (Engine *)p;
  e->disconnect();
  delete e;
}
JNI(void, close)(JNIEnv *, jclass, jlong p) { ((Engine *)p)->disconnect(); }
JNI(jint, open)(JNIEnv *, jclass, jlong p) {
  auto e = (Engine *)p;
  e->realtime = true;
  e->status[2] = 0;
#ifdef __ANDROID__
  for (int i = 0; i < 2; i++) {
    AAudioStreamBuilder *b = nullptr;
    if (AAudio_createStreamBuilder(&b) != AAUDIO_OK) break;
    AAudioStreamBuilder_setPerformanceMode(b,
                                           AAUDIO_PERFORMANCE_MODE_LOW_LATENCY);
    AAudioStreamBuilder_setSharingMode(
        b, i ? AAUDIO_SHARING_MODE_SHARED : AAUDIO_SHARING_MODE_EXCLUSIVE);
    AAudioStreamBuilder_setUsage(b, AAUDIO_USAGE_MEDIA);
    AAudioStreamBuilder_setContentType(b, AAUDIO_CONTENT_TYPE_MUSIC);
    AAudioStreamBuilder_setFormat(b, AAUDIO_FORMAT_PCM_FLOAT);
    AAudioStreamBuilder_setSampleRate(b, 48000);
    AAudioStreamBuilder_setChannelCount(b, 2);
    AAudioStreamBuilder_setDataCallback(
        b,
        [](AAudioStream *, void *u, void *audio,
           int32_t frames) -> aaudio_data_callback_result_t {
          ((Engine *)u)->render((float *)audio, frames);
          return AAUDIO_CALLBACK_RESULT_CONTINUE;
        },
        e);
    AAudioStreamBuilder_setErrorCallback(
        b,
        [](AAudioStream *, void *u, aaudio_result_t error) {
          ((Engine *)u)->status[2] = error;
        },
        e);
    auto result = AAudioStreamBuilder_openStream(b, &e->stream);
    AAudioStreamBuilder_delete(b);
    if (result == AAUDIO_OK) {
      int burst = AAudioStream_getFramesPerBurst(e->stream);
      AAudioStream_setBufferSizeInFrames(e->stream, 2 * burst);
      if (AAudioStream_requestStart(e->stream) == AAUDIO_OK) return burst;
      AAudioStream_close(e->stream);
      e->stream = nullptr;
    }
  }
#endif
  return 0;
}
JNI(jint, status)(JNIEnv *, jclass, jlong p, jint id) {
  return ((Engine *)p)->status[id].load();
}
JNI(void, sample)
(JNIEnv *env, jclass, jlong p, jint id, jshortArray a, jint ch, jint hz) {
  if (id <= 0 || id >= 512 || ch < 1 || ch > 2) return;
  auto &s = ((Engine *)p)->samples[id];
  int n = env->GetArrayLength(a);
  s.ch = ch;
  s.sr = hz;
  s.n = n / ch;
  s.pcm.resize(n);
  env->GetShortArrayRegion(a, 0, n, s.pcm.data());
}
JNI(void, send)(JNIEnv *env, jclass, jlong p, jint op, jint id, jintArray a) {
  auto e = (Engine *)p;
  int w = e->wr.load(), n = env->GetArrayLength(a);
  if (n > 640) return;
  if ((w + 1) % 1024 == e->rd.load()) {
    e->status[3] = 1;
    return;
  }
  Cmd &c = e->queue[w];
  c.op = op;
  c.id = id;
  c.n = n;
  if (n) env->GetIntArrayRegion(a, 0, n, c.d);
  if (e->realtime)
    e->wr.store((w + 1) % 1024);
  else
    e->apply(c);
}
JNI(void, render)(JNIEnv *env, jclass, jlong p, jfloatArray a) {
  int n = env->GetArrayLength(a);
  float buf[2048];
  for (int i = 0; i < n; i += 2048) {
    int k = min(n - i, 2048);
    ((Engine *)p)->render(buf, k / 2);
    env->SetFloatArrayRegion(a, i, k, buf);
  }
}
