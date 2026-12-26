class SoundEngine {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.droneOsc = null;
        this.droneGain = null;
        this.pulseTimer = null;
        this.pulseStage = 0;
    }

    init() {
        if (!this.ctx) {
            const AudioCtx = window.AudioContext || window.webkitAudioContext;
            this.ctx = new AudioCtx();
        }
        if (this.ctx.state === "suspended") {
            this.ctx.resume();
        }
        this.startDrone();
    }

    startDrone() {
        if (!this.ctx || this.droneOsc) return;
        this.droneOsc = this.ctx.createOscillator();
        this.droneGain = this.ctx.createGain();
        this.droneOsc.type = "triangle";
        this.droneOsc.frequency.setValueAtTime(55, this.ctx.currentTime);
        this.droneGain.gain.setValueAtTime(this.enabled ? 0.02 : 0, this.ctx.currentTime);
        this.droneOsc.connect(this.droneGain);
        this.droneGain.connect(this.ctx.destination);
        this.droneOsc.start();
    }

    setEnabled(on) {
        this.enabled = on;
        if (this.droneGain && this.ctx) {
            this.droneGain.gain.setTargetAtTime(on ? 0.02 : 0, this.ctx.currentTime, 0.1);
        }
        if (!on) this.stopPulse();
    }

    tone(freq, type = "sine", dur = 0.15, vol = 0.1) {
        if (!this.enabled || !this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + dur);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + dur);
    }

    updateStalkerPulse(stage, active) {
        if (!active || !this.enabled || stage <= 0) {
            this.stopPulse();
            return;
        }
        if (this.pulseTimer && this.pulseStage === stage) return;
        this.stopPulse();
        this.pulseStage = stage;

        const intervalMs = stage >= 3 ? 290 : stage === 2 ? 450 : 840;
        const beat = () => {
            if (!this.enabled || !this.ctx) return;
            const vol = stage >= 3 ? 0.18 : stage === 2 ? 0.14 : 0.07;
            this.tone(stage >= 3 ? 74 : stage === 2 ? 64 : 52, "sine", 0.11, vol);
            setTimeout(() => {
                if (this.enabled && this.ctx && this.pulseTimer) {
                    this.tone(stage >= 3 ? 58 : 45, "triangle", 0.13, vol * 0.85);
                    if (stage >= 2) {
                        this.tone(stage >= 3 ? 212 : 168, "sawtooth", 0.09, vol * 0.25);
                    }
                }
            }, 115);
        };
        beat();
        this.pulseTimer = setInterval(beat, intervalMs);
    }

    stopPulse() {
        if (this.pulseTimer) {
            clearInterval(this.pulseTimer);
            this.pulseTimer = null;
        }
        this.pulseStage = 0;
    }

    click() { this.tone(520, "triangle", 0.06, 0.08); }
    error() { this.tone(150, "sawtooth", 0.25, 0.12); }
    tick() { this.tone(72, "sine", 0.08, 0.09); }

    pickup() {
        this.tone(440, "sine", 0.12, 0.1);
        setTimeout(() => this.tone(660, "sine", 0.18, 0.1), 90);
    }

    knock() {
        this.tone(86, "sine", 0.14, 0.24);
        setTimeout(() => this.tone(68, "sawtooth", 0.22, 0.22), 160);
    }

    unlock() {
        this.tone(330, "triangle", 0.15, 0.12);
        setTimeout(() => this.tone(440, "triangle", 0.15, 0.12), 110);
        setTimeout(() => this.tone(587, "triangle", 0.3, 0.14), 220);
    }
}

const sfx = new SoundEngine();

function makeRunSeed(forcedSeed) {
    const seed = forcedSeed || Math.floor(100000 + Math.random() * 899999);
    const room1Code = String(1000 + (seed % 8999));

    const clockHour = (seed % 12) + 1;
    const mins = [0, 15, 30, 45];
    const clockMinute = mins[(seed >> 3) % mins.length];
    const clockCode =
        String(clockHour).padStart(2, "0") + String(clockMinute).padStart(2, "0");

    const breaker3 = [
        Boolean(seed & 1),
        Boolean(seed & 2),
        Boolean(seed & 4),
        Boolean(seed & 8),
    ];
    if (breaker3.every(Boolean)) breaker3[1] = false;
    if (breaker3.every((v) => !v)) {
        breaker3[0] = true;
        breaker3[2] = true;
    }

    const baseSum = ((seed % 7) + 2) * 3 + ((seed >> 2) % 9);
    const cipherCode = String(1000 + ((seed * 7 + baseSum * 13) % 8999));

    const relay5 = [0, 1, 2, 3, 4].map((i) => Boolean((seed >> (i + 4)) & 1));
    if (relay5.every(Boolean)) relay5[2] = false;
    if (relay5.every((v) => !v)) {
        relay5[0] = true;
        relay5[4] = true;
    }

    const corePurgeCode = String(1000 + ((seed * 19 + 421) % 8999));
    const coreBus5 = relay5.map((v) => !v);
    if (coreBus5.every(Boolean)) coreBus5[0] = false;
    if (coreBus5.every((v) => !v)) coreBus5[2] = true;

    const runObj = {
        seed,
        room1Code,
        clockHour,
        clockMinute,
        clockCode,
        breaker3,
        baseSum,
        cipherCode,
        relay5,
        corePurgeCode,
        coreBus5,
    };
    return verifyRunSeed(runObj);
}

function verifyRunSeed(runObj) {
    const fourDigit = /^\d{4}$/;
    const checks = [
        fourDigit.test(runObj.room1Code),
        fourDigit.test(runObj.clockCode),
        fourDigit.test(runObj.cipherCode),
        fourDigit.test(runObj.corePurgeCode),
        Array.isArray(runObj.breaker3) && runObj.breaker3.length === 4,
        Array.isArray(runObj.relay5) && runObj.relay5.length === 5,
        Array.isArray(runObj.coreBus5) && runObj.coreBus5.length === 5,
    ];
    if (!checks.every(Boolean)) {
        console.warn("Seed verification failed; falling back to safe seed 404917.");
        return makeRunSeed(404917);
    }
    return runObj;
}

