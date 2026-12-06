/* ========== Elements ========== */
const openBtn  = document.getElementById('openBtn');
const wrap     = document.getElementById('envelopeWrap');
const envelope = document.getElementById('envelope');
const greeting = document.getElementById('greeting');
const welcome  = document.getElementById('welcome');
const welcomeText = document.getElementById('welcomeText');
const floaters = document.getElementById('floaters');
const stars    = document.getElementById('stars');
const musicBtn = document.getElementById('musicBtn');
const music    = document.getElementById('bgMusic');

const rand = (min, max) => Math.random() * (max - min) + min;
/* Low-end phones get a few less particles so animations stay smooth */
const LITE = (navigator.hardwareConcurrency || 4) <= 4 || (navigator.deviceMemory || 4) <= 2;
let floatLayer = floaters;

/* ========== Stars ========== */
for (let i = 0; i < 26; i++) {
  const s = document.createElement('span');
  s.className = 'star';
  s.style.left = rand(2, 98) + '%';
  s.style.top = rand(2, 92) + '%';
  s.style.setProperty('--t', rand(2.5, 5) + 's');
  s.style.setProperty('--d', rand(0, 5) + 's');
  stars.appendChild(s);
}

/* ========== Floating hearts & petals ========== */
function makeFloater(opts = {}) {
  const el = document.createElement('span');
  el.className = 'float ' + (Math.random() < 0.45 ? 'heart' : 'petal');
  el.style.setProperty('--x', (opts.x ?? rand(0, 96)) + '%');
  el.style.setProperty('--s', rand(14, 34) + 'px');
  el.style.setProperty('--dur', (opts.dur ?? rand(9, 17)) + 's');
  el.style.setProperty('--delay', (opts.delay ?? rand(-14, 0)) + 's');
  el.style.setProperty('--sway', rand(-60, 60) + 'px');
  el.style.setProperty('--spin', rand(-300, 300) + 'deg');
  el.style.setProperty('--o', rand(0.45, 0.9));
  floatLayer.appendChild(el);
  return el;
}
for (let i = 0; i < (LITE ? 14 : 20); i++) makeFloater();   // calm background

/* Burst of extra hearts when the letter opens */
function heartBurst() {
  for (let i = 0; i < (LITE ? 9 : 16); i++) {
    const el = makeFloater({ x: rand(25, 75), dur: rand(5, 8), delay: rand(0, 1.2) });
    el.style.animationIterationCount = '1';
    el.style.animationFillMode = 'both';
    setTimeout(() => el.remove(), 10000);
  }
}

/* ========== Music ========== */
function setMusicUI(on) {
  musicBtn.classList.toggle('playing', on);
  musicBtn.setAttribute('aria-label', on ? 'Mute music' : 'Unmute music');
}
const MUSIC_VOL = 0.6;                 // background music volume
let musicStarted = false;

music.addEventListener('error', () => {
  console.warn('Audio could not load:', music.currentSrc || music.src);
});

/* Smooth volume change (one fade at a time) */
const fadeTimers = new Map();
function fadeEl(el, to, ms, done) {
  clearInterval(fadeTimers.get(el));
  const from = el.volume, t0 = performance.now();
  const id = setInterval(() => {
    const k = Math.min(1, (performance.now() - t0) / ms);
    el.volume = Math.max(0, Math.min(1, from + (to - from) * k));
    if (k >= 1) { clearInterval(id); fadeTimers.delete(el); if (done) done(); }
  }, 40);
  fadeTimers.set(el, id);
}
function fadeMusic(to, ms, done) { fadeEl(music, to, ms, done); }

/* Starts quietly and fades in. Safe to call more than once. */
function playMusic(restart) {
  if (!music.paused && !music.muted && music.volume > 0) return;
  music.muted = false;
  if (restart) music.currentTime = 0;
  music.volume = 0;
  const p = music.play();
  if (p) p.then(() => { musicStarted = true; setMusicUI(true); fadeMusic(MUSIC_VOL, 2500); })
          .catch(() => setMusicUI(false));   // blocked or file not reachable: stay quiet, no prompts
}

/* The tap on "Open Your Surprise" starts the song silently (volume 0).
   Because it is already playing, the browser lets it fade in by itself when the cake appears. */
function unlockMusic() {
  music.muted = false;
  music.volume = 0;
  const p = music.play();
  if (p) p.catch(() => {});
}

/* One clear control: tap = mute / unmute (fades). If playback never started, tap starts it. */
musicBtn.addEventListener('click', () => {
  if (music.paused) { playMusic(); return; }
  if (music.muted) {
    music.muted = false;
    setMusicUI(true);
    fadeMusic(MUSIC_VOL, 1200);
  } else {
    setMusicUI(false);
    fadeMusic(0, 900, () => { music.muted = true; });
  }
});

/* Automatic playback: the song starts by itself the moment the cake appears (startCelebration).
   The visitor has already tapped "Open Your Surprise" by then, so the browser allows sound.
   Safety net: if a browser still blocked it, the next tap anywhere on the cake screen starts it. */
function firstGesture(e) {
  if (e.target.closest && e.target.closest('#musicBtn')) return;   // that button handles itself
  if (musicStarted) return cleanupGesture();
  if (celebrationReady) playMusic();
}
function cleanupGesture() {
  ['pointerdown', 'touchend', 'click', 'keydown'].forEach(t => document.removeEventListener(t, firstGesture, true));
}
['pointerdown', 'touchend', 'click', 'keydown'].forEach(t => document.addEventListener(t, firstGesture, true));
music.volume = 0;

/* Pause while the phone is locked or the tab is in the background, then carry on */
let resumeMusic = false;
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    resumeMusic = !music.paused;
    if (resumeMusic) music.pause();
  } else if (resumeMusic) {
    resumeMusic = false;
    music.volume = 0;
    music.play().then(() => fadeMusic(MUSIC_VOL, 1500)).catch(() => setMusicUI(false));
  }
});

/* ========== Opening sequence ========== */
function showWelcome() {
  // Split the text into words so each one can fade in softly
  const words = welcomeText.textContent.trim().split(' ');
  welcomeText.innerHTML = words
    .map((w, i) => `<span class="w" style="animation-delay:${i * 0.35}s">${w}</span>`)
    .join(' ');
  welcome.classList.remove('hide');

  // The message is temporary: it fades away after a few seconds
  setTimeout(() => {
    welcome.classList.add('hide');
    onWelcomeDone();
  }, 7500);
}

/* Stage 2 will start from here */
function onWelcomeDone() {
  setTimeout(startCelebration, 1300);   // wait for the welcome text to fade
}

let opened = false;
openBtn.addEventListener('click', () => {
  if (opened) return;
  opened = true;

  unlockMusic();                        // silent start inside the tap, so the browser allows sound later
  openBtn.classList.add('gone');
  greeting.classList.add('fade-out');
  wrap.classList.add('open');           // seal pops, flap opens, letter rises

  setTimeout(heartBurst, 1200);
  setTimeout(() => wrap.classList.add('leave'), 2700);  // envelope drifts away
  setTimeout(showWelcome, 3000);
});


/* ========== Milestone 2: Birthday celebration ========== */
const celebration = document.getElementById('celebration');
const nextStage   = document.getElementById('nextStage');
const moreBtn     = document.getElementById('moreBtn');
const backBtn     = document.getElementById('backBtn');
const opening     = document.getElementById('opening');
let celebrationReady = false;

/* Turn each letter of the heading into its own span so it can animate in */
function splitHeading() {
  let n = 0;
  document.querySelectorAll('#bdayTitle .line').forEach(line => {
    const words = line.textContent.trim().split(' ');
    line.textContent = '';
    words.forEach((word, wi) => {
      const w = document.createElement('span');
      w.className = 'word';
      Array.from(word).forEach(ch => {
        const c = document.createElement('span');
        c.className = 'ch';
        c.textContent = ch;
        c.style.animationDelay = (0.9 + n++ * 0.06) + 's';
        w.appendChild(c);
      });
      line.appendChild(w);
      if (wi < words.length - 1) line.appendChild(document.createTextNode(' '));
    });
  });
  document.querySelector('#bdayTitle .love').style.animationDelay = (0.9 + n * 0.06 + 0.2) + 's';
}

/* Tiny sparkles around the cake */
function makeSparkles() {
  for (let i = 0; i < 12; i++) {
    const s = document.createElement('span');
    s.className = 'spark';
    s.style.left = rand(6, 94) + '%';
    s.style.top = rand(16, 78) + '%';
    s.style.setProperty('--sz', rand(8, 16) + 'px');
    s.style.setProperty('--t', rand(2, 3.8) + 's');
    s.style.animationDelay = rand(1.5, 5) + 's';
    celebration.appendChild(s);
  }
}

function startCelebration() {
  if (celebrationReady) return;
  celebrationReady = true;
  opening.style.display = 'none';          // envelope screen is finished
  splitHeading();
  makeSparkles();
  celebration.setAttribute('aria-hidden', 'false');
  celebration.classList.add('show');
  playMusic(true);                         // the song fades in from the start as the cake appears
  setTimeout(heartBurst, 600);             // extra hearts as the cake appears
  setTimeout(() => { canBlow = true; }, 3200);   // candles are lit by now
}


/* ========== Blow out the candles (microphone only) ========== */
const blowBtn   = document.getElementById('blowBtn');
const blowMsg   = document.getElementById('blowMsg');
const cakeStage = document.getElementById('cakeStage');
let canBlow = false, candlesOut = false;
let micStream = null, micCtx = null, micRaf = null, savedVolume = null;
let listening = false, tapMode = false, micFails = 0, listenTimer = null;

const setVis = (el, on) => el.classList.toggle('swap-hide', !on);
function say(text) { blowMsg.textContent = text; setVis(blowMsg, true); }

/* If the mic can't be used: show the reason, then bring the button back to retry */
function micProblem(text, noRetry) {
  listening = false;
  micFails++;
  say(text);
  if (noRetry || micFails >= 2) enableTapMode();
  setTimeout(() => {
    if (candlesOut) return;
    setVis(blowMsg, false);
    setVis(blowBtn, true);
  }, 3500);
}

/* No microphone (or it kept failing): the button itself blows the candles out */
function enableTapMode() {
  tapMode = true;
  blowBtn.firstElementChild.textContent = 'Tap to blow out the candles 🕯️';
}

function stopListening() {
  listening = false;
  clearTimeout(listenTimer);
  cancelAnimationFrame(micRaf);
  if (micStream) micStream.getTracks().forEach(t => t.stop());
  if (micCtx) micCtx.close();
  micStream = micCtx = null;
  if (savedVolume !== null) { fadeMusic(savedVolume, 700); savedVolume = null; }
  celebration.style.setProperty('--blow', 0);
}

/* Little stars floating up from each candle, like the wish leaving */
function wishSparkles() {
  document.querySelectorAll('.candle').forEach(c => {
    const r = c.getBoundingClientRect();
    for (let i = 0; i < 6; i++) {
      const s = document.createElement('span');
      s.className = 'rise-spark';
      s.style.left = (r.left + r.width / 2) + 'px';
      s.style.top = (r.top - 8) + 'px';
      s.style.setProperty('--dx', rand(-50, 50) + 'px');
      s.style.setProperty('--dy', rand(-170, -90) + 'px');
      s.style.animationDelay = rand(0, 0.6) + 's';
      document.body.appendChild(s);
      setTimeout(() => s.remove(), 2600);
    }
  });
}

function blowOut() {
  if (!canBlow || candlesOut) return;
  candlesOut = true;
  stopListening();
  celebration.classList.add('out');
  setVis(blowBtn, false);
  say('Your wish is on its way ✨');
  setTimeout(wishSparkles, 500);
  setTimeout(heartBurst, 900);
  setTimeout(() => { setVis(blowMsg, false); setVis(moreBtn, true); }, 3200);
}

/* Listen to the microphone; a steady burst of breath noise = a blow */
async function startListening() {
  if (listening || candlesOut) return;
  listening = true;
  /* no blow (or no answer to the permission prompt) for 30s: the button comes back as tap-to-blow */
  listenTimer = setTimeout(() => {
    if (candlesOut) return;
    stopListening();
    enableTapMode();
    setVis(blowMsg, false);
    setVis(blowBtn, true);
  }, 30000);
  setVis(blowBtn, false);
  say('Make a wish... then blow on your screen 🌬️');

  if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
    micProblem('Microphone is not available here, so you can tap to blow instead 🎤', true);
    return;
  }
  try {
    micStream = await navigator.mediaDevices.getUserMedia({
      audio: { echoCancellation: false, noiseSuppression: false, autoGainControl: false }
    });
    if (candlesOut || !listening) { stopListening(); return; }

    micCtx = new (window.AudioContext || window.webkitAudioContext)();
    if (micCtx.state === 'suspended') micCtx.resume();
    const analyser = micCtx.createAnalyser();
    analyser.fftSize = 1024;
    micCtx.createMediaStreamSource(micStream).connect(analyser);
    const data = new Uint8Array(analyser.fftSize);

    if (!music.paused && !music.muted) { savedVolume = MUSIC_VOL; fadeMusic(0.12, 500); }   // so the music doesn't count as a blow

    const start = performance.now();
    let last = start, baseSum = 0, baseN = 0, threshold = 1, strength = 0;

    const tick = now => {
      const dt = (now - last) / 1000; last = now;
      analyser.getByteTimeDomainData(data);
      let sum = 0;
      for (let i = 0; i < data.length; i++) { const v = (data[i] - 128) / 128; sum += v * v; }
      const level = Math.sqrt(sum / data.length);

      if (now - start < 900) {                       // first moments: learn the room's noise
        if (now - start > 300) { baseSum += level; baseN++; }
      } else {
        if (!baseN) baseN = 1;
        if (threshold === 1) threshold = Math.max((baseSum / baseN) * 1.8, (baseSum / baseN) + 0.025);
        if (level > threshold) strength += dt; else strength = Math.max(0, strength - dt * 0.3);
        // flames lean more the longer and harder she blows
        celebration.style.setProperty('--blow', Math.min(1, strength / 0.3).toFixed(2));
        if (strength > 0.3) { blowOut(); return; }   // smaller number = shorter blow needed
      }
      micRaf = requestAnimationFrame(tick);
    };
    micRaf = requestAnimationFrame(tick);
  } catch (err) {
    micProblem('Please allow the microphone, then tap the button to try again 🎤');
  }
}

