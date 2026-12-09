"use strict";

const roundLength = 10;
const meetingIntro = [
  { speaker: "boss", text: "“Let’s discuss ...”", duration: 1050 },
  { speaker: "bailey", text: "“What are our next steps?”", duration: 1350 },
  { speaker: "boss", text: "“Let’s investigate.”", duration: 1050 },
  { speaker: "bailey", text: "“So… we don’t have any action items?”", duration: 1550 },
  { speaker: "stare", text: "Bailey stares at him peacefully.", duration: 1450 },
  { speaker: "boss", text: "“Thx. Let’s discuss further.”", duration: 1500 },
  { speaker: "boss", text: "“I’m not sure what A was talking about.”", duration: 1500 },
  { speaker: "boss", text: "“What do you think?”", duration: 1350 },
  { speaker: "boss", text: "“But I think it's better to have a meeting with A”", duration: 2200 },
  { speaker: "boss", text: "“We shall have a meeting to catch up with A.”", duration: 2000 },
  { speaker: "boss", text: "“Let’s have another meeting…”", duration: 1500 }
];
const bossLoop = [
  "“Let’s discuss…”",
  "“Let’s investigate.”",
  "“I'm not really sure…”",
  "“Let’s discuss further.”",
  "“Maybe let’s investigate first.”"
];
const battlePanel = document.querySelector("#battle-panel");
const skip = document.querySelector("#skip");
const stage = document.querySelector("#stage");
const speech = document.querySelector("#speech");
const bossScore = document.querySelector("#boss-score");
const score = document.querySelector("#score");
const timer = document.querySelector("#timer");
const fill = document.querySelector("#fill");
const burst = document.querySelector("#burst");
const best = document.querySelector("#best");
const message = document.querySelector("#message");
const start = document.querySelector("#start");
const tap = document.querySelector("#tap");
const poses = [...document.querySelectorAll("[data-pose]")];

let phase = "idle";
let husses = 0;
let repeats = 0;
let repeatLimit = 0;
let meetingBeat = 0;
let deadline = 0;
let frame = 0;
let openingTimer;
let burstTimer;
let record = 0;
try { record = Number(localStorage.getItem("bailey-huss-best")) || 0; } catch { /* Session only. */ }
best.textContent = record;

function setPhase(next) {
  phase = next;
  stage.dataset.phase = next;
}

function setPose(index) {
  poses.forEach((image, i) => { image.hidden = index !== i; });
}

function renderTime(seconds) {
  timer.firstChild.nodeValue = seconds.toFixed(1);
  fill.style.transform = "scaleX(" + seconds / roundLength + ")";
}

function showLine(speaker, text) {
  speech.dataset.speaker = speaker;
  speech.textContent = text;
}

function nextRepeat() {
  if (phase !== "opening") return;
  if (repeats === repeatLimit) {
    beginDance();
    return;
  }

  const beat = meetingIntro[meetingBeat];
  const lastRepeat = repeats === repeatLimit - 1;
  const line = beat ?? {
    speaker: "boss",
    text: lastRepeat ? "“Let’s discuss ...”" : bossLoop[(meetingBeat - meetingIntro.length) % bossLoop.length],
    duration: 950
  };
  meetingBeat++;
  showLine(line.speaker, line.text);
  if (line.speaker === "boss") {
    repeats++;
    bossScore.textContent = repeats;
  }
  openingTimer = setTimeout(nextRepeat, line.duration);
}

function beginDance() {
  setPhase("dance");
  skip.hidden = true;
  showLine("bailey", "“My turn.”");
  message.textContent = "Go! Land " + (repeats + 1) + " husses to win.";
  tap.disabled = false;
  start.disabled = true;
  deadline = performance.now() + roundLength * 1000;
  if (!battlePanel.hidden) tap.focus({ preventScroll: true });
  tick();
}

function tick() {
  if (phase !== "dance") return;
  const seconds = Math.max(0, deadline - performance.now()) / 1000;
  renderTime(seconds);
  if (seconds === 0) finish();
  else frame = requestAnimationFrame(tick);
}

function finish() {
  cancelAnimationFrame(frame);
  clearTimeout(burstTimer);
  setPhase("result");
  tap.disabled = true;
  start.disabled = false;
  start.textContent = "Play again";
  burst.hidden = true;
  const won = husses > repeats;
  showLine(won ? "bailey" : "boss", won ? "“Action item: end the meeting.”" : "“Let’s discuss further.”");
  if (won) {
    message.textContent = "You win! Bailey landed " + husses + " husses against " + repeats + " repeats.";
  } else if (husses === repeats) {
    message.textContent = "Tie! One more huss would’ve beaten the boss.";
  } else {
    message.textContent = "Boss wins this one. You needed " + (repeats + 1) + " husses.";
  }
  if (husses > record) {
    record = husses;
    best.textContent = record;
    try { localStorage.setItem("bailey-huss-best", String(record)); } catch { /* Session only. */ }
  }
}

function startRound() {
  if (phase === "opening" || phase === "dance") return;
  clearTimeout(openingTimer);
  clearTimeout(burstTimer);
  setPhase("opening");
  repeats = 0;
  meetingBeat = 0;
  husses = 0;
  repeatLimit = 8 + Math.floor(Math.random() * 7);
  bossScore.textContent = repeats;
  score.textContent = husses;
  renderTime(roundLength);
  burst.hidden = true;
  setPose(0);
  start.disabled = true;
  skip.hidden = false;
  tap.disabled = true;
  start.textContent = "Challenge in progress";
  message.textContent = "Meeting in progress. Action items pending.";
  nextRepeat();
}

function huss() {
  if (phase !== "dance") return;
  if (performance.now() >= deadline) {
    renderTime(0);
    finish();
    return;
  }
  husses++;
  score.textContent = husses;
  setPose(1 + (husses - 1) % 3);
  burst.hidden = false;
  burst.textContent = ["HUSS!", "HUSS!!", "HUSS!!!"][(husses - 1) % 3];
  stage.classList.remove("beat");
  void burst.offsetWidth;
  stage.classList.add("beat");
  clearTimeout(burstTimer);
  burstTimer = setTimeout(() => { burst.hidden = true; }, 260);

  if (husses === repeats + 1) {
    message.textContent = "You’re ahead! Keep going until time runs out.";
  }
}

start.addEventListener("click", startRound);
skip.addEventListener("click", () => {
  if (phase !== "opening") return;
  clearTimeout(openingTimer);
  repeats = repeatLimit;
  bossScore.textContent = repeats;
  beginDance();
});
tap.addEventListener("click", huss);
window.addEventListener("keydown", event => {
  const space = event.code === "Space";
  const h = event.key.toLowerCase() === "h";
  if (battlePanel.hidden || (!space && !h) || phase !== "dance" || event.ctrlKey || event.metaKey || event.altKey) return;
  event.preventDefault();
  if (!event.repeat) huss();
});