const params = new URLSearchParams(window.location.search);
const parsedSeed = Number(params.get("seed"));
const run = makeRunSeed(parsedSeed >= 100000 && parsedSeed <= 999999 ? parsedSeed : null);

const fmtSwitches = (arr) => arr.map((on) => (on ? "ON" : "OFF")).join(" - ");
const schematic3Text = fmtSwitches(run.breaker3);
const schematic5Text = fmtSwitches(run.relay5);
const coreBusText = fmtSwitches(run.coreBus5);

const state = {
    room: 1,
    seconds: 0,
    battery: 100,
    threat: 0,
    strikes: 0,
    mistakes: 0,
    paused: false,
    lightOn: true,
    gameOver: false,
    mouseX: 400,
    mouseY: 200,
    timerId: null,
    fadeTimer: null,
    equippedItem: null,
    activeLock: null,
    activeBreaker: null,
    enteredCode: "",
    deskSearched: false,
    room1Unlocked: false,
    bookshelfSearched: false,
    boxUnlocked: false,
    vaultUnlocked: false,
    cabinetSearched: false,
    breaker3State: [false, false, false, false],
    room3Powered: false,
    ledgerRead: false,
    cipherUnlocked: false,
    manifestRead: false,
    relay5State: [false, false, false, false, false],
    room5Powered: false,
    coreUvRevealed: false,
    corePurged: false,
    coreBus5State: [false, false, false, false, false],
    powerRestored: false,
    journal: [],
};

const viewport = document.getElementById("viewport");
const flashlight = document.getElementById("flashlight");
const presenceFlash = document.getElementById("presenceFlash");
const roomFade = document.getElementById("roomFade");
const stalkerEl = document.getElementById("stalker");
const subtitleText = document.getElementById("subtitleText");
const messageEl = document.getElementById("message");
const inventoryItemsEl = document.getElementById("inventoryItems");
const itemDescEl = document.getElementById("itemDescription");
const useItemBtn = document.getElementById("useItemBtn");
const equippedBadge = document.getElementById("equippedBadge");
const lightToggleBtn = document.getElementById("lightToggleBtn");

const keypadModal = document.getElementById("keypadModal");
const keypadBox = document.getElementById("keypadBox");
const codeDisplay = document.getElementById("codeDisplay");
const keypadMessage = document.getElementById("keypadMessage");
const breakerModal = document.getElementById("breakerModal");
const breakerBox = document.getElementById("breakerBox");
const switchesRow = document.getElementById("switchesRow");
const journalModal = document.getElementById("journalModal");
const journalList = document.getElementById("journalList");
const pauseOverlay = document.getElementById("pauseOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");

const inventory = [];

document.getElementById("seedLabel").textContent = `SEED // ${run.seed}`;
document.getElementById("caseTag").textContent = `CASE FILE #${run.seed} // PHANTOM`;
document.getElementById("uvSecret").textContent = run.room1Code;
document.getElementById("coreUvCode").textContent = run.corePurgeCode;

const hourDeg = ((run.clockHour % 12) + run.clockMinute / 60) * 30;
const minuteDeg = run.clockMinute * 6;
const decoySecondDeg = ((run.clockHour + 6) % 12) * 30;
document.getElementById("clockHour").style.transform = `translateX(-50%) rotate(${hourDeg}deg)`;
document.getElementById("clockMinute").style.transform = `translateX(-50%) rotate(${minuteDeg}deg)`;
document.getElementById("clockSecond").style.transform = `translateX(-50%) rotate(${decoySecondDeg}deg)`;

function copyWithFallback(text) {
    if (navigator.clipboard && window.isSecureContext) {
        return navigator.clipboard.writeText(text).catch(() => legacyCopy(text));
    }
    return Promise.resolve(legacyCopy(text));
}

function legacyCopy(text) {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.focus();
    ta.select();
    try {
        document.execCommand("copy");
    } finally {
        document.body.removeChild(ta);
    }
}

function bindTimedButtonFeedback(btn, label, payloadFn, duration = 2000) {
    let resetTimer = null;
    btn.addEventListener("click", () => {
        const text = typeof payloadFn === "function" ? payloadFn() : payloadFn;
        copyWithFallback(text);
        btn.textContent = "COPIED!";
        clearTimeout(resetTimer);
        resetTimer = setTimeout(() => {
            btn.textContent = label;
        }, duration);
    });
}

function getSeedUrl() {
    const url = new URL(window.location.href);
    url.searchParams.set("seed", String(run.seed));
    return url.toString();
}

function replaySeed() {
    window.location.search = `?seed=${run.seed}`;
}

document.getElementById("replaySeedFailBtn").addEventListener("click", replaySeed);
document.getElementById("replaySeedWinBtn").addEventListener("click", replaySeed);
bindTimedButtonFeedback(document.getElementById("shareSeedFailBtn"), "SHARE SEED URL", getSeedUrl);
bindTimedButtonFeedback(document.getElementById("shareSeedWinBtn"), "SHARE SEED URL", getSeedUrl);

document.getElementById("newSeedFailBtn").addEventListener("click", () => {
    window.location.href = window.location.pathname;
});

function setSubtitle(text) {
    subtitleText.textContent = `[ ${text} ]`;
}

function getRoomPenaltyScale() {
    if (state.room >= 6) return 1.35;
    if (state.room >= 4) return 1.2;
    return 1.0;
}

function getStalkerStage() {
    if (!state.lightOn || state.paused || state.gameOver) return 0;
    if (state.threat >= 82 || (state.strikes >= 2 && state.threat >= 60)) return 3;
    if (state.threat >= 62 || state.strikes >= 2) return 2;
    if (state.threat >= 38 || state.strikes === 1) return 1;
    return 0;
}