blowBtn.addEventListener('click', () => { if (tapMode) blowOut(); else startListening(); });


/* =====================================================
   MILESTONE 3: The romantic love letter
   cake -> "There's More For You" -> envelope -> letter -> "One More Surprise"
   ===================================================== */
const letterStage = document.getElementById('letterStage');
const lSparks     = document.getElementById('lSparks');
const lTitle      = document.getElementById('lTitle');
const lEnvWrap    = document.getElementById('lEnvWrap');
const readBtn     = document.getElementById('readBtn');
const paper       = document.getElementById('paper');
const oneMoreBtn  = document.getElementById('oneMoreBtn');
const backToCake  = document.getElementById('backToCake');
let letterSparksMade = false, letterStarted = false;

/* Soft sparkles drifting behind the letter */
function makeLetterSparkles() {
  if (letterSparksMade) return;
  letterSparksMade = true;
  for (let i = 0; i < 14; i++) {
    const s = document.createElement('span');
    s.className = 'spark';
    s.style.left = rand(4, 96) + '%';
    s.style.top = rand(6, 92) + '%';
    s.style.setProperty('--sz', rand(8, 16) + 'px');
    s.style.setProperty('--t', rand(2, 3.8) + 's');
    s.style.animationDelay = rand(0, 4) + 's';
    lSparks.appendChild(s);
  }
}

function showLetterStage() {
  celebration.classList.add('away');
  nextStage.classList.remove('show');
  nextStage.setAttribute('aria-hidden', 'true');
  letterStage.classList.add('show');
  letterStage.setAttribute('aria-hidden', 'false');
  makeLetterSparkles();
  heartBurst();                         // hearts and petals drift up behind the letter
}

/* "There's More For You" -> the letter stage */
moreBtn.addEventListener('click', showLetterStage);

backToCake.addEventListener('click', () => {
  letterStage.classList.remove('show');
  letterStage.setAttribute('aria-hidden', 'true');
  celebration.classList.remove('away');
});

/* Each line fades in as it scrolls into view, so a long letter is read at the reader's own pace */
function revealLetter() {
  paper.hidden = false;
  paper.classList.add('show');
  const lines = [...paper.querySelectorAll('.ln')];
  const last = lines[lines.length - 1];
  const showMore = () => setTimeout(() => setVis(oneMoreBtn, true), 1500);

  if (!('IntersectionObserver' in window)) {       // very old browsers: show everything at once
    lines.forEach(l => l.classList.add('in'));
    showMore();
    return;
  }
  const io = new IntersectionObserver(entries => {
    entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in');
      io.unobserve(e.target);
      if (e.target === last) showMore();           // the button appears once the end is reached
    });
  }, { root: letterStage, threshold: 0.2 });
  lines.forEach(l => io.observe(l));
}

/* "Read My Letter" -> seal pops, flap opens, letter rises, envelope drifts away, paper appears */
readBtn.addEventListener('click', () => {
  if (letterStarted) return;
  letterStarted = true;

  readBtn.classList.add('gone');
  lEnvWrap.classList.add('open');
  setTimeout(heartBurst, 1200);
  setTimeout(() => {
    lEnvWrap.classList.add('leave');
    lTitle.classList.add('fade-out');
  }, 2500);
  setTimeout(() => {
    lEnvWrap.hidden = true;
    readBtn.hidden = true;
    lTitle.hidden = true;
    revealLetter();
  }, 3500);
});

/* =====================================================
   MILESTONE 4: A Jar Full of Love
   letter -> "One More Surprise" -> jar -> 10 notes -> final reveal -> next stage
   ===================================================== */
const jarStage  = document.getElementById('jarStage');
const jarArea   = document.getElementById('jarArea');
const jarTap    = document.getElementById('jarTap');
const jarNotes  = document.getElementById('jarNotes');
const jHint     = document.getElementById('jHint');
const jProgress = document.getElementById('jProgress');
const jCount    = document.getElementById('jCount');
const jDots     = document.getElementById('jDots');
const jFinal    = document.getElementById('jFinal');
const jFinalBtn = document.getElementById('jFinalBtn');
const jSparks   = document.getElementById('jSparks');
const garland   = document.getElementById('garland');
const backToLetter = document.getElementById('backToLetter');
const noteView  = document.getElementById('noteView');
const pnFly     = document.getElementById('pnFly');
const pnNum     = document.getElementById('pnNum');
const pnText    = document.getElementById('pnText');
const pnBtn     = document.getElementById('pnBtn');

const NOTES = [
  "You make my ordinary days feel extraordinary.",
  "Your smile is one of my favourite things in this world.",
  "I hope you never forget how special you are.",
  "I'm always going to believe in your dreams.",
  "You deserve every beautiful thing life has to offer.",
  "Even on your difficult days, please remember how precious you are.",
  "I'm grateful that our paths crossed.",
  "You will always have someone cheering for you.",
  "I hope life gives you a thousand reasons to smile.",
  "If I had to choose again, I'd still be grateful to have met you."
];

/* where each of the 10 tappable notes sits in the jar: [left %, top %, tilt deg, colour 1-4] */
const NOTE_SPOTS = [
  [2, 66, -8, 1], [26, 70, 6, 2], [50, 66, -5, 3], [74, 68, 9, 4],
  [10, 42, 7, 3], [37, 44, -9, 1], [63, 40, 5, 2],
  [4, 18, -6, 2], [30, 16, 8, 4], [56, 18, -4, 1]
];

const found = new Set();
let jarOpen = false, jarBuilt = false, finalShown = false;

