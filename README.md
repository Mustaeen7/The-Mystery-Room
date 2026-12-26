THE MYSTERY ROOM. Phantom
An HTML5 browser game comprising six areas which separate you from exiting. A red eyed stalker listens for and reacts to both sound and light as well as your errors.

Controls
Point with mouse to direct light/UV.
F extinguish light/hide (silences stalker and speeds up sound dissipation).
J open/close Case Journal.
P/Esc pause (pauses time, battery consumption and sound).
Click items to select. Double click ‘9V Battery’ (or click ‘USE ITEM’) to restore to 100% charge.

Seeds & Replaying
Each game creates a unique 6 figure seed (?seed=XXXXXX) which is checked upon initialisation using verifyRunSeed().
Game codes, clock positions, 4 way switches and 5 bus relays (and reversed 5bus emergency bus in Room 06) are all calculated from this seed.
Both Game Over and Victory displays provide options to replay (Replay Seed), share (Share Seed) and copy (Copy Run Summary with automatic clipboard copy and 2 second reset).
Sound & Stalker

Using the Web Audio API, sound comprises low frequency ‘rumble’, interface sounds and a 3 part stalker breathing/pulse which speeds up  with ‘bobbles’ in Stages 2 and 3. Rooms 04 06 also impose increased battery consumption and area specific sound loss. Rooms 05 06 also feature emergency lights. Room 06 has a 2 part airlock – first entering a Purge code then reversing the 5 bus Emergency Synchronisation to exit to the surface.

Hack Club Building Phantom
140+ hours over 40 days.
Developed functionality in the following order: light/UV; Case Journal and hitting/Game Over; stalker and sound pulses; 6 areas and seeds; and finally, Room 06’s bus, moods and stalker fear.