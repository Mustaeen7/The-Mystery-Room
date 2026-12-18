// =================================
// PROCEDURAL WEB AUDIO ENGINE
// =================================
class SoundEngine {
    constructor() {
        this.ctx = null;
        this.enabled = true;
    }

    init() {
        if (!this.ctx) {
            this.ctx = new (window.AudioContext || window.webkitAudioContext)();
        }
        if (this.ctx.state === "suspended") {
            this.ctx.resume();
        }
    }

    playTone(freq, type = "sine", duration = 0.15, vol = 0.1) {
        if (!this.enabled || !this.ctx) return;
        const osc = this.ctx.createOscillator();
        const gain = this.ctx.createGain();
        osc.type = type;
        osc.frequency.setValueAtTime(freq, this.ctx.currentTime);
        gain.gain.setValueAtTime(vol, this.ctx.currentTime);
        gain.gain.exponentialRampToValueAtTime(0.001, this.ctx.currentTime + duration);
        osc.connect(gain);
        gain.connect(this.ctx.destination);
        osc.start();
        osc.stop(this.ctx.currentTime + duration);
    }

    click() { this.playTone(520, "triangle", 0.06, 0.08); }
    pickup() {
        this.playTone(440, "sine", 0.12, 0.1);
        setTimeout(() => this.playTone(660, "sine", 0.18, 0.1), 90);
    }
    error() { this.playTone(150, "sawtooth", 0.25, 0.12); }
    unlock() {
        this.playTone(330, "triangle", 0.15, 0.12);
        setTimeout(() => this.playTone(440, "triangle", 0.15, 0.12), 110);
        setTimeout(() => this.playTone(587, "triangle", 0.3, 0.14), 220);
    }
}

const sfx = new SoundEngine();

// =================================
// GAME STATE & ELEMENTS
// =================================
const state = {
    seconds: 0,
    battery: 100,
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
    powerRestored: false
};

const viewport = document.getElementById("viewport");
const flashlight = document.getElementById("flashlight");
const messageEl = document.getElementById("message");
const inventoryItemsEl = document.getElementById("inventoryItems");
const itemDescEl = document.getElementById("itemDescription");
const equippedBadge = document.getElementById("equippedBadge");

const keypadModal = document.getElementById("keypadModal");
const keypadBox = document.getElementById("keypadBox");
const codeDisplay = document.getElementById("codeDisplay");
const keypadMessage = document.getElementById("keypadMessage");
const breakerModal = document.getElementById("breakerModal");

const inventory = [];

// =================================
// INITIALIZATION, TIMER & BATTERY
// =================================
document.getElementById("startBtn").addEventListener("click", () => {
    sfx.init();
    sfx.unlock();
    document.getElementById("introOverlay").classList.add("hidden");
    narrate("You are locked in a cold cell. Search the desk and walls before your battery dies.");
    state.timerId = setInterval(() => {
        state.seconds++;
        const mins = String(Math.floor(state.seconds / 60)).padStart(2, "0");
        const secs = String(state.seconds % 60).padStart(2, "0");
        document.getElementById("timerDisplay").textContent = `${mins}:${secs}`;

        // Drain battery slowly (0.5% per second -> ~3.3 mins per full charge)
        if (state.battery > 12) {
            state.battery = Math.max(12, state.battery - 0.5);
            updateBatteryUI();
            updateFlashlight();
        }
    }, 1000);
});

function updateBatteryUI() {
    const pct = Math.round(state.battery);
    const fill = document.getElementById("batteryFill");
    fill.style.width = `${pct}%`;
    fill.style.background = pct > 50 ? "#4caf50" : pct > 25 ? "#ffb74d" : "#e05252";
    document.getElementById("batteryText").textContent = `${pct}%`;
}

document.getElementById("audioToggle").addEventListener("click", (e) => {
    sfx.enabled = !sfx.enabled;
    e.target.textContent = sfx.enabled ? "🔊 ON" : "🔇 OFF";
});

// =================================
// FLASHLIGHT CURSOR TRACKING
// =================================
function updateFlashlight() {
    const radius = Math.max(55, (state.battery / 100) * 165);
    const x = state.mouseX;
    const y = state.mouseY;

    if (state.equippedItem === "UV Flashlight") {
        flashlight.style.background = `radial-gradient(circle ${radius}px at ${x}px ${y}px, rgba(157, 78, 221, 0.25) 0%, rgba(18, 6, 32, 0.86) 65%, rgba(0, 0, 0, 0.97) 100%)`;
    } else {
        flashlight.style.background = `radial-gradient(circle ${radius}px at ${x}px ${y}px, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.74) 65%, rgba(0, 0, 0, 0.96) 100%)`;
    }
}

viewport.addEventListener("mousemove", (e) => {
    const rect = viewport.getBoundingClientRect();
    state.mouseX = e.clientX - rect.left;
    state.mouseY = e.clientY - rect.top;
    updateFlashlight();
});

// =================================
// TYPEWRITER NARRATION
// =================================
let typeTimeout;
function narrate(text) {
    clearTimeout(typeTimeout);
    messageEl.textContent = "";
    let i = 0;
    function type() {
        if (i < text.length) {
            messageEl.textContent += text.charAt(i);
            i++;
            typeTimeout = setTimeout(type, 15);
        }
    }
    type();
}

// =================================
// INVENTORY & EQUIPPING SYSTEM
// =================================
function addItem(name, description, consumable = false) {
    if (inventory.some(item => item.name === name)) return;
    inventory.push({ name, description, consumable });
    sfx.pickup();
    renderInventory();
}

function removeItem(name) {
    const idx = inventory.findIndex(item => item.name === name);
    if (idx !== -1) inventory.splice(idx, 1);
    if (state.equippedItem === name) {
        state.equippedItem = null;
        equippedBadge.textContent = "EQUIPPED: NONE";
    }
    renderInventory();
}

function renderInventory() {
    inventoryItemsEl.innerHTML = "";
    if (inventory.length === 0) {
        inventoryItemsEl.innerHTML = '<p class="empty-inventory">No items collected yet.</p>';
        return;
    }

    inventory.forEach(item => {
        const btn = document.createElement("button");
        btn.className = "inventory-item";
        if (state.equippedItem === item.name) btn.classList.add("equipped");
        btn.textContent = item.name;

        btn.addEventListener("click", () => {
            sfx.click();
            state.equippedItem = state.equippedItem === item.name ? null : item.name;
            equippedBadge.textContent = `EQUIPPED: ${state.equippedItem ? state.equippedItem.toUpperCase() : "NONE"}`;
            itemDescEl.textContent = item.description;
            updateFlashlight();
            renderInventory();
        });

        btn.addEventListener("dblclick", () => {
            if (item.name === "9V Battery") {
                sfx.unlock();
                state.battery = 100;
                updateBatteryUI();
                updateFlashlight();
                removeItem("9V Battery");
                narrate("Fresh battery installed! Your flashlight beam is back at 100%.");
            }
        });

        inventoryItemsEl.appendChild(btn);
    });
}

// =================================
// ROOM 1 INTERACTIONS
// =================================
document.getElementById("desk").addEventListener("click", () => {
    if (!state.deskSearched) {
        state.deskSearched = true;
        addItem("UV Flashlight", "A heavy blacklight torch. Equip it to reveal hidden ink on surfaces.");
        addItem("Folded Note", "Note: 'What is invisible in normal light speaks clearly under violet.'");
        narrate("You pried open the desk drawer! Found a UV Flashlight and a Folded Note.");
    } else {
        sfx.click();
        narrate("The desk drawer is empty now.");
    }
});

document.getElementById("painting").addEventListener("click", () => {
    if (state.equippedItem === "UV Flashlight") {
        document.getElementById("uvSecret").classList.add("revealed");
        sfx.unlock();
        narrate("Under the UV beam, glowing purple digits appear on the canvas: 2741!");
    } else {
        sfx.click();
        narrate("An old oil painting. Strange smudges cover the canvas, unreadable in normal light.");
    }
});

document.getElementById("door").addEventListener("click", () => {
    sfx.click();
    if (state.room1Unlocked) {
        document.getElementById("room1Scene").classList.add("hidden");
        document.getElementById("room2Scene").classList.remove("hidden");
        document.getElementById("roomTitle").textContent = "ROOM 02: THE FORGOTTEN STUDY";
        narrate("You stepped into a dusty study. A heavy iron strongbox sits beside a vault hatch.");
        return;
    }
    openKeypad("room1Door", "CELL DOOR KEYPAD", "Enter the 4-digit security PIN.");
});

// =================================
// ROOM 2 INTERACTIONS
// =================================
document.getElementById("bookshelf").addEventListener("click", () => {
    if (!state.bookshelfSearched) {
        state.bookshelfSearched = true;
        addItem("Torn Page", "Riddle: 'Ignore the red hand of urgency. Read the hour and minute where time froze.'");
        addItem("9V Battery", "A fresh lithium battery. Double-click it in your inventory to recharge your flashlight.", true);
        narrate("Found a Torn Page tucked in a journal—and a spare 9V Battery behind the books!");
    } else {
        sfx.click();
        narrate("Just rows of decayed encyclopedias. Nothing else is hidden here.");
    }
});

document.getElementById("strangePainting").addEventListener("click", () => {
    sfx.click();
    narrate("A circular clock portrait. Both gold hands point to 3 (03:15), while a red hand points to 9.");
});

document.getElementById("lockedBox").addEventListener("click", () => {
    sfx.click();
    if (state.boxUnlocked) {
        narrate("The iron strongbox is open and empty.");
        return;
    }
    openKeypad("room2Box", "STRONGBOX COMBINATION", "Enter the 4-digit time code (HHMM).");
});

document.getElementById("vaultDoor").addEventListener("click", () => {
    if (state.vaultUnlocked) {
        document.getElementById("room2Scene").classList.add("hidden");
        document.getElementById("room3Scene").classList.remove("hidden");
        document.getElementById("roomTitle").textContent = "ROOM 03: THE CIRCUIT ARCHIVE";
        narrate("You climbed through the vault into an electrical archive room. The exit gate has no power.");
        return;
    }

    if (state.equippedItem === "Vault Key") {
        sfx.unlock();
        state.vaultUnlocked = true;
        removeItem("Vault Key");
        narrate("The brass key turns with a heavy clunk! Click the Vault Hatch again to enter Room 3.");
    } else {
        sfx.error();
        narrate("A massive steel vault hatch. It requires a heavy physical key to turn the wheel.");
    }
});

// =================================
// ROOM 3 INTERACTIONS
// =================================
document.getElementById("filingCabinet").addEventListener("click", () => {
    if (!state.cabinetSearched) {
        state.cabinetSearched = true;
        addItem(
            "Wiring Schematic",
            "Blueprint: 'To route main power to the exit gate, set breakers to: ON - OFF - ON - ON.'"
        );
        narrate("You pulled open the steel cabinet and found a laminated Wiring Schematic!");
    } else {
        sfx.click();
        narrate("Only blank maintenance logs remain in the cabinet.");
    }
});

document.getElementById("fuseBox").addEventListener("click", () => {
    sfx.click();
    if (state.powerRestored) {
        narrate("The breaker panel is humming cleanly—main power is online.");
        return;
    }
    document.getElementById("breakerFeedback").textContent = "";
    breakerModal.classList.remove("hidden");
});

document.querySelectorAll(".switch-btn").forEach(btn => {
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
    // Solution: ON, OFF, ON, ON
    const [s0, s1, s2, s3] = state.switches;
    if (s0 && !s1 && s2 && s3) {
        sfx.unlock();
        state.powerRestored = true;
        breakerModal.classList.add("hidden");
        const fuseStatus = document.getElementById("fuseStatus");
        fuseStatus.textContent = "ONLINE";
        fuseStatus.classList.add("online");
        const gateSign = document.getElementById("gateSign");
        gateSign.textContent = "UNLOCKED";
        gateSign.classList.add("powered");
        narrate("Generators roar to life! Power has been restored to the Surface Exit gate.");
    } else {
        sfx.error();
        document.getElementById("breakerFeedback").textContent = "BREAKER TRIPPED — CHECK SCHEMATIC";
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
        document.getElementById("finalStats").textContent =
            `You escaped all 3 rooms in ${timeStr} with ${Math.round(state.battery)}% flashlight battery remaining.`;
        document.getElementById("victoryOverlay").classList.remove("hidden");
    } else {
        sfx.error();
        narrate("Heavy magnetic locks hold the surface gate shut. Restore power at the breaker panel first.");
    }
});

// =================================
// INTERACTIVE KEYPAD SYSTEM + KEYBOARD
// =================================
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
        if (state.enteredCode === "2741") {
            sfx.unlock();
            state.room1Unlocked = true;
            const status = document.getElementById("doorLockStatus");
            status.textContent = "OPEN";
            status.classList.add("unlocked");
            keypadModal.classList.add("hidden");
            narrate("ACCESS GRANTED! The heavy bolts retract. Click the Exit Door to proceed.");
        } else {
            triggerWrongCode();
        }
    } else if (state.activeLock === "room2Box") {
        if (state.enteredCode === "0315") {
            sfx.unlock();
            state.boxUnlocked = true;
            document.getElementById("boxStatus").textContent = "OPEN";
            keypadModal.classList.add("hidden");
            addItem("Vault Key", "A heavy brass master key engraved with a skull. Equip it to unlock the Vault Hatch.");
            narrate("The strongbox popped open! Inside was a heavy brass Vault Key.");
        } else {
            triggerWrongCode();
        }
    }
}

document.querySelectorAll(".num-btn[data-num]").forEach(btn => {
    btn.addEventListener("click", () => appendDigit(btn.dataset.num));
});

document.getElementById("clearCode").addEventListener("click", clearDigits);
document.getElementById("submitCode").addEventListener("click", submitDigits);
document.getElementById("closeKeypad").addEventListener("click", () => {
    sfx.click();
    keypadModal.classList.add("hidden");
});

document.addEventListener("keydown", (e) => {
    if (!keypadModal.classList.contains("hidden")) {
        if (e.key >= "0" && e.key <= "9") appendDigit(e.key);
        else if (e.key === "Backspace" || e.key === "Delete") clearDigits();
        else if (e.key === "Enter") submitDigits();
        else if (e.key === "Escape") keypadModal.classList.add("hidden");
    } else if (!breakerModal.classList.contains("hidden") && e.key === "Escape") {
        breakerModal.classList.add("hidden");
    }
});

function triggerWrongCode() {
    sfx.error();
    keypadMessage.textContent = "INVALID CODE";
    state.enteredCode = "";
    codeDisplay.textContent = "----";
    keypadBox.classList.remove("shake");
    void keypadBox.offsetWidth;
    keypadBox.classList.add("shake");
}