/* Fill the jar: some decoration notes behind, then the 10 real ones in front */
function buildJar() {
  if (jarBuilt) return;
  jarBuilt = true;

  for (let i = 0; i < 18; i++) {
    const f = document.createElement('span');
    f.className = 'note filler c' + (1 + i % 4);
    f.style.left = rand(0, 76) + '%';
    f.style.top = rand(4, 84) + '%';
    f.style.setProperty('--r', rand(-40, 40) + 'deg');
    jarNotes.appendChild(f);
  }
  NOTE_SPOTS.forEach(([x, y, r, c], i) => {
    const b = document.createElement('button');
    b.type = 'button';
    b.className = 'note real c' + c;
    b.style.left = x + '%';
    b.style.top = y + '%';
    b.style.setProperty('--r', r + 'deg');
    b.style.setProperty('--d', (i * 0.27) + 's');
    b.setAttribute('aria-label', 'Open little note ' + (i + 1));
    b.addEventListener('click', () => openNote(i, b));
    jarNotes.appendChild(b);
  });
  NOTES.forEach(() => {
    const d = document.createElement('span');
    d.className = 'dot';
    jDots.appendChild(d);
  });

  /* fairy lights hanging along the top */
  const cols = ['#fff3c4', '#ffb3cf', '#ffd9a0', '#ff9ec0'];
  for (let i = 0; i < 13; i++) {
    const t = (i + 0.5) / 13, y = 2 + 40 * t * (1 - t);   // follows the curve of the wire
    const l = document.createElement('span');
    l.className = 'fl';
    l.style.left = (t * 100) + '%';
    l.style.top = (y / 20 * 100) + '%';
    l.style.setProperty('--c', cols[i % 4]);
    l.style.setProperty('--t', rand(1.8, 3.4) + 's');
    l.style.setProperty('--d', rand(0, 2.5) + 's');
    garland.appendChild(l);
  }

  /* soft sparkles in the background */
  for (let i = 0; i < 12; i++) {
    const s = document.createElement('span');
    s.className = 'spark';
    s.style.left = rand(4, 96) + '%';
    s.style.top = rand(6, 92) + '%';
    s.style.setProperty('--sz', rand(8, 16) + 'px');
    s.style.setProperty('--t', rand(2, 3.8) + 's');
    s.style.animationDelay = rand(0, 4) + 's';
    jSparks.appendChild(s);
  }
}

/* A few sparkles puff out of the jar when the lid lifts */
function lidSparkles() {
  const r = jarArea.getBoundingClientRect();
  for (let i = 0; i < 10; i++) {
    const s = document.createElement('span');
    s.className = 'rise-spark';
    s.style.left = (r.left + r.width / 2 + rand(-40, 40)) + 'px';
    s.style.top = (r.top + 12) + 'px';
    s.style.setProperty('--dx', rand(-60, 60) + 'px');
    s.style.setProperty('--dy', rand(-150, -80) + 'px');
    s.style.animationDelay = rand(0, 0.5) + 's';
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 2600);
  }
}

/* Tap the jar: lid opens, notes become tappable */
function openJar() {
  if (jarOpen) return;
  jarOpen = true;
  jarArea.classList.add('open');
  jHint.textContent = 'Choose any little note 💌';
  jProgress.classList.add('on');
  setTimeout(lidSparkles, 450);
  setTimeout(heartBurst, 700);
}
jarTap.addEventListener('click', openJar);

function updateProgress() {
  jCount.textContent = found.size + ' of ' + NOTES.length + ' little notes discovered';
  [...jDots.children].forEach((d, k) => d.classList.toggle('on', k < found.size));
}

/* A note floats out of the jar to the middle of the screen and unfolds */
function openNote(i, el) {
  const r = el.getBoundingClientRect();
  pnFly.style.setProperty('--fx', (r.left + r.width / 2 - window.innerWidth / 2) + 'px');
  pnFly.style.setProperty('--fy', (r.top + r.height / 2 - window.innerHeight / 2) + 'px');
  pnFly.style.setProperty('--fr', el.style.getPropertyValue('--r') || '0deg');

  pnNum.textContent = 'Little Note ' + (i + 1) + ' ❤️';
  pnText.textContent = NOTES[i];
  el.classList.add('read');
  if (!found.has(i)) { found.add(i); updateProgress(); }

  const lastOne = found.size === NOTES.length && !finalShown;
  pnBtn.firstElementChild.textContent = lastOne ? 'Continue ❤️' : 'Next Little Note ❤️';

  noteView.classList.remove('show');
  void noteView.offsetWidth;                       // restart the animation every time
  noteView.classList.add('show');
  noteView.setAttribute('aria-hidden', 'false');
}

/* "Next Little Note" -> back to the jar */
pnBtn.addEventListener('click', () => {
  noteView.classList.remove('show');
  noteView.setAttribute('aria-hidden', 'true');
  if (found.size === NOTES.length && !finalShown) setTimeout(showFinal, 600);
});

/* All 10 found -> final message */
function showFinal() {
  finalShown = true;
  jHint.classList.add('off');
  jFinal.hidden = false;
  jFinal.classList.add('on');
  heartBurst();
  setTimeout(() => jFinal.scrollIntoView({ behavior: 'smooth', block: 'center' }), 350);
}

/* ---- Navigation ---- */
function showJarStage() {
  buildJar();
  letterStage.classList.remove('show');
  letterStage.setAttribute('aria-hidden', 'true');
  setNight(false);
  nextStage.classList.remove('show');
  nextStage.setAttribute('aria-hidden', 'true');
  jarStage.classList.add('show');
  jarStage.setAttribute('aria-hidden', 'false');
  heartBurst();
}

/* letter: "One More Surprise" -> the jar */
oneMoreBtn.addEventListener('click', showJarStage);

/* jar: small way back to the letter */
backToLetter.addEventListener('click', () => {
  jarStage.classList.remove('show');
  jarStage.setAttribute('aria-hidden', 'true');
  letterStage.classList.add('show');
  letterStage.setAttribute('aria-hidden', 'false');
});

/* jar: "One More Surprise" -> memories */
jFinalBtn.addEventListener('click', () => showGallery('jar'));

/* night sky: back returns to the bouquet */
backBtn.addEventListener('click', () => showBouquet('night'));


/* =====================================================
   MILESTONE 5: A Wish For Your Future
   bouquet -> "One More Surprise" -> night sky -> tap lantern -> wish
   ===================================================== */
const nsStars    = document.getElementById('nsStars');
const nsHearts   = document.getElementById('nsHearts');
const nsSparks   = document.getElementById('nsSparks');
const lantern    = document.getElementById('lantern');
const lanternBtn = document.getElementById('lanternBtn');
const nsHint     = document.getElementById('nsHint');
const wishPaper  = document.getElementById('wishPaper');
let nightBuilt = false, lanternLit = false;
const themeMeta = document.querySelector('meta[name="theme-color"]');