function updateStalker() {
    stalkerEl.classList.remove("stage-1", "stage-2", "stage-3", "hidden-away");
    viewport.classList.remove("hunter-dread");

    if (!state.lightOn) {
        stalkerEl.classList.add("hidden-away");
        sfx.updateStalkerPulse(0, false);
        return;
    }

    const stage = getStalkerStage();
    if (stage === 3) {
        stalkerEl.classList.add("stage-3");
        viewport.classList.add("hunter-dread");
    } else if (stage === 2) {
        stalkerEl.classList.add("stage-2");
        viewport.classList.add("hunter-dread");
    } else if (stage === 1) {
        stalkerEl.classList.add("stage-1");
    }

    const introOpen = !document.getElementById("introOverlay").classList.contains("hidden");
    const victoryOpen = !document.getElementById("victoryOverlay").classList.contains("hidden");
    sfx.updateStalkerPulse(stage, !introOpen && !victoryOpen && !state.paused && !state.gameOver);
}

function triggerRoomFade() {
    clearTimeout(state.fadeTimer);
    roomFade.classList.remove("hidden", "active");
    void roomFade.offsetWidth;
    roomFade.classList.add("active");
    const cleanup = () => {
        roomFade.classList.remove("active");
        roomFade.classList.add("hidden");
        roomFade.removeEventListener("animationend", cleanup);
    };
    roomFade.addEventListener("animationend", cleanup);
    state.fadeTimer = setTimeout(cleanup, 520);
}

function toggleLight() {
    if (state.paused || state.gameOver) return;
    sfx.click();
    state.lightOn = !state.lightOn;
    lightToggleBtn.textContent = state.lightOn ? "🔦 ON" : "🌑 OFF";
    lightToggleBtn.classList.toggle("off", !state.lightOn);
    updateUvModeClass();
    updateFlashlight();
    updateStalker();

    if (state.lightOn) {
        setSubtitle("Beam restored — the red eyes track your sweep.");
        narrate("Flashlight back on.");
    } else {
        setSubtitle("Hiding in the dark — pulse dead silent, noise drops fast. Press F to return.");
        narrate("Light killed. Stay still—the hunter loses your silhouette in the dark.");
    }
}

lightToggleBtn.addEventListener("click", toggleLight);

function setPaused(flag) {
    const introVisible = !document.getElementById("introOverlay").classList.contains("hidden");
    const victoryVisible = !document.getElementById("victoryOverlay").classList.contains("hidden");
    if (introVisible || victoryVisible || state.gameOver) return;

    state.paused = flag;
    pauseOverlay.classList.toggle("hidden", !flag);

    if (sfx.droneGain && sfx.ctx) {
        const gain = !flag && sfx.enabled ? 0.02 : 0;
        sfx.droneGain.gain.setTargetAtTime(gain, sfx.ctx.currentTime, 0.08);
    }
    updateStalker();
}

function triggerGameOver() {
    state.gameOver = true;
    clearInterval(state.timerId);
    sfx.stopPulse();
    sfx.knock();
    const timeStr = document.getElementById("timerDisplay").textContent;
    document.getElementById("gameOverStats").textContent =
        `Taken in Room 0${state.room} at ${timeStr} on Seed ${run.seed}. Kill your light (F) earlier.`;
    gameOverOverlay.classList.remove("hidden");
}

const whispers = [
    "Behind the glass... I see your fingers shaking.",
    "Don't look at the red eyes. Just press F.",
    "Every switch you flip echoes down the shaft.",
    "It knows you're counting the digits.",
];

document.getElementById("startBtn").addEventListener("click", () => {
    sfx.init();
    sfx.unlock();
    document.getElementById("introOverlay").classList.add("hidden");
    setSubtitle("Search the DESK first to find tools and clues.");
    narrate("You are locked in a cold cell. Search the desk and walls before your light fails.");

    state.timerId = setInterval(() => {
        if (state.paused || state.gameOver) return;

        state.seconds++;
        const mins = String(Math.floor(state.seconds / 60)).padStart(2, "0");
        const secs = String(state.seconds % 60).padStart(2, "0");
        document.getElementById("timerDisplay").textContent = `${mins}:${secs}`;

        const roomDrainScale = state.room >= 6 ? 1.55 : state.room >= 4 ? 1.3 : 1.0;
        if (state.lightOn) {
            const baseDrain = state.equippedItem === "UV Flashlight" ? 0.78 : 0.44;
            state.battery = Math.max(0, state.battery - baseDrain * roomDrainScale);
        }

        // Ambient hunter creep in deeper sectors when light is on
        if (state.lightOn && state.room >= 4) {
            state.threat = Math.min(100, state.threat + (state.room >= 6 ? 1.25 : 0.65));
        }

        if (state.threat > 0) {
            const cool = state.lightOn ? (state.room >= 5 ? 0.85 : 1.3) : 6.4;
            state.threat = Math.max(0, state.threat - cool);
            updateThreatUI();

            if (state.threat >= 72 && state.lightOn) {
                sfx.tick();
                if (state.seconds % 4 === 0) {
                    const line = whispers[state.seconds % whispers.length];
                    setSubtitle(`WHISPER: ${line}`);
                }
            }
        }

        updateStalker();
        updateBatteryUI();
        updateFlashlight();
    }, 1000);
});

document.getElementById("pauseBtn").addEventListener("click", () => {
    sfx.click();
    setPaused(!state.paused);
});
document.getElementById("resumeBtn").addEventListener("click", () => {
    sfx.click();
    setPaused(false);
});
document.getElementById("pauseJournalBtn").addEventListener("click", () => {
    setPaused(false);
    journalModal.classList.remove("hidden");
});
document.getElementById("restartBtn").addEventListener("click", () => {
    window.location.href = window.location.pathname;
});

