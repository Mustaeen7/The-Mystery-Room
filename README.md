The Mystery Room

Hey, this is my little escape room game built for Hack Club Phantom. I didn't use any game engines or external images, just plain HTML, CSS, and JavaScript.

You wake up stuck in a dark room with a flashlight that slowly loses battery. You have to move your mouse around to see, click on stuff to find clues, and figure out how to get out.

The Rooms

There are 3 rooms right now:

Holding Cell: Find a UV light so you can actually read the hidden code on the painting.

Forgotten Study: A clock riddle, a locked box, and a spare 9V battery (double-click it in your inventory when your light starts getting dim).

Circuit Archive: Flip the breaker switches in the right order to turn the power back on and open the exit gate.

Stuff in the game

Flashlight follows your cursor (and turns purple when you equip the UV light)

Battery slowly drains over time

You can use your actual keyboard for the keypads (numbers, Backspace, Enter, Esc)

Sound effects are made directly with the Web Audio API, so no mp3 files needed

How to play

Just download the repo or clone it:

git clone https://github.com/Mustaeen7/The-Mystery-Room.git


Then open index.html in your browser and hit WAKE UP. Click items in your inventory to equip them, and double-click the battery to recharge.

Files

index.html - the page layout and popups

style.css - styling and the flashlight effect

script.js - all the game logic and sound

If something breaks or you find a bug, let me know. Have fun.