/* Night on: drifting hearts/petals move to the sky layer and the pink background layers rest */
function setNight(on) {
  document.body.classList.toggle('night', on);
  floatLayer = on ? nsHearts : floaters;
  if (themeMeta) themeMeta.setAttribute('content', on ? '#3f2263' : '#f7b6cb');
}

/* Stars, drifting hearts and sparkles for the night sky (built once) */
function buildNight() {
  if (nightBuilt) return;
  nightBuilt = true;

  for (let i = 0; i < (LITE ? 30 : 44); i++) {
    const s = document.createElement('span');
    s.className = 'star';
    s.style.left = rand(1, 99) + '%';
    s.style.top = rand(1, 96) + '%';
    s.style.setProperty('--t', rand(2.2, 5) + 's');
    s.style.setProperty('--d', rand(0, 5) + 's');
    nsStars.appendChild(s);
  }
  for (let i = 0; i < (LITE ? 9 : 14); i++) {
    const h = document.createElement('span');
    h.className = 'float ' + (i % 3 === 2 ? 'petal' : 'heart');
    h.style.setProperty('--x', rand(2, 94) + '%');
    h.style.setProperty('--s', rand(12, 26) + 'px');
    h.style.setProperty('--dur', rand(11, 19) + 's');
    h.style.setProperty('--delay', rand(-14, 0) + 's');
    h.style.setProperty('--sway', rand(-50, 50) + 'px');
    h.style.setProperty('--spin', rand(-200, 200) + 'deg');
    h.style.setProperty('--o', rand(0.4, 0.8));
    nsHearts.appendChild(h);
  }
  for (let i = 0; i < 12; i++) {
    const s = document.createElement('span');
    s.className = 'spark';
    s.style.left = rand(4, 96) + '%';
    s.style.top = rand(6, 92) + '%';
    s.style.setProperty('--sz', rand(8, 15) + 'px');
    s.style.setProperty('--t', rand(2, 3.8) + 's');
    s.style.animationDelay = rand(0, 4) + 's';
    nsSparks.appendChild(s);
  }
}

/* Tap the lantern: it glows brighter, then the wish fades in */
lanternBtn.addEventListener('click', () => {
  if (lanternLit) return;
  lanternLit = true;
  lantern.classList.add('lit');
  nsHint.classList.add('off');
  setTimeout(heartBurst, 500);

  setTimeout(() => {
    wishPaper.hidden = false;
    [...wishPaper.querySelectorAll('.ln')].forEach((l, i) => {
      l.style.animationDelay = (0.9 + i * 0.7) + 's';
      l.classList.add('in');
    });
    wishPaper.classList.add('show');
    setTimeout(() => wishPaper.scrollIntoView({ behavior: 'smooth', block: 'start' }), 500);
  }, 1800);
});


/* =====================================================
   MILESTONE 4.5: Our Little Memories (Polaroid scrapbook + lightbox)
   jar -> "One More Surprise" -> memories -> "One More Surprise" -> bouquet
   ===================================================== */
const MEMORIES = [
  { src: 'https://i.ibb.co/dwvqtJvF/IMG-20260513-053425.jpg',   cap: 'A little piece of forever ❤️' },
  { src: 'https://i.ibb.co/YFtDGtr2/IMG-20260513-053127.jpg',   cap: 'My favourite memories.' },
  { src: 'https://i.ibb.co/pvxmFnMP/Snapchat-1634480143.jpg',   cap: 'Every moment with you is special.' },
  { src: 'https://i.ibb.co/xSjtCvv8/Snapchat-1435731489.jpg',   cap: 'My happiness, captured.' },
  { src: 'https://i.ibb.co/G4M9VS4q/Snapchat-564633989.jpg',    cap: "A memory I'll always treasure." },
  { src: 'https://i.ibb.co/Xkj21wsD/Snapchat-510721069.jpg',    cap: 'Just us and our little world.' },
  { src: 'https://i.ibb.co/fY0PDkB0/IMG-20260215-145311.jpg',   cap: 'You make ordinary moments beautiful.' },
  { src: 'https://i.ibb.co/mrZFpzph/IMG-20260215-144636.jpg',   cap: 'A picture full of feelings.' },
  { src: 'https://i.ibb.co/NnZyHZCJ/Snapchat-2007647336.jpg',   cap: 'My favourite person.' },
  { src: 'https://i.ibb.co/WNBp0rPF/Snapchat-167279095.jpg',    cap: 'Forever worth remembering.' },
  { src: 'https://i.ibb.co/LmV6LXF/Snapchat-1410773230.jpg',    cap: 'One more reason to smile.' }
];
const MEM_TILT = [-4, 3, -2.5, 4, -3.5, 2.5, -4, 3.5, -2, 4, -3];

const galleryStage = document.getElementById('galleryStage');
const memGrid    = document.getElementById('memGrid');
const memFx      = document.getElementById('memFx');
const memSparks  = document.getElementById('memSparks');
const memBack    = document.getElementById('memBack');
const memNextBtn = document.getElementById('memNextBtn');
const memLb      = document.getElementById('memLb');
const lbFig      = document.getElementById('lbFig');
const lbPh       = document.getElementById('lbPh');
const lbImg      = document.getElementById('lbImg');
const lbCap      = document.getElementById('lbCap');
const lbCount    = document.getElementById('lbCount');
const lbClose    = document.getElementById('lbClose');
const lbPrev     = document.getElementById('lbPrev');
const lbNext     = document.getElementById('lbNext');
let galBuilt = false, lbIndex = -1, lbOpener = null;

