// The swimming game. This only describes how it looks; the game itself is in
// runner.js, which is shared with the flying game.

const GAME = {
  background: [243, 184, 73],
  maxSpeed: 8,                      // we travel slower while swimming
  verb: "jumped",
  restartWord: "jump",
  obstacleName: "Obstacles",

  // the fish you control. The image has lots of empty space around the
  // fish, so it's drawn big and the hitbox is kept small.
  player: { src: "assets/KanagrooIdle.png", size: 260, hitW: 40, hitH: 55 },

  // little fish swimming by in the background. These can't hit you.
  scenery: { src: "assets/jagged-rock.png", count: 20, maxSize: 150, aspect: 1, alpha: 1 },

  // different rocks. Hitting one ends the game.
  obstacles: [
    { src: "assets/jagged-rock.png" },
    { src: "assets/pebble-cluster.png" },
    { src: "assets/flat-slab.png" },
    { src: "assets/tall-crag.png" },
    { src: "assets/two-rock-cluster.png" },
    { src: "assets/rounded-boulder.png" },
  ],
  obstacleSize: 300,

  hud: { box: [15, 24, 59, 170], text: [255, 255, 255] },
};