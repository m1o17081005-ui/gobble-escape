/* levels.js — three original levels: Farm, Barn, Kitchen.
   Coordinates are in the 960x600 play area. Walls are solid rectangles,
   haystacks hide the player, ovens are hot zones, corn is score. */
(function () {
  function wall(x, y, w, h) { return { x: x, y: y, w: w, h: h }; }
  function hay(x, y) { return { x: x, y: y, w: 64, h: 44 }; }
  function oven(x, y) { return { x: x, y: y, w: 70, h: 56 }; }
  function corn(x, y) { return { x: x, y: y, taken: false }; }

  window.LEVELS = [
    {
      name: "Farm",
      intro: "Level 1 — The Farm. The farmer is out for his morning rounds.",
      farmerSpeed: 118,
      farmerSight: 230,
      knifeRate: 0,          // knives per second (0 = none on the farm)
      knifeSpeed: 0,
      playerStart: { x: 60, y: 500 },
      exit: { x: 872, y: 40, w: 64, h: 64 },
      walls: [
        wall(0, 0, 960, 16), wall(0, 584, 960, 16),
        wall(0, 0, 16, 600), wall(944, 0, 16, 600),
        wall(200, 120, 180, 20), wall(560, 120, 180, 20),
        wall(120, 300, 20, 160), wall(820, 300, 20, 160),
        wall(380, 380, 200, 20), wall(420, 200, 120, 20)
      ],
      haystacks: [hay(90, 90), hay(800, 470), hay(440, 500), hay(700, 210)],
      ovens: [],
      corn: [corn(300, 90), corn(650, 90), corn(90, 380), corn(880, 380), corn(480, 300), corn(300, 520), corn(650, 520)]
    },
    {
      name: "Barn",
      intro: "Level 2 — The Barn. Darker, tighter, and the farmer knows the shortcuts.",
      farmerSpeed: 138,
      farmerSight: 260,
      knifeRate: 0.45,
      knifeSpeed: 170,
      playerStart: { x: 60, y: 80 },
      exit: { x: 872, y: 500, w: 64, h: 64 },
      walls: [
        wall(0, 0, 960, 16), wall(0, 584, 960, 16),
        wall(0, 0, 16, 600), wall(944, 0, 16, 600),
        wall(160, 100, 20, 200), wall(160, 380, 20, 140),
        wall(460, 80, 20, 200), wall(460, 360, 20, 160),
        wall(760, 100, 20, 200), wall(760, 380, 20, 140),
        wall(250, 300, 120, 20), wall(590, 300, 120, 20)
      ],
      haystacks: [hay(90, 480), hay(880, 90), hay(560, 480), hay(250, 90), hay(700, 300)],
      ovens: [],
      corn: [corn(300, 90), corn(650, 480), corn(90, 300), corn(880, 300), corn(480, 520), corn(300, 480), corn(650, 90)]
    },
    {
      name: "Kitchen",
      intro: "Level 3 — The Kitchen. Ovens are on, knives are flying. Escape out the back door!",
      farmerSpeed: 158,
      farmerSight: 290,
      knifeRate: 0.8,
      knifeSpeed: 230,
      playerStart: { x: 60, y: 500 },
      exit: { x: 872, y: 40, w: 64, h: 64 },
      walls: [
        wall(0, 0, 960, 16), wall(0, 584, 960, 16),
        wall(0, 0, 16, 600), wall(944, 0, 16, 600),
        wall(220, 140, 160, 20), wall(580, 140, 160, 20),
        wall(220, 420, 160, 20), wall(580, 420, 160, 20),
        wall(420, 260, 120, 20), wall(420, 320, 120, 20)
      ],
      haystacks: [hay(90, 90), hay(800, 470), hay(440, 90)],
      ovens: [oven(300, 200), oven(590, 330), oven(430, 470)],
      corn: [corn(300, 90), corn(650, 90), corn(90, 380), corn(880, 380), corn(480, 200), corn(300, 520), corn(650, 520)]
    }
  ];
})();