function addThreat(amount, reason = "") {
    if (state.gameOver) return;
    const scaled = Math.round(amount * getRoomPenaltyScale());
    state.threat = Math.min(100, state.threat + scaled);
    state.mistakes++;
    updateThreatUI();
    updateStalker();

    presenceFlash.classList.remove("hidden");
    void presenceFlash.offsetWidth;
    setTimeout(() => presenceFlash.classList.add("hidden"), 350);

    if (state.threat >= 100) {
        state.strikes++;
        document.getElementById("strikesDisplay").textContent = `⚠ ${state.strikes}/3`;

        if (state.strikes >= 3) {
            triggerGameOver();
            return;
        }

        sfx.knock();
        state.threat = 48;
        state.battery = Math.max(0, state.battery - (state.room >= 4 ? 16 : 12));
        updateThreatUI();
        updateBatteryUI();
        updateFlashlight();
        updateStalker();
        viewport.classList.remove("shake");
        void viewport.offsetWidth;
        viewport.classList.add("shake");
        setSubtitle("STRIKE! Press F immediately to kill your light and stay quiet.");
        narrate(`STRIKE ${state.strikes}/3! The red eyes breached the dark.`);
    } else if (reason) {
        narrate(reason);
    }
}

function updateThreatUI() {
    const pct = Math.round(state.threat);
    const fill = document.getElementById("threatFill");
    fill.style.width = `${pct}%`;
    fill.style.background = pct < 40 ? "#d9b072" : pct < 72 ? "#ffb74d" : "#e04f4f";
    document.getElementById("threatText").textContent = `${pct}%`;
}

function updateBatteryUI() {
    const pct = Math.round(state.battery);
    const fill = document.getElementById("batteryFill");
    fill.style.width = `${pct}%`;
    fill.style.background = pct > 50 ? "#4cb05a" : pct > 25 ? "#ffb74d" : "#e04f4f";
    document.getElementById("batteryText").textContent = `${pct}%`;
}

document.getElementById("audioToggle").addEventListener("click", (e) => {
    sfx.setEnabled(!sfx.enabled);
    e.target.textContent = sfx.enabled ? "🔊 ON" : "🔇 OFF";
    updateStalker();
});

function updateUvModeClass() {
    const uvActive = state.lightOn && state.equippedItem === "UV Flashlight" && state.battery > 0;
    document.body.classList.toggle("uv-mode", uvActive);
}

function updateFlashlight() {
    if (!state.lightOn) {
        flashlight.style.background = "rgba(0, 0, 0, 0.96)";
        return;
    }

    let radius = state.battery > 0 ? Math.max(44, (state.battery / 100) * 168) : 32;
    if (state.battery <= 18) {
        radius += Math.sin(Date.now() / 110) * 9;
    }
    const x = state.mouseX;
    const y = state.mouseY;

    if (state.equippedItem === "UV Flashlight" && state.battery > 0) {
        flashlight.style.background = `radial-gradient(circle ${radius}px at ${x}px ${y}px, rgba(157, 78, 221, 0.25) 0%, rgba(18, 6, 32, 0.86) 65%, rgba(0, 0, 0, 0.97) 100%)`;
    } else {
        const edge = state.battery === 0 ? 0.99 : 0.96;
        flashlight.style.background = `radial-gradient(circle ${radius}px at ${x}px ${y}px, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.78) 65%, rgba(0, 0, 0, ${edge}) 100%)`;
    }
}

viewport.addEventListener("mousemove", (e) => {
    const rect = viewport.getBoundingClientRect();
    state.mouseX = e.clientX - rect.left;
    state.mouseY = e.clientY - rect.top;
    updateFlashlight();

    // Sweeping the beam directly across the hunter while threat is already high spikes proximity
    if (state.lightOn && getStalkerStage() >= 2) {
        const centerX = rect.width * 0.5;
        const centerY = rect.height * 0.65;
        const dist = Math.hypot(state.mouseX - centerX, state.mouseY - centerY);
        if (dist < 62 && Math.random() < 0.04) {
            addThreat(2);
        }
    }
});

let typeTimeout;
function narrate(text) {
    clearTimeout(typeTimeout);
    messageEl.textContent = "";
    let i = 0;
    function step() {
        if (i < text.length) {
            messageEl.textContent += text.charAt(i);
            i++;
            typeTimeout = setTimeout(step, 12);
        }
    }
    step();
}

function logClue(title, body) {
    if (state.journal.some((c) => c.title === title)) return;
    state.journal.push({ title, body });
    renderJournal();
}

function renderJournal() {
    journalList.innerHTML = "";
    if (state.journal.length === 0) {
        journalList.innerHTML = '<p class="empty-inventory">No clues logged yet.</p>';
        return;
    }
    state.journal.forEach((entry) => {
        const div = document.createElement("div");
        div.className = "journal-entry";
        div.innerHTML = `<strong>${entry.title}</strong>${entry.body}`;
        journalList.appendChild(div);
    });
}

document.getElementById("journalBtn").addEventListener("click", () => {
    sfx.click();
    journalModal.classList.remove("hidden");
});
document.getElementById("closeJournal").addEventListener("click", () => {
    sfx.click();
    journalModal.classList.add("hidden");
});

function addItem(name, description, consumable = false) {
    if (inventory.some((item) => item.name === name)) return;
    inventory.push({ name, description, consumable });
    sfx.pickup();
    renderInventory();
}

function removeItem(name) {
    const idx = inventory.findIndex((item) => item.name === name);
    if (idx !== -1) inventory.splice(idx, 1);
    if (state.equippedItem === name) {
        state.equippedItem = null;
        equippedBadge.textContent = "EQUIPPED: NONE";
    }
    updateUvModeClass();
    renderInventory();
}

function useEquippedConsumable() {
    if (state.equippedItem === "9V Battery") {
        sfx.unlock();
        state.battery = 100;
        updateBatteryUI();
        updateUvModeClass();
        updateFlashlight();
        removeItem("9V Battery");
        narrate("Fresh battery installed! Flashlight beam is back at 100%.");
    }
}

useItemBtn.addEventListener("click", useEquippedConsumable);

