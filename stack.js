"use strict";

const tabs = Array.from(document.querySelectorAll('[role="tab"]'));
const stackPanel = document.querySelector("#stack-panel");
const stackCount = document.querySelector("#stack-count");
const pile = document.querySelector("#huss-pile");
const payoutCount = document.querySelector("#payout-count");
const pusher = document.querySelector("#pusher");
const addButton = document.querySelector("#stack-add");
const resetStack = document.querySelector("#stack-reset");
const reducedMotion = matchMedia("(prefers-reduced-motion: reduce)");
const boardWidth = 400;
const boardHeight = 380;
const payoutEdge = 325;
const radius = 18;
const pieces = [];
let count = 0;
let paid = 0;
let queued = 0;
let tokenNumber = 0;
let clock = 0;
let lastFrame = 0;
let animation = 0;
let insertDelay = 0;

function switchTab(active) {
  for (const tab of tabs) {
    const selected = active === tab;
    tab.setAttribute("aria-selected", String(selected));
    tab.tabIndex = selected ? 0 : -1;
    document.getElementById(tab.getAttribute("aria-controls")).hidden = !selected;
  }
  if (!stackPanel.hidden) wakeMachine();
}

for (const [index, tab] of tabs.entries()) {
  tab.addEventListener("click", () => switchTab(tab));
  tab.addEventListener("keydown", event => {
    if (!["ArrowLeft", "ArrowRight", "Home", "End"].includes(event.key)) return;
    event.preventDefault();
    const next = event.key === "Home" ? 0 : event.key === "End" ? tabs.length - 1
      : (index + (event.key === "ArrowRight" ? 1 : -1) + tabs.length) % tabs.length;
    switchTab(tabs[next]);
    tabs[next].focus();
  });
}

function clamp(value, low, high) {
  return Math.max(low, Math.min(high, value));
}

function paintPiece(piece) {
  piece.node.style.left = piece.x / boardWidth * 100 + "%";
  piece.node.style.top = piece.y / boardHeight * 100 + "%";
  piece.node.style.transform = "translate(-50%, -50%) rotate(" + piece.angle + "deg)";
}

function feedToken() {
  const node = document.createElement("div");
  node.className = "huss-word";
  node.dataset.tone = tokenNumber % 4;
  node.textContent = "HUSS";
  const lanes = [205, 112, 285, 154, 248, 74, 326];
  const lane = lanes[tokenNumber % lanes.length];
  const targetX = lane + (Math.random() - .5) * 28;
  const instant = reducedMotion.matches;
  const piece = {
    node, x: instant ? targetX : 200, y: instant ? 155 : 35,
    targetX, age: 0, vx: 0, vy: 0, angle: 0,
    phase: instant ? "bed" : "entry"
  };
  tokenNumber++;
  pieces.push(piece);
  pile.append(node);
  paintPiece(piece);
}

function collide(a, b) {
  const dx = b.x - a.x;
  const dy = b.y - a.y;
  const limit = radius * 2;
  const squared = dx * dx + dy * dy;
  if (squared >= limit * limit) return;
  const distance = Math.sqrt(squared);
  const nx = distance > 0 ? dx / distance : 1;
  const ny = distance > 0 ? dy / distance : 0;
  const correction = (limit - distance) * .49;
  a.x -= nx * correction;
  a.y -= ny * correction;
  b.x += nx * correction;
  b.y += ny * correction;

  const closing = (b.vx - a.vx) * nx + (b.vy - a.vy) * ny;
  if (closing >= 0) return;
  const impulse = -closing * .63;
  a.vx -= impulse * nx;
  a.vy -= impulse * ny;
  b.vx += impulse * nx;
  b.vy += impulse * ny;
}

function pushPiece(piece, face, speed) {
  if (piece.y >= face + radius) return;
  piece.y = face + radius;
  piece.vy = Math.max(piece.vy, speed);
}

