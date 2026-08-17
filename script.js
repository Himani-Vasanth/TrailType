// ============ Global State ============
let timerInterval;
let secondTickInterval;
let currentTestDuration = 60;
let timeLeft = 60;
let elapsedSeconds = 0;
let testInProgress = false;
let testStarted = false;
let testPaused = false;

let wordsCorrect = 0;
let wordsIncorrect = 0;
let wordsSubmitted = 0;
let currentWordIndex = 0;
let testWords = [];
let typedWords = [];

let combo = 0;
let bestCombo = 0;
let distance = 0; // meters "hopped"

const SOUND_KEY = 'trailType.soundOn';
let soundOn = localStorage.getItem(SOUND_KEY) !== 'off';

// ============ Text Data ============
const textData = {
    random: [
        "apple", "zebra", "tiger", "banana", "mango", "piano", "guitar", "ocean", "mountain",
        "river", "forest", "desert", "computer", "keyboard", "monitor", "mouse", "speaker",
        "camera", "phone", "tablet", "watch", "coffee", "pizza", "pasta", "salad", "burger",
        "fries", "soda", "water", "juice", "moon", "star", "sun", "planet", "galaxy",
        "universe", "earth", "mars", "venus", "jupiter", "saturn", "uranus", "neptune",
        "pluto", "book", "page", "chapter", "story", "novel", "poem", "author", "writer",
        "reader", "library", "school", "teacher", "student", "class", "lesson", "homework",
        "test", "exam", "grade", "paper", "pen", "pencil", "marker", "crayon", "paint",
        "canvas", "brush", "art", "music", "song", "dance", "movie", "film", "actor",
        "director", "scene", "stage", "theater", "audience", "applause", "game", "play",
        "win", "lose", "team", "player", "score", "goal", "field", "court", "ball", "bat",
        "racket", "glove", "helmet", "uniform", "coach", "train", "exercise", "fitness",
        "health", "doctor", "nurse", "patient", "hospital", "clinic", "medicine", "disease"
    ],
    custom: []
};

const punctuations = [".", ",", "!", "?", ";", ":"];
const wraps = [['"', '"'], ["'", "'"], ["(", ")"]];

const difficultyConfig = {
    easy:   { symbolChance: 0.15, trailClass: 'trail-meadow' },
    normal: { symbolChance: 0.3,  trailClass: 'trail-hills' },
    hard:   { symbolChance: 0.45, trailClass: 'trail-cliff' }
};

// ============ Sound (Web Audio API, no external files) ============
let audioCtx = null;
function getAudioCtx() {
    if (!audioCtx) {
        const AC = window.AudioContext || window.webkitAudioContext;
        audioCtx = new AC();
    }
    return audioCtx;
}

function playTone(type) {
    if (!soundOn) return;
    try {
        const ctx = getAudioCtx();
        const osc = ctx.createOscillator();
        const gain = ctx.createGain();
        osc.connect(gain);
        gain.connect(ctx.destination);

        const now = ctx.currentTime;
        let freq = 440, dur = 0.08, type_ = 'sine', peak = 0.12;

        switch (type) {
            case 'correct':   freq = 820; dur = 0.06; type_ = 'triangle'; peak = 0.11; break;
            case 'incorrect': freq = 200; dur = 0.18; type_ = 'sawtooth'; peak = 0.10; break;
            case 'combo':     freq = 1046; dur = 0.09; type_ = 'square'; peak = 0.08; break;
            case 'tick':      freq = 320; dur = 0.02; type_ = 'square'; peak = 0.02; break;
            case 'end':       freq = 392; dur = 0.5;  type_ = 'sine'; peak = 0.15; break;
        }

        osc.type = type_;
        osc.frequency.setValueAtTime(freq, now);
        if (type === 'combo') osc.frequency.exponentialRampToValueAtTime(freq * 1.5, now + dur);
        if (type === 'incorrect') osc.frequency.exponentialRampToValueAtTime(freq * 0.6, now + dur);

        gain.gain.setValueAtTime(peak, now);
        gain.gain.exponentialRampToValueAtTime(0.0001, now + dur);
        osc.start(now);
        osc.stop(now + dur);
    } catch (e) { /* audio unavailable, fail silently */ }
}

