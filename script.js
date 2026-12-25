class SoundEngine {
    constructor() {
        this.ctx = null;
        this.enabled = true;
        this.droneOsc = null;
        this.droneGain = null;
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

    click() { this.tone(520, "triangle", 0.06, 0.08); }
    error() { this.tone(150, "sawtooth", 0.25, 0.12); }
    tick() { this.tone(72, "sine", 0.08, 0.09); }

    pickup() {
        this.tone(440, "sine", 0.12, 0.1);
        setTimeout(() => this.tone(660, "sine", 0.18, 0.1), 90);
    }

    knock() {
        this.tone(90, "sine", 0.12, 0.2);
        setTimeout(() => this.tone(82, "sine", 0.16, 0.22), 170);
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

    const breakerTarget = [
        Boolean(seed & 1),
        Boolean(seed & 2),
        Boolean(seed & 4),
        Boolean(seed & 8),
    ];
    if (breakerTarget.every(Boolean)) breakerTarget[1] = false;
    if (breakerTarget.every((v) => !v)) {
        breakerTarget[0] = true;
        breakerTarget[2] = true;
    }

    return { seed, room1Code, clockHour, clockMinute, clockCode, breakerTarget };
}

const params = new URLSearchParams(window.location.search);
const parsedSeed = Number(params.get("seed"));
const run = makeRunSeed(parsedSeed >= 100000 && parsedSeed <= 999999 ? parsedSeed : null);
const schematicText = run.breakerTarget.map((on) => (on ? "ON" : "OFF")).join(" - ");

const state = {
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
    equippedItem: null,
    activeLock: null,
    enteredCode: "",
    deskSearched: false,
    room1Unlocked: false,
    bookshelfSearched: false,
    boxUnlocked: false,
    vaultUnlocked: false,
    cabinetSearched: false,
    switches: [false, false, false, false],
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
const journalModal = document.getElementById("journalModal");
const journalList = document.getElementById("journalList");
const pauseOverlay = document.getElementById("pauseOverlay");
const gameOverOverlay = document.getElementById("gameOverOverlay");

const inventory = [];

document.getElementById("seedLabel").textContent = `SEED // ${run.seed}`;
document.getElementById("caseTag").textContent = `CASE FILE #${run.seed} // PHANTOM`;
document.getElementById("uvSecret").textContent = run.room1Code;

const hourDeg = ((run.clockHour % 12) + run.clockMinute / 60) * 30;
const minuteDeg = run.clockMinute * 6;
const decoySecondDeg = ((run.clockHour + 6) % 12) * 30;
document.getElementById("clockHour").style.transform = `translateX(-50%) rotate(${hourDeg}deg)`;
document.getElementById("clockMinute").style.transform = `translateX(-50%) rotate(${minuteDeg}deg)`;
document.getElementById("clockSecond").style.transform = `translateX(-50%) rotate(${decoySecondDeg}deg)`;

function setSubtitle(text) {
    subtitleText.textContent = `[ ${text} ]`;
}

function updateStalker() {
    stalkerEl.classList.remove("stage-1", "stage-2", "hidden-away");
    if (!state.lightOn) {
        stalkerEl.classList.add("hidden-away");
        return;
    }
    if (state.threat >= 75 || state.strikes >= 2) {
        stalkerEl.classList.add("stage-2");
    } else if (state.threat >= 45 || state.strikes === 1) {
        stalkerEl.classList.add("stage-1");
    }
}

function triggerRoomFade() {
    roomFade.classList.remove("hidden");
    roomFade.style.animation = "none";
    void roomFade.offsetWidth;
    roomFade.style.animation = "";
    setTimeout(() => roomFade.classList.add("hidden"), 450);
}

function toggleLight() {
    if (state.paused || state.gameOver) return;
    sfx.click();
    state.lightOn = !state.lightOn;
    lightToggleBtn.textContent = state.lightOn ? "🔦 ON" : "🌑 OFF";
    lightToggleBtn.classList.toggle("off", !state.lightOn);
    updateFlashlight();
    updateStalker();

    if (state.lightOn) {
        setSubtitle("Move your cursor to search. Click props to inspect.");
        narrate("Flashlight back on.");
    } else {
        setSubtitle("Hiding in the dark — noise drops rapidly. Press F to turn light back on.");
        narrate("Light killed. Stay still—something loses track of you in the dark.");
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
}

function triggerGameOver() {
    state.gameOver = true;
    clearInterval(state.timerId);
    sfx.knock();
    const timeStr = document.getElementById("timerDisplay").textContent;
    document.getElementById("gameOverStats").textContent =
        `Caught at ${timeStr} on Seed ${run.seed}. Kill your light (F) to cool noise faster.`;
    gameOverOverlay.classList.remove("hidden");
}

document.getElementById("retrySeedBtn").addEventListener("click", () => {
    window.location.search = `?seed=${run.seed}`;
});
document.getElementById("newSeedFailBtn").addEventListener("click", () => {
    window.location.href = window.location.pathname;
});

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

        if (state.lightOn) {
            const drain = state.equippedItem === "UV Flashlight" ? 0.75 : 0.45;
            state.battery = Math.max(0, state.battery - drain);
        }

        if (state.threat > 0) {
            const cool = state.lightOn ? 1.5 : 5.5;
            state.threat = Math.max(0, state.threat - cool);
            updateThreatUI();
            if (state.threat >= 75) {
                sfx.tick();
                if (state.lightOn) setSubtitle("It sees your light! Press F to hide.");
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
    state.threat = Math.min(100, state.threat + amount);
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
        state.threat = 40;
        state.battery = Math.max(0, state.battery - 12);
        updateThreatUI();
        updateBatteryUI();
        updateFlashlight();
        updateStalker();
        viewport.classList.remove("shake");
        void viewport.offsetWidth;
        viewport.classList.add("shake");
        setSubtitle("STRIKE! Press F immediately to kill your light and stay quiet.");
        narrate(`STRIKE ${state.strikes}/3! Something slammed the door (-12% battery). Kill your light (F)!`);
    } else if (reason) {
        narrate(reason);
    }
}

function updateThreatUI() {
    const pct = Math.round(state.threat);
    const fill = document.getElementById("threatFill");
    fill.style.width = `${pct}%`;
    fill.style.background = pct < 40 ? "#d9b072" : pct < 75 ? "#ffb74d" : "#e04f4f";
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
});

function updateFlashlight() {
    if (!state.lightOn) {
        flashlight.style.background = "rgba(0, 0, 0, 0.96)";
        return;
    }

    let radius = state.battery > 0 ? Math.max(48, (state.battery / 100) * 170) : 34;
    if (state.battery <= 15) {
        radius += Math.sin(Date.now() / 120) * 8;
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
            typeTimeout = setTimeout(step, 13);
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
    renderInventory();
}

function useEquippedConsumable() {
    if (state.equippedItem === "9V Battery") {
        sfx.unlock();
        state.battery = 100;
        updateBatteryUI();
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

document.getElementById("desk").addEventListener("click", () => {
    if (!state.deskSearched) {
        state.deskSearched = true;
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
        triggerRoomFade();
        document.getElementById("room1Scene").classList.add("hidden");
        document.getElementById("room2Scene").classList.remove("hidden");
        document.getElementById("roomTitle").textContent = "ROOM 02: THE FORGOTTEN STUDY";
        setSubtitle("Check the BOOKSHELF and CLOCK PORTRAIT to open the STRONGBOX.");
        narrate("You stepped into a dusty study. A strongbox sits beside the vault hatch.");
        return;
    }
    openKeypad("room1Door", "CELL DOOR KEYPAD", "Enter the 4-digit security PIN.");
});

document.getElementById("bookshelf").addEventListener("click", () => {
    if (!state.bookshelfSearched) {
        state.bookshelfSearched = true;
        addItem("Torn Page", "Riddle: 'Ignore the red hand of urgency. Read the hour and minute where time froze.'");
        addItem("9V Battery", "Fresh lithium battery. Equip and click USE (or double-click).", true);
        logClue("ROOM 02 — TORN PAGE", "Ignore the red hand. Read HHMM from the frozen gold hands.");
        setSubtitle("Inspect the CLOCK PORTRAIT to read the gold hands (HHMM).");
        narrate("Found a Torn Page and a spare 9V Battery behind the books.");
    } else {
        sfx.click();
        narrate("Just old encyclopedias.");
    }
});

document.getElementById("strangePainting").addEventListener("click", () => {
    sfx.click();
    const minStr = String(run.clockMinute).padStart(2, "0");
    logClue("ROOM 02 — CLOCK PORTRAIT", `Gold hands sit at ${run.clockHour}:${minStr}. Red hand is a decoy.`);
    setSubtitle(`Enter ${run.clockCode} on the STRONGBOX.`);
    narrate(`A clock portrait. Gold hands sit around ${run.clockHour}:${minStr}; the red hand is a decoy.`);
});

document.getElementById("lockedBox").addEventListener("click", () => {
    sfx.click();
    if (state.boxUnlocked) {
        narrate("The strongbox is already open.");
        return;
    }
    openKeypad("room2Box", "STRONGBOX COMBINATION", "Enter the 4-digit time code (HHMM).");
});

document.getElementById("vaultDoor").addEventListener("click", () => {
    if (state.vaultUnlocked) {
        triggerRoomFade();
        document.getElementById("room2Scene").classList.add("hidden");
        document.getElementById("room3Scene").classList.remove("hidden");
        document.getElementById("roomTitle").textContent = "ROOM 03: THE CIRCUIT ARCHIVE";
        setSubtitle("Search the FILING CABINET for the breaker schematic.");
        narrate("You climbed into an electrical archive. The exit gate has no power.");
        return;
    }

    if (state.equippedItem === "Vault Key") {
        sfx.unlock();
        state.vaultUnlocked = true;
        document.getElementById("vaultWheel").classList.add("spun");
        removeItem("Vault Key");
        setSubtitle("Vault unlocked! Click VAULT HATCH again to enter Room 3.");
        narrate("The brass key turns and the wheel spins free. Click the Vault Hatch to enter Room 3.");
    } else {
        sfx.error();
        addThreat(10, "Heavy steel vault hatch. Needs a physical key.");
    }
});

document.getElementById("filingCabinet").addEventListener("click", () => {
    if (!state.cabinetSearched) {
        state.cabinetSearched = true;
        document.getElementById("cabDrawerTop").classList.add("open");
        addItem("Wiring Schematic", `Blueprint: set breakers to ${schematicText}.`);
        logClue("ROOM 03 — WIRING SCHEMATIC", `Set breakers SW1-SW4 to: ${schematicText}`);
        setSubtitle(`Open BREAKER PANEL and set switches to: ${schematicText}`);
        narrate("Found a laminated Wiring Schematic in the cabinet.");
    } else {
        sfx.click();
        narrate("Only blank maintenance logs left.");
    }
});

document.getElementById("fuseBox").addEventListener("click", () => {
    sfx.click();
    if (state.powerRestored) {
        narrate("The breaker panel is humming cleanly.");
        return;
    }
    document.getElementById("breakerFeedback").textContent = "";
    breakerModal.classList.remove("hidden");
});

document.querySelectorAll(".switch-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
        sfx.click();
        const idx = Number(btn.dataset.idx);
        state.switches[idx] = !state.switches[idx];
        btn.classList.toggle("active", state.switches[idx]);
        btn.querySelector("span").textContent = state.switches[idx] ? "ON" : "OFF";
        document.getElementById(`led${idx}`).classList.toggle("on", state.switches[idx]);
    });
});

document.getElementById("testPowerBtn").addEventListener("click", () => {
    const ok = state.switches.every((val, i) => val === run.breakerTarget[i]);
    if (ok) {
        sfx.unlock();
        state.powerRestored = true;
        breakerModal.classList.add("hidden");
        const fuseStatus = document.getElementById("fuseStatus");
        fuseStatus.textContent = "ONLINE";
        fuseStatus.classList.add("online");
        const gateSign = document.getElementById("gateSign");
        gateSign.textContent = "UNLOCKED";
        gateSign.classList.add("powered");
        document.getElementById("gateBars").classList.add("open");
        setSubtitle("Power restored! Click SURFACE EXIT to escape.");
        narrate("Generators came online. Power is back on the Surface Exit.");
    } else {
        sfx.error();
        addThreat(28);
        document.getElementById("breakerFeedback").textContent = "BREAKER TRIPPED — CHECK SCHEMATIC";
        breakerBox.classList.remove("shake");
        void breakerBox.offsetWidth;
        breakerBox.classList.add("shake");
    }
});

document.getElementById("closeBreaker").addEventListener("click", () => {
    sfx.click();
    breakerModal.classList.add("hidden");
});

document.getElementById("exitGate").addEventListener("click", () => {
    if (state.powerRestored) {
        sfx.unlock();
        clearInterval(state.timerId);
        const timeStr = document.getElementById("timerDisplay").textContent;
        const pct = Math.round(state.battery);
        const rank =
            state.mistakes === 0 && state.seconds < 180 ? "S" :
            state.mistakes <= 2 && state.seconds < 300 ? "A" :
            state.mistakes <= 5 ? "B" : "C";

        document.getElementById("victoryTag").textContent = `CASE #${run.seed} SOLVED // RANK ${rank}`;
        const summary = `Escaped all 3 rooms in ${timeStr} | Battery: ${pct}% | Strikes: ${state.strikes}/3 | Mistakes: ${state.mistakes} | Rank: ${rank} (Seed ${run.seed})`;
        document.getElementById("finalStats").textContent = summary;

        document.getElementById("copySummaryBtn").onclick = () => {
            navigator.clipboard?.writeText(`The Mystery Room // ${summary}`);
            document.getElementById("copySummaryBtn").textContent = "COPIED!";
        };

        document.getElementById("victoryOverlay").classList.remove("hidden");
    } else {
        sfx.error();
        addThreat(8, "Magnetic locks are holding the gate shut. Restore power first.");
    }
});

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
            setSubtitle("Door unlocked! Click EXIT DOOR again to enter Room 2.");
            narrate("ACCESS GRANTED. Click the Exit Door to move on.");
        } else {
            triggerWrongCode();
        }
    } else if (state.activeLock === "room2Box") {
        if (state.enteredCode === run.clockCode) {
            sfx.unlock();
            state.boxUnlocked = true;
            document.getElementById("boxStatus").textContent = "OPEN";
            document.getElementById("lockedBox").classList.add("opened");
            keypadModal.classList.add("hidden");
            addItem("Vault Key", "Heavy brass key. Equip it to unlock the Vault Hatch.");
            setSubtitle("Equip Vault Key, then click VAULT HATCH.");
            narrate("The strongbox popped open. Inside was a Vault Key.");
        } else {
            triggerWrongCode();
        }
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

function triggerWrongCode() {
    sfx.error();
    addThreat(25);
    keypadMessage.textContent = "INVALID CODE — NOISE +25%";
    state.enteredCode = "";
    codeDisplay.textContent = "----";
    keypadBox.classList.remove("shake");
    void keypadBox.offsetWidth;
    keypadBox.classList.add("shake");
}