/* Build the polaroids (once): exact URLs from MEMORIES, lazy-loaded, with a soft fallback if a photo fails */
function buildGallery() {
  if (galBuilt) return;
  galBuilt = true;

  MEMORIES.forEach((m, i) => {
    const card = document.createElement('button');
    card.type = 'button';
    card.className = 'mem-card';
    card.style.setProperty('--r', MEM_TILT[i % MEM_TILT.length] + 'deg');
    card.setAttribute('aria-label', 'Open memory ' + (i + 1) + ' of ' + MEMORIES.length + ': ' + m.cap);

    const frame = document.createElement('span'); frame.className = 'mem-frame';
    const ph = document.createElement('span');    ph.className = 'mem-ph';
    const img = document.createElement('img');
    img.alt = ''; img.loading = 'lazy'; img.decoding = 'async'; img.draggable = false;
    img.referrerPolicy = 'no-referrer';
    img.addEventListener('load', () => img.classList.add('ok'));
    img.addEventListener('error', () => ph.classList.add('bad'));
    img.src = m.src;
    if (img.complete && img.naturalWidth) img.classList.add('ok');
    ph.appendChild(img);

    const cap = document.createElement('span'); cap.className = 'mem-cap'; cap.textContent = m.cap;
    frame.append(ph, cap);
    card.appendChild(frame);
    card.addEventListener('click', () => openLightbox(i, card));
    memGrid.appendChild(card);
  });

  /* each polaroid fades in as it scrolls into view */
  const cards = [...memGrid.children];
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver(entries => entries.forEach(e => {
      if (!e.isIntersecting) return;
      e.target.classList.add('in'); io.unobserve(e.target);
    }), { root: galleryStage, threshold: 0.12 });
    cards.forEach(c => io.observe(c));
  } else cards.forEach(c => c.classList.add('in'));

  /* a few small hearts and petals drifting, plus soft sparkles */
  for (let i = 0; i < (LITE ? 6 : 10); i++) {
    const h = document.createElement('span');
    h.className = 'float ' + (i % 3 === 2 ? 'petal' : 'heart');
    h.style.setProperty('--x', rand(2, 94) + '%');
    h.style.setProperty('--s', rand(12, 24) + 'px');
    h.style.setProperty('--dur', rand(12, 20) + 's');
    h.style.setProperty('--delay', rand(-14, 0) + 's');
    h.style.setProperty('--sway', rand(-50, 50) + 'px');
    h.style.setProperty('--spin', rand(-200, 200) + 'deg');
    h.style.setProperty('--o', rand(0.35, 0.7));
    memFx.appendChild(h);
  }
  for (let i = 0; i < 10; i++) {
    const s = document.createElement('span');
    s.className = 'spark';
    s.style.left = rand(4, 96) + '%';
    s.style.top = rand(6, 92) + '%';
    s.style.setProperty('--sz', rand(8, 15) + 'px');
    s.style.setProperty('--t', rand(2, 3.8) + 's');
    s.style.animationDelay = rand(0, 4) + 's';
    memSparks.appendChild(s);
  }
}

/* ---- Lightbox ---- */
function showPhoto(i, dir) {
  const n = MEMORIES.length;
  lbIndex = (i + n) % n;
  const m = MEMORIES[lbIndex];
  lbPh.classList.remove('bad');
  lbImg.classList.remove('ok');
  lbImg.onload  = () => lbImg.classList.add('ok');
  lbImg.onerror = () => lbPh.classList.add('bad');
  lbImg.src = m.src;
  if (lbImg.complete && lbImg.naturalWidth) lbImg.classList.add('ok');
  lbImg.alt = m.cap;
  lbCap.textContent = m.cap;
  lbCount.textContent = (lbIndex + 1) + ' / ' + n;
  if (dir) {                                       // slide the new photo in from the side it came from
    lbFig.style.setProperty('--dx', (dir > 0 ? 28 : -28) + 'px');
    lbFig.classList.remove('flip'); void lbFig.offsetWidth; lbFig.classList.add('flip');
  }
  [lbIndex + 1, lbIndex - 1].forEach(j => { new Image().src = MEMORIES[(j + n) % n].src; });   // warm the neighbours
}
function openLightbox(i, opener) {
  lbOpener = opener || null;
  lbFig.classList.remove('flip');
  showPhoto(i, 0);
  memLb.classList.add('show');
  memLb.setAttribute('aria-hidden', 'false');
  memLb.focus({ preventScroll: true });
}
function closeLightbox() {
  if (!memLb.classList.contains('show')) return;
  memLb.classList.remove('show');
  memLb.setAttribute('aria-hidden', 'true');
  if (lbOpener) lbOpener.focus({ preventScroll: true });
}
lbClose.addEventListener('click', closeLightbox);
lbPrev.addEventListener('click', () => showPhoto(lbIndex - 1, -1));
lbNext.addEventListener('click', () => showPhoto(lbIndex + 1, 1));
memLb.addEventListener('click', e => { if (e.target === memLb) closeLightbox(); });   // tap outside the photo
document.addEventListener('keydown', e => {
  if (!memLb.classList.contains('show')) return;
  if (e.key === 'Escape') closeLightbox();
  else if (e.key === 'ArrowLeft') showPhoto(lbIndex - 1, -1);
  else if (e.key === 'ArrowRight') showPhoto(lbIndex + 1, 1);
});
/* swipe left / right on the photo */
let swipeX = 0, swipeY = 0;
memLb.addEventListener('touchstart', e => { swipeX = e.changedTouches[0].clientX; swipeY = e.changedTouches[0].clientY; }, { passive: true });
memLb.addEventListener('touchend', e => {
  const dx = e.changedTouches[0].clientX - swipeX, dy = e.changedTouches[0].clientY - swipeY;
  if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) * 1.3) showPhoto(lbIndex + (dx < 0 ? 1 : -1), dx < 0 ? 1 : -1);
}, { passive: true });

/* ---- Navigation: jar <-> memories <-> night sky ---- */
function showGallery(from) {
  buildGallery();
  closeLightbox();
  if (from === 'night') {
    setNight(false);
    nextStage.classList.remove('show');
    nextStage.setAttribute('aria-hidden', 'true');
  } else {
    jarStage.classList.remove('show');
    jarStage.setAttribute('aria-hidden', 'true');
  }
  galleryStage.classList.add('show');
  galleryStage.setAttribute('aria-hidden', 'false');
  heartBurst();
}
memBack.addEventListener('click', () => {
  closeLightbox();
  galleryStage.classList.remove('show');
  galleryStage.setAttribute('aria-hidden', 'true');
  jarStage.classList.add('show');
  jarStage.setAttribute('aria-hidden', 'false');
});
memNextBtn.addEventListener('click', () => showBouquet('gallery'));


/* =====================================================
   MILESTONE 4.8: A Bouquet For You
   memories -> "One More Surprise" -> bouquet (tap to bloom) -> "One More Surprise" -> night sky
   Flowers are drawn as SVG by the functions below, so there are no image files to load.
   ===================================================== */
const bouquetStage = document.getElementById('bouquetStage');
const bqPlants = document.getElementById('bqPlants');
const bqWrap   = document.getElementById('bqWrap');
const bqTap    = document.getElementById('bqTap');
const bqHint   = document.getElementById('bqHint');
const bqMsg    = document.getElementById('bqMsg');
const bqFall   = document.getElementById('bqFall');
const bqSparks = document.getElementById('bqSparks');
const bqBack   = document.getElementById('bqBack');
const bqNextBtn = document.getElementById('bqNextBtn');
let bqBuilt = false, bqOpen = false, bqUid = 0;