// ============ Particle FX ============
const fxCanvas = document.getElementById('fxCanvas');
const fxCtx = fxCanvas.getContext('2d');
let particles = [];

function resizeCanvas() {
    fxCanvas.width = window.innerWidth;
    fxCanvas.height = window.innerHeight;
}
window.addEventListener('resize', resizeCanvas);
resizeCanvas();

function burstParticles(x, y, color, count = 16) {
    for (let i = 0; i < count; i++) {
        const angle = Math.random() * Math.PI * 2;
        const speed = 1 + Math.random() * 4;
        particles.push({
            x, y,
            vx: Math.cos(angle) * speed,
            vy: Math.sin(angle) * speed - 1,
            life: 1,
            size: 2 + Math.random() * 3,
            color
        });
    }
}

function animateParticles() {
    fxCtx.clearRect(0, 0, fxCanvas.width, fxCanvas.height);
    particles.forEach(p => {
        p.x += p.vx;
        p.y += p.vy;
        p.vy += 0.05;
        p.life -= 0.02;
        if (p.life > 0) {
            fxCtx.globalAlpha = Math.max(p.life, 0);
            fxCtx.fillStyle = p.color;
            fxCtx.beginPath();
            fxCtx.arc(p.x, p.y, p.size, 0, Math.PI * 2);
            fxCtx.fill();
        }
    });
    fxCtx.globalAlpha = 1;
    particles = particles.filter(p => p.life > 0);
    requestAnimationFrame(animateParticles);
}
requestAnimationFrame(animateParticles);

function burstAtBunny(color, count) {
    const rect = document.getElementById('bunnyRunner').getBoundingClientRect();
    burstParticles(rect.left + rect.width / 2, rect.top + rect.height / 2, color, count);
}

function confettiCelebration() {
    const colors = ['#ffb703', '#ff7b54', '#06d6a0', '#7b5cff', '#ef476f'];
    let bursts = 0;
    const rect = document.getElementById('bunnyCelebrate').getBoundingClientRect();
    const cx = rect.left + rect.width / 2;
    const cy = rect.top + rect.height / 2;
    const interval = setInterval(() => {
        const color = colors[Math.floor(Math.random() * colors.length)];
        burstParticles(cx + (Math.random() - 0.5) * 120, cy - 20, color, 18);
        bursts++;
        if (bursts >= 4) clearInterval(interval);
    }, 350);
}

// ============ Toast ============
let toastTimeout;
function showToast(html) {
    const toast = document.getElementById('toast');
    toast.innerHTML = html;
    toast.classList.remove('hidden');
    requestAnimationFrame(() => toast.classList.add('show'));
    clearTimeout(toastTimeout);
    toastTimeout = setTimeout(() => {
        toast.classList.remove('show');
        setTimeout(() => toast.classList.add('hidden'), 350);
    }, 1800);
}

// ============ Bunny Animation ============
const bunny = document.getElementById('bunnyRunner');
const trailGround = document.getElementById('trailGround');

function speedToDuration(wpm) {
    const clamped = Math.max(0, Math.min(120, wpm));
    return 0.62 - (clamped / 120) * 0.42; // ~0.62s idle-ish down to ~0.2s at high wpm
}

function setRunSpeed(wpm) {
    const dur = speedToDuration(wpm) + 's';
    document.getElementById('bunnyBody').style.animationDuration = dur;
    document.getElementById('bunnyShadow').style.animationDuration = dur;
    document.getElementById('earLeft').style.animationDuration = dur;
    document.getElementById('earRight').style.animationDuration = dur;
    trailGround.style.animationDuration = dur;
}

function startRunning() {
    bunny.classList.add('running');
    trailGround.style.animationPlayState = 'running';
}

function stopRunning() {
    bunny.classList.remove('running');
    trailGround.style.animationPlayState = 'paused';
}

function triggerBoost() {
    bunny.classList.remove('boost');
    void bunny.offsetWidth;
    bunny.classList.add('boost');
    burstAtBunny('#ffd166', 12);
    setTimeout(() => bunny.classList.remove('boost'), 550);
}

