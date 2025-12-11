const pianoKeys = document.querySelectorAll(".piano-keys .key");
const volumeSlider = document.getElementById("volumeSlider");
const keysCheckbox = document.getElementById("showKeys");

const oscButtons = document.querySelectorAll(".osc-btn");
const waveButtons = document.querySelectorAll(".wave-btn");

const level1 = document.getElementById("level1");
const level2 = document.getElementById("level2");

const octave1 = document.getElementById("octave1");
const octave2 = document.getElementById("octave2");

const oct1Label = document.getElementById("oct1Label");
const oct2Label = document.getElementById("oct2Label");

let currentOsc = 1;

// Estado independiente por oscilador
let oscSettings = {
    1: { wave: "sine", level: 0.7, octave: 1 },
    2: { wave: "sawtooth", level: 0.7, octave: 1 }
};

// Audio
const audioCtx = new (window.AudioContext || window.webkitAudioContext)();
let activeNotes = {};

let masterGain = audioCtx.createGain();
masterGain.connect(audioCtx.destination);
masterGain.gain.value = 0.5;

document.addEventListener("click", () => {
    if (audioCtx.state === "suspended") audioCtx.resume();
}, { once: true });

// Semitone map
const semitoneMap = {
    "a": 0, "w": 1, "s": 2, "e": 3, "d": 4,
    "f": 5, "t": 6, "g": 7, "y": 8, "h": 9,
    "u": 10, "j": 11, "k": 12, "o": 13, "l": 14,
    "p": 15, "ñ": 16
};

const C1 = 32.70;

function calcFreq(key, osc) {
    const n = semitoneMap[key];
    const F0 = C1 * Math.pow(2, oscSettings[osc].octave - 1);
    return F0 * Math.pow(2, n / 12);
}

function syncUI() {
    const s = oscSettings[currentOsc];

    waveButtons.forEach(btn => {
        btn.classList.toggle("active", btn.dataset.wave === s.wave);
    });

    if (currentOsc === 1) {
        level1.value = s.level;
        octave1.value = s.octave;
        oct1Label.textContent = `Octava OSC1 (Do${s.octave})`;
    } else {
        level2.value = s.level;
        octave2.value = s.octave;
        oct2Label.textContent = `Octava OSC2 (Do${s.octave})`;
    }
}

syncUI();

// Play note
function playNote(key) {
    if (activeNotes[key]) return;

    const now = audioCtx.currentTime;

    // ---- OSC 1 ----
    const osc1 = audioCtx.createOscillator();
    const gain1 = audioCtx.createGain();

    osc1.type = oscSettings[1].wave;
    osc1.frequency.value = calcFreq(key, 1);

    gain1.gain.cancelScheduledValues(now);
    gain1.gain.setValueAtTime(0, now);
    gain1.gain.linearRampToValueAtTime(oscSettings[1].level, now + 0.01); // ataque suave 10ms

    osc1.connect(gain1);
    gain1.connect(masterGain);


    // ---- OSC 2 ----
    const osc2 = audioCtx.createOscillator();
    const gain2 = audioCtx.createGain();

    osc2.type = oscSettings[2].wave;
    osc2.frequency.value = calcFreq(key, 2);

    gain2.gain.cancelScheduledValues(now);
    gain2.gain.setValueAtTime(0, now);
    gain2.gain.linearRampToValueAtTime(oscSettings[2].level, now + 0.01);

    osc2.connect(gain2);
    gain2.connect(masterGain);


    osc1.start(now + 0.001);
    osc2.start(now + 0.001);

    activeNotes[key] = { osc1, gain1, osc2, gain2 };

    document.querySelector(`[data-key="${key}"]`).classList.add("active");
}


function stopNote(key) {
    const data = activeNotes[key];
    if (!data) return;

    const now = audioCtx.currentTime;

    // Cancelar rampas previas
    data.gain1.gain.cancelScheduledValues(now);
    data.gain2.gain.cancelScheduledValues(now);

    // Asegurar inicio de rampa desde su valor actual
    const g1 = data.gain1.gain.value;
    const g2 = data.gain2.gain.value;

    data.gain1.gain.setValueAtTime(g1, now);
    data.gain2.gain.setValueAtTime(g2, now);

    // Fade-out suave 15ms
    data.gain1.gain.linearRampToValueAtTime(0, now + 0.015);
    data.gain2.gain.linearRampToValueAtTime(0, now + 0.015);

    // Detener solo después del fade
    data.osc1.stop(now + 0.03);
    data.osc2.stop(now + 0.03);

    delete activeNotes[key];

    document.querySelector(`[data-key="${key}"]`).classList.remove("active");
}


// Piano input
pianoKeys.forEach(k => {
    const key = k.dataset.key.toLowerCase();
    k.addEventListener("mousedown", () => playNote(key));
    k.addEventListener("mouseup", () => stopNote(key));
    k.addEventListener("mouseleave", () => stopNote(key));
});

// Keyboard
document.addEventListener("keydown", e => {
    const k = e.key.toLowerCase();
    if (k in semitoneMap) playNote(k);
});
document.addEventListener("keyup", e => {
    const k = e.key.toLowerCase();
    if (k in semitoneMap) stopNote(k);
});

// Show/hide letters
keysCheckbox.addEventListener("click", () => {
    pianoKeys.forEach(k => k.classList.toggle("hide"));
});

// Volume
volumeSlider.addEventListener("input", () => {
    masterGain.gain.value = volumeSlider.value;
});

// Octaves + save settings
octave1.addEventListener("input", () => {
    oscSettings[1].octave = parseInt(octave1.value);
    oct1Label.textContent = `Octava OSC1 (Do${octave1.value})`;
});
octave2.addEventListener("input", () => {
    oscSettings[2].octave = parseInt(octave2.value);
    oct2Label.textContent = `Octava OSC2 (Do${octave2.value})`;
});

// Levels
level1.addEventListener("input", () => { oscSettings[1].level = parseFloat(level1.value); });
level2.addEventListener("input", () => { oscSettings[2].level = parseFloat(level2.value); });

// Select oscillator
oscButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        oscButtons.forEach(b => b.classList.remove("active"));
        btn.classList.add("active");
        currentOsc = parseInt(btn.dataset.osc);
        syncUI();
    });
});

// Waveform selection
waveButtons.forEach(btn => {
    btn.addEventListener("click", () => {
        oscSettings[currentOsc].wave = btn.dataset.wave;
        syncUI();
    });
});