const BQ_C = [150, 252];                                   // where every stem meets, hidden under the paper
const bqF = n => Math.round(n * 10) / 10;
const bqUp = deg => [Math.sin(deg * Math.PI / 180), -Math.cos(deg * Math.PI / 180)];
const bqBase = (cx, cy, deg, h) => { const [ux, uy] = bqUp(deg); return [cx - ux * h / 2, cy - uy * h / 2]; };
const bqStemPath = (b, cls) => {
  const [x, y] = b, [cx, cy] = BQ_C;
  return `<path class="bq-stem ${cls || ''}" stroke-width="${cls ? 1.4 : 3}" d="M${bqF(x)} ${bqF(y)} C${bqF(x)} ${bqF(y + (cy - y) * .5)} ${cx} ${bqF(cy - (cy - y) * .4)} ${cx} ${cy}"/>`;
};
const bqHead = (x, y, deg, s, d, b, inner) =>
  `<g transform="translate(${bqF(x)} ${bqF(y)}) rotate(${deg}) scale(${s})"><g class="bq-bloom" style="--d:${d}s;--b:${b}">${inner}</g></g>`;

/* lotus: three rows of pointed petals that fan open, with a golden centre */
function bqLotus() {
  const petal = 'M0 0 C-15 -8 -17 -46 0 -74 C17 -46 15 -8 0 0Z';
  const rows = [[[-66, -38, 0, 38, 66], 1, 'bqLotA', 0], [[-50, -22, 22, 50], .86, 'bqLotB', .15], [[-26, 0, 26], .68, 'bqLotC', .3]];
  let m = '';
  rows.forEach(([angles, s, g, pd], r) => {
    angles.forEach(a => { m += `<g class="bq-p" style="--a:${a}deg;--s:${s};--pd:${pd}s"><path d="${petal}" fill="url(#${g})" stroke="#e0467f" stroke-opacity=".28" stroke-width=".7"/><path d="M0 -6 Q-1 -38 0 -62" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.4" stroke-linecap="round"/></g>`; });
    if (r === 1) {                                           // golden centre sits between the middle and front rows
      m += '<g class="bq-st">';
      for (let i = -4; i <= 4; i++) { const a = i * 11; m += `<g transform="rotate(${a})"><path d="M0 -10 L0 -30" stroke="#f3c64f" stroke-width="1.2" stroke-linecap="round"/><circle cy="-31" r="2" fill="#ffd96a"/></g>`; }
      m += '<ellipse cy="-18" rx="9" ry="6" fill="#f7d36a"/><ellipse cy="-19" rx="5" ry="3" fill="#ffe9a0"/></g>';
    }
  });
  return m;
}

/* tulip: two side petals that part, one front petal, in its own colours */
function bqTulip(pal) {
  const id = 'bqT' + (++bqUid);
  return `<defs><linearGradient id="${id}" gradientUnits="userSpaceOnUse" x1="0" y1="0" x2="0" y2="-64"><stop offset="0" stop-color="${pal[2]}"/><stop offset=".55" stop-color="${pal[1]}"/><stop offset="1" stop-color="${pal[0]}"/></linearGradient></defs>
  <g class="bq-t" style="--a:-13deg"><path d="M0 0 C-23 -4 -26 -36 -14 -62 C-8 -50 -3 -36 0 -18Z" fill="url(#${id})" stroke="${pal[2]}" stroke-opacity=".5" stroke-width=".7"/></g>
  <g class="bq-t" style="--a:13deg"><path d="M0 0 C23 -4 26 -36 14 -62 C8 -50 3 -36 0 -18Z" fill="url(#${id})" stroke="${pal[2]}" stroke-opacity=".5" stroke-width=".7"/></g>
  <path d="M0 0 C-17 -6 -20 -40 0 -66 C20 -40 17 -6 0 0Z" fill="url(#${id})" stroke="${pal[2]}" stroke-opacity=".55" stroke-width=".8"/>
  <path d="M-5 -8 Q-9 -34 -1 -56" fill="none" stroke="#fff" stroke-opacity=".5" stroke-width="2" stroke-linecap="round"/>`;
}

/* rose: layered petals curling inward */
function bqRose(p) {
  let ring = '';
  for (let i = 0; i < 5; i++) { const a = i * 72; ring += `<circle cx="${bqF(15 * Math.sin(a * Math.PI / 180))}" cy="${bqF(-15 * Math.cos(a * Math.PI / 180))}" r="9" fill="${p[0]}"/>`; }
  return `${ring}<circle r="20" fill="url(#bqRoseBase)"/>
  <path d="M-17 2 C-19 -14 -2 -22 12 -17 C22 -13 22 4 14 13 C6 21 -10 20 -17 2Z" fill="${p[1]}"/>
  <path d="M-11 -2 C-12 -12 0 -16 8 -11 C15 -6 12 6 5 10 C-3 14 -11 8 -11 -2Z" fill="${p[2]}"/>
  <path d="M-6 -1 C-6 -8 2 -9 5 -5 C8 -1 4 6 -1 6 C-5 6 -7 2 -6 -1Z" fill="${p[3]}"/>
  <path d="M-2 0 C-1 -3 2 -3 2 0" fill="none" stroke="${p[0]}" stroke-width="1.2" stroke-linecap="round"/>
  <path d="M-15 -7 Q-8 -17 3 -17" fill="none" stroke="#fff" stroke-opacity=".4" stroke-width="1.6" stroke-linecap="round"/>`;
}

/* little five-petal blossom */
function bqBlossom() {
  let m = '';
  for (let i = 0; i < 5; i++) m += `<path transform="rotate(${i * 72})" d="M0 0 C-10 -5 -11 -17 -3 -17 L0 -14 L3 -17 C11 -17 10 -5 0 0Z" fill="url(#bqBl)" stroke="#f58cb4" stroke-opacity=".5" stroke-width=".6"/>`;
  return m + '<circle r="3" fill="#ffd96a"/><circle r="1.2" fill="#f3a83b"/>';
}

const bqLeaf = () => '<path d="M0 0 C11 -14 11 -42 0 -64 C-11 -42 -11 -14 0 0Z" fill="url(#bqLeaf)"/><path d="M0 -4 L0 -56" stroke="#2f7d52" stroke-opacity=".5" stroke-width="1"/>';

/* tiny white sprigs (baby's breath) */
function bqSprig(x, y) {
  const o = [[0, 0], [-6, 5], [6, 4], [-3, -6], [5, -5], [-9, -2], [9, 0], [0, 8]];
  return o.map(([dx, dy]) => `<circle cx="${dx}" cy="${dy}" r="${dx % 2 ? 2.4 : 2}" fill="#fff"/><circle cx="${dx}" cy="${dy}" r=".8" fill="#ffd0e0"/>`).join('');
}