function triggerStumble() {
    bunny.classList.remove('stumble');
    void bunny.offsetWidth;
    bunny.classList.add('stumble');
    burstAtBunny('#c7bcb2', 10);
    setTimeout(() => bunny.classList.remove('stumble'), 620);
}

function applyTrailTheme(difficulty) {
    const card = document.getElementById('trailCard');
    card.classList.remove('trail-meadow', 'trail-hills', 'trail-cliff');
    card.classList.add(difficultyConfig[difficulty].trailClass);
}

// ============ Settings modal (customize before you hop in) ============
function openSettingsModal() {
    if (testInProgress) pauseTest();
    document.getElementById('settingsModalBackdrop').classList.add('show');
}

function closeSettingsModal() {
    document.getElementById('settingsModalBackdrop').classList.remove('show');
    if (testPaused) {
        resumeTest();
    } else if (!testStarted) {
        showStartHint();
        document.getElementById('userInput').focus();
    }
}

// ============ Start hint (guide bunny pointing at the input) ============
function showStartHint() {
    document.getElementById('startHint').classList.remove('hidden');
    document.getElementById('userInput').classList.add('needs-attention');
}

function hideStartHint() {
    document.getElementById('startHint').classList.add('hidden');
    document.getElementById('userInput').classList.remove('needs-attention');
}

// ============ DOM Ready ============
document.addEventListener('DOMContentLoaded', function () {
    setupEventListeners();
    updateSoundIcon();
    applyTrailTheme(document.getElementById('difficulty').value);
    setRunSpeed(0);
    generateTest();
    openSettingsModal();
});

function setupEventListeners() {
    // Prevent native form submission (fixes abrupt page reload on Enter)
    document.getElementById('inputForm').addEventListener('submit', function (e) {
        e.preventDefault();
    });

    document.getElementById('testDuration').addEventListener('change', function () {
        currentTestDuration = parseInt(this.value);
        document.getElementById('time').textContent = currentTestDuration;
    });

    document.getElementById('textOption').addEventListener('change', function () {
        const selectedOption = this.value;
        const customTextContainer = document.getElementById('customTextContainer');
        if (selectedOption === 'custom') {
            customTextContainer.classList.remove('hidden');
        } else {
            customTextContainer.classList.add('hidden');
            generateTest();
        }
    });

    document.getElementById('difficulty').addEventListener('change', function () {
        applyTrailTheme(this.value);
        generateTest();
    });

    document.getElementById('caseSensitive').addEventListener('change', generateTest);
    document.getElementById('includePunctuation').addEventListener('change', generateTest);

    document.getElementById('customText').addEventListener('input', function () {
        textData.custom = this.value.split(/\s+/).filter(word => word.length > 0);
    });

    document.getElementById('applyCustomTextBtn').addEventListener('click', function () {
        if (textData.custom.length > 0) generateTest();
    });

    const userInput = document.getElementById('userInput');
    userInput.addEventListener('input', onInputChange);
    userInput.addEventListener('keydown', function (e) {
        if (e.key === ' ' || e.key === 'Enter') {
            e.preventDefault();
            if (this.value.trim() !== '') submitWord();
        }
    });

    document.getElementById('resetBtn').addEventListener('click', resetTest);
    document.getElementById('tryAgainBtn').addEventListener('click', function () {
        document.getElementById('resultsContainer').classList.add('hidden');
        document.querySelector('.container').classList.remove('hidden');
        resetTest();
    });

    document.getElementById('soundToggle').addEventListener('click', function () {
        soundOn = !soundOn;
        localStorage.setItem(SOUND_KEY, soundOn ? 'on' : 'off');
        updateSoundIcon();
        if (soundOn) playTone('tick');
    });

    document.getElementById('settingsToggleBtn').addEventListener('click', openSettingsModal);
    document.getElementById('settingsCloseBtn').addEventListener('click', closeSettingsModal);
    document.getElementById('startRunBtn').addEventListener('click', closeSettingsModal);

    document.getElementById('settingsModalBackdrop').addEventListener('click', function (e) {
        if (e.target === this) closeSettingsModal();
    });
}

