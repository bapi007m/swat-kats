import type { Shot } from "./cine"; import type { Theme } from "./score"; import type { AirId } from "./air"; import type { RideId } from "./ride";

export interface Chapter { id: string; name: string; ride: string; place: string; goal: string; music: Theme; par: number; play: { air: AirId } | { ride: RideId } | { dig: true }; before: Shot[]; after: Shot[] }
/** At home they are Chance and Jake; masks on, they are the SWAT Kats, T-Bone and Razor. */
const duo: Shot["cast"] = [["chance", -1.4, 5.5, -2.5], ["jake", 1.3, 5.2, 2.5]], kats: Shot["cast"] = [["tbone", -1.4, 5.5, -2.5], ["razor", 1.3, 5.2, 2.5]], pier: Shot["cast"] = [["jake", -1.1, -5, -1.3], ["ines", 0.9, -5.4, 1.3]], coven: Shot["cast"] = [["tallow", 0, 3.6, 0], ["thrum", -3.6, 0.6, -1.1], ["sedge", 3.7, 0.4, 1.1], ["pleat", 2.2, -3.3, 2.5]];
export const CHAPTERS: Chapter[] = [
  { id: "scrap", name: "Nobody's Scrap", ride: "Cyclotron motorcycle", place: "Megakat City · morning", goal: "Ride across the city and salvage five parts for the jet.", music: "ride", par: 5000, play: { ride: "scrap" },
    before: [
      { set: "city", cam: [-900, 420, 2300], to: [-200, 300, 1500], look: [0, 60, 0], who: "narrator", text: "Megakat City. Two million souls, one great harbour, and the kindest city on the whole of the coast.", music: "wonder" },
      { set: "city", cam: [-1760, 170, 1180], to: [-1900, 120, 960], look: [-2500, 10, 250], who: "narrator", text: "Airships overhead and airliners by the hour. Bullet trains that never run late. Ships from every port there is." },
      { set: "city", cam: [2300, 160, 600], to: [2350, 110, 150], look: [1950, 10, -150], who: "narrator", text: "And out on the rocks, for two hundred years, one flame that was never allowed to go out." },
      { set: "storm", cam: [190, 14, 150], to: [150, 10, 130], look: [0, 40, 0], flash: true, who: "narrator", text: "Until the night it did.", music: "dread", dur: 5 },
      { set: "storm", cam: [130, 6, 128], to: [122, 8, 120], look: [138, 8, 82], flash: true, who: "tam", text: "Forty passengers, one brother's birthday cake, and weather like a slammed door. Skerry Light dead ahead. We're all right." },
      { set: "storm", cam: [40, 30, 60], to: [28, 40, 42], look: [0, 64, 0], flash: true, cue: "lightout", dur: 4.6 },
      { set: "storm", cam: [-46, 10, 30], to: [-38, 9.6, 26], look: [-24, 10.5, 14], flash: true, cue: "shadow", fov: 30, who: "narrator", text: "No one saw who was standing on the rocks. No one ever does, in the dark." },
      { set: "storm", cam: [96, 60, 110], to: [84, 52, 96], look: [60, 46, 60], flash: true, cue: "glider", who: "chance", text: "Tam! TAM! Somebody light the light! Why won't somebody light the light?" },
      { set: "storm", cam: [160, 20, 130], to: [170, 26, 140], look: [118, 6, 72], flash: true, cue: "signal sink", who: "tam", text: "To anyone who can see this lamp. Rocks to port. Follow my light. Follow my light." },
      { set: "yard", cam: [5, 3.2, 14], to: [2.4, 2.8, 11.4], look: [0, 1.9, 5], cast: duo, who: "narrator", text: "Ten years on. Breakers' Cove, where old ships come to be taken apart.", music: "home" },
      { set: "yard", cam: [2.4, 2.3, 9.4], look: [-1.3, 2.1, 5.5], fov: 30, who: "chance", text: "They call it scrap. I call it a jet that hasn't been introduced to itself yet." },
      { set: "yard", cam: [-2.2, 2.3, 9.4], look: [1.2, 2.2, 5.2], fov: 30, who: "jake", text: "I mended that lighthouse, buddy. The week before. I have checked those sums every night for ten years." },
      { set: "yard", cam: [2.4, 2.3, 9.4], look: [-1.3, 2.1, 5.5], fov: 28, who: "chance", text: "Then stop checking sums and hand me the motorcycle keys. This city needs somebody watching over it in the dark." },
      { set: "yard", cam: [0.5, 2.5, -0.4], to: [0.3, 2.4, 0.3], look: [0, 1.75, 5.4], fov: 40, cast: [["tbone", -0.95, 5.5, 0.15], ["razor", 0.95, 5.2, -0.15]], who: "razor", text: "Masks on, then. Nobody can know it's the two of us from the salvage yard. By day, Chance and Jake. By night..." },
      { set: "yard", cam: [0, 2.0, 0.6], look: [0, 1.75, 5.4], fov: 40, armed: true, cast: [["tbone", -0.95, 5.5, 0.3], ["razor", 0.95, 5.2, -0.3]], who: "tbone", text: "The SWAT Kats. T-Bone flies, Razor never misses. Let's hit it, buddy!" } ],
    after: [
      { set: "yard", cam: [16, 5, 8], to: [12, 4, 6], look: [0, 3, -8], build: [0.02, 0.3], who: "narrator", text: "Night one. Three bolts, one burned paw, and an argument about soup.", music: "home" },
      { set: "yard", cam: [-15, 7, 4], to: [-12, 4, 1], look: [0, 3, -8], build: [0.3, 0.55], who: "narrator", text: "Night sixty. The wings went on. The wings fell off. The wings went on." },
      { set: "yard", cam: [10, 2, 6], to: [6, 2.4, 4], look: [0, 3.4, -7], build: [0.55, 0.8], who: "jake", text: "Turbine from an airliner. Glass from a stadium. Fins off a train. She's half the city, this one." },
      { set: "yard", cam: [-6, 3, 7], to: [-3, 3.4, 5], look: [0, 4, -4], build: [0.8, 0.99], who: "chance", text: "And the gold in those intakes is the Marigold's. She goes home every time we do." },
      { set: "yard", cam: [15, 4.4, 9], to: [11, 3.4, 11], look: [0, 3.2, -7], build: [1, 1], cast: [["chance", 4.6, 3.6, -0.4], ["jake", 6.6, 3.9, -0.3]], who: "jake", text: "Three hundred and eleven nights. What do we call her?" },
      { set: "yard", cam: [2.4, 2.6, 0.4], to: [2.9, 2.6, 0.6], look: [4.8, 2.1, 3.6], fov: 34, build: [1, 1], who: "chance", text: "Tam had a kite he called Turbokat. He said a cat can see in the dark, and a fast one can catch it." } ] },
  { id: "wings", name: "First Wings", ride: "Turbokat jet", place: "Over the city · golden hour", goal: "Test-fly the Turbokat, then face Dr. Thrum's flying orchestra.", music: "sky", par: 7000, play: { air: "wings" },
    before: [
      { set: "yard", cam: [9, 3, 5], to: [6, 2.6, 7], look: [0, 3.4, -7], build: [1, 1], who: "tbone", text: "I fly. You pick the missiles. If I scream, that's just steering.", music: "home" },
      { set: "yard", cam: [-13, 2.4, 5], to: [-10, 2.6, 2], look: [0, 3.4, -8], build: [1, 1], who: "razor", text: "Four kinds. SEEKERS for the quick ones, HAMMER for armour, HAIL for swarms, HUSH for shields. I'll shout when one suits." },
      { set: "lair", cam: [-5.4, 2.6, -3.4], to: [-4.9, 2.5, -2.6], look: [-3.6, 2.1, 0.6], fov: 34, cast: coven, who: "thrum", text: "I built the finest concert hall in the world. On opening night, the crowd talked. All the way through.", music: "dread" },
      { set: "lair", cam: [-5, 2.3, -2.2], to: [-4.6, 2.3, -1.6], look: [-3.6, 2.3, 0.6], fov: 22, who: "thrum", text: "So I am going to make the whole city hush." } ],
    after: [
      { set: "pier", cam: [5, 2.6, 2], to: [3, 2.5, 0.4], look: [0, 1.9, -5], cast: pier, who: "narrator", text: "That evening, Jake went to return a condemned crane cable. No mask, no jet. He had no need to go. He had ironed a shirt.", music: "love" },
      { set: "pier", cam: [-2.6, 2.5, -8.2], look: [0.9, 2.2, -5.4], fov: 28, who: "ines", text: "You're the lighthouse fitter. I'm the deck officer who rowed eleven people off the Marigold. I've wondered about you for ten years." },
      { set: "pier", cam: [2.8, 2.6, -8], look: [-1.1, 2.3, -5], fov: 28, who: "jake", text: "I've still got your whistle. It washed up in the cove. I never... I didn't know how to bring it back." } ] },
  { id: "fox", name: "The Paper Fox", ride: "Cyclotron motorcycle", place: "City centre · Lantern Night eve", goal: "Chase the shape-folding trickster Pleat through the streets.", music: "ride", par: 6000, play: { ride: "fox" },
    before: [
      { set: "citynight", cam: [420, 160, 900], to: [260, 110, 700], look: [0, 90, 0], who: "narrator", text: "One night before the Lantern Festival, every paper decoration in the city got up and walked away.", music: "wonder" },
      { set: "lair", cam: [4.6, 2.3, -6.2], to: [4, 2.2, -5.8], look: [2.2, 1.9, -3.3], fov: 32, cast: [["tallow", 0, 3.6, 0], ["pleat", 2.2, -3.3, -0.6]], who: "pleat", text: "I can be a crane! I can be a castle! I can be nobody at all! What I can't be, candle-maker, is ME. You said you'd fix that.", music: "dread" },
      { set: "lair", cam: [0.6, 2.5, -1.8], to: [0.3, 2.4, -0.6], look: [0, 2.3, 3.6], fov: 32, who: "tallow", text: "And so I shall. When the great candle is lit. Go and keep those two busy, there's a good shape." } ],
    after: [
      { set: "yard", cam: [5, 3, 13], to: [3.4, 2.8, 11], look: [0, 1.9, 5], cast: [...kats!, ["pleat", 0, 4, 3.1]], who: "pleat", text: "He took it, you know. The lighthouse flame. He cupped it in his hands like a baby bird and it went out everywhere else.", music: "dread" },
      { set: "yard", cam: [-2.2, 2.3, 9.4], look: [1.2, 2.2, 5.2], fov: 26, who: "razor", text: "It wasn't my sums. Ten years. It was never my sums." },
      { set: "yard", cam: [2.4, 2.3, 9.4], look: [-1.3, 2.1, 5.5], fov: 26, who: "tbone", text: "It was never your fault. I should have said that years ago, whether I knew it or not." } ] },
  { id: "marsh", name: "Lantern Marsh", ride: "Hovertron hovercraft", place: "The marsh · dusk", goal: "Rescue four stranded crews and sink Baron Sedge's gunboat.", music: "marsh", par: 8000, play: { ride: "marsh" },
    before: [
      { set: "lair", cam: [5.6, 2.8, -3.2], to: [5, 2.7, -2.4], look: [3.7, 2.4, 0.4], fov: 32, cast: coven, who: "sedge", text: "When every light is out, every ship must pay a pilot. And every pilot, my dears, will be mine.", music: "dread" },
      { set: "pier", cam: [-3, 2.4, -9], to: [-2.4, 2.4, -8], look: [0.8, 2, -5.4], fov: 32, cast: [["ines", 0.9, -5.4, 0.8], ["provost", 3, -4.6, 1]], who: "provost", text: "Four crews missing in the marsh, and the council wishes to form a committee. Harbourmaster? Where is the harbourmaster going?", music: "marsh" },
      { set: "pier", cam: [-0.6, 2.4, -8.6], look: [0.9, 2.2, -5.4], fov: 26, who: "ines", text: "To get my people, Provost. Do save me a chair at the committee." } ],
    after: [
      { set: "pier", cam: [0, 3, 6], to: [0, 2.7, 3], look: [0, 1.9, -5], cast: [["jake", -0.85, -5, -1.35], ["ines", 0.85, -5.2, 1.35]], who: "ines", text: "Bring that ridiculous ship home safe, Razor. Yes, Jake, I worked it out. I won't tell a soul. I've grown used to looking up.", music: "love" },
      { set: "pier", cam: [2.6, 2.5, -8.2], look: [-0.75, 2.3, -5], fov: 28, who: "jake", text: "There's a dance. Lantern Night. I don't dance. I thought perhaps we could not dance together." },
      { set: "pier", cam: [-2.4, 2.5, -8.4], look: [0.75, 2.2, -5.2], fov: 26, who: "ines", text: "I'll wear my good hat." } ] },
  { id: "volcano", name: "Volcanic Panic", ride: "Turbokat jet", place: "Emberwake Island · 19 km out to sea", goal: "Fly to the island, help its people, and stop Volcana before it reaches the city's nuclear plant.", music: "sky", par: 20000, play: { air: "volcano" },
    before: [
      { set: "island", cam: [-900, 420, -2500], to: [-620, 330, -2150], look: [130, 210, 700], who: "narrator", text: "Nineteen kilometres out to sea, past the last buoy on the harbour chart, there is an island with a fire in the middle of it.", music: "wonder" },
      { set: "island", cam: [-425, 16, -95], to: [-440, 12, -70], look: [-520, -8, 50], who: "narrator", text: "Three peoples share Emberwake. The Tide folk fish, the Canopy folk fly, and the Cinder folk bake bread on warm stone." },
      { set: "island", cam: [470, 80, -330], to: [430, 60, -290], look: [300, 14, -50], cue: "station", who: "provost", text: "And now they have a research station! Heat from below, power for a hundred years. We filled in every form there is." },
      { set: "island", cam: [5.4, 2.7, -19.4], to: [4.4, 2.6, -18.4], look: [0.2, 2.3, -13], fov: 40, cast: [["orsa", -1.5, -12.6, -0.9], ["provost", 1.5, -13.2, 1.2], ["tikko", -3.2, -11.8, -0.5]], who: "orsa", text: "You forgot the one where you ask us. Provost, that stone is not in your way. It is a lid.", music: "dread" },
      { set: "island", cam: [-1.6, 2.6, -18.2], look: [1.4, 2.6, -13.2], fov: 30, who: "provost", text: "Madam, it is a rock. The council voted on it. The drill starts at noon." },
      { set: "island", cam: [0.4, 2.5, -16.6], look: [-3.2, 2.2, -11.8], fov: 28, who: "tikko", text: "Keeper Orsa, I can fly to the city by noon. There are two people there with a very strange jet." },
      { set: "yard", cam: [5, 3, 13], to: [3.8, 2.8, 11.6], look: [0, 1.9, 5], build: [1, 1], cast: [...kats!, ["tikko", -3.7, 5.2, -2.5]], who: "razor", text: "Nineteen kilometres? She'll do that before the kettle boils. Get your helmet, T-Bone.", music: "home" } ],
    after: [
      { set: "island", cam: [110, 74, -300], to: [150, 84, -280], look: [300, 44, -50], cue: "home", who: "narrator", text: "It took forty barges to bring Volcana home. They sat him down where he could see the water, and the birds moved in by Tuesday.", music: "wonder" },
      { set: "island", cam: [-1.6, 2.6, -18.2], look: [1.4, 2.6, -13.2], fov: 32, cast: [["orsa", -1.5, -12.6, -0.9], ["provost", 1.5, -13.2, 1.2], ["tbone", -4, -12, -0.7], ["razor", 4.2, -12.4, 0.8]], who: "provost", text: "We mended the stone and took the station away. I have also brought a form. It only says sorry. In triplicate." },
      { set: "island", cam: [2.2, 2.6, -17.6], look: [-1.5, 2.4, -12.6], fov: 30, who: "orsa", text: "Next time, ask first. We will say no. Then we will give you bread, and you will go home happy." },
      { set: "island", cam: [-1.2, 2.5, -17], look: [-4, 2.2, -12], fov: 30, who: "tbone", text: "He wasn't wicked, was he? Somebody woke him up, and he was hungry." },
      { set: "lair", cam: [-5.4, 2.6, -3.4], to: [-4.9, 2.5, -2.6], look: [-3.6, 2.1, 0.6], fov: 30, cast: coven, who: "thrum", text: "One cracked stone, and a whole mountain answered. Hm. I wonder what the city is standing on.", music: "dread" } ] },
  { id: "dig", name: "Under the Streets", ride: "Turbomole", place: "Beneath Quay Street", goal: "Tunnel down, silence four resonators and free the metro train.", music: "deep", par: 6500, play: { dig: true },
    before: [
      { set: "citynight", cam: [120, 40, 420], to: [80, 24, 300], look: [45, 30, 45], who: "narrator", text: "It began as a hum in the teacups. By midnight, the streets themselves were singing.", music: "dread" },
      { set: "lair", cam: [-5.6, 2.5, -3], to: [-4.8, 2.4, -2.2], look: [-3.6, 2.2, 0.6], fov: 28, cast: coven, who: "thrum", text: "Every city stands on a note. Find it, play it back, and down it all comes. Quietly." },
      { set: "yard", cam: [5, 3, 13], to: [3.8, 2.8, 11.6], look: [0, 1.9, 5], cast: duo, who: "jake", text: "I might have built something else. Jet armour, jet turbines, and a plasma drill where the nose should be. Meet the Turbomole.", music: "home" } ],
    after: [
      { set: "yard", cam: [-4, 3, 13], to: [-2.6, 2.8, 11], look: [0, 1.9, 5], cast: [...kats!, ["pleat", 0, 4, 3.1]], who: "pleat", text: "The resonators were only cracking the wax cellar open. He's coming up. He's bringing all his yesterdays with him.", music: "dread" } ] },
  { id: "candle", name: "The Candlemaker", ride: "Turbokat jet", place: "The city, and other times", goal: "Fly through Tallow's candle doors and defeat the Wax Griffin.", music: "sky", par: 9000, play: { air: "candle" },
    before: [
      { set: "lair", cam: [0.8, 2.6, -2.4], to: [0.4, 2.5, -1], look: [0, 2.3, 3.6], fov: 34, cast: [["tallow", 0, 3.6, 0]], who: "tallow", text: "Every candle is a stretch of time, little ones. Burn it, and you may walk about in the light it throws.", music: "dread" },
      { set: "lair", cam: [0.4, 2.4, -0.4], to: [0.2, 2.4, 0.6], look: [0, 2.35, 3.6], fov: 24, who: "tallow", text: "A lighthouse flame, though. Two hundred years of storms and safe returns. With that, I need never see a last evening." },
      { set: "yard", cam: [2.4, 2.3, 9.4], look: [-1.3, 2.1, 5.5], fov: 28, cast: duo, who: "chance", text: "If he can open a door to that night, then I could reach Tam. I could change it.", music: "home" },
      { set: "yard", cam: [-2.2, 2.3, 9.4], look: [1.2, 2.2, 5.2], fov: 28, who: "jake", text: "Maybe. Or he wants you to spend your whole life at that window. I'll be right behind you, buddy. Whichever it is." } ],
    after: [
      { set: "storm", cam: [128, 16, 122], to: [122, 12, 112], look: [128, 10, 76], flash: true, cue: "lightout signal", who: "tam", text: "There's a light up there. In the storm. Funny-looking thing. ...Go on, then, whoever you are. Go home.", music: "love" },
      { set: "yard", cam: [2.4, 2.3, 9.4], look: [-1.3, 2.1, 5.5], fov: 26, cast: kats, who: "tbone", text: "He saw us. He looked right up and he saw us.", music: "home" } ] },
  { id: "longdark", name: "The Long Dark", ride: "Turbokat jet", place: "Above Beacon Tower · midnight", goal: "Bring down the Great Candle and carry the flame home.", music: "sky", par: 14000, play: { air: "longdark" },
    before: [
      { set: "citynight", cam: [500, 330, 900], to: [380, 380, 700], look: [45, 480, 45], cue: "candle", who: "narrator", text: "On Lantern Night, at midnight exactly, every lamp in Megakat City bent toward the tallest tower. And went out.", music: "dread" },
      { set: "pier", cam: [-2.4, 2.5, -8.4], look: [0.75, 2.2, -5.2], fov: 28, cast: [["ines", 0.75, -5.2, 0.7]], who: "ines", text: "This is Harbourmaster Calloway to all ships. Stay where you are. Light a match, a lantern, anything. Someone is coming. I promise you someone is coming." },
      { set: "yard", cam: [9, 3, 6], to: [5, 2.8, 8], look: [2, 2.6, -4], build: [1, 1], cast: [["chance", 1.2, 2.6, -2.2], ["jake", 3.2, 2.8, -2.5]], who: "jake", text: "I had a clean collar on and everything.", music: "home" },
      { set: "yard", cam: [0.4, 2.7, -1.6], look: [1.2, 2.1, 2.6], fov: 38, build: [1, 1], armed: true, cast: [["tbone", 1.2, 2.6, 0.2], ["razor", 3.0, 2.8, 0.3]], who: "tbone", text: "Then let's be quick about it. Follow my light." } ],
    after: [
      { set: "dawn", cam: [120, 40, 150], to: [90, 70, 120], look: [0, 60, 0], who: "narrator", text: "They say you could see it from sixty miles out. Ships turned for home that had been lost for ten years.", music: "wonder" },
      { set: "pier", cam: [4, 2.8, 1.6], to: [2.4, 2.6, -0.4], look: [0, 1.9, -5], cast: [["jake", -0.62, -5, -1.4], ["ines", 0.6, -5.1, 1.4], ["chance", -3, -9, 2.6], ["pleat", 3, -10, -2.7]], who: "ines", text: "You said you didn't dance.", music: "love" },
      { set: "pier", cam: [2.4, 2.5, -8], look: [-0.55, 2.3, -5], fov: 28, who: "jake", text: "I don't. I'm just standing very close to you in time to the music." },
      { set: "dawn", cam: [60, 84, 60], to: [30, 88, 100], look: [0, 74, 0], lookTo: [0, 90, -40], who: "tbone", text: "Night, Tam. Light's on." },
      { set: "lair", cam: [-0.4, 2.7, -5.4], to: [0, 2.6, -2.6], look: [0, 2.4, 1.6], fov: 30, cast: [["umbra", 0, 1.6, 0]], who: "umbra", text: "Two mechanics in a homemade jet. How very interesting. Wake the foundry.", music: "dread" },
      { set: "citynight", cam: [900, 300, 1500], to: [700, 240, 1200], look: [0, 120, 0], who: "narrator", text: "But a light that can be seen from sixty miles out can be seen from a good deal further than that." } ] },
  { id: "invasion", name: "The Thirst", ride: "Turbokat jet", place: "Over the harbour, and beyond the sky", goal: "Stop Badsurat stealing the sea, chase him into space, and free Captain Ooma's ship.", music: "sky", par: 45000, play: { air: "invasion" },
    before: [
      { set: "yard", cam: [2.4, 2.3, 9.4], to: [2, 2.3, 8.9], look: [-1.3, 2.1, 5.5], fov: 30, build: [1, 1], cast: duo, who: "chance", text: "Quiet, isn't it? Nobody's singing the streets to pieces. Nobody's stolen midnight.", music: "home" },
      { set: "yard", cam: [-2.2, 2.3, 9.4], look: [1.2, 2.2, 5.2], fov: 28, build: [1, 1], who: "jake", text: "Don't say quiet. Last time you said quiet we had to replace a lighthouse." },
      { set: "orbit", cam: [240, 260, 900], to: [60, 220, 760], look: [-300, 40, -300], cue: "ark", who: "narrator", text: "Something had seen the light at Skerry. Something a very long way off, and very, very thirsty.", music: "dread" },
      { set: "bridge", cam: [-0.6, 2.7, 0.2], to: [-0.4, 2.6, 1.2], look: [0, 2.3, 5.6], fov: 34, cast: [["badsurat", 0, 5.4, 0], ["badua", -2.6, 4.8, -0.5], ["ooma", 6, 3.4, 0.6], ["zib", 7.6, 4.8, 0.7], ["luma", 4.6, 5, 0.4], ["orro", 7, 6, 0.6]], who: "badsurat", text: "Look at it, Badua. Blue! All the way round! Who leaves that lying about?" },
      { set: "bridge", cam: [-1.6, 2.5, 1.2], to: [-1.9, 2.5, 1.6], look: [-2.6, 2.2, 4.8], fov: 30, who: "badua", text: "Seven tenths water, Master. I have brought the big straws." },
      { set: "bridge", cam: [3.2, 2.6, -1.6], to: [3.8, 2.5, -1], look: [6, 2.2, 3.6], fov: 34, who: "ooma", text: "That is somebody's home. And this is my ship. My crew built her to carry gardens." },
      { set: "bridge", cam: [0.9, 2.4, 2], to: [0.5, 2.4, 2.4], look: [0, 2.5, 5.4], fov: 32, who: "badsurat", text: "It WAS your ship, Captain Ooma. Now it is my cup." },
      { set: "city", cam: [900, 210, 1500], to: [1120, 190, 1400], look: [2150, 560, 820], fov: 58, cue: "ark", who: "ines", text: "All boats, back to harbour. All boats. No, I don't know what it is. It's got a face on it." } ],
    after: [
      { set: "bridge", cam: [-3, 2.7, -2], to: [-2.2, 2.6, -1.2], look: [0.4, 2.1, 3], fov: 38, cue: "freed", cast: [["ooma", 1.6, 3.4, 0.5], ["tbone", -1.4, 2.4, -1], ["razor", -3, 3.6, -1], ["zib", 3.6, 4.4, 0.6], ["luma", 4.8, 3, 0.8], ["orro", 5.4, 5, 0.7]], who: "ooma", text: "You could have shot us out of the sky. You took the time not to.", music: "love" },
      { set: "bridge", cam: [1.2, 2.5, -1.2], to: [0.9, 2.5, -0.8], look: [-1.5, 2.1, 2.5], fov: 34, who: "tbone", text: "There were people aboard. I know what it is to have somebody on a ship." },
      { set: "city", cam: [1000, 60, 1650], to: [1100, 80, 1550], look: [2150, 330, 820], fov: 56, cue: "ark rain", who: "narrator", text: "It rained for a day and a night, and every drop of it was theirs.", music: "wonder" },
      { set: "bridge", cam: [3, 2.5, -1], to: [3.3, 2.5, -0.4], look: [6.2, 2.2, 4], fov: 36, cast: [["badsurat", 5.6, 4, 0.5], ["badua", 7.6, 4.4, 0.7]], who: "badsurat", text: "Badua. I am thirsty.", music: "home" },
      { set: "bridge", cam: [6.2, 2.5, 0.6], to: [6.3, 2.5, 0.9], look: [7.6, 2.2, 4.4], fov: 32, who: "badua", text: "There is a cup, Master. It says: say please." },
      { set: "orbit", cam: [330, 120, 620], to: [160, 90, 560], look: [0, 60, 0], lookTo: [0, 30, 0], fov: 52, cue: "clean tower", who: "ooma", text: "We leave one of these above every world we love. It is called the Watch Tower. It sees everything that comes. Now it is yours.", music: "wonder" },
      { set: "deck", cam: [4.6, 3, 4.6], to: [3.4, 2.9, 5.6], look: [-1, 2.3, -3], fov: 50, cast: [["razor", -1.6, 0.6, -2.4], ["tbone", 0.9, 0.3, -2.6], ["ooma", -4.4, -1.4, -2.3], ["zib", 4.4, -2.6, 0.94], ["luma", 6, -1.2, 1.0]], who: "razor", text: "It's got a hangar. It's got a kitchen. T-Bone. It's got a KITCHEN." },
      { set: "deck", cam: [2.2, 2.7, -4.6], to: [2.6, 2.7, -4.2], look: [4.8, 2.2, -2.2], fov: 40, who: "zib", text: "We will look after her while you are away. Come whenever you like. Bring soup." },
      { set: "orbit", cam: [-420, 40, 560], to: [-300, 200, 700], look: [0, 40, 0], lookTo: [0, 120, 0], fov: 54, cue: "tower", who: "tbone", text: "A light at Skerry for the ships. And one up here, for everybody else. Night, Tam." },
      { set: "citynight", cam: [900, 300, 1500], to: [700, 240, 1200], look: [0, 120, 0], who: "narrator", text: "End of Part One. T-Bone and Razor will be back." } ] },
];
