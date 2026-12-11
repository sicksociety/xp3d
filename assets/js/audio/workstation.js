const chimes = {
  startup: [
    [261.63, 392, 523.25],
    [329.63, 493.88, 659.25],
  ],
  success: [
    [392, 493.88],
    [523.25, 659.25, 783.99],
  ],
  "first-blood": [
    [392, 587.33],
    [493.88, 659.25],
    [587.33, 783.99, 987.77],
  ],
  warning: [[349.23], [293.66]],
};

function createRoomTone(context) {
  const rate = context.sampleRate;
  const length = rate * 4;
  const overlap = Math.round(rate * 0.09);
  const buffer = context.createBuffer(2, length, rate);
  const air = new Float32Array(length + overlap);
  const poles = [85, 410, 2100].map(hz => Math.exp((-2 * Math.PI * hz) / rate));
  const weights = poles.map(
    (pole, i) => [0.32, 0.29, 0.22][i] * Math.sqrt(1 - pole * pole),
  );
  const brownPole = Math.exp((-2 * Math.PI * 24) / rate);
  const warmup = Math.round(rate * 0.12);

  for (let channel = 0; channel < buffer.numberOfChannels; channel++) {
    const samples = buffer.getChannelData(channel);
    let low = 0;
    let mid = 0;
    let high = 0;
    let brown = 0;
    for (let i = -warmup; i < air.length; i++) {
      const white = Math.random() * 2 - 1;
      low = poles[0] * low + weights[0] * white;
      mid = poles[1] * mid + weights[1] * white;
      high = poles[2] * high + weights[2] * white;
      brown = brownPole * brown + 0.014 * white;
      if (i >= 0) air[i] = low + mid + high + brown;
    }

    samples.set(air.subarray(overlap));
    // Blend into the lead-in so the loop seam continues the same noise waveform.
    for (let i = 0; i < overlap; i++) {
      const index = length - overlap + i;
      const fraction = i / (overlap - 1);
      const blend = fraction * fraction * (3 - 2 * fraction);
      samples[index] += (air[i] - samples[index]) * blend;
    }
  }
  return buffer;
}

