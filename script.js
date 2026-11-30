// the Zed LiveServer extension is not loading MediaPipe files correctly
// either switch to VS Code with its LiveServer extension... or, in Zed:
// change directory in Terminal to mp_example with "cd mp_example" command
// then, launch server with:
// "python3 -m http.server 8000" on macOS
// "python -m http.server 8000" on Windows
// then, open your browser window at 127.0.0.1:8000

// again, starting with professor guy's example code

var mode = "flying";
let body = document.querySelector("body");
let title = document.querySelector("h1");
let vidSect = document.getElementById("video-section");
let vidSectHeading = document.querySelector("#video-section > h2");
let vidSectFlavor = document.getElementById("flavor-text");
let vidSectControls = document.querySelector("#video-section > ul");
let flyGame = document.getElementById("game-section");
let swimGame = document.getElementById("game2-section");
let jumpGame = document.getElementById("game3-section");
let vidSectControlText = document.getElementsByClassName("wings-hint");
let modeSect = document.getElementById("modes-section");
let modeSectHeading = document.querySelector("#modes-section > h2");
let buttons = document.querySelectorAll("button");
let flyAudio = document.getElementById("wind-sound");
let swimAudio = document.getElementById("water-sound");
let jumpAudio = document.getElementById("land-sound");

import {
  FilesetResolver,
  PoseLandmarker
} from "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision/vision_bundle.mjs";
import { readPose } from "./controls.js";

const vision = await FilesetResolver.forVisionTasks(
  "https://cdn.jsdelivr.net/npm/@mediapipe/tasks-vision@latest/wasm",
);

// PERFORMANCE: run pose detection on the graphics card (GPU). On the CPU it
// shares time with the game and slows it down. Falls back to the CPU if the
// browser can't use the GPU.
async function createPoseLandmarker(delegate) {
  return PoseLandmarker.createFromOptions(vision, {
    baseOptions: {
      modelAssetPath: "./models/pose_landmarker_full.task",
      delegate,
    },
    runningMode: "VIDEO"
  });
}

let poseLandmarker;
try {
  poseLandmarker = await createPoseLandmarker("GPU");
} catch (err) {
  console.warn("GPU pose detection unavailable, using CPU", err);
  poseLandmarker = await createPoseLandmarker("CPU");
}

const video = document.getElementById("video");
const gameFrame = document.querySelector("#game-section iframe");
const swimFrame = document.querySelector("#game2-section iframe");
// adding the land game iframe so that we can send messages to it
const landFrame = document.querySelector("#game3-section iframe");

async function startCamera() {
  const stream = await navigator.mediaDevices.getUserMedia({
    video: {
      width: 640,
      height: 480,
      facingMode: "user",
    },
    audio: false,
  });

  video.srcObject = stream;

  video.addEventListener("loadeddata", () => {
    renderLoop();
  });
}

let lastVideoTime = -1;

function renderLoop() {
  // Schedule the next frame first so one bad frame can't stop camera control.
  requestAnimationFrame(renderLoop);
  if (video.currentTime === lastVideoTime) return;
  lastVideoTime = video.currentTime;
  try {
    const poseLandmarkerResults = poseLandmarker.detectForVideo(
      video,
      performance.now()
    );
    processPose(poseLandmarkerResults);
  } catch (err) {
    console.error("Pose frame failed", err);
  }
}

// A pose has to be seen for a few frames in a row before it counts. This stops
// the plane twitching when you move between poses.
const FRAMES_TO_CONFIRM = 3;
let candidate = "none";
let candidateFrames = 0;
let command = "none";

