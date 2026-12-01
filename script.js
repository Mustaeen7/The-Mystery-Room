
// =================================
// FIND HTML ELEMENTS
// =================================

const door = document.getElementById("door");
const desk = document.getElementById("desk");
const painting = document.getElementById("painting");

const message = document.getElementById("message");

const investigateButton =
    document.getElementById("investigate");

const keypadPanel =
    document.getElementById("keypadPanel");

const codeInput =
    document.getElementById("codeInput");

const submitCode =
    document.getElementById("submitCode");

const closeKeypad =
    document.getElementById("closeKeypad");

const keypadMessage =
    document.getElementById("keypadMessage");

const inventoryItems =
    document.getElementById("inventoryItems");

const itemDescription =
    document.getElementById("itemDescription");

// Room 2 elements
const room2 = document.getElementById("room2");
const room2Message = document.getElementById("room2Message");
const bookshelf = document.getElementById("bookshelf");
const lockedBox = document.getElementById("lockedBox");
const strangePainting = document.getElementById("strangePainting");


// =================================
// GAME PROGRESS
// =================================

let clueFound = false;
let doorUnlocked = false;
let deskSearched = false;


// =================================
// INVENTORY DATA
// =================================

const inventory = [];

function addItem(name, description) {

    const alreadyCollected = inventory.some(
        item => item.name === name
    );

    if (alreadyCollected) {
        return;
    }

    inventory.push({
        name: name,
        description: description
    });

    renderInventory();
}


function renderInventory() {

    inventoryItems.innerHTML = "";

    if (inventory.length === 0) {

        inventoryItems.innerHTML =
            '<p class="empty-inventory">Your inventory is empty.</p>';

        return;
    }

    inventory.forEach(function(item) {

        const button = document.createElement("button");

        button.className = "inventory-item";
        button.textContent = item.name;

        button.addEventListener("click", function() {

            itemDescription.textContent =
                item.description;

        });

        inventoryItems.appendChild(button);
    });
}


// =================================
// START INVESTIGATING
// =================================

investigateButton.addEventListener("click", function() {

    message.textContent =
        "Your investigation begins. Examine everything carefully.";

});


// =================================
// DESK INTERACTION
// =================================

desk.addEventListener("click", function() {

    if (!deskSearched) {

        deskSearched = true;

        addItem(
            "Old Note",
            "The note reads: 'The painting remembers what the room has forgotten.'"
        );

        message.textContent =
            "You search the desk and discover a folded note!";

    } else {

        message.textContent =
            "You've already searched this desk.";

    }

});


// =================================
// PAINTING INTERACTION
// =================================

painting.addEventListener("click", function() {

    clueFound = true;

    addItem(
        "Mysterious Code",
        "Four numbers are written behind the painting: 2741."
    );

    message.textContent =
        "Behind the painting, you discover the code: 2741.";

});


// =================================
// DOOR INTERACTION
// =================================

door.addEventListener("click", function() {

    if (doorUnlocked) {

        message.textContent =
            "The door is already unlocked!";

        return;
    }

    keypadPanel.style.display = "block";
    keypadMessage.textContent = "";
    codeInput.value = "";

});


// =================================
// KEYPAD SYSTEM
// =================================

submitCode.addEventListener("click", function() {

    if (!clueFound) {

        keypadMessage.textContent =
            "You haven't discovered the code yet!";

        return;
    }

    if (codeInput.value === "2741") {

        doorUnlocked = true;

        keypadMessage.textContent =
            "ACCESS GRANTED!";

        door.querySelector("span").textContent =
            "UNLOCKED";

        message.textContent =
            "You hear a click. The door is finally unlocked!";

        // Close the keypad
        keypadPanel.style.display = "none";

        // Hide Room 1
        document.querySelector(".room").style.display = "none";

        // Hide the Room 1 inventory
        document.getElementById("inventory").style.display = "none";

        // Show Room 2
        room2.style.display = "block";

    } else {

        keypadMessage.textContent =
            "INCORRECT CODE. TRY AGAIN.";

    }

});


// =================================
// CLOSE KEYPAD
// =================================

closeKeypad.addEventListener("click", function() {

    keypadPanel.style.display = "none";

});


// =================================
// ROOM 2 INTERACTIONS
// =================================

bookshelf.addEventListener("click", function() {

    room2Message.textContent =
        "Most of these books are covered in dust. One book seems to be missing.";

});


lockedBox.addEventListener("click", function() {

    room2Message.textContent =
        "The box is locked. You'll need to find its combination.";

});


strangePainting.addEventListener("click", function() {

    room2Message.textContent =
        "The painting shows a clock. The hands appear to point at 3:15.";

});