function buildBouquet() {
  if (bqBuilt) return;
  bqBuilt = true;
  let leaves = '', stems = '', back = '', mid = '', front = '', top = '';

  /* leaves fanning out from the paper */
  [[118, 228, -68, 1.3, .0], [182, 228, 68, 1.3, .0], [128, 224, -42, 1.5, .1], [172, 224, 42, 1.5, .1], [138, 222, -16, 1.6, .15], [162, 222, 16, 1.6, .15]]
    .forEach(([x, y, a, s, d]) => { leaves += bqHead(x, y, a, s, d, .45, bqLeaf()); });

  /* baby's breath sprigs */
  [[40, 150], [262, 152], [66, 66], [236, 68], [150, 28], [104, 36], [198, 38], [24, 196], [278, 198]].forEach(([x, y], i) => {
    stems += bqStemPath([x, y], 'thin');
    top += bqHead(x, y, 0, 1, (1.9 + i * .08).toFixed(2), .3, bqSprig());
  });

  /* tulips (first priority): [centre x, y, tilt, scale, colours] */
  const T = {
    pink:  ['#ffd3e2', '#ff86ae', '#e34f85'], deep:  ['#ff93b3', '#e8457c', '#b82a5e'], peach: ['#fff2e8', '#ffcdbd', '#f59a8e'],
    white: ['#ffffff', '#ffe6ef', '#f4a9c4'], coral: ['#ffd6cb', '#ff9fa0', '#e8626f'], lilac: ['#f8e6f8', '#e3aee3', '#b872b8']
  };
  const tulips = [
    [108, 92, -18, .92, T.peach, .7], [194, 94, 18, .92, T.white, .8],
    [78, 136, -28, 1.05, T.pink, .9], [222, 138, 28, 1.05, T.deep, 1.0],
    [50, 182, -58, .95, T.coral, 1.1], [250, 184, 58, .95, T.lilac, 1.2]
  ];
  tulips.forEach(([x, y, a, s, pal, d], i) => {
    const b = bqBase(x, y, a, 66 * s);
    stems += bqStemPath(b);
    const h = bqHead(b[0], b[1], a, s, d, .62, bqTulip(pal));
    if (i < 2) back += h; else mid += h;
  });

  /* the lotus, centre stage */
  const lb = bqBase(150, 124, 0, 80);
  stems += bqStemPath(lb);
  back += bqHead(lb[0], lb[1], 0, 1.02, .25, .6, bqLotus());

  /* roses */
  const R = { deep: ['#a81c4b', '#e02f63', '#f2557f', '#ff8fae'], pink: ['#d9437b', '#f36b98', '#ff93b4', '#ffc0d3'], blush: ['#e8789f', '#ffa6c2', '#ffc7d8', '#ffe2eb'] };
  [[116, 182, R.deep, 1, 1.5], [184, 184, R.pink, 1.05, 1.65], [150, 196, R.blush, .9, 1.8]].forEach(([x, y, p, s, d]) => {
    stems += bqStemPath([x, y + 14], '');
    front += bqHead(x, y, 0, s, d, .5, bqRose(p));
  });

  /* blossoms */
  [[56, 126, .8, 2.0], [246, 128, .8, 2.1], [150, 56, .9, 2.2], [92, 56, .7, 2.3], [208, 58, .7, 2.4], [72, 196, .75, 2.5], [228, 198, .75, 2.6]].forEach(([x, y, s, d]) => {
    stems += bqStemPath([x, y + 6], 'thin');
    front += bqHead(x, y, (x * 7) % 60 - 30, s, d, .4, bqBlossom());
  });

  bqPlants.innerHTML = stems + leaves + back + mid + front + top;

  /* sparkles around the bouquet area */
  for (let i = 0; i < 12; i++) {
    const s = document.createElement('span');
    s.className = 'spark';
    s.style.left = rand(4, 96) + '%'; s.style.top = rand(6, 92) + '%';
    s.style.setProperty('--sz', rand(8, 15) + 'px'); s.style.setProperty('--t', rand(2, 3.8) + 's');
    s.style.animationDelay = rand(0, 4) + 's';
    bqSparks.appendChild(s);
  }
}

/* petals fall softly once the bouquet has bloomed */
function bqPetalRain() {
  for (let i = 0; i < (LITE ? 9 : 14); i++) {
    const p = document.createElement('span');
    p.className = 'bq-fall';
    p.style.setProperty('--x', rand(2, 96) + '%');
    p.style.setProperty('--s', rand(10, 20) + 'px');
    p.style.setProperty('--dur', rand(9, 15) + 's');
    p.style.setProperty('--delay', rand(0, 6) + 's');
    p.style.setProperty('--sway', rand(-70, 70) + 'px');
    p.style.setProperty('--spin', rand(-360, 360) + 'deg');
    bqFall.appendChild(p);
  }
}

function bqSparkBurst() {
  const r = bqWrap.getBoundingClientRect();
  for (let i = 0; i < 16; i++) {
    const s = document.createElement('span');
    s.className = 'rise-spark';
    s.style.left = (r.left + r.width * rand(.2, .8)) + 'px';
    s.style.top = (r.top + r.height * rand(.1, .5)) + 'px';
    s.style.setProperty('--dx', rand(-60, 60) + 'px');
    s.style.setProperty('--dy', rand(-130, -50) + 'px');
    s.style.animationDelay = rand(0, 1.6) + 's';
    document.body.appendChild(s);
    setTimeout(() => s.remove(), 4200);
  }
}

/* tap the bouquet: it blooms, petals fall, the message and button appear */
function openBouquet() {
  if (bqOpen) return;
  bqOpen = true;
  bqWrap.classList.add('open');
  bqHint.classList.add('off');
  bqPetalRain();
  setTimeout(bqSparkBurst, 900);
  setTimeout(heartBurst, 1200);
  setTimeout(() => {
    bqMsg.classList.add('on');
    setTimeout(() => bqMsg.scrollIntoView({ behavior: 'smooth', block: 'center' }), 500);
  }, 4300);
}
bqTap.addEventListener('click', openBouquet);

/* ---- Navigation: memories <-> bouquet <-> night sky ---- */
function showBouquet(from) {
  buildBouquet();
  if (from === 'night') {
    setNight(false);
    nextStage.classList.remove('show');
    nextStage.setAttribute('aria-hidden', 'true');
  } else {
    galleryStage.classList.remove('show');
    galleryStage.setAttribute('aria-hidden', 'true');
  }
  bouquetStage.classList.add('show');
  bouquetStage.setAttribute('aria-hidden', 'false');
  heartBurst();
}
bqBack.addEventListener('click', () => {
  bouquetStage.classList.remove('show');
  bouquetStage.setAttribute('aria-hidden', 'true');
  galleryStage.classList.add('show');
  galleryStage.setAttribute('aria-hidden', 'false');
});
bqNextBtn.addEventListener('click', () => {
  bouquetStage.classList.remove('show');
  bouquetStage.setAttribute('aria-hidden', 'true');
  buildNight();
  setNight(true);
  nextStage.classList.add('show');
  nextStage.setAttribute('aria-hidden', 'false');
  heartBurst();
});