function processPose(results) {
  const hasPerson = results.landmarks.length > 0;
  const landmarks = hasPerson ? results.landmarks[0] : null;

  // Debug readouts — only written if the debug panel in index.html is enabled.
  // (Writing to missing elements used to crash this function every frame,
  // which stopped the pose from ever reaching the game.)
  // const leftWristEl = document.getElementById("left-wrist");
  // const rightWristEl = document.getElementById("right-wrist");
  // const leftHipEl = document.getElementById("left-hip");
  // const rightHipEl = document.getElementById("right-hip");
  // const leftKneeEl = document.getElementById("left-knee");
  // const rightKneeEl = document.getElementById("right-knee");
  // if (hasPerson && leftWristEl && rightWristEl) {
  //   const leftWrist = landmarks[15];
  //   const rightWrist = landmarks[16];
  //   const leftHip = landmarks[23];
  //   const rightHip = landmarks[24];
  //   const leftKnee = landmarks[25];
  //   const rightKnee = landmarks[26];
  //   leftWristEl.textContent =
  //     `Left wrist x: ${leftWrist.x.toFixed(2)} y: ${leftWrist.y.toFixed(2)}`;
  //   rightWristEl.textContent =
  //     `Right wrist x: ${rightWrist.x.toFixed(2)} y: ${rightWrist.y.toFixed(2)}`;
  //   leftHipEl.textContent =
  //     `Left hip x: ${leftHip.x.toFixed(2)} y: ${leftHip.y.toFixed(2)}`;
  //   rightHipEl.textContent =
  //     `Right hip x: ${rightHip.x.toFixed(2)} y: ${rightHip.y.toFixed(2)}`;
  //   leftKneeEl.textContent =
  //     `Left knee x: ${leftKnee.x.toFixed(2)} y: ${leftKnee.y.toFixed(2)}`;
  //   rightKneeEl.textContent =
  //     `Right knee x: ${rightKnee.x.toFixed(2)} y: ${rightKnee.y.toFixed(2)}`;
  // }

  const pose = readPose(landmarks, video.videoWidth || 640, video.videoHeight || 480);
  const seen = pose.command;
  if (seen === candidate) {
    candidateFrames++;
  } else {
    candidate = seen;
    candidateFrames = 1;
  }
  if (candidateFrames >= FRAMES_TO_CONFIRM) command = candidate;

  const poseEl = document.getElementById("current-pose");
  if (poseEl) {
    const labels = {
      none: "Flying straight", left: "← Strafing left", right: "Strafing right →",
      up: "↑ Flying up", down: "↓ Diving down",
    };
    if (!hasPerson) poseEl.textContent = "Step into view of the camera";
    else if (pose.left === null || pose.right === null)
      poseEl.textContent = "Can't see both arms — step back a little";
    else poseEl.textContent = labels[command];
  }

  // for jumping on land, we want to detect if the player's hips and knees are not far apart,
  // which is how we can tell if they are squatting (the chosen gesture for making the kangaroo jump)
  if ((landmarks[25].y - landmarks[23].y) < 0.1 && (landmarks[25].y - landmarks[23].y) > -0.1
    || (landmarks[26].y - landmarks[24].y) < 0.1 && (landmarks[26].y - landmarks[24].y) > -0.1) {
    // debugging
    // leftHipEl.textContent = "Jumping high";
    // rightHipEl.textContent = "like a kangaroo!";
    command = "jump";
    jump(command);
  }

  // call these functions to process the poses
  strafeLeft(command);
  strafeRight(command);
  flyUp(command);
  diveDown(command);

  // Tell the game what the pilot is doing. Sent every frame so the game can
  // tell the camera is still alive (it falls back to arrow keys otherwise).
  gameFrame.contentWindow.postMessage({ type: "pose", command }, "*");
  swimFrame.contentWindow.postMessage({ type: "pose", command }, "*");
  landFrame.contentWindow.postMessage({ type: "pose", command }, "*");
}

// The game does the actual steering (see game.js). These hooks stay here in case
// you want to add something extra when a pose is recognised, such as a sound.
function strafeLeft(command) {
  if (command !== "left") return;
}

function strafeRight(command) {
  if (command !== "right") return;
}

function flyUp(command) {
  if (command !== "up") return;
}

function diveDown(command) {
  if (command !== "down") return;
}

function jump(command) {
  if (command === "jump" && mode == "jumping") {
    let boing = document.getElementById("jump-sound");
    boing.play();
  } else return;
}

// switch the website to flying mode
function switchToFlying() {
  let gust = document.getElementById("start-flying");

  title.textContent = "Flying Game";
  vidSectHeading.textContent = "Take to the skies!"
  modeSectHeading.textContent = "You're currently flying!"
  vidSectFlavor.textContent = "Hold your arms out like wings to fly";

  swimAudio.pause();
  jumpAudio.pause();
  gust.play();
  flyAudio.play();

  body.style.background = "linear-gradient(rgb(157, 222, 250) 85%, rgb(255, 168, 98) 99%)";
  title.style = "color: white; font-size: 72px; font-family: \"Knewave\", system-ui; font-weight: 400; font-style: normal; text-align: center; margin-top: 0;";
  vidSect.style.backgroundColor = "white";
  modeSect.style.backgroundColor = "white";
  vidSectHeading.style = "color: #ff7700;";
  modeSectHeading.style = "color: #ff7700;";
  vidSectControls.innerHTML = "<p><img src=\"assets/leanLeft.png\" width=\"35px\"> <span style=\"color: #ce2900\">tilt your wings left to strafe left</span></p>"
                    + "<p><img src=\"assets/leanRight.png\" width=\"35px\"> <span style=\"color: #ce2900\">tilt your wings right to strafe right</span></p>"
                    + "<p><img src=\"assets/armsUp.png\" width=\"30px\"> <span style=\"color: #ce2900\">raise both wings to fly upward</span></p>"
                    + "<p><img src=\"assets/armsDown.png\" width=\"30px\"> <span style=\"color: #ce2900\">lower both wings to dive downward</span></p>";
  for (let text of vidSectControlText) {
    text.style = "color: #ce2900;";
  }
  for (let b of buttons) {
    b.style = "color: #ce2900; background-color: #d5e0e6;";
  }
  flyGame.style.display = "block";
  swimGame.style.display = "none";
  jumpGame.style.display = "none";

  mode = "flying";
}