function renderInventory() {
    inventoryItemsEl.innerHTML = "";
    if (inventory.length === 0) {
        inventoryItemsEl.innerHTML = '<p class="empty-inventory">No items collected yet.</p>';
        useItemBtn.classList.add("hidden");
        return;
    }

    const eq = inventory.find((i) => i.name === state.equippedItem);
    useItemBtn.classList.toggle("hidden", !(eq && eq.consumable));

    inventory.forEach((item) => {
        const btn = document.createElement("button");
        btn.className = "inventory-item";
        if (state.equippedItem === item.name) btn.classList.add("equipped");
        btn.textContent = item.consumable ? `${item.name} [USE]` : item.name;

        btn.addEventListener("click", () => {
            sfx.click();
            state.equippedItem = state.equippedItem === item.name ? null : item.name;
            equippedBadge.textContent = `EQUIPPED: ${state.equippedItem ? state.equippedItem.toUpperCase() : "NONE"}`;
            itemDescEl.textContent = item.description;
            updateUvModeClass();
            updateFlashlight();
            renderInventory();
        });

        btn.addEventListener("dblclick", () => {
            if (item.consumable && item.name === "9V Battery") {
                state.equippedItem = item.name;
                useEquippedConsumable();
            }
        });

        inventoryItemsEl.appendChild(btn);
    });
}

function switchRoom(roomNum, hideId, showId, title, subtitle, narration) {
    state.room = roomNum;
    viewport.className = `viewport room-mood-${roomNum}`;
    triggerRoomFade();
    document.getElementById(hideId).classList.add("hidden");
    document.getElementById(showId).classList.remove("hidden");
    document.getElementById("roomTitle").textContent = title;
    setSubtitle(subtitle);
    narrate(narration);
    updateStalker();
}

/* ROOM 01 */
document.getElementById("desk").addEventListener("click", () => {
    if (!state.deskSearched) {
        state.deskSearched = true;
        document.getElementById("desk").classList.remove("active-hint");
        document.getElementById("deskDrawer").classList.add("open");
        addItem("UV Flashlight", "Blacklight torch. Reveals hidden ink, drains battery faster.");
        addItem("Folded Note", "Note: 'What is invisible in normal light speaks clearly under violet.'");
        logClue("ROOM 01 — FOLDED NOTE", "What is invisible in normal light speaks clearly under violet.");
        setSubtitle("Equip UV Flashlight from inventory, then click the PAINTING.");
        narrate("You pried open the desk drawer. Found a UV Flashlight and a Folded Note.");
    } else {
        sfx.click();
        narrate("The desk drawer is empty now.");
    }
});

document.getElementById("painting").addEventListener("click", () => {
    if (state.lightOn && state.equippedItem === "UV Flashlight" && state.battery > 0) {
        document.getElementById("uvSecret").classList.add("revealed");
        logClue("ROOM 01 — UV PAINTING CODE", `Glowing digits beneath the canvas: ${run.room1Code}`);
        sfx.unlock();
        setSubtitle(`Code revealed: ${run.room1Code}. Click EXIT DOOR to enter it.`);
        narrate(`Under the UV beam, glowing purple digits show up: ${run.room1Code}.`);
    } else {
        sfx.click();
        setSubtitle("Equip UV Flashlight in your inventory first.");
        narrate("An old oil painting. Smudges cover the canvas, unreadable without UV light.");
    }
});

document.getElementById("door").addEventListener("click", () => {
    sfx.click();
    if (state.room1Unlocked) {
        switchRoom(
            2,
            "room1Scene",
            "room2Scene",
            "ROOM 02: THE FORGOTTEN STUDY",
            "Check BOOKSHELF and CLOCK PORTRAIT to open STRONGBOX.",
            "You stepped into a dusty study. A strongbox sits beside the vault hatch."
        );
        return;
    }
    openKeypad("room1Door", "CELL DOOR KEYPAD", "Enter the 4-digit security PIN.");
});

/* ROOM 02 */
document.getElementById("bookshelf").addEventListener("click", () => {
    if (!state.bookshelfSearched) {
        state.bookshelfSearched = true;
        document.getElementById("bookshelf").classList.remove("active-hint");
        addItem("Torn Page", "Riddle: 'Ignore the red hand. Read HHMM from the frozen gold hands.'");
        addItem("9V Battery", "Fresh lithium battery. Equip and click USE (or double-click).", true);
        logClue("ROOM 02 — TORN PAGE", "Ignore the red hand. Read HHMM from the frozen gold hands.");
        setSubtitle("Inspect CLOCK PORTRAIT to read the gold hands (HHMM).");
        narrate("Found a Torn Page and a spare 9V Battery behind the books.");
    } else {
        sfx.click();
        narrate("Just old encyclopedias.");
    }
});

document.getElementById("strangePainting").addEventListener("click", () => {
    sfx.click();
    const minStr = String(run.clockMinute).padStart(2, "0");
    logClue("ROOM 02 — CLOCK PORTRAIT", `Gold hands sit at ${run.clockHour}:${minStr}. Code: ${run.clockCode}.`);
    setSubtitle(`Enter ${run.clockCode} on the STRONGBOX.`);
    narrate(`Gold hands sit around ${run.clockHour}:${minStr}; the red hand is a decoy.`);
});

document.getElementById("lockedBox").addEventListener("click", () => {
    sfx.click();
    if (state.boxUnlocked) return narrate("The strongbox is already open.");
    openKeypad("room2Box", "STRONGBOX COMBINATION", "Enter the 4-digit time code (HHMM).");
});