function advanceMachine(dt) {
  const previousFace = 133 - 37 * Math.cos(clock * 3.7);
  clock += dt;
  const face = 133 - 37 * Math.cos(clock * 3.7);
  const speed = Math.max(0, (face - previousFace) / dt);
  insertDelay -= dt;
  if (queued && insertDelay <= 0) {
    feedToken();
    queued--;
    insertDelay = .115;
  }

  const onBed = [];
  for (const piece of pieces) {
    piece.age += dt;
    if (piece.phase === "entry") {
      const sideways = Math.min(1, piece.age / .23);
      const downward = clamp((piece.age - .11) / .235, 0, 1);
      piece.x = 200 + (piece.targetX - 200) * sideways;
      piece.y = 35 + 120 * downward ** 2;
      piece.angle = (piece.targetX - 200) * .12 * (1 - downward);
      if (downward === 1) {
        piece.phase = "bed";
        piece.vy = 34;
      }
    } else if (piece.phase === "fall") {
      piece.vy += 1000 * dt;
      piece.y += piece.vy * dt;
      piece.x = clamp(piece.x + piece.vx * dt, 32, 368);
      piece.angle += 105 * dt;
    } else {
      piece.x += piece.vx * dt;
      piece.y += piece.vy * dt;
      const friction = Math.exp(-7 * dt);
      piece.vx *= friction;
      piece.vy *= friction;
      piece.angle = clamp(piece.angle + piece.vx * dt * .55, -28, 28);
    }
    if (piece.phase === "bed") onBed.push(piece);
  }

  for (let pass = 0; pass < 3; pass++) {
    for (const piece of onBed) {
      pushPiece(piece, face, speed);
      if (piece.x < 35 || piece.x > 365) {
        piece.x = clamp(piece.x, 35, 365);
        piece.vx *= -.3;
      }
    }
    for (let i = 0; i < onBed.length; i++) {
      for (let j = i + 1; j < onBed.length; j++) collide(onBed[i], onBed[j]);
    }
  }

  for (const piece of onBed) {
    pushPiece(piece, face, speed);
    piece.x = clamp(piece.x, 35, 365);
    if (piece.y > payoutEdge) {
      piece.phase = "fall";
      piece.vy = reducedMotion.matches ? 950 : Math.max(92, piece.vy);
    }
  }

  for (let i = pieces.length - 1; i >= 0; i--) {
    if (pieces[i].y < boardHeight + 17) continue;
    pieces[i].node.remove();
    pieces.splice(i, 1);
    payoutCount.value = String(++paid);
  }
  return face;
}

function drawMachine(now) {
  animation = 0;
  if (stackPanel.hidden) {
    lastFrame = 0;
    return;
  }

  let elapsed = lastFrame ? Math.min(.05, (now - lastFrame) / 1000) : 1 / 60;
  lastFrame = now;
  let face = 133 - 37 * Math.cos(clock * 3.7);
  while (elapsed > 0) {
    const step = Math.min(elapsed, 1 / 120);
    face = advanceMachine(step);
    elapsed -= step;
  }
  pusher.style.top = (face / boardHeight * 100 - 12) + "%";
  pieces.forEach(paintPiece);
  if (queued || pieces.length) animation = requestAnimationFrame(drawMachine);
  else lastFrame = 0;
}

function wakeMachine() {
  if (animation || (!queued && !pieces.length) || stackPanel.hidden) return;
  lastFrame = 0;
  animation = requestAnimationFrame(drawMachine);
}

function dropHuss() {
  stackCount.value = String(++count);
  queued++;
  wakeMachine();
}

addButton.addEventListener("click", dropHuss);
resetStack.addEventListener("click", () => {
  cancelAnimationFrame(animation);
  animation = lastFrame = insertDelay = clock = 0;
  count = paid = queued = tokenNumber = 0;
  pieces.length = 0;
  stackCount.value = payoutCount.value = "0";
  pusher.style.top = (96 / boardHeight * 100 - 12) + "%";
  pile.replaceChildren();
});

pusher.style.top = (96 / boardHeight * 100 - 12) + "%";

window.addEventListener("keydown", event => {
  if (stackPanel.hidden || event.code !== "Space" || event.metaKey || event.ctrlKey || event.altKey
    || event.target === resetStack) return;
  event.preventDefault();
  if (!event.repeat) dropHuss();
});