function updateSoundIcon() {
    const btn = document.getElementById('soundToggle');
    btn.innerHTML = soundOn
        ? '<i class="fas fa-volume-up"></i>'
        : '<i class="fas fa-volume-mute"></i>';
}

// ============ Word decoration helpers ============
function applyCasing(word, caseSensitive) {
    if (!caseSensitive) return word.toLowerCase();
    const r = Math.random();
    if (r < 0.15) return word.toUpperCase();
    if (r < 0.55) return word.charAt(0).toUpperCase() + word.slice(1);
    return word;
}

function decorateWord(word, symbolChance) {
    if (Math.random() >= symbolChance) return word;
    const r = Math.random();
    if (r < 0.45) {
        return word + punctuations[Math.floor(Math.random() * punctuations.length)];
    } else if (r < 0.7) {
        const w = wraps[Math.floor(Math.random() * wraps.length)];
        return w[0] + word + w[1];
    } else if (r < 0.85) {
        return word + String(Math.floor(Math.random() * 10));
    } else {
        return String(Math.floor(Math.random() * 1000));
    }
}

// ============ Test Generation ============
function generateTest() {
    const textOption = document.getElementById('textOption').value;
    let wordList = textData[textOption];

    if (textOption === 'custom' && (!wordList || wordList.length === 0)) {
        wordList = textData.random;
    }

    const difficulty = document.getElementById('difficulty').value;
    const includePunctuation = document.getElementById('includePunctuation').checked;
    const caseSensitive = document.getElementById('caseSensitive').checked;
    const symbolChance = difficultyConfig[difficulty].symbolChance;
    const isCustom = textOption === 'custom' && textData.custom.length > 0;

    testWords = [];
    typedWords = [];

    for (let i = 0; i < 250; i++) {
        let word = wordList[Math.floor(Math.random() * wordList.length)];
        if (!isCustom) {
            word = applyCasing(word, caseSensitive);
            if (includePunctuation) word = decorateWord(word, symbolChance);
        }
        testWords.push(word);
    }

    currentWordIndex = 0;
    wordsCorrect = 0;
    wordsIncorrect = 0;
    wordsSubmitted = 0;
    combo = 0;
    bestCombo = 0;
    distance = 0;
    elapsedSeconds = 0;
    testStarted = false;

    stopRunning();
    setRunSpeed(0);
    showStartHint();

    updateStats();
    updateHud();
    renderTestPreview();
}

// ============ Rendering ============
function renderTestPreview() {
    const previewElement = document.getElementById('testPreview');
    const displayWords = testWords.slice(currentWordIndex, currentWordIndex + 30);
    const typedSoFar = document.getElementById('userInput').value;
    const caseSensitiveCheck = document.getElementById('caseSensitive').checked;

    let html = '';

    for (let i = 0; i < typedWords.length; i++) {
        html += `<span class="${typedWords[i].isCorrect ? 'correct-word' : 'incorrect-word'}">${escapeHtml(typedWords[i].word)}</span> `;
    }

    displayWords.forEach((word, index) => {
        if (index === 0) {
            html += `<span class="current-word">${renderCurrentWordChars(word, typedSoFar, caseSensitiveCheck)}</span> `;
        } else {
            html += `<span>${escapeHtml(word)}</span> `;
        }
    });

    previewElement.innerHTML = html;
}

function renderCurrentWordChars(word, typed, caseSensitiveCheck) {
    const compareWord = caseSensitiveCheck ? word : word.toLowerCase();
    const compareTyped = caseSensitiveCheck ? typed : typed.toLowerCase();
    let out = '';
    for (let i = 0; i < word.length; i++) {
        const ch = escapeHtml(word[i]);
        if (i < compareTyped.length) {
            out += compareTyped[i] === compareWord[i]
                ? `<span class="char-correct">${ch}</span>`
                : `<span class="char-incorrect">${ch}</span>`;
        } else {
            out += `<span class="char-pending">${ch}</span>`;
        }
    }
    return out;
}

function escapeHtml(str) {
    return str.replace(/[&<>"']/g, c => ({
        '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;'
    }[c]));
}

