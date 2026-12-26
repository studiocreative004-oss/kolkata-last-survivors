# Kolkata: The Last Survivors — Full Game Design & Audio Blueprint

> **Genre:** Low-Poly 3D Action-Survival & Zombie Deathmatch (Web Desktop + Mobile Touch)  
> **Setting:** 100% Kolkata — starting at **Behala (heroes' home)** and culminating at **Dharmatala / Esplanade (SOS Evacuation Tower)**  
> **Language & Tone:** Bengali street adda flavor (light humorous *khisti* / banter) with English subtitles & HUD  
> **Art Direction:** Stylized faceted **Low-Poly 3D** (`flatShading: true`), dusk/neon Kolkata atmosphere, yellow Ambassador taxis, vintage trams, Bengali shopfronts, overhead cables, Howrah Bridge & Victoria Memorial silhouettes.

---

## 1. World & 10-Chapter Story Mode Blueprint (Behala → Esplanade)

A classified government bio-experiment in South Kolkata leaks into the drainage and transit network, turning commuters into aggressive infected within hours. Four friends trapped in a **Behala** para must fight north across Kolkata, rescue survivors, gather ₹/Scrap for upgrades from para vendors, defeat mutated satirical **Ward/MLA/Councillor-archetype** bosses, send an **SOS** from **Esplanade / Dharmatala**, and evacuate before the city is sealed off.

| Ch. | Kolkata Area | Story Beat & Objective | Primary Threat / Boss |
|---|---|---|---|
| **01** | **Behala (Heroes' Home)** | Lockdown adda interrupted by outbreak. Grab cricket bats & escape the para lane to the local safe house. | Shamblers & First Outbreak Swarm |
| **02** | **Taratala Crossing** | Blocked flyover & stalled buses. Clear the barricade and collect a working radio battery. | Toxic Runners & *Para Councillor* (Fictional Mini-Boss) |
| **03** | **New Alipore** | Quiet residential blocks turned ambush zones. Trade with Dada's stall and restore power to a gate. | Runner Pack & Armored Shamblers |
| **04** | **Alipore Bio-Perimeter** | Discover leaked government experiment files confirming how the virus spread. | Elite Lab Infected |
| **05** | **Kalighat Temple Road** | Dense narrow lanes & flooded puddles. Protect an NPC medic vendor while clearing the horde. | *Ward Chairman Brute* (Fictional Boss) |
| **06** | **Gariahat Market** | Chaotic market maze rich in loot & crafting scrap. **Unlocks Srijeeta (Purchasable)** after completion! | Market Swarm + Dual Runners |
| **07** | **Ballygunge Junction** | Rail crossing ambush; Srijeeta's revenge arc begins as she tracks the lab director's convoy. | *MLA Juggernaut* (Fictional Boss) |
| **08** | **Park Street (Night)** | Neon night visibility, slippery rain-slick asphalt, heavy special infected pressure. | Night Stalkers & Screamers |
| **09** | **Maidan Open Grounds** | Massive open-field horde beneath the Victoria Memorial silhouette. Sprint, throw grenades, survive. | Open-Field Horde + *Deputy Secretary Alpha* |
| **10** | **Dharmatala / Esplanade** | **Finale:** Reach the Tram Depot SOS Radio Tower, broadcast the evacuation signal, and defeat the final boss to leave Kolkata. | *The Mantri Apex* (Final Fictional Boss) |

### Deathmatch Mode (Direct Action)
Pick any Kolkata district (**Behala, Gariahat, Park Street, Esplanade, Maidan, Alipore**) for endless escalating zombie waves, leaderboard high scores (`localStorage`), and instant NPC vendor upgrades between waves.

> [!NOTE]
> **Multiplayer (4-Player LAN Co-op):** The build includes a real-time 4-player LAN WebSocket co-op server (`server/lan-server.js`, launched via `npm run lan`) alongside Solo + 3 AI Squadmates mode, syncing player transforms, character/weapon/outfit profiles, and squad rosters.

---

## 2. The 6 Survival Characters

| # | Character | Availability | Personality & Flavor | Signature Combat Kit & Stats |
|---|---|---|---|---|
| **1** | **Suvankar** | Core (Free) | Class 12 final-year student; confident, hot-headed, uses light Bengali slang (*khisti*) under stress, sharp problem-solver when calm. | **Action-Hero Brawler:** High close/mid-range Cricket Bat cleave damage (`44`), strong knockback, *Para Fury* adrenaline burst (`Q`). |
| **2** | **Joy** | Core (Free) | Smart overthinker, tech-savvy, die-hard tea lover (*"চা না পেলে মাথা কাজ করে না!"*). | **Tech Support / Sniper:** High-accuracy long-range rifle/pistol shots, fast reload, *Shock Defense Pulse* (`Q`) that stuns/damages nearby zombies. |
| **3** | **Sreeja** | Core (Free) | Cute, nerdy, anxious normally — switches into a fiercely focused **dual personality** when cornered. | **Medic & Throwables:** Passive HP regen (`+HP/s`), starts with **extra Grenades/Flashbangs (5)**, *Shield Surge* (`Q`) grants temporary armor & healing. |
| **4** | **Kasturi** | Core (Free) | Bold, glamorous, fearless parkour fighter who doesn't care about anyone's opinions. | **Parkour & Damage Nullifier:** Highest sprint speed & stamina, takes **-25% incoming damage**, *Mirage Slam* (`Q`) blasts enemies back & boosts speed. |
| **5** | **Srijeeta** | Unlockable (Ch. 6 / ₹1,500 Scrap) | Witty, cool-tempered, brilliant — driven by revenge for her sister lost in the government experiment. | **Apex Hybrid:** Enhanced HP (`135`), high speed, piercing heavy weapon, huge bat damage (`52`), and devastating *Vengeance Nova* (`Q`). |
| **6** | **Soumik** | Unlockable (₹2,000 Scrap) | Calm tactical genius, master weapon crafter & artillery specialist. | **Master Crafter & Heavy Artillery:** Starts with **6 grenades**, massive ammo reserve, boosted explosion radius (`+40%`), *Artillery Strike* (`Q`). |

---

## 3. NPC Survivors, Vendors & Crafting System

Every map features a glowing warm-lit survivor stall (**দাদার দোকান / Dada's Stall** — press `E` or tap the pulsing button nearby) where players spend **₹ / Scrap** dropped by zombies and crates:

- **Cha & Bandage (+40 HP):** Instant health restoration (`₹120`).
- **Armored Vest (+25 Max HP & Full Heal):** Survival armor accessory (`₹250`).
- **Crafted Bat/Weapon Upgrade (+15% Damage):** Forged scrap reinforcement (`₹300`).
- **Ammo & Grenade Pack (+24 Rounds, +2 Grenades):** Restock throwables & mags (`₹180`).
- **Unlock Srijeeta / Soumik:** Persistent unlock saved in `localStorage` using earned ₹/Scrap across runs!

---

## 4. Fictional Area-Based Boss Zombies

All bosses are **100% fictional, satirical para-level archetypes** styled in low-poly white kurta/panjabi, colored uttoriyo/sash, dark sunglasses, and heavy glowing health bars:

- **Para Councillor (Mini-Boss — Ch. 2 / Early Waves):** Megaphone roar shockwave, chunky silhouette, high HP.
- **Ward Chairman Brute (Ch. 5 / Mid Waves):** Fast charge lunge, red sash, drops huge ₹/Scrap bounty.
- **MLA Juggernaut (Ch. 7+):** Towering frame, armored shoulders, heavy slam damage.
- **The Mantri Apex (Ch. 10 Finale):** Massive crown-sized boss spawning minions until defeated to trigger the Esplanade evacuation!

---

## 5. Emotion-Directed Bengali + English Voiceover Script (Intro Cutscene)

> **Estimated Runtime:** ~32 seconds (130 WPM expressive pace + dramatic pauses)  
> **Languages:** Natural Kolkata Bengali (with English subtitle bridge)

### `[00:00 - 00:08]` Scene 1 — Behala Para Adda (Warm evening before the storm)
- **Suvankar [Bengali]** `[frustrated, casual adda tone, slight laugh]`:
  *"ধুর শালা, আবার লকডাউন! কী নাটক চলছে রে ভাই? বাড়িতে বসে বসে পাগল হয়ে যাব!"* `[pause 0.8s]`
  *(Sub: "Ugh, lockdown again! What drama is going on? I'm going crazy sitting at home!")*
- **Joy [Bengali]** `[calm, analytical, sipping tea]`:
  *"শান্ত হ সুভঙ্কর, আগে চা খা। সরকারের কোনো গোপন এক্সপেরিমেন্টের গুজব শুনছি… কিন্তু নেটটা হঠাৎ এত স্লো কেন?"* `[beat]`
  *(Sub: "Chill Suvankar, have tea first. Hearing rumors of a secret govt experiment… why is the net suddenly so slow?")*

### `[00:08 - 00:15]` Scene 2 — Sreeja's Anxiety
- **Sreeja [Bengali]** `[nervous, faster breathing, anxious]`:
  *"তোমরা শুনছো? বাইরের রাস্তাটা এত চুপচাপ কেন? কোনো গাড়িই তো চলছে না… আমার খুব ভয় লাগছে!"* `[pause 0.7s]`
  *(Sub: "Do you hear that? Why is the street so quiet? Not a single car… I'm really scared!")*

### `[00:15 - 00:24]` Scene 3 — Kasturi Bursts In!
- **Kasturi [Bengali]** `[breathless, slamming door, rising panic]`:
  *"তোরা এখনো বসে আছিস?! ভাইরাস ছড়িয়ে পড়েছে কলকাতায়! মানুষগুলো… জম্বি হয়ে গেছে! সবাইকে কামড়াচ্ছে!"* `[pause 0.6s]`
  *(Sub: "You guys are still sitting here?! A virus has spread across Kolkata! People… turned into zombies! They're biting everyone!")*

### `[00:24 - 00:32]` Scene 4 — The Classic Reaction & Outbreak Sting
- **Suvankar [Bengali]** `[incredulous, sharp disbelief, half-angry]`:
  *"গাঁজা খেয়েছিস নাকি রে? কী সব আবোল-তাবোল বলছিস?!"* `[pause 1.0s — distant zombie roar!]`
  *(Sub: "Have you taken drugs or what? What nonsense are you talking about?!")*
- **Joy [Bengali]** `[whispered, eyes wide, shock]`:
  *"ওই দ্যাখ… গলির মোড়ে… ওটা তো মানুষ নয়! ব্যাটটা তোল রে!"* `[cut to Character Select!]`
  *(Sub: "Look there… at the lane corner… that's NOT human! Grab the bat!")*

---

## 6. BGM & SFX Cue Sheet (Synced to Intro & Gameplay)

| Timecode | Layer | Cue / Direction | Mix Target |
|---|---|---|---|
| `00:00 - 00:14` | **BGM** | Lo-fi evening Kolkata ambience: faint distant harmonium/tanpura drone + warm acoustic pluck. | `-20 dB` (ducked under dialogue) |
| `00:00 - 00:14` | **SFX** | Distant crow caw, ceiling fan hum, ceramic tea cup clink (`00:05`). | `-14 dB` |
| `00:15` | **SFX** | Heavy wooden door slam (stereo center), rapid footsteps. | `-6 dB` |
| `00:16 - 00:24` | **BGM** | Low sub-bass pulse enters, rising string tremolos building panic. | `-16 dB` |
| `00:28` | **SFX** | Distant guttural zombie roar + shattering glass off-screen right. | `-4 dB` |
| `00:30 - 00:32` | **BGM** | Hard orchestral braam / metal hit → transition to tight survival percussion loop in gameplay. | `-8 dB` peak |
| **Gameplay** | **SFX** | Wooden cricket-bat crack, 9mm gunshot + shell, grenade bounce + boom, adrenaline bass drop, shop bell chime. | `-10 dB` to `-4 dB` |

### BGM Generation Prompt (for Lyria / Suno / Audio Tools)
> *"Dark atmospheric Kolkata zombie survival soundtrack, blending subtle low-pitched Bengali tanpura drone, muted tabla pulse, gritty electric bass tension, sparse distant tram bell, building from eerie dusk silence into intense cinematic action percussion, 108 BPM, seamless loop, no vocals."*

---

## 7. Automated MP3 Mastering Workflow (`edge-tts` + `ffmpeg`)

To render the Bengali voiceover stems and master them into a **44.1 kHz, 192 kbps MP3** normalized to **-14 LUFS**:

```bash
# 1) Generate Bengali voice stems (requires: pip install edge-tts)
edge-tts --voice bn-IN-BashkarNeural --text "ধুর শালা, আবার লকডাউন! কী নাটক চলছে রে ভাই?" --write-media 01_suvankar.mp3
edge-tts --voice bn-IN-BashkarNeural --rate="-8%" --text "শান্ত হ সুভঙ্কর, আগে চা খা।" --write-media 02_joy.mp3
edge-tts --voice bn-IN-TanishaaNeural --rate="+6%" --text "তোমরা শুনছো? বাইরের রাস্তাটা এত চুপচাপ কেন?" --write-media 03_sreeja.mp3
edge-tts --voice bn-IN-TanishaaNeural --rate="+14%" --text "তোরা এখনো বসে আছিস? ভাইরাস ছড়িয়ে পড়েছে কলকাতায়!" --write-media 04_kasturi.mp3
edge-tts --voice bn-IN-BashkarNeural --rate="+10%" --text "গাঁজা খেয়েছিস নাকি রে? কী সব আবোল-তাবোল বলছিস?" --write-media 05_suvankar_shock.mp3

# 2) Mix dialogue stems + ducked BGM + SFX into mastered -14 LUFS MP3
ffmpeg -y \
  -i bgm_kolkata_loop.mp3 \
  -i 01_suvankar.mp3 -i 02_joy.mp3 -i 03_sreeja.mp3 \
  -i 04_kasturi.mp3 -i 05_suvankar_shock.mp3 \
  -filter_complex "\
    [0:a]volume=0.14,afade=t=in:d=1.5,afade=t=out:st=29:d=3[bgm];\
    [1:a]adelay=400|400[v1];\
    [2:a]adelay=5200|5200[v2];\
    [3:a]adelay=9800|9800[v3];\
    [4:a]adelay=15200|15200[v4];\
    [5:a]adelay=24200|24200[v5];\
    [bgm][v1][v2][v3][v4][v5]amix=inputs=6:duration=longest:dropout_transition=2,\
    loudnorm=I=-14:TP=-1.5:LRA=11[out]" \
  -map "[out]" -ar 44100 -b:a 192k kolkata_last_survivors_intro_bn_master.mp3
```

---

## 8. 3D Pipeline Note (Blender vs. In-Browser Low-Poly)
The playable web game uses **procedural faceted Low-Poly Three.js meshes** (`flatShading: true`) so it loads instantaneously with zero multi-megabyte downloads on both desktop and mobile browsers. If you later craft custom rigged characters in **Blender**, export them as compressed `.glb` (Draco) under `public/models/` and swap `createPlayerModel` / `createZombieModel` with `GLTFLoader`.
