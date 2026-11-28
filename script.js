
// FIND HTML ELEMENTS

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


// GAME PROGRESS

let clueFound = false;
let doorUnlocked = false;


// START INVESTIGATING BUTTON

investigateButton.addEventListener("click", function() {

    message.textContent =
        "Your investigation begins. Examine the objects in this room.";

});


// DESK INTERACTION

desk.addEventListener("click", function() {

    message.textContent =
        "You examine the desk. It looks old and dusty.";

});


// PAINTING INTERACTION

painting.addEventListener("click", function() {

    clueFound = true;

    message.textContent =
        "You move the painting. Behind it, you discover the code: 2741.";

});


// DOOR INTERACTION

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


// SUBMIT ACCESS CODE

submitCode.addEventListener("click", function() {

    if (!clueFound) {

        keypadMessage.textContent =
            "You haven't discovered the clue yet!";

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

    } else {

        keypadMessage.textContent =
            "INCORRECT CODE. TRY AGAIN.";

    }

});


// CLOSE KEYPAD

closeKeypad.addEventListener("click", function() {

    keypadPanel.style.display = "none";

});