// ============ Input handling ============
function onInputChange() {
    if (!testInProgress && !testStarted) {
        startTest();
    }
    renderTestPreview();
    playTone('tick');
}

function submitWord() {
    const inputElement = document.getElementById('userInput');
    const currentTypedWord = inputElement.value.trim();
    const currentWord = testWords[currentWordIndex];
    const caseSensitiveCheck = document.getElementById('caseSensitive').checked;

    let isCorrect;
    if (caseSensitiveCheck) {
        isCorrect = currentTypedWord === currentWord;
    } else {
        isCorrect = currentTypedWord.toLowerCase() === currentWord.toLowerCase();
    }

    wordsSubmitted++;

    if (isCorrect) {
        wordsCorrect++;
        combo++;
        bestCombo = Math.max(bestCombo, combo);
        const strideBoost = 6 + Math.min(combo, 10) * 0.6;
        distance += Math.round(strideBoost);

        playTone(combo > 0 && combo % 5 === 0 ? 'combo' : 'correct');
        if (combo > 0 && combo % 5 === 0) {
            showToast(`<i class="fas fa-bolt"></i> Streak x${combo}!`);
            triggerBoost();
        } else {
            burstAtBunny('#06d6a0', 6);
        }
    } else {
        wordsIncorrect++;
        combo = 0;
        playTone('incorrect');
        triggerStumble();
    }

    typedWords.push({
        word: currentWord,
        typedWord: currentTypedWord,
        isCorrect: isCorrect
    });

    currentWordIndex++;

    if (currentWordIndex >= testWords.length - 10) {
        extendTestWords();
    }

    inputElement.value = '';
    updateStats();
    updateHud();
    renderTestPreview();
}

function extendTestWords() {
    const textOption = document.getElementById('textOption').value;
    let wordList = textData[textOption];
    if (textOption === 'custom' && (!wordList || wordList.length === 0)) {
        wordList = textData.random;
    }
    const difficulty = document.getElementById('difficulty').value;
    const includePunctuation = document.getElementById('includePunctuation').checked;
    const caseSensitive = document.getElementById('caseSensitive').checked;
    const symbolChance = difficultyConfig[difficulty].symbolChance;
    const isCustom = textOption === 'custom' && textData.custom.length > 0;

    for (let i = 0; i < 100; i++) {
        let word = wordList[Math.floor(Math.random() * wordList.length)];
        if (!isCustom) {
            word = applyCasing(word, caseSensitive);
            if (includePunctuation) word = decorateWord(word, symbolChance);
        }
        testWords.push(word);
    }
}

// Merged stats bar only shows accuracy (correct/incorrect/submitted stay internal)
function updateStats() {
    document.getElementById('accuracyPercent').textContent = wordsSubmitted > 0
        ? Math.round((wordsCorrect / wordsSubmitted) * 100)
        : 0;
}

function updateHud() {
    document.getElementById('comboValue').textContent = combo;
    document.getElementById('distanceValue').innerHTML = distance + '<span class="unit">m</span>';

    const comboTile = document.getElementById('comboTile');
    comboTile.classList.toggle('combo-hot', combo >= 5);

    const liveWpm = elapsedSeconds > 0
        ? Math.round((wordsCorrect / elapsedSeconds) * 60)
        : 0;
    document.getElementById('liveWpm').textContent = liveWpm;
    setRunSpeed(liveWpm);
}

// ============ Timer / Test lifecycle ============
function startTest() {
    if (testInProgress) return;
    testInProgress = true;
    testStarted = true;
    testPaused = false;

    hideStartHint();
    timeLeft = currentTestDuration;
    document.getElementById('time').textContent = currentTestDuration;
    startRunning();
    setRunSpeed(10);
    runTimers();
}

function runTimers() {
    timerInterval = setInterval(() => {
        timeLeft -= 1;
        if (timeLeft <= 0) {
            clearInterval(timerInterval);
            clearInterval(secondTickInterval);
            document.getElementById('time').textContent = '0';
            endTest();
        } else {
            document.getElementById('time').textContent = timeLeft;
        }
    }, 1000);

    secondTickInterval = setInterval(() => {
        elapsedSeconds++;
        updateHud();
    }, 1000);
}

