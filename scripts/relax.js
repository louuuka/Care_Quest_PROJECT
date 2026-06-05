(function () {
  const breatheBtn = document.getElementById('btn-breathe');
  const affirmBtn = document.getElementById('btn-affirm');
  const stretchBtn = document.getElementById('btn-stretch');
  const gratitudeBtn = document.getElementById('btn-gratitude');
  const resultBox = document.getElementById('result-box');

  const overlay = document.getElementById('breathe-overlay');
  const circle = document.getElementById('breathe-circle');
  const label = document.getElementById('breathe-label');
  const subtext = document.getElementById('breathe-subtext');
  const startBtn = document.getElementById('breathe-start');
  const closeBtn = document.getElementById('breathe-close');
  const modesContainer = document.getElementById('breathe-modes');

  if (!breatheBtn || !affirmBtn || !stretchBtn || !gratitudeBtn || !resultBox || !overlay || !circle || !label || !subtext || !startBtn || !closeBtn || !modesContainer) {
    return;
  }

  const breathingModes = [
    { id: 'box', name: 'Box 4-4-4-4', inhale: 4, holdIn: 4, exhale: 4, holdOut: 4 },
    { id: 'calm', name: 'Calm 4-7-8', inhale: 4, holdIn: 7, exhale: 8, holdOut: 0 },
    { id: 'focus', name: 'Focus 5-5', inhale: 5, holdIn: 0, exhale: 5, holdOut: 0 },
    { id: 'winddown', name: 'Wind Down 3-6', inhale: 3, holdIn: 0, exhale: 6, holdOut: 2 },
  ];

  const affirmations = [
    'I am allowed to grow at my own pace.',
    'I can do hard things one calm step at a time.',
    'My effort today matters, even if it is small.',
    'I choose progress over perfection.',
    'I deserve rest without guilt.',
    'I trust myself to handle what comes next.',
    'I am becoming the person I am proud of.',
    'My mind and body are on the same team.',
  ];

  const gratitudePhrases = [
    'I am grateful for one quiet moment of peace today.',
    'I am grateful for my body carrying me through this day.',
    'I am grateful for the people who show up for me.',
    'I am grateful for lessons hidden inside challenges.',
    'I am grateful for the chance to begin again right now.',
    'I am grateful for my breath anchoring me in the present.',
    'I am grateful for every tiny step I took today.',
    'I am grateful for something beautiful I noticed today.',
  ];

  const stretchLibrary = {
    Neck: [
      'Neck Side Stretch: sit tall, drop right ear to right shoulder, hold 20-30 seconds per side.',
      'Chin Tucks: keep spine long, gently draw chin back, hold 3 seconds, repeat 8 times.',
      'Upper Trap Release: place one hand behind back and gently tilt head away, hold 20 seconds.',
    ],
    Shoulders: [
      'Shoulder Rolls: roll up, back, and down for 10 reps, then reverse.',
      'Cross-Body Shoulder Stretch: pull one arm across chest, hold 20-30 seconds each side.',
      'Doorway Chest Opener: forearm on frame, step forward gently, hold 20 seconds.',
    ],
    Back: [
      'Cat-Cow: on hands and knees, alternate arch/round for 8-10 slow breaths.',
      'Child\'s Pose: knees wide, hips back, arms forward, hold 30-45 seconds.',
      'Seated Twist: sit tall, twist gently each side, hold 20 seconds.',
    ],
    Legs: [
      'Standing Quad Stretch: hold ankle behind you, knees close, 20-30 seconds per side.',
      'Hamstring Fold: hinge at hips with soft knees, hold 20-30 seconds.',
      'Calf Wall Stretch: one foot back, heel down, hold 20-30 seconds each side.',
    ],
    FullBody: [
      'Forward Fold + Reach: fold gently then roll up and reach overhead 5 times.',
      'Lunge with Side Reach: low lunge, same-side arm overhead, hold 20 seconds each side.',
      'Standing Body Scan Stretch: interlace fingers, reach up, side bend left/right slowly.',
    ],
  };

  function randomFrom(list) {
    return list[Math.floor(Math.random() * list.length)];
  }

  function setResult(html) {
    resultBox.innerHTML = html;
    resultBox.classList.add('show');
  }

  let selectedMode = breathingModes[0];
  let loopId = null;
  let isBreathing = false;

  function resetBreathingSession() {
    isBreathing = false;
    if (loopId) {
      window.clearTimeout(loopId);
      loopId = null;
    }
    circle.classList.remove('inhale', 'exhale');
    label.textContent = 'Ready';
    subtext.textContent = 'Press Start when you are ready';
    startBtn.textContent = 'Start';
    showStartCircle();
  }

  function showStartCircle() {
    startBtn.classList.remove('hidden');
    circle.classList.add('hidden');
  }

  function showBreathingCircle() {
    startBtn.classList.add('hidden');
    circle.classList.remove('hidden');
  }

  function renderBreathingModes() {
    modesContainer.innerHTML = breathingModes
      .map((mode) => `<button class="breathe-mode-btn ${mode.id === selectedMode.id ? 'active' : ''}" data-mode="${mode.id}">${mode.name}</button>`)
      .join('');
  }

  async function runPhase(text, seconds, className, preserveSize = false) {
    if (!seconds) {
      return;
    }
    label.textContent = text;
    subtext.textContent = `${seconds} sec`;
    if (!preserveSize) {
      circle.classList.remove('inhale', 'exhale');
    }
    if (className && !preserveSize) {
      circle.classList.add(className);
    }

    for (let remaining = seconds; remaining >= 1; remaining -= 1) {
      subtext.textContent = `${remaining} sec`;
      await new Promise((resolve) => {
        loopId = window.setTimeout(resolve, 1000);
      });
      if (!overlay.classList.contains('show')) {
        return;
      }
    }
  }

  async function breathingLoop() {
    while (overlay.classList.contains('show') && isBreathing) {
      await runPhase('Inhale...', selectedMode.inhale, 'inhale');
      await runPhase('Hold...', selectedMode.holdIn, '', true);
      await runPhase('Exhale...', selectedMode.exhale, 'exhale');
      await runPhase('Hold...', selectedMode.holdOut, '', true);
    }
    isBreathing = false;
    startBtn.textContent = 'Start Again';
    showStartCircle();
    circle.classList.remove('inhale', 'exhale');
    label.textContent = 'Ready';
    subtext.textContent = 'Press Start when you are ready';
  }

  function openBreathing() {
    overlay.classList.add('show');
    renderBreathingModes();
    resetBreathingSession();
  }

  function closeBreathing() {
    overlay.classList.remove('show');
    resetBreathingSession();
  }

  breatheBtn.addEventListener('click', openBreathing);
  startBtn.addEventListener('click', () => {
    if (isBreathing) {
      return;
    }
    isBreathing = true;
    showBreathingCircle();
    startBtn.textContent = 'Running...';
    breathingLoop();
  });
  closeBtn.addEventListener('click', closeBreathing);

  modesContainer.addEventListener('click', (event) => {
    const btn = event.target.closest('.breathe-mode-btn');
    if (!btn) {
      return;
    }
    const mode = breathingModes.find((item) => item.id === btn.dataset.mode);
    if (!mode) {
      return;
    }
    selectedMode = mode;
    renderBreathingModes();
    resetBreathingSession();
  });

  affirmBtn.addEventListener('click', () => {
    const phrase = randomFrom(affirmations);
    setResult(`
      <div class="result-title">Daily Affirmation</div>
      <div class="result-line">"${phrase}"</div>
      <div class="result-tip">Repeat this 3 times slowly and keep one hand on your chest while breathing naturally.</div>
    `);
  });

  function renderStretch(category) {
    const items = stretchLibrary[category] || [];
    const tags = Object.keys(stretchLibrary)
      .map((key) => `<button class="stretch-tag ${key === category ? 'active' : ''}" data-cat="${key}">${key}</button>`)
      .join('');
    const list = items.map((step) => `<div class="result-line">• ${step}</div>`).join('');
    setResult(`
      <div class="result-title">Stretch Routine: ${category}</div>
      <div class="stretch-tags">${tags}</div>
      ${list}
      <div class="result-tip">Move gently and stop if you feel pain. Keep breathing throughout each stretch.</div>
    `);
  }

  stretchBtn.addEventListener('click', () => {
    const categories = Object.keys(stretchLibrary);
    renderStretch(randomFrom(categories));
  });

  resultBox.addEventListener('click', (event) => {
    const tag = event.target.closest('.stretch-tag');
    if (!tag) {
      return;
    }
    renderStretch(tag.dataset.cat);
  });

  gratitudeBtn.addEventListener('click', () => {
    const phrase = randomFrom(gratitudePhrases);
    setResult(`
      <div class="result-title">Gratitude Prompt</div>
      <div class="result-line">${phrase}</div>
      <div class="result-tip">Write one sentence that starts with: "Today I appreciate..."</div>
    `);
  });
})();
