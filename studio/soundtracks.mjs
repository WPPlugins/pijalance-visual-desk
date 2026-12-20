// New instrumental scores for the public Studio. Pitches, rhythm, and timbres are synthesized in the browser.
const collections = {
  "Breaking news": [
    ["Priority Window",132,51,"pulse",[0,-3,2,-5],[7,9,5,12],[0,.75,2,3.25]],
    ["The Update",118,50,"pulse",[0,2,-2,5],[12,10,7,9],[0,1.25,2.5,3.5]],
    ["Live Bulletin",126,55,"ticker",[0,5,-2,3],[5,7,12,10],[0,.5,1.75,3]],
    ["Confirmed Report",110,53,"ticker",[0,-2,3,1],[7,3,10,8],[0,1.5,2.75,3.5]]
  ],
  "Daily news": [
    ["Daybook",101,55,"keys",[0,2,5,-3],[7,11,14,9],[0,1.5,2.5,3.75]],
    ["The Rundown",106,52,"ticker",[0,3,-2,5],[10,7,5,12],[0,.75,2.5,3.25]],
    ["News in Focus",93,54,"keys",[0,-3,4,2],[14,12,9,5],[0,1.25,3]],
    ["End of Day",84,48,"felt",[0,4,2,7],[12,7,9,14],[0,1.75,3.25]]
  ],
  "Documentary": [
    ["Coastline",66,50,"air",[0,7,3,-2],[12,19,17,15],[0,2.5]],
    ["A Wider View",73,52,"felt",[0,5,-2,7],[12,16,19,14],[0,1.75,3.5]],
    ["Quiet Geography",61,48,"air",[0,-2,5,2],[19,14,12,17],[.5,2.75]],
    ["Long Form",78,53,"felt",[0,-3,2,4],[7,12,15,14],[0,2,3.75]]
  ],
  "Investigations": [
    ["Cross Reference",88,47,"grain",[0,1,-4,3],[10,7,6,3],[0,1.25,2.75]],
    ["Missing Record",76,49,"felt",[0,-1,4,-3],[12,8,5,4],[0,1.75,3.5]],
    ["On the Record",96,50,"grain",[0,2,-5,1],[7,11,8,2],[0,.75,2,3.5]],
    ["Source Material",82,46,"air",[0,4,-2,1],[14,9,11,6],[0,1.5,3]]
  ],
  "Crime and courts": [
    ["Courtroom Floor",72,43,"felt",[0,3,-2,4],[7,10,5,8],[0,1.75,3]],
    ["After the Hearing",79,45,"air",[0,-2,2,5],[12,10,9,14],[0,2.25]],
    ["Public Record",91,44,"grain",[0,5,1,-3],[10,7,11,5],[0,1.25,3.25]],
    ["Case Timeline",86,48,"grain",[0,2,-1,4],[8,12,9,7],[0,1.5,2.75]]
  ],
  "Business": [
    ["Market Signals",112,55,"ticker",[0,4,-2,2],[12,16,14,11],[0,.75,2,3.25]],
    ["The Outlook",100,50,"keys",[0,5,2,-2],[7,14,11,16],[0,1.25,2.75,3.5]],
    ["Margin Call",121,53,"pulse",[0,3,5,-1],[11,14,7,10],[0,1.5,2.25,3.5]],
    ["Fiscal Year",94,52,"keys",[0,-5,2,-2],[12,17,14,9],[0,1.75,3]]
  ],
  "Human interest": [
    ["At the Corner",83,57,"felt",[0,5,4,2],[12,16,14,9],[0,1.5,3.25]],
    ["Homeward",75,53,"felt",[0,2,7,4],[16,14,9,12],[0,2,3.5]],
    ["Common Ground",90,55,"keys",[0,-2,5,2],[12,14,19,16],[0,1.25,2.5,3.75]],
    ["Open Doors",80,54,"air",[0,4,5,-3],[7,12,16,14],[.5,2.5,3.75]]
  ],
  "Science and explainers": [
    ["In Diagram",99,56,"ticker",[0,2,7,5],[12,16,19,14],[0,1.25,2,3.5]],
    ["Measured Change",107,51,"keys",[0,7,4,2],[7,12,14,16],[0,1.5,2.75,3.5]],
    ["Small Systems",92,54,"grain",[0,5,-2,2],[12,14,17,11],[0,.75,2.25,3.25]],
    ["Field Notes",77,52,"air",[0,5,2,7],[19,16,14,12],[0,2.25,3.5]]
  ]
};

const trackId = title => "studio-" + title.toLowerCase().replaceAll(" ", "-");
export const soundtrackGroups = Object.fromEntries(Object.entries(collections).map(([name, tracks]) =>
  [name, tracks.map(([title]) => [trackId(title), title])]));
const tracks = new Map(Object.values(collections).flat().map(track => [trackId(track[0]), track]));

const arrangements = {
  pulse: { wave: "triangle", attack: .018, decay: .26, steps: [0, 1.5, 2.75, 3.5], bass: .057, minor: true },
  ticker: { wave: "triangle", attack: .01, decay: .15, steps: [0, .75, 2, 3.25], bass: .035 },
  air: { wave: "sine", attack: .32, decay: 1.3, steps: [0], bass: .026 },
  keys: { wave: "sine", attack: .023, decay: .42, steps: [0, 2, 3.5], bass: .038 },
  grain: { wave: "triangle", attack: .03, decay: .32, steps: [0, 2.5], bass: .038, minor: true },
  felt: { wave: "sine", attack: .045, decay: .77, steps: [0, 2], bass: .025 }
};
const hz = note => 440 * 2 ** ((note - 69) / 12);

export function soundtrackCredit(id) {
  const track = tracks.get(id);
  return track ? "PIJAlance Visual Desk Soundtrack · " + track[0] : "";
}

function note(context, output, at, duration, frequency, level, wave, attack) {
  const oscillator = context.createOscillator();
  const envelope = context.createGain();
  oscillator.type = wave;
  oscillator.frequency.value = frequency;
  envelope.gain.setValueAtTime(.0001, at);
  envelope.gain.exponentialRampToValueAtTime(level, at + Math.min(attack, duration * .7));
  envelope.gain.exponentialRampToValueAtTime(.0001, at + duration);
  oscillator.connect(envelope).connect(output);
  oscillator.start(at);
  oscillator.stop(at + duration);
}

export function scheduleSoundtrack(context, output, duration, id, ending = false) {
  const track = tracks.get(id);
  if (!track || duration <= 0) return;
  const [, bpm, root, sound, harmony, melody, rhythm] = track;
  const arrangement = arrangements[sound];
  const start = context.currentTime + .01;
  const beat = 60 / bpm, bar = beat * 4;
  const master = context.createGain();
  const fade = Math.min(duration / 3, ending ? 1.3 : .38);
  master.gain.setValueAtTime(0, start);
  master.gain.linearRampToValueAtTime(.83, start + fade);
  master.gain.setValueAtTime(.83, start + duration - fade);
  master.gain.linearRampToValueAtTime(0, start + duration);
  master.connect(output);
  for (let i = 0; i * bar < duration; i++) {
    const offset = i * bar;
    const chord = root + harmony[(ending && offset + bar >= duration ? 0 : i) % harmony.length];
    const chordNotes = [7, arrangement.minor ? 15 : 16, i % 2 ? 21 : 19];
    chordNotes.forEach((interval, voice) => {
      note(context, master, start + offset + voice * .034, bar * .9, hz(chord + interval), .024, "sine", .25);
    });
    arrangement.steps.forEach((step, index) => {
      const position = offset + step * beat;
      if (position >= duration) return;
      note(context, master, start + position, beat * (sound === "air" ? 1.65 : .61), hz(chord - 12 + (index === 2 ? 7 : 0)),
        arrangement.bass, "sine", .028);
      if (sound === "pulse" || sound === "ticker") {
        note(context, master, start + position + .018, .055, index % 2 ? 192 : 109, .043, "triangle", .007);
      }
    });
    rhythm.forEach((step, index) => {
      const position = offset + step * beat;
      if (position >= duration) return;
      const interval = melody[(index + (i % 4 === 3 ? 1 : 0)) % melody.length];
      const frequency = hz(root + interval);
      note(context, master, start + position, arrangement.decay, frequency, index ? .048 : .061,
        arrangement.wave, arrangement.attack);
      if (sound === "felt" || sound === "keys") {
        note(context, master, start + position + .037, arrangement.decay * .58, frequency * 2, .013, "sine", .023);
      }
    });
  }
}