function pauseTest() {
    if (!testInProgress || testPaused) return;
    testPaused = true;
    clearInterval(timerInterval);
    clearInterval(secondTickInterval);
    stopRunning();
}

function resumeTest() {
    if (!testInProgress || !testPaused) return;
    testPaused = false;
    startRunning();
    runTimers();
}

function getRank(wpm, accuracy) {
    if (wpm >= 90 && accuracy >= 95) return { medal: '🏆', title: 'Legendary Sprinter' };
    if (wpm >= 70 && accuracy >= 90) return { medal: '🥇', title: 'Gold Trailblazer' };
    if (wpm >= 50 && accuracy >= 80) return { medal: '🥈', title: 'Silver Runner' };
    if (wpm >= 30) return { medal: '🥉', title: 'Bronze Jogger' };
    return { medal: '🐾', title: 'Warming Up' };
}

function endTest() {
    testInProgress = false;
    document.getElementById('userInput').disabled = true;
    stopRunning();
    setRunSpeed(0);
    playTone('end');

    const wpm = Math.round((wordsCorrect / currentTestDuration) * 60);
    const accuracy = wordsSubmitted > 0 ? Math.round((wordsCorrect / wordsSubmitted) * 100) : 0;

    document.getElementById('resultWPM').textContent = wpm;
    document.getElementById('resultAccuracy').textContent = accuracy + '%';
    document.getElementById('resultCombo').textContent = bestCombo;
    document.getElementById('resultScore').textContent = distance + 'm';

    const rank = getRank(wpm, accuracy);
    document.getElementById('rankLetter').textContent = rank.medal;
    document.getElementById('rankTitle').textContent = rank.title;

    displayWordResults();

    document.querySelector('.container').classList.add('hidden');
    document.getElementById('resultsContainer').classList.remove('hidden');

    setTimeout(confettiCelebration, 150);
}

function displayWordResults() {
    const correctWordsList = document.getElementById('correctWordsList');
    const incorrectWordsList = document.getElementById('incorrectWordsList');

    correctWordsList.innerHTML = '';
    incorrectWordsList.innerHTML = '';

    const correctWords = [];
    const incorrectWords = [];

    typedWords.forEach(item => {
        if (item.isCorrect) correctWords.push(item.word);
        else incorrectWords.push(item);
    });

    if (correctWords.length > 0) {
        correctWords.forEach(word => {
            const wordElement = document.createElement('span');
            wordElement.className = 'correct-word-badge';
            wordElement.textContent = word;
            correctWordsList.appendChild(wordElement);
        });
    } else {
        correctWordsList.innerHTML = '<p>No words typed correctly</p>';
    }

    if (incorrectWords.length > 0) {
        incorrectWords.forEach(item => {
            const wordContainer = document.createElement('div');
            wordContainer.style.marginBottom = '8px';

            const wordElement = document.createElement('span');
            wordElement.className = 'incorrect-word-badge';
            wordElement.textContent = item.word;

            const typedElement = document.createElement('span');
            typedElement.className = 'typed-word';
            typedElement.textContent = `(you typed: ${item.typedWord || '—'})`;

            wordContainer.appendChild(wordElement);
            wordContainer.appendChild(typedElement);
            incorrectWordsList.appendChild(wordContainer);
        });
    } else {
        incorrectWordsList.innerHTML = '<p>No words typed incorrectly</p>';
    }
}

function resetTest() {
    clearInterval(timerInterval);
    clearInterval(secondTickInterval);
    testInProgress = false;
    testStarted = false;

    wordsCorrect = 0;
    wordsIncorrect = 0;
    wordsSubmitted = 0;
    currentWordIndex = 0;
    typedWords = [];
    combo = 0;
    bestCombo = 0;
    distance = 0;
    elapsedSeconds = 0;

    stopRunning();
    setRunSpeed(0);

    document.getElementById('time').textContent = currentTestDuration;
    document.getElementById('userInput').value = '';
    document.getElementById('userInput').disabled = false;
    document.getElementById('userInput').focus();

    updateStats();
    updateHud();
    generateTest();
}