document.getElementById("vaultDoor").addEventListener("click", () => {
    if (state.vaultUnlocked) {
        switchRoom(
            3,
            "room2Scene",
            "room3Scene",
            "ROOM 03: THE CIRCUIT ARCHIVE",
            "Search FILING CABINET for the 4-switch schematic.",
            "You climbed into an electrical archive. The bulkhead has no power."
        );
        return;
    }
    if (state.equippedItem === "Vault Key") {
        sfx.unlock();
        state.vaultUnlocked = true;
        document.getElementById("vaultWheel").classList.add("spun");
        removeItem("Vault Key");
        setSubtitle("Vault unlocked! Click VAULT HATCH again to enter Room 3.");
        narrate("The brass key turns and the wheel spins free.");
    } else {
        sfx.error();
        addThreat(10, "Heavy steel vault hatch. Needs a physical key.");
    }
});

/* ROOM 03 */
document.getElementById("filingCabinet").addEventListener("click", () => {
    if (!state.cabinetSearched) {
        state.cabinetSearched = true;
        document.getElementById("filingCabinet").classList.remove("active-hint");
        document.getElementById("cabDrawerTop").classList.add("open");
        addItem("Wiring Schematic", `4-Breaker Blueprint: ${schematic3Text}.`);
        logClue("ROOM 03 — WIRING SCHEMATIC", `SW1-SW4: ${schematic3Text}`);
        setSubtitle(`Open BREAKER PANEL and set: ${schematic3Text}`);
        narrate("Found a laminated Wiring Schematic in the cabinet.");
    } else {
        sfx.click();
        narrate("Only blank maintenance logs left.");
    }
});

document.getElementById("fuseBox").addEventListener("click", () => {
    sfx.click();
    if (state.room3Powered) return narrate("The 4-breaker panel is humming cleanly.");
    openBreaker("room3", "CIRCUIT BREAKER PANEL", "Set 4 switches to match the schematic.", state.breaker3State, "led");
});

document.getElementById("exitGateRoom3").addEventListener("click", () => {
    if (state.room3Powered) {
        sfx.unlock();
        switchRoom(
            4,
            "room3Scene",
            "room4Scene",
            "ROOM 04: THE CIPHER VAULT [HARD]",
            "Read CIPHER LEDGER, scan HARMONIC PLATE with UV, unlock CIPHER DOOR.",
            "Violet haze fills the vault. The hunter's breathing grows heavier."
        );
    } else {
        sfx.error();
        addThreat(12, "Bulkhead mag-locks are dead. Engage the 4-breaker panel first.");
    }
});

/* ROOM 04 */
document.getElementById("cipherLedger").addEventListener("click", () => {
    sfx.click();
    if (!state.ledgerRead) {
        state.ledgerRead = true;
        document.getElementById("cipherLedger").classList.remove("active-hint");
        addItem("Harmonic Offset", `Ledger seed constant: ${run.baseSum}.`);
    }
    logClue("ROOM 04 — CIPHER LEDGER", `Constant ${run.baseSum}. UV plate exposes the 4-digit harmonic lock.`);
    setSubtitle("Equip UV Flashlight and click HARMONIC PLATE.");
    narrate(`Etched ledger reads: 'Offset ${run.baseSum}. Violet light wakes the plate.'`);
});

document.getElementById("tunerConsole").addEventListener("click", () => {
    if (state.lightOn && state.equippedItem === "UV Flashlight" && state.battery > 0) {
        document.getElementById("tunerReadout").textContent = run.cipherCode;
        logClue("ROOM 04 — HARMONIC PLATE", `Cipher code: ${run.cipherCode}`);
        sfx.unlock();
        setSubtitle(`Enter ${run.cipherCode} on CIPHER DOOR.`);
        narrate(`UV light exposes the harmonic PIN: ${run.cipherCode}.`);
    } else {
        sfx.error();
        addThreat(18, "Need UV Flashlight active to read the harmonic plate.");
    }
});

document.getElementById("cipherDoor").addEventListener("click", () => {
    sfx.click();
    if (state.cipherUnlocked) {
        switchRoom(
            5,
            "room4Scene",
            "room5Scene",
            "ROOM 05: FREQUENCY RELAY [HARDER]",
            "Inspect PHASE MANIFEST, then tune the 5-bus RELAY MATRIX.",
            "Emergency strobes sweep five humming busbars."
        );
        return;
    }
    openKeypad("room4Cipher", "CIPHER DOOR LOCK", "Enter the 4-digit harmonic PIN.");
});

/* ROOM 05 */
document.getElementById("relayManifest").addEventListener("click", () => {
    sfx.click();
    if (!state.manifestRead) {
        state.manifestRead = true;
        document.getElementById("relayManifest").classList.remove("active-hint");
        addItem("5-Bus Manifest", `Relay targets: ${schematic5Text}.`);
    }
    logClue("ROOM 05 — PHASE MANIFEST", `R1-R5: ${schematic5Text}`);
    setSubtitle(`Set RELAY MATRIX to: ${schematic5Text}`);
    narrate(`Manifest logged: ${schematic5Text}. Wrong trips hit harder here.`);
});

document.getElementById("relayRack").addEventListener("click", () => {
    sfx.click();
    if (state.room5Powered) return narrate("All 5 relay buses are locked in phase.");
    openBreaker("room5", "5-BUS RELAY MATRIX", "Wrong trips spike noise +34% (scaled).", state.relay5State, "rled");
});

document.getElementById("exitGateRoom5").addEventListener("click", () => {
    if (state.room5Powered) {
        sfx.unlock();
        switchRoom(
            6,
            "room5Scene",
            "room6Scene",
            "ROOM 06: CORE AIRLOCK [BRUTAL]",
            "UV-scan OVERRIDE CONSOLE, clear PURGE LOCK (1/2), then invert Room 5 for Stage 2/2.",
            "Final airlock. Red strobes scream as the hunter closes in."
        );
    } else {
        sfx.error();
        addThreat(18, "Core passage is unpowered. Align the 5-bus relay first.");
    }
});

