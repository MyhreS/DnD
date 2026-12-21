// This data is independent of any player, project or saved campaign.
export { journal } from "./journal.mjs";
export const title = "The Last Ferry · Test";
export const bestiary = [
  ["Cable Leech", 8, 11, 7, true,
    "A tooth-ring on the guide cable. Recoils from flame.",
    "Open with a tug on the rope. Go for the lantern hand next. When bloodied, cling to the boat. Let the hunter burn it loose or return it to deep water."],
  ["Silt Bailiff", 13, 14, 18, false,
    "A drowned officer in a coat of clay tablets.",
    "Demands a toll before it strikes. A receipt buys one safe passage. It cannot climb out of the shadow of the bridge."],
  ["Toll Hound", 16, 12, 10, true,
    "An iron muzzle filled with copper pennies.",
    "Follow the sound of loose coins. A thrown purse divides the pack for one turn. When the last bailiff falls it runs to the nearest shore."],
  ["Gutter Wisp", 19, 10, 5, true,
    "A guttering blue light with a child's laugh.",
    "Draw the boat off course. If a hunter covers the lantern, the wisp points down at the submerged ladder. Never attack the same hunter twice."],
  ["Bell Diver", 11, 14, 23, false,
    "A brass diving helmet. Someone is tapping against the inside.",
    "Guard the brake and throw intruders toward the stair. A reply in the masons' tapping code ends the struggle. The helmet is full of flood water."],
  ["Reed Widow", 14, 13, 14, false,
    "An empty coat stuffed with eelgrass and twine.",
    "Pin a sleeve to a bollard and drag the boat toward the reeds. Cutting the twine breaks the coat apart. Reveal the path to the service hatch afterward."],
  ["Floodgate Porter", 6, 16, 28, true,
    "A stone giant carrying the missing half of the arch.",
    "It takes one turn to wind up each blow. Show the hunters exactly where it will land. A hunter can guide the blow into the locked hatch."],
  ["Keeper of the Seventh Fare", 15, 15, 34, false,
    "A column of black water that wears the face of its next passenger.",
    "Claim one name each round. The victim hears a familiar voice from below. Returning a fare frees a name. Expose the chain at half health and offer one last bargain."],
].map(([name, initiative, ac, maxHp, revealHp, note, tactics]) => ({
  name, initiative, ac, maxHp, hideHp: !revealHp, hideStats: false, note, tactics, archived: false,
}));

export const plans = [
  ["01 · Something on the line", ["Cable Leech"],
    "One hunter. Try the turn order, a condition and a little damage. A hot lantern ends the fight without a kill. Let the hunter find the strip of grey cloth."],
  ["02 · Under the broken span", ["Silt Bailiff", "Toll Hound", "Toll Hound"],
    "Two or three hunters. The hounds flank the boat. Offer a way past by showing the receipt. With one hunter, take out one hound before starting."],
  ["03 · Turn the brake", ["Bell Diver", "Gutter Wisp", "Gutter Wisp"],
    "A fight with a second objective. Have someone keep hold of the brake for two rounds. The wisps vanish once the bell is still."],
  ["04 · The last fare", ["Keeper of the Seventh Fare", "Reed Widow"],
    "The final crossing. Return the coins and read the names for a peaceful escape. If fighting solo, leave the Keeper alone and give Oren the chain."],
  ["05 · The hard way in", ["Floodgate Porter", "Cable Leech"],
    "Optional route if the key is lost. Draw the Porter into striking the hatch. The leech can be used as bait. End as soon as the men have a way out."],
].map(([title, foes, notes]) => ({ title, foes, notes }));

// Files sit outside the public app. Only the DM's own library can load them.
export const library = [
  ["Lantern Quay", "Places", "image/webp", "media/landing.webp"],
  ["Lowmere · Ferry chart", "Maps and clues", "image/webp", "media/map.webp"],
  ["Unsigned toll receipt", "Maps and clues", "image/webp", "media/receipt.webp"],
  ["The Last Ferry · DM guide", "DM reference", "application/pdf", "media/last-ferry.pdf"],
  ["Rain at Lantern Quay", "Places", "video/mp4", "media/storm.mp4"],
  ["Water beneath the quay", "Ambience", "audio/mpeg", "media/water.mp3"],
  ["Night crossing", "Music", "audio/mpeg", "media/crossing.mp3"],
  ["Single toll", "Effects", "audio/mpeg", "media/toll.mp3"],
  ["Six replies", "Effects", "audio/mpeg", "media/knocks.mp3"],
  ["Black Abbey", "Places", "image/webp", "../../public/world/chapel.webp"],
  ["The masons’ archive", "Places", "image/webp", "../../public/world/archive.webp"],
  ["High road to Lowmere", "Places", "image/webp", "../../public/world/citadel.webp"],
];