// switch the website to swimming mode
function switchToSwimming() {
  let splash = document.getElementById("start-swimming");

  title.textContent = "Swimming Game";
  vidSectHeading.textContent = "Dive into the sea!"
  modeSectHeading.textContent = "You're currently swimming!"
  vidSectFlavor.textContent = "Hold your arms out like fins to swim";

  flyAudio.pause();
  jumpAudio.pause();
  splash.play();
  swimAudio.play();

  body.style.background = "linear-gradient(rgb(47, 102, 219) 85%, rgb(0, 54, 170) 99%";
  title.style = "color: #0f183b; font-size: 72px; font-family: \"Flavors\", cursive; font-weight: 400; font-style: normal; text-align: center; margin-top: 0;";
  vidSect.style.backgroundColor = "#0f183b";
  modeSect.style.backgroundColor = "#0f183b";
  vidSectHeading.style = "color: #44e65a";
  modeSectHeading.style = "color: #44e65a";
  vidSectControls.innerHTML = "<p><img src=\"assets/leanLeftB.png\" width=\"35px\"> <span style=\"color: #20bb73\">tilt your fins left to strafe left</span></p>"
                    + "<p><img src=\"assets/leanRightB.png\" width=\"35px\"> <span style=\"color: #20bb73\">tilt your fins right to strafe right</span></p>"
                    + "<p><img src=\"assets/armsUpB.png\" width=\"30px\"> <span style=\"color: #20bb73\">raise both fins to swim upward</span></p>"
                    + "<p><img src=\"assets/armsDownB.png\" width=\"30px\"> <span style=\"color: #20bb73\">lower both fins to dive downward</span></p>";
  for (let text of vidSectControlText) {
    text.style = "color: #20bb73";
  }
  for (let b of buttons) {
    b.style = "color: #20bb73; background-color: #232e5a;";
  }
  flyGame.style.display = "none";
  swimGame.style.display = "block";
  jumpGame.style.display = "none";

  mode = "swimming";
}

// switch the website to jumping mode
function switchToJumping() {
  let landing = document.getElementById("start-jumping");

  title.textContent = "Jumping Game";
  vidSectHeading.textContent = "Get a hop on!"
  modeSectHeading.textContent = "You're currently jumping!"
  vidSectFlavor.textContent = "Squat and tilt your body to hop around";

  flyAudio.pause();
  swimAudio.pause();
  landing.play();
  jumpAudio.play();

  body.style.background = "linear-gradient(rgb(243, 184, 73) 85%, rgb(85, 51, 7) 99%";
  title.style = "color: #312e29; font-size: 68px; font-family: \"Frijole\", cursive; font-weight: 400; font-style: normal; text-align: center; margin-top: 0;";
  vidSect.style.backgroundColor = "#312e29";
  modeSect.style.backgroundColor = "#312e29";
  vidSectHeading.style = "color: #d8d1bf";
  modeSectHeading.style = "color: #d8d1bf";
  // the squatting gesture will need to be resized by a teammate
  vidSectControls.innerHTML = "<p><img src=\"assets/leanLeftC.png\" width=\"35px\"> <span style=\"color: #b4ad9b\">tilt your body left to strafe left</span></p>"
                    + "<p><img src=\"assets/leanRightC.png\" width=\"35px\"> <span style=\"color: #b4ad9b\">tilt your body right to strafe right</span></p>"
                    + "<p><img src=\"assets/New squat image.png\" width=\"40px\" style=\"padding-left: -20px; padding-right: -20px\"> <span style=\"color: #b4ad9b\">squat down to jump forward</span></p>";
  for (let text of vidSectControlText) {
    text.style = "color: #b4ad9b";
  }
  for (let b of buttons) {
    b.style = "color: #b4ad9b; background-color: #14120f;";
  }
  flyGame.style.display = "none";
  swimGame.style.display = "none";
  jumpGame.style.display = "block";

  mode = "jumping";
}

export function getMode() {
  return mode;
}

startCamera();
switchToFlying();

// adding event listeners for the buttons
document.getElementById("jump-button").addEventListener("click", switchToJumping);
document.getElementById("swim-button").addEventListener("click", switchToSwimming);
document.getElementById("fly-button").addEventListener("click", switchToFlying);