/* ROOM 06 */
document.getElementById("coreTerminal").addEventListener("click", () => {
    if (state.lightOn && state.equippedItem === "UV Flashlight" && state.battery > 0) {
        state.coreUvRevealed = true;
        document.getElementById("coreTerminal").classList.remove("active-hint");
        document.getElementById("coreUvCode").classList.add("revealed");
        logClue("ROOM 06 — PURGE OVERRIDE", `Stage 1 PIN: ${run.corePurgeCode} | Stage 2 Emergency Bus: ${coreBusText}`);
        sfx.unlock();
        setSubtitle(`Stage 1 PIN: ${run.corePurgeCode}. Stage 2 Bus: ${coreBusText}`);
        narrate(`Override revealed: PIN ${run.corePurgeCode}. Emergency bus: ${coreBusText}.`);
    } else {
        sfx.error();
        addThreat(20, "Console screen is dead without UV Flashlight.");
    }
});

document.getElementById("coreKeypadProp").addEventListener("click", () => {
    sfx.click();
    if (state.powerRestored) return narrate("Airlock is already unsealed. Head through the Surface Exit.");
    if (state.corePurged) {
        openBreaker("room6", "CORE 5-BUS FINAL SYNC", `Stage 2/2: set ${coreBusText}`, state.coreBus5State, "rled");
        return;
    }
    openKeypad("room6Purge", "CORE PURGE OVERRIDE (1/2)", "Enter the seeded containment PIN.");
});

/* Breaker modal builder */
function openBreaker(mode, title, subtitle, arrRef, ledPrefix) {
    state.activeBreaker = { mode, arrRef, ledPrefix };
    document.getElementById("breakerTitle").textContent = title;
    document.getElementById("breakerSub").textContent = subtitle;
    document.getElementById("breakerFeedback").textContent = "";
    switchesRow.innerHTML = "";
    switchesRow.classList.toggle("five-col", arrRef.length === 5);

    arrRef.forEach((val, idx) => {
        const btn = document.createElement("button");
        btn.className = `switch-btn ${val ? "active" : ""}`;
        btn.innerHTML = `SW ${idx + 1}<br><span>${val ? "ON" : "OFF"}</span>`;
        btn.addEventListener("click", () => {
            sfx.click();
            arrRef[idx] = !arrRef[idx];
            btn.classList.toggle("active", arrRef[idx]);
            btn.querySelector("span").textContent = arrRef[idx] ? "ON" : "OFF";
            const led = document.getElementById(`${ledPrefix}${idx}`);
            if (led) led.classList.toggle("on", arrRef[idx]);
        });
        switchesRow.appendChild(btn);
    });

    breakerModal.classList.remove("hidden");
}

document.getElementById("testPowerBtn").addEventListener("click", () => {
    const active = state.activeBreaker;
    if (!active) return;

    if (active.mode === "room3") {
        const ok = run.breaker3.every((v, i) => v === state.breaker3State[i]);
        if (ok) {
            sfx.unlock();
            state.room3Powered = true;
            breakerModal.classList.add("hidden");
            const fuseStatus = document.getElementById("fuseStatus");
            fuseStatus.textContent = "ONLINE";
            fuseStatus.classList.add("online");
            const sign = document.getElementById("gateSign3");
            sign.textContent = "UNLOCKED";
            sign.classList.add("powered");
            document.getElementById("gateBars3").classList.add("open");
            setSubtitle("Bulkhead unlocked! Click ARCHIVE BULKHEAD.");
            narrate("Room 03 breaker online.");
        } else {
            tripBreaker("BREAKER TRIPPED — NOISE SPIKE", 28);
        }
    } else if (active.mode === "room5") {
        const ok = run.relay5.every((v, i) => v === state.relay5State[i]);
        if (ok) {
            sfx.unlock();
            state.room5Powered = true;
            breakerModal.classList.add("hidden");
            const status = document.getElementById("relayStatus");
            status.textContent = "PHASE LOCK";
            status.classList.add("online");
            const sign = document.getElementById("gateSign5");
            sign.textContent = "UNLOCKED";
            sign.classList.add("powered");
            document.getElementById("gateBars5").classList.add("open");
            setSubtitle("Core passage open! Click CORE PASSAGE.");
            narrate("5-bus relay synced.");
        } else {
            tripBreaker("PHASE ARC — NOISE SPIKE", 34);
        }
    } else if (active.mode === "room6") {
        const ok = run.coreBus5.every((v, i) => v === state.coreBus5State[i]);
        if (ok) {
            sfx.unlock();
            state.powerRestored = true;
            breakerModal.classList.add("hidden");
            const stageEl = document.getElementById("coreStageStatus");
            stageEl.textContent = "UNSEALED";
            stageEl.classList.add("unlocked");
            const sign = document.getElementById("gateSign");
            sign.textContent = "SURFACE OPEN";
            sign.classList.add("powered");
            document.getElementById("gateBars").classList.add("open");
            setSubtitle("Airlock unsealed! Click SURFACE EXIT to escape.");
            narrate("Final containment dropped. Run for the Surface Exit!");
        } else {
            tripBreaker("CONTAINMENT FAULT — NOISE SPIKE", 38);
        }
    }
});

function tripBreaker(msg, threatAmt) {
    sfx.error();
    addThreat(threatAmt);
    document.getElementById("breakerFeedback").textContent = msg;
    breakerBox.classList.remove("shake");
    void breakerBox.offsetWidth;
    breakerBox.classList.add("shake");
}

document.getElementById("closeBreaker").addEventListener("click", () => {
    sfx.click();
    breakerModal.classList.add("hidden");
});

document.getElementById("exitGate").addEventListener("click", () => {
    if (state.powerRestored) {
        sfx.unlock();
        clearInterval(state.timerId);
        sfx.stopPulse();

        const timeStr = document.getElementById("timerDisplay").textContent;
        const pct = Math.round(state.battery);
        const rank =
            state.mistakes === 0 && state.seconds < 360 ? "S" :
            state.mistakes <= 3 && state.seconds < 540 ? "A" :
            state.mistakes <= 7 ? "B" : "C";

        document.getElementById("victoryTag").textContent = `CASE #${run.seed} SOLVED // RANK ${rank}`;
        const summary = `Cleared all 6 rooms in ${timeStr} | Battery: ${pct}% | Strikes: ${state.strikes}/3 | Mistakes: ${state.mistakes} | Rank: ${rank} (Seed ${run.seed})`;
        document.getElementById("finalStats").textContent = summary;

        const copyBtn = document.getElementById("copySummaryBtn");
        copyBtn.textContent = "COPY RUN SUMMARY";
        copyBtn.onclick = () => {
            copyWithFallback(`The Mystery Room // ${summary}`);
            copyBtn.textContent = "COPIED!";
            clearTimeout(copyBtn._t);
            copyBtn._t = setTimeout(() => {
                copyBtn.textContent = "COPY RUN SUMMARY";
            }, 2000);
        };

        document.getElementById("victoryOverlay").classList.remove("hidden");
    } else {
        sfx.error();
        addThreat(18, "Complete PURGE LOCK (1/2) and the Emergency Bus (2/2) to open the Surface Exit.");
    }
});

/* Keypads */
function openKeypad(lockTarget, title, subtitle) {
    state.activeLock = lockTarget;
    state.enteredCode = "";
    document.getElementById("keypadTitle").textContent = title;
    document.getElementById("keypadSub").textContent = subtitle;
    codeDisplay.textContent = "----";
    keypadMessage.textContent = "";
    keypadModal.classList.remove("hidden");
}

function appendDigit(digit) {
    if (state.enteredCode.length < 4) {
        sfx.click();
        state.enteredCode += digit;
        codeDisplay.textContent = state.enteredCode.padEnd(4, "-");
    }
}

function clearDigits() {
    sfx.click();
    state.enteredCode = "";
    codeDisplay.textContent = "----";
    keypadMessage.textContent = "";
}

function submitDigits() {
    if (state.activeLock === "room1Door") {
        if (state.enteredCode === run.room1Code) {
            sfx.unlock();
            state.room1Unlocked = true;
            const status = document.getElementById("doorLockStatus");
            status.textContent = "OPEN";
            status.classList.add("unlocked");
            keypadModal.classList.add("hidden");
            setSubtitle("Door unlocked! Click EXIT DOOR again.");
            narrate("ACCESS GRANTED.");
        } else triggerWrongCode(25);
    } else if (state.activeLock === "room2Box") {
        if (state.enteredCode === run.clockCode) {
            sfx.unlock();
            state.boxUnlocked = true;
            document.getElementById("boxStatus").textContent = "OPEN";
            document.getElementById("lockedBox").classList.add("opened");
            keypadModal.classList.add("hidden");
            addItem("Vault Key", "Heavy brass key. Equip it to unlock the Vault Hatch.");
            setSubtitle("Equip Vault Key, then click VAULT HATCH.");
            narrate("Found a Vault Key inside the strongbox.");
        } else triggerWrongCode(25);
    } else if (state.activeLock === "room4Cipher") {
        if (state.enteredCode === run.cipherCode) {
            sfx.unlock();
            state.cipherUnlocked = true;
            const status = document.getElementById("cipherLockStatus");
            status.textContent = "OPEN";
            status.classList.add("unlocked");
            keypadModal.classList.add("hidden");
            setSubtitle("Cipher unsealed! Click CIPHER DOOR to enter Room 5.");
            narrate("Harmonic lock released.");
        } else triggerWrongCode(30);
    } else if (state.activeLock === "room6Purge") {
        if (state.enteredCode === run.corePurgeCode) {
            sfx.unlock();
            state.corePurged = true;
            const status = document.getElementById("coreStageStatus");
            status.textContent = "STAGE 2/2";
            keypadModal.classList.add("hidden");
            openBreaker("room6", "CORE 5-BUS FINAL SYNC", `Stage 2/2: set ${coreBusText}`, state.coreBus5State, "rled");
            setSubtitle(`Stage 2/2: Set emergency bus to ${coreBusText}`);
            narrate("Purge accepted. Now sync the 5-bus emergency relay.");
        } else triggerWrongCode(35);
    }
}

document.querySelectorAll(".num-btn[data-num]").forEach((btn) => {
    btn.addEventListener("click", () => appendDigit(btn.dataset.num));
});

document.getElementById("clearCode").addEventListener("click", clearDigits);
document.getElementById("submitCode").addEventListener("click", submitDigits);
document.getElementById("closeKeypad").addEventListener("click", () => {
    sfx.click();
    keypadModal.classList.add("hidden");
});

document.addEventListener("keydown", (e) => {
    const introOpen = !document.getElementById("introOverlay").classList.contains("hidden");
    const key = e.key.toLowerCase();

    if (!keypadModal.classList.contains("hidden")) {
        if (e.key >= "0" && e.key <= "9") appendDigit(e.key);
        else if (e.key === "Backspace" || e.key === "Delete") clearDigits();
        else if (e.key === "Enter") submitDigits();
        else if (e.key === "Escape") keypadModal.classList.add("hidden");
        return;
    }

    if (!breakerModal.classList.contains("hidden")) {
        if (e.key === "Escape") breakerModal.classList.add("hidden");
        return;
    }

    if (!journalModal.classList.contains("hidden")) {
        if (e.key === "Escape" || key === "j") journalModal.classList.add("hidden");
        return;
    }

    if (introOpen || state.gameOver) return;

    if (key === "f") {
        toggleLight();
    } else if (key === "j") {
        sfx.click();
        journalModal.classList.remove("hidden");
    } else if (key === "p" || e.key === "Escape") {
        sfx.click();
        setPaused(!state.paused);
    }
});

function triggerWrongCode(amt) {
    sfx.error();
    addThreat(amt);
    keypadMessage.textContent = "INVALID CODE — HUNTER CLOSING";
    state.enteredCode = "";
    codeDisplay.textContent = "----";
    keypadBox.classList.remove("shake");
    void keypadBox.offsetWidth;
    keypadBox.classList.add("shake");
}