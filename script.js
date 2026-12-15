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
    error() {
        this.playTone(150, "sawtooth", 0.25, 0.12);
    }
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
    timerId: null,
    equippedItem: null,
    activeLock: null, // "room1Door" or "room2Box"
    enteredCode: "",
    deskSearched: false,
    uvUsedOnPainting: false,
    room1Unlocked: false,
    bookshelfSearched: false,
    boxUnlocked: false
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

const inventory = [];

// =================================
// INITIALIZATION & TIMER
// =================================
document.getElementById("startBtn").addEventListener("click", () => {
    sfx.init();
    sfx.unlock();
    document.getElementById("introOverlay").classList.add("hidden");
    narrate("You are locked in a cold cell. Search the desk and walls with your flashlight.");
    state.timerId = setInterval(() => {
        state.seconds++;
        const mins = String(Math.floor(state.seconds / 60)).padStart(2, "0");
        const secs = String(state.seconds % 60).padStart(2, "0");
        document.getElementById("timerDisplay").textContent = `${mins}:${secs}`;
    }, 1000);
});

document.getElementById("audioToggle").addEventListener("click", (e) => {
    sfx.enabled = !sfx.enabled;
    e.target.textContent = sfx.enabled ? "🔊 SOUND ON" : "🔇 SOUND OFF";
});

// =================================
// FLASHLIGHT CURSOR TRACKING
// =================================
viewport.addEventListener("mousemove", (e) => {
    const rect = viewport.getBoundingClientRect();
    const x = e.clientX - rect.left;
    const y = e.clientY - rect.top;

    if (state.equippedItem === "UV Flashlight") {
        flashlight.style.background = `radial-gradient(circle 145px at ${x}px ${y}px, rgba(157, 78, 221, 0.25) 0%, rgba(18, 6, 32, 0.86) 65%, rgba(0, 0, 0, 0.97) 100%)`;
    } else {
        flashlight.style.background = `radial-gradient(circle 155px at ${x}px ${y}px, rgba(0, 0, 0, 0) 0%, rgba(0, 0, 0, 0.74) 65%, rgba(0, 0, 0, 0.96) 100%)`;
    }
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
            typeTimeout = setTimeout(type, 16);
        }
    }
    type();
}

// =================================
// INVENTORY & EQUIPPING SYSTEM
// =================================
function addItem(name, description) {
    if (inventory.some(item => item.name === name)) return;
    inventory.push({ name, description });
    sfx.pickup();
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
            if (state.equippedItem === item.name) {
                state.equippedItem = null;
            } else {
                state.equippedItem = item.name;
            }
            equippedBadge.textContent = `EQUIPPED: ${state.equippedItem ? state.equippedItem.toUpperCase() : "NONE"}`;
            itemDescEl.textContent = item.description;
            renderInventory();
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
        addItem(
            "UV Flashlight",
            "A heavy blacklight torch. Equip it to reveal hidden ink on surfaces."
        );
        addItem(
            "Folded Note",
            "Note: 'What is invisible in the light speaks clearly under violet.'"
        );
        narrate("You pried open the desk drawer! Found a UV Flashlight and a Folded Note.");
    } else {
        sfx.click();
        narrate("The desk drawer is empty now.");
    }
});

document.getElementById("painting").addEventListener("click", () => {
    if (state.equippedItem === "UV Flashlight") {
        state.uvUsedOnPainting = true;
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
        enterRoom2();
        return;
    }
    openKeypad("room1Door", "CELL DOOR KEYPAD", "Enter the 4-digit security PIN.");
});

function enterRoom2() {
    document.getElementById("room1Scene").classList.add("hidden");
    document.getElementById("room2Scene").classList.remove("hidden");
    document.getElementById("roomTitle").textContent = "ROOM 02: THE FORGOTTEN STUDY";
    narrate("You stepped into a dusty study. A heavy iron strongbox sits beside a vault hatch.");
}

// =================================
// ROOM 2 INTERACTIONS
// =================================
document.getElementById("bookshelf").addEventListener("click", () => {
    if (!state.bookshelfSearched) {
        state.bookshelfSearched = true;
        addItem(
            "Torn Page",
            "Riddle: 'Ignore the red hand of urgency. Read the hour and minute where time froze.'"
        );
        narrate("A leather journal slipped out of the shelf. You found a Torn Page with a riddle!");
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

document.getElementById("finalDoor").addEventListener("click", () => {
    if (state.equippedItem === "Vault Key") {
        sfx.unlock();
        clearInterval(state.timerId);
        const timeStr = document.getElementById("timerDisplay").textContent;
        document.getElementById("finalStats").textContent =
            `You unlocked the vault hatch in ${timeStr} with ${inventory.length} clues recovered.`;
        document.getElementById("victoryOverlay").classList.remove("hidden");
    } else {
        sfx.error();
        narrate("A massive steel vault hatch. It requires a heavy physical key to turn the wheel.");
    }
});

// =================================
// INTERACTIVE KEYPAD SYSTEM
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

document.querySelectorAll(".num-btn[data-num]").forEach(btn => {
    btn.addEventListener("click", () => {
        if (state.enteredCode.length < 4) {
            sfx.click();
            state.enteredCode += btn.dataset.num;
            codeDisplay.textContent = state.enteredCode.padEnd(4, "-");
        }
    });
});

document.getElementById("clearCode").addEventListener("click", () => {
    sfx.click();
    state.enteredCode = "";
    codeDisplay.textContent = "----";
    keypadMessage.textContent = "";
});

document.getElementById("submitCode").addEventListener("click", () => {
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
            addItem(
                "Vault Key",
                "A heavy brass master key engraved with a skull. Equip it to unlock the Vault Hatch."
            );
            narrate("The strongbox popped open! Inside was a heavy brass Vault Key.");
        } else {
            triggerWrongCode();
        }
    }
});

function triggerWrongCode() {
    sfx.error();
    keypadMessage.textContent = "INVALID CODE";
    state.enteredCode = "";
    codeDisplay.textContent = "----";
    keypadBox.classList.remove("shake");
    void keypadBox.offsetWidth; // trigger reflow
    keypadBox.classList.add("shake");
}

document.getElementById("closeKeypad").addEventListener("click", () => {
    sfx.click();
    keypadModal.classList.add("hidden");
});