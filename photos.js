// ─────────────────────────────────────────────────────────────
//  EDIT THIS FILE TO MAKE THE SITE YOURS
// ─────────────────────────────────────────────────────────────

const SITE = {
  name: "Anmol Deepak",
  series: "Walks",
  year: "Ongoing",
  email: "anmoldeepak.cs@gmail.com",
};

// Every photo. Image files live in photos/full, photos/medium and photos/thumb, named by id.
// - color: the page takes on a pale wash of this while the photo is on screen
// - night: true turns the whole page dark while this photo is on screen
// add_photos.py makes the image files and writes these entries.
const PHOTOS = {
  "yellow-tree":     { w: 1332, h: 2000, color: "#9d6316", alt: "Yellow and green treetops against a clear blue sky" },
  "tree-from-below": { w: 1331, h: 2000, color: "#513e2c", alt: "Looking up into the branches of a large tree" },
  "park-trees":      { w: 1332, h: 2000, color: "#906d4c", alt: "A tall tree's shadow stretching across a park path in autumn" },
  "bench-meadow":    { w: 2000, h: 1333, color: "#b8956d", alt: "An empty bench beside a path among golden autumn trees" },
  "quad":            { w: 2000, h: 2000, color: "#877662", alt: "People playing on a grassy quad between trees" },
  "reeds":           { w: 1332, h: 2000, color: "#896645", alt: "Sunlit reeds in front of a pond with a willow behind" },
  "leaf-shoes":      { w: 1332, h: 2000, color: "#a28758", alt: "Looking down at sneakers beside a yellow leaf on the grass" },
  "geese":           { w: 1500, h: 2000, color: "#8d907d", alt: "A goose in sharp focus with another resting behind it" },
  "zinnias":         { w: 2000, h: 1333, color: "#c92e19", alt: "Orange zinnias crowded in a garden bed" },
  "bus-leaves":      { w: 1332, h: 2000, color: "#97a8b0", alt: "Leaves blowing across the sky above a sidewalk and a city bus" },
  "campus-path":     { w: 1334, h: 2000, color: "#82572b", alt: "Two people walking a campus path past a pine and brick buildings" },
  "squirrel":        { w: 1307, h: 1961, color: "#ecb976", alt: "A squirrel crossing a sunlit sidewalk" },
  "pond-curve":      { w: 1333, h: 2000, color: "#806842", alt: "A curving pond edge under a clear evening sky" },
  "pond-people":     { w: 1333, h: 2000, color: "#68451a", alt: "People on a pond's edge reflected in still water at golden hour" },
  "pond-dusk":       { w: 1333, h: 2000, color: "#54391c", alt: "A pond at dusk, trees reflected in teal water" },
  "heron":           { w: 1499, h: 2000, color: "#dcc99f", alt: "A heron silhouetted at the water's edge as the sun sets" },
  "sunset-lot":      { w: 1334, h: 2000, color: "#c9b085", alt: "A streetlight against a red band of sunset over a parking lot" },
  "dusk-bus":        { w: 2000, h: 1123, color: "#f3e9d0", alt: "A bus pulling away at sunset beside a tall building" },
  "snow-house":      { w: 1344, h: 2000, color: "#e9d5be", alt: "A brick house in fresh snow with the sun glowing behind it" },
  "snow-campus":     { w: 2000, h: 1377, color: "#878990", alt: "A campus building and hedges dusted with snow" },
  "snow-pine":       { w: 708, h: 2000, color: "#4d515e", alt: "A snowy pine reflected in a meltwater puddle" },
  "yellow-car":      { w: 2000, h: 800, color: "#7d7b78", alt: "A yellow car seen through dark branches in black and white" },
  "night-street":    { w: 1333, h: 2000, color: "#856f63", alt: "A street at night under streetlights and dark trees" },
  "milky-way":       { w: 1419, h: 2000, color: "#423e36", night: true, alt: "The Milky Way's core across a dark sky full of stars" },
};

// The order of the walk, first to last. Reorder freely.
const SEQUENCE = [
  "yellow-tree",
  "tree-from-below",
  "park-trees",
  "bench-meadow",
  "quad",
  "reeds",
  "leaf-shoes",
  "geese",
  "zinnias",
  "bus-leaves",
  "campus-path",
  "squirrel",
  "pond-curve",
  "pond-people",
  "pond-dusk",
  "heron",
  "sunset-lot",
  "dusk-bus",
  "snow-house",
  "snow-campus",
  "snow-pine",
  "yellow-car",
  "night-street",
  "milky-way",
];