export function setupWorkstationAudio(stage, preferences) {
  const Audio = window.AudioContext || window.webkitAudioContext;
  const boot = stage.querySelector("[data-xp-boot]");
  const controls = stage.querySelectorAll("[data-xp-sound]");
  const defaultMuted = stage.dataset.ambientAudio === "false";
  const savedMute = preferences.get("muted");
  let muted = savedMute === null ? defaultMuted : savedMute === "true";
  let context;
  let master;
  let fanLevel;
  let roomLevel;
  let noise;
  let suspendTimer;
  let started = false;
  let view = stage.dataset.view;
  let whoosh;
  let mixChange = 0;
  const pressed = new Set();

  const roomGain = () => (view === "desk" ? 0.11 : 0.04);
  window.__xp3dAudioState = {
    get context() {
      return context?.state ?? (Audio ? "idle" : "unavailable");
    },
    get muted() {
      return muted;
    },
    get roomGain() {
      return roomGain();
    },
    get masterGain() {
      return master?.gain.value ?? 0;
    },
  };

  const audible = () => !muted && !document.hidden && context?.state === "running";

  function syncControls() {
    for (const button of controls) {
      button.disabled = !Audio;
      button.setAttribute("aria-pressed", String(Boolean(Audio) && !muted));
    }
  }

  function filter(type, frequency, q = 0.7) {
    const node = context.createBiquadFilter();
    node.type = type;
    node.frequency.value = frequency;
    node.Q.value = q;
    return node;
  }

  function noiseSource() {
    const source = context.createBufferSource();
    source.buffer = noise;
    return source;
  }

  function connectAudio() {
    noise = context.createBuffer(1, context.sampleRate, context.sampleRate);
    const samples = noise.getChannelData(0);
    for (let i = 0; i < samples.length; i++) samples[i] = Math.random() * 2 - 1;

    master = context.createGain();
    master.gain.value = 0;
    master.connect(context.destination);

    const room = context.createBufferSource();
    room.buffer = createRoomTone(context);
    room.loop = true;
    roomLevel = context.createGain();
    roomLevel.gain.value = 0;
    room
      .connect(filter("highpass", 350))
      .connect(filter("lowpass", 950))
      .connect(roomLevel)
      .connect(master);
    room.start();

    fanLevel = context.createGain();
    fanLevel.gain.value = 0;
    const fanFilter = filter("lowpass", 310);
    fanFilter.connect(fanLevel).connect(master);

    const fan = context.createOscillator();
    fan.frequency.value = 118;
    fan.connect(fanFilter);
    fan.start();

    const harmonic = context.createOscillator();
    const harmonicLevel = context.createGain();
    harmonic.frequency.value = 236;
    harmonicLevel.gain.value = 0.32;
    harmonic.connect(harmonicLevel).connect(fanFilter);
    harmonic.start();
  }

  function setLevel(gain, value, timeConstant) {
    const now = context.currentTime;
    gain.cancelScheduledValues(now);
    gain.setTargetAtTime(value, now, timeConstant);
  }

  function updateMix() {
    if (!master) return;
    setLevel(master.gain, muted || document.hidden ? 0 : 0.75, 0.025);
    setLevel(fanLevel.gain, view === "desk" ? 0.012 : 0.0044, 0.15);
    setLevel(roomLevel.gain, roomGain(), 0.15);
  }

  function tone(frequency, end, at, duration, volume) {
    const source = context.createOscillator();
    source.type = "triangle";
    source.frequency.setValueAtTime(frequency, at);
    source.frequency.exponentialRampToValueAtTime(end, at + duration);
    playSource(source, master, at, duration, volume, 0.012);
  }

  function playSource(source, output, at, duration, volume, attack) {
    const gain = context.createGain();
    gain.gain.setValueAtTime(0.0001, at);
    gain.gain.exponentialRampToValueAtTime(volume, at + attack);
    gain.gain.exponentialRampToValueAtTime(0.0001, at + duration);
    source.connect(gain).connect(output);
    source.start(at);
    source.stop(at + duration);
    return gain;
  }

  function play(kind) {
    if (!audible()) return;
    const now = context.currentTime;
    if (kind === "error") {
      tone(152, 48, now, 0.28, 0.17);
      playSource(noiseSource(), filterToMaster("lowpass", 420), now, 0.11, 0.15, 0.006);
      return;
    }
    const sequence = chimes[kind] ?? chimes.success;
    sequence.forEach((chord, index) => {
      for (const frequency of chord) {
        tone(frequency, frequency, now + index * 0.12, 0.45, 0.046);
      }
    });
  }

  function filterToMaster(type, frequency) {
    const node = filter(type, frequency);
    node.connect(master);
    return node;
  }

  function switchTransient(frequency, duration, volume, body) {
    if (!audible()) return;
    const now = context.currentTime;
    playSource(
      noiseSource(),
      filterToMaster("bandpass", frequency),
      now,
      duration,
      volume,
      0.002,
    );
    tone(body, body * 0.58, now, duration * 0.7, volume * 0.16);
  }

  async function unlock() {
    if (!Audio || muted || document.hidden) return false;
    try {
      context ||= new Audio();
      if (!started || context.state !== "running") {
        await context.resume();
      }
      if (!master) connectAudio();
    } catch {
      return false;
    }

    if (!audible()) return false;
    if (!started) {
      started = true;
      updateMix();
      play("startup");
    }
    return true;
  }

  function soundControl(event) {
    return event.target.closest?.("[data-xp-sound]");
  }

  const capture = { capture: true, passive: true };
  window.addEventListener(
    "pointerdown",
    async event => {
      if (boot?.open || !event.isTrusted || muted) return;
      pressed.add(event.pointerId);
      if (await unlock()) switchTransient(2450, 0.029, 0.19, 310);
    },
    capture,
  );
  window.addEventListener(
    "pointerup",
    async event => {
      if (!event.isTrusted || !pressed.delete(event.pointerId)) return;
      if (await unlock()) switchTransient(3650, 0.022, 0.14, 430);
    },
    capture,
  );
  window.addEventListener(
    "pointercancel",
    event => pressed.delete(event.pointerId),
    capture,
  );
  window.addEventListener(
    "click",
    event => {
      if (!boot?.open && event.isTrusted && !soundControl(event)) void unlock();
    },
    capture,
  );
  window.addEventListener(
    "keydown",
    async event => {
      if (
        boot?.open ||
        !event.isTrusted ||
        (soundControl(event) && [" ", "Enter"].includes(event.key))
      )
        return;
      const typing =
        event.target.matches?.("input, textarea") || event.target.isContentEditable;
      if ((await unlock()) && typing) {
        switchTransient(1950 + Math.random() * 450, 0.041, 0.16, 240);
      }
    },
    capture,
  );

  stage.addEventListener("xp3d:view", async ({ detail }) => {
    const change = ++mixChange;
    const startedAt = performance.now();
    view = detail?.mode ?? stage.dataset.view;
    updateMix();
    if (whoosh) setLevel(whoosh.gain, 0.0001, 0.02);
    whoosh = undefined;
    if (!detail?.duration || !context || !(await unlock()) || change !== mixChange)
      return;

    const duration = (detail.duration - (performance.now() - startedAt)) / 1000;
    if (duration < 0.04) return;
    const now = context.currentTime;
    const sweep = filterToMaster("bandpass", view === "focus" ? 390 : 930);
    sweep.frequency.exponentialRampToValueAtTime(
      view === "focus" ? 930 : 390,
      now + duration,
    );
    whoosh = playSource(noiseSource(), sweep, now, duration, 0.08, duration * 0.31);
  });
  document.addEventListener("visibilitychange", () => {
    clearTimeout(suspendTimer);
    updateMix();
    if (document.hidden) {
      pressed.clear();
      if (context?.state === "running") {
        suspendTimer = setTimeout(() => {
          void context.suspend().catch(() => {});
        }, 180);
      }
    } else if (started && !muted) {
      void unlock();
    }
  });
  for (const button of controls) {
    button.addEventListener("click", () => {
      muted = !muted;
      preferences.set("muted", String(muted));
      syncControls();
      updateMix();
      if (!muted) void unlock();
    });
  }
  syncControls();
  return { play, unlock };
}
