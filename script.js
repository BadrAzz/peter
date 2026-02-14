const yesBtn = document.getElementById("yesBtn");
const noBtn  = document.getElementById("noBtn");
const bubble = document.getElementById("bubble");
const hint   = document.getElementById("hint");
const card   = document.querySelector(".card");

const TOTAL_NO_STAGES = 10;
let noStage = 0;
let noFallStartTime = 0;
let noButtonMovedToBody = false;
let noOriginalLeft = 0;
let noOriginalTop = 0;
let noFinaleFrozen = false;
let noDecoys = [];
let decoyHoverCount = 0;
let stage8Handled = false;
let stage8ListenerAttached = false;
let noButtonPeekPhase = false;
let cornerHintTimeoutId = null;
let fadedHintTimeoutId = null;
let yesStoryCardIndex = 0;

const YES_STORY_CARDS = [
  { t: "from day 1...", i: "images/day1.jpg" },
  { t: "We had our first burger 🍔", i: "images/burger1.jpg" },
  { t: "and many more...", s: ["images/burger2.jpg", "images/wrap.jpg", "images/pasta.jpg"] },
  { t: "we took our first selfie", i: "images/1st.jpg" },
  { t: "and many more...", s: ["images/2nd.jpg", "images/3rd.jpg"] },
  { t: "from this birthday message...", i: "images/birthday.jpg" },
  { t: "to this happy soul", i: "images/happy.jpg" },
  { t: "to major moments spent together...", s: ["images/ifrane.jpg", "images/ifrane 2.jpg"] },
  { t: "to finding my style...", s: ["images/wardrobe.jpg", "images/style.jpg"] },
  { t: "and rebranding my socials", i: "images/insta.jpg" },
  { t: "to cerelac...", i: "images/cerelac.jpg" },
  { t: "and a puree recipe we sadly can't hear :(", i: "images/puree.jpg" },
  { t: "to my excited baby...", i: "images/excited.jpg" },
  { t: "and matching together", i: "images/matchy.jpg" },
  { t: "to bringing color into my life...", s: ["images/color1.jpg", "images/color 2.jpg"] },
  { t: "and eating so much until we cannot no more", i: "images/breakfast.jpg" },
  { t: "From Day 1...", i: "images/1st.jpg" },
  { t: "to Day 276!", i: "images/day276.jpg" },
  { t: "My هاجر ... Kanhebbek", i: "images/goofy.jpg", last: true },
];

const DEBUG_NO = typeof window !== "undefined" && (window.DEBUG_NO === true || /[?&]debug=1/i.test(window.location.search || ""));

function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }

const FALL_DROP_PX = 220;
const PADDING = 16;
const MIN_INSET_PX = 100;

function ensureNoButtonInBody() {
  if (noButtonMovedToBody || !noBtn || !document.body.contains(noBtn)) return;
  document.body.appendChild(noBtn);
  noButtonMovedToBody = true;
  noBtn.style.position = "fixed";
  noBtn.style.zIndex = "25";
  if (DEBUG_NO) console.log("[NO] button moved to body for viewport-relative positioning");
}

function getNoButtonPlacementZone() {
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const w = noBtn.offsetWidth || 80;
  const h = noBtn.offsetHeight || 48;
  const spaceX = vw - w;
  const spaceY = vh - h - FALL_DROP_PX;
  const insetX = spaceX <= 0 ? PADDING : Math.max(PADDING, Math.min(MIN_INSET_PX, Math.floor(spaceX / 3)));
  const insetY = spaceY <= 0 ? PADDING : Math.max(PADDING, Math.min(MIN_INSET_PX, Math.floor(spaceY / 3)));
  let minLeft = insetX;
  let maxLeft = vw - w - insetX;
  let minTop = insetY;
  let maxTop = vh - h - FALL_DROP_PX - insetY;
  if (maxLeft < minLeft) { minLeft = PADDING; maxLeft = Math.max(minLeft, vw - w - PADDING); }
  if (maxTop < minTop) { minTop = PADDING; maxTop = Math.max(minTop, vh - h - PADDING - FALL_DROP_PX); }
  const zone = { minLeft, maxLeft, minTop, maxTop, w, h, vw, vh };
  if (DEBUG_NO && (maxLeft - minLeft < 0 || maxTop - minTop < 0)) {
    console.warn("[NO] invalid zone", zone);
  }
  return zone;
}

function setNoButtonPosition(left, top, source) {
  ensureNoButtonInBody();
  const zone = getNoButtonPlacementZone();
  const clampedLeft = clamp(left, zone.minLeft, zone.maxLeft);
  const clampedTop = clamp(top, zone.minTop, zone.maxTop);
  noBtn.style.position = "fixed";
  noBtn.style.left = `${clampedLeft}px`;
  noBtn.style.top = `${clampedTop}px`;
  if (DEBUG_NO) {
    const changed = (Math.abs(clampedLeft - left) > 0.5 || Math.abs(clampedTop - top) > 0.5);
    console.log(`[NO] setPosition source=${source} left=${clampedLeft.toFixed(0)} top=${clampedTop.toFixed(0)} zone=[${zone.minLeft}-${zone.maxLeft}, ${zone.minTop}-${zone.maxTop}]${changed ? " (clamped)" : ""}`);
  }
  return { left: clampedLeft, top: clampedTop };
}

function setNoButtonPositionUnsafe(left, top) {
  ensureNoButtonInBody();
  noBtn.style.position = "fixed";
  noBtn.style.left = `${left}px`;
  noBtn.style.top = `${top}px`;
}

function enforceNoButtonInBounds() {
  noBtn.classList.remove("shake", "fall", "pop");
  noBtn.style.transform = "none";
  noBtn.style.opacity = "1";
  void noBtn.offsetWidth;

  ensureNoButtonInBody();
  const zone = getNoButtonPlacementZone();
  let left = parseFloat(noBtn.style.left);
  let top = parseFloat(noBtn.style.top);
  if (!Number.isFinite(left) || !Number.isFinite(top)) {
    const rect = noBtn.getBoundingClientRect();
    left = rect.left;
    top = rect.top;
  }
  setNoButtonPosition(left, top, "enforce");
}

function clampNoButtonPositionOnly() {
  if (!document.body.contains(noBtn)) return;
  if (noButtonPeekPhase) return;
  if ((noStage % TOTAL_NO_STAGES) === 9) return;
  if (noBtn.classList.contains("fall") && (Date.now() - noFallStartTime) > 650) {
    noBtn.classList.remove("fall");
    noBtn.style.opacity = "1";
    noBtn.style.transform = "none";
    moveNoButtonRandomly();
    return;
  }
  const zone = getNoButtonPlacementZone();
  const left = parseFloat(noBtn.style.left);
  const top = parseFloat(noBtn.style.top);
  if (!Number.isFinite(left) || !Number.isFinite(top)) return;
  if (left < zone.minLeft || left > zone.maxLeft || top < zone.minTop || top > zone.maxTop) {
    setNoButtonPosition(left, top, "interval");
  }
}

function moveNoButtonRandomly() {
  enforceNoButtonInBounds();
  const zone = getNoButtonPlacementZone();
  const rangeX = Math.max(0, zone.maxLeft - zone.minLeft);
  const rangeY = Math.max(0, zone.maxTop - zone.minTop);
  const x = zone.minLeft + Math.random() * rangeX;
  const y = zone.minTop + Math.random() * rangeY;
  setNoButtonPosition(x, y, "moveRandom");
  enforceNoButtonInBounds();
}

function moveNoButtonRandomlyOutsideCard() {
  enforceNoButtonInBounds();
  const zone = getNoButtonPlacementZone();
  const cardRect = card.getBoundingClientRect();
  const w = zone.w;
  const h = zone.h;
  const overlaps = (x, y) => {
    return !(x + w <= cardRect.left || x >= cardRect.right || y + h <= cardRect.top || y >= cardRect.bottom);
  };
  for (let i = 0; i < 50; i++) {
    const rangeX = Math.max(0, zone.maxLeft - zone.minLeft);
    const rangeY = Math.max(0, zone.maxTop - zone.minTop);
    const x = zone.minLeft + Math.random() * rangeX;
    const y = zone.minTop + Math.random() * rangeY;
    if (!overlaps(x, y)) {
      setNoButtonPosition(x, y, "moveRandom");
      enforceNoButtonInBounds();
      return;
    }
  }
  setNoButtonPosition(zone.minLeft, zone.minTop, "moveRandom");
  enforceNoButtonInBounds();
}

function stage8SetupListenerAndPosition() {
  const cardRect = card.getBoundingClientRect();
  const w = noBtn.offsetWidth || 80;
  const h = noBtn.offsetHeight || 48;
  const left = parseFloat(noBtn.style.left);
  const top = parseFloat(noBtn.style.top);
  const insideCard = Number.isFinite(left) && Number.isFinite(top) &&
    !(left + w <= cardRect.left || left >= cardRect.right || top + h <= cardRect.top || top >= cardRect.bottom);
  if (insideCard) moveNoButtonRandomlyOutsideCard();
  if (stage8ListenerAttached) return;
  stage8ListenerAttached = true;
  stage8Handled = false;
  const onMissed = (e) => {
    e.preventDefault();
    e.stopPropagation();
    if (stage8Handled) return;
    stage8Handled = true;
    stage8ListenerAttached = false;
    noBtn.removeEventListener("mousedown", onMissed);
    noBtn.removeEventListener("touchstart", onMissed);
    const wasAt = noBtn.getBoundingClientRect();
    noStage++;
    moveNoButtonRandomlyOutsideCard();
    const tip = document.createElement("span");
    tip.className = "missed-tooltip";
    tip.textContent = "Missed! 😏";
    tip.style.left = `${wasAt.left + wasAt.width / 2}px`;
    tip.style.top = `${wasAt.top + wasAt.height / 2}px`;
    tip.style.transform = "translate(-50%, -50%)";
    document.body.appendChild(tip);
    setTimeout(() => tip.remove(), 650);
  };
  noBtn.addEventListener("mousedown", onMissed, { once: true });
  noBtn.addEventListener("touchstart", onMissed, { once: true, passive: false });
}

function setHint(text) {
  hint.textContent = text;
  hint.classList.remove("fade-in");
  void hint.offsetWidth;
  hint.classList.add("fade-in");
}

function clearNoHint() {
  if (cornerHintTimeoutId != null) {
    clearTimeout(cornerHintTimeoutId);
    cornerHintTimeoutId = null;
  }
  if (fadedHintTimeoutId != null) {
    clearTimeout(fadedHintTimeoutId);
    fadedHintTimeoutId = null;
  }
  document.querySelectorAll(".no-hint-arrow-wrap").forEach((el) => el.remove());
}

function showCurvedHint(options) {
  const { targetX, targetY, targetW, targetH, text, cornerIndex } = options;
  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const tw = targetW || 80;
  const th = targetH || 48;
  const centerX = targetX + tw / 2;
  const centerY = targetY + th / 2;

  let labelX, labelY;
  if (cornerIndex !== undefined) {
    const pad = 100;
    if (cornerIndex === 0) {
      labelX = targetX + pad;
      labelY = targetY + pad;
    } else if (cornerIndex === 1) {
      labelX = targetX - pad - 180;
      labelY = targetY + pad;
    } else if (cornerIndex === 2) {
      labelX = targetX + pad;
      labelY = targetY - pad - 50;
    } else {
      labelX = targetX - pad - 180;
      labelY = targetY - pad - 50;
    }
  } else {
    labelX = centerX - 85;
    labelY = centerY - 85;
  }

  labelX = Math.max(20, Math.min(vw - 220, labelX));
  labelY = Math.max(20, Math.min(vh - 80, labelY));

  const wrapLeft = Math.min(labelX, centerX) - 25;
  const wrapTop = Math.min(labelY, centerY) - 25;
  const wrapW = Math.max(labelX + 200, centerX) - wrapLeft + 40;
  const wrapH = Math.max(labelY + 55, centerY) - wrapTop + 40;

  const startX = labelX - wrapLeft + 130;
  const startY = labelY - wrapTop + 22;
  const endX = centerX - wrapLeft;
  const endY = centerY - wrapTop;
  const cx = (startX + endX) / 2 + 45;
  const cy = (startY + endY) / 2 - 35;
  const pathD = `M ${startX} ${startY} Q ${cx} ${cy} ${endX} ${endY}`;

  const wrap = document.createElement("div");
  wrap.className = "no-hint-arrow-wrap";
  wrap.style.left = `${wrapLeft}px`;
  wrap.style.top = `${wrapTop}px`;
  wrap.style.width = `${wrapW}px`;
  wrap.style.height = `${wrapH}px`;

  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", `0 0 ${wrapW} ${wrapH}`);
  svg.setAttribute("width", wrapW);
  svg.setAttribute("height", wrapH);
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", pathD);
  path.setAttribute("fill", "none");
  path.setAttribute("stroke", "var(--muted)");
  path.setAttribute("stroke-width", "2.5");
  path.setAttribute("stroke-linecap", "round");
  path.setAttribute("opacity", "0.75");
  svg.appendChild(path);

  const textEl = document.createElement("span");
  textEl.className = "no-hint-arrow-text";
  textEl.textContent = text;
  textEl.style.left = `${labelX - wrapLeft}px`;
  textEl.style.top = `${labelY - wrapTop}px`;

  wrap.appendChild(svg);
  wrap.appendChild(textEl);
  document.body.appendChild(wrap);
}

function showPulsatingYesOnly() {
  document.body.classList.remove("cursor-hammer");
  card.classList.add("card-white");
  card.innerHTML = `
    <div class="top fade-in">
      <h1 class="question">Will you be my Valentine?</h1>
      <p class="sub">One button left…</p>
    </div>
    <section class="actions" aria-label="Answer">
      <button type="button" class="btn btn-yes pulsate-btn" id="pulsatingYesBtn">Yes 💛</button>
    </section>
    <p id="hint" class="hint">Go on… 💛</p>
  `;
  const hintEl = document.getElementById("hint");
  if (hintEl) hintEl.textContent = "Go on… 💛";
  const btn = document.getElementById("pulsatingYesBtn");
  if (btn) {
    const go = (e) => {
      runYesPath(e);
      btn.removeEventListener("click", go);
      btn.removeEventListener("touchstart", goTouch);
    };
    const goTouch = (e) => {
      e.preventDefault();
      runYesPath(e);
      btn.removeEventListener("click", go);
      btn.removeEventListener("touchstart", goTouch);
    };
    btn.addEventListener("click", go, { once: true });
    btn.addEventListener("touchstart", goTouch, { once: true, passive: false });
  }
}

function runYesPath(e) {
  const x = e.clientX != null ? e.clientX : (e.touches && e.touches[0] ? e.touches[0].clientX : 0);
  const y = e.clientY != null ? e.clientY : (e.touches && e.touches[0] ? e.touches[0].clientY : 0);
  startYesBubble(x, y);
}

function showYesScreenWithPulsate() {
  document.body.classList.add("celebrate");
  document.body.classList.remove("cursor-hammer");
  card.classList.add("pulsate");
  card.innerHTML = `
    <div class="top fade-in">
      <div class="badge">YAYYYYY 💛</div>
      <h1 class="question">She said YES!</h1>
      <p class="sub" style="margin-top:8px">
        Hajar, you just make my whole universe softer. 🌙✨<br/>
        Happy Valentine's Day 💛
      </p>
      <div style="margin-top:18px; color: rgba(107,82,70,0.95); font-weight:700;">
        (Now come get your hug 😌)
      </div>
    </div>
  `;
}

function runFinaleNo() {
  if (noFinaleFrozen) return;
  noFinaleFrozen = true;
  noBtn.classList.add("no-frozen");
  noBtn.style.opacity = "0.9";
  document.body.classList.add("cursor-hammer");
  setHint("Now... hit it! 🔨");
  const doBreak = (e) => {
    e.preventDefault();
    e.stopPropagation();
    noBtn.removeEventListener("click", doBreak);
    noBtn.removeEventListener("touchstart", doBreak);
    noBtn.classList.add("no-break");
    setTimeout(() => {
      noBtn.remove();
      setHint("Oops! Hani mchit 😢");
      setTimeout(() => showPulsatingYesOnly(), 1200);
    }, 920);
  };
  noBtn.addEventListener("click", doBreak, { once: true });
  noBtn.addEventListener("touchstart", doBreak, { once: true, passive: false });
}

function startYesBubble(x, y) {
  if (noBtn && document.body.contains(noBtn)) {
    noBtn.style.visibility = "hidden";
    noBtn.style.pointerEvents = "none";
  }
  bubble.style.setProperty("--bx", `${x}px`);
  bubble.style.setProperty("--by", `${y}px`);
  bubble.classList.remove("grow", "bubble-yes");
  void bubble.offsetWidth;
  bubble.classList.add("grow", "bubble-yes");
  setTimeout(() => {
    document.body.classList.add("yes-story", "celebrate");
    bubble.classList.remove("grow", "bubble-yes");
    showYesStoryCards();
  }, 920);
}

function buildStoryCardHTML(data) {
  let html = `<p class="story-text">${escapeHtml(data.t)}</p>`;
  if (data.i) {
    html += `<div class="story-photos"><div class="polaroid-wrap"><img src="${escapeHtml(encodeURI(data.i))}" alt="" loading="lazy"></div></div>`;
  } else if (data.s && data.s.length) {
    html += `<div class="story-photos polaroid-row">`;
    data.s.forEach((src, i) => {
      const rot = (i % 2 === 0 ? -1 : 1) * (3 + i * 2);
      html += `<div class="polaroid-wrap polaroid-overlap" style="--rot: ${rot}deg; --n: ${i}"><img src="${escapeHtml(encodeURI(src))}" alt="" loading="lazy"></div>`;
    });
    html += "</div>";
  }
  return html;
}

function attachStoryNextHandler(btn, index) {
  btn.addEventListener("click", function goNext() {
    const data = YES_STORY_CARDS[index];
    if (data && data.last) {
      card.innerHTML = `
        <div class="top fade-in">
          <div class="badge">YAYYYYY 💛</div>
          <h1 class="question">She said YES!</h1>
          <p class="sub" style="margin-top:8px">
            Hajar, you just made my whole universe softer. 🌙✨<br/>
            Happy Valentine's Day 💛
          </p>
          <div style="margin-top:18px; color: rgba(107,82,70,0.95); font-weight:700;">(Now come get your hug 😌)</div>
        </div>
      `;
      return;
    }
    btn.style.pointerEvents = "none";
    card.classList.add("flip-out");
    card.addEventListener("transitionend", function onOut() {
      card.removeEventListener("transitionend", onOut);
      card.classList.remove("flip-out");
      yesStoryCardIndex = index + 1;
      const nextData = YES_STORY_CARDS[yesStoryCardIndex];
      if (!nextData) {
        btn.style.pointerEvents = "";
        return;
      }
      card.innerHTML = "";
      const nextContainer = document.createElement("div");
      nextContainer.className = "story-cards";
      const nextCardEl = document.createElement("div");
      nextCardEl.className = "story-card fade-in";
      nextCardEl.innerHTML = buildStoryCardHTML(nextData);
      nextContainer.appendChild(nextCardEl);
      const nextBtn = document.createElement("button");
      nextBtn.type = "button";
      nextBtn.className = "story-next";
      nextBtn.setAttribute("aria-label", "Next");
      nextBtn.innerHTML = '<span class="arrow"><svg viewBox="0 0 72 28" xmlns="http://www.w3.org/2000/svg"><path d="M4 14 Q 22 11 38 14 Q 52 17 56 14" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M66 14 L 56 8 M 66 14 L 56 20" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
      card.appendChild(nextContainer);
      card.appendChild(nextBtn);
      card.classList.add("flip-in");
      requestAnimationFrame(() => {
        requestAnimationFrame(() => {
          card.classList.add("flip-in-visible");
        });
      });
      card.addEventListener("transitionend", function onIn(e) {
        if (e.propertyName !== "transform") return;
        card.removeEventListener("transitionend", onIn);
        card.classList.remove("flip-in", "flip-in-visible");
        attachStoryNextHandler(nextBtn, yesStoryCardIndex);
      });
    });
  });
}

function renderYesStoryCard(index) {
  const data = YES_STORY_CARDS[index];
  if (!data) return;
  const container = document.createElement("div");
  container.className = "story-cards";
  const cardEl = document.createElement("div");
  cardEl.className = "story-card fade-in";
  cardEl.innerHTML = buildStoryCardHTML(data);
  container.appendChild(cardEl);
  const nextBtn = document.createElement("button");
  nextBtn.type = "button";
  nextBtn.className = "story-next";
  nextBtn.setAttribute("aria-label", "Next");
  nextBtn.innerHTML = '<span class="arrow"><svg viewBox="0 0 72 28" xmlns="http://www.w3.org/2000/svg"><path d="M4 14 Q 22 11 38 14 Q 52 17 56 14" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M66 14 L 56 8 M 66 14 L 56 20" fill="none" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/></svg></span>';
  card.innerHTML = "";
  card.appendChild(container);
  card.appendChild(nextBtn);
  attachStoryNextHandler(nextBtn, index);
}

function escapeHtml(s) {
  const div = document.createElement("div");
  div.textContent = s;
  return div.innerHTML;
}

function showYesStoryCards() {
  yesStoryCardIndex = 0;
  card.classList.remove("pulsate");
  card.classList.add("story-mode");
  renderYesStoryCard(0);
}

/* YES: bubble grows from button, darker brown fills screen, then story cards */
yesBtn.addEventListener("click", (e) => {
  const x = e.clientX != null ? e.clientX : 0;
  const y = e.clientY != null ? e.clientY : 0;
  startYesBubble(x, y);
});

/* NO: cycle of playful evasions (10 stages, then finale) */
function nextNoTrick() {
  if (!document.body.contains(noBtn)) return;
  const stage = noStage % TOTAL_NO_STAGES;
  if (stage === 6 && noButtonPeekPhase) {
    clearNoHint();
    noButtonPeekPhase = false;
    moveNoButtonRandomly();
    setHint("Can you even see me? 👻");
    noBtn.style.transition = "none";
    noBtn.style.opacity = "0.12";
    noStage++;
    fadedHintTimeoutId = setTimeout(() => {
      if ((noStage % TOTAL_NO_STAGES) !== 7 || !document.body.contains(noBtn)) return;
      const r = noBtn.getBoundingClientRect();
      showCurvedHint({ targetX: r.left, targetY: r.top, targetW: r.width, targetH: r.height, text: "I am a bit shy" });
    }, 5000);
    return;
  }
  if (stage >= 8) clearNoHint();
  if (stage !== 9 && !noBtn.classList.contains("fall") && !noButtonPeekPhase) {
    enforceNoButtonInBounds();
  }

  if (stage === 0) {
    setHint("Oh? Trying to click NO? Let's see about that 😌");
    moveNoButtonRandomly();
  }

  if (stage === 1) {
    setHint("NO is feeling nervous…");
    noBtn.classList.remove("shake");
    void noBtn.offsetWidth;
    noBtn.classList.add("shake");
    setTimeout(() => {
      noBtn.classList.remove("shake");
      moveNoButtonRandomly();
      enforceNoButtonInBounds();
    }, 180);
  }

  if (stage === 2) {
    setHint("NO slipped 😭");
    noBtn.classList.remove("fall");
    void noBtn.offsetWidth;
    noFallStartTime = Date.now();
    noBtn.classList.add("fall");
    setTimeout(() => {
      noBtn.classList.remove("fall");
      noBtn.style.opacity = "1";
      noBtn.style.transform = "none";
      moveNoButtonRandomly();
      enforceNoButtonInBounds();
      noBtn.classList.remove("respawn");
      void noBtn.offsetWidth;
      noBtn.classList.add("respawn");
      setTimeout(() => noBtn.classList.remove("respawn"), 260);
    }, 520);
  }

  if (stage === 3) {
    setHint("NO teleported. definitely magic.");
    noBtn.classList.remove("pop");
    void noBtn.offsetWidth;
    noBtn.classList.add("pop");
    setTimeout(() => {
      noBtn.classList.remove("pop");
      moveNoButtonRandomly();
      enforceNoButtonInBounds();
    }, 260);
  }

  if (stage === 4) {
    setHint("NO is running away… 🏃‍♂️💨");
    enforceNoButtonInBounds();
    const fleeForMs = 1200;
    const start = performance.now();
    const onMove = (ev) => {
      const b = getNoButtonPlacementZone();
      const left = parseFloat(noBtn.style.left);
      const top = parseFloat(noBtn.style.top);
      const currentLeft = Number.isFinite(left) ? left : b.minLeft;
      const currentTop = Number.isFinite(top) ? top : b.minTop;
      const cx = currentLeft + b.w / 2;
      const cy = currentTop + b.h / 2;
      const dx = cx - ev.clientX;
      const dy = cy - ev.clientY;
      const dist = Math.hypot(dx, dy);
      if (dist < 180) {
        const push = (180 - dist) / 180 * 120;
        const nx = (dx / (dist || 1)) * push;
        const ny = (dy / (dist || 1)) * push;
        setNoButtonPosition(currentLeft + nx, currentTop + ny, "flee");
      }
    };
    window.addEventListener("mousemove", onMove);
    const tick = (t) => {
      if (t - start > fleeForMs) {
        window.removeEventListener("mousemove", onMove);
        enforceNoButtonInBounds();
        return;
      }
      requestAnimationFrame(tick);
    };
    requestAnimationFrame(tick);
  }

  if (stage === 5) {
    if (noDecoys.length > 0) {
      return;
    }
    setHint("Which one is real? 🤔");
    decoyHoverCount = 0;
    noBtn.style.visibility = "hidden";
    noBtn.style.pointerEvents = "none";
    const zone = getNoButtonPlacementZone();
    const rangeX = Math.max(0, zone.maxLeft - zone.minLeft);
    const rangeY = Math.max(0, zone.maxTop - zone.minTop);
    const positions = [
      { x: zone.minLeft + Math.random() * rangeX, y: zone.minTop + Math.random() * rangeY },
      { x: zone.minLeft + Math.random() * rangeX, y: zone.minTop + Math.random() * rangeY },
      { x: zone.minLeft + Math.random() * rangeX, y: zone.minTop + Math.random() * rangeY },
    ];
    const onDecoyHover = (el) => {
      decoyHoverCount++;
      if (decoyHoverCount <= 2) {
        el.classList.add("vanish");
      } else {
        const rect = el.getBoundingClientRect();
        noDecoys.forEach((d) => d.remove());
        noDecoys = [];
        noBtn.style.visibility = "";
        noBtn.style.pointerEvents = "";
        noBtn.style.opacity = "1";
        setNoButtonPositionUnsafe(rect.left, rect.top);
        enforceNoButtonInBounds();
        noStage++;
      }
    };
    noDecoys = positions.map((pos, i) => {
      const el = document.createElement("button");
      el.type = "button";
      el.className = "btn btn-no no-decoy";
      el.textContent = noBtn.textContent;
      el.setAttribute("aria-hidden", "true");
      el.style.cssText = `position:fixed;left:${pos.x}px;top:${pos.y}px;z-index:24;`;
      document.body.appendChild(el);
      el.addEventListener("mouseenter", () => onDecoyHover(el));
      el.addEventListener("touchstart", (e) => { e.preventDefault(); onDecoyHover(el); }, { passive: false });
      return el;
    });
  }

  if (stage === 6) {
    setHint("Where did it go?!");
    noBtn.classList.add("no-shrink");
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const w = noBtn.offsetWidth || 80;
    const h = noBtn.offsetHeight || 48;
    const peek = 52;
    const corners = [
      { x: -w + peek, y: -h + peek },
      { x: vw - peek, y: -h + peek },
      { x: -w + peek, y: vh - peek },
      { x: vw - peek, y: vh - peek },
    ];
    const cornerIndex = Math.floor(Math.random() * 4);
    const corner = corners[cornerIndex];
    console.log("[NO stage 6] scheduled peek in 580ms", { cornerIndex, corner, w, h, vw, vh });
    setTimeout(() => {
      noButtonPeekPhase = true;
      noBtn.classList.remove("no-shrink");
      noBtn.style.transform = "none";
      noBtn.style.opacity = "1";
      setNoButtonPositionUnsafe(corner.x, corner.y);
      cornerHintTimeoutId = setTimeout(() => {
        if (!noButtonPeekPhase) return;
        showCurvedHint({
          targetX: corner.x,
          targetY: corner.y,
          targetW: w,
          targetH: h,
          text: "shhh. here I am",
          cornerIndex,
        });
      }, 10000);
      if (DEBUG_NO) console.log("[NO stage 6] peeking in corner – find it to continue", { left: noBtn.style.left, top: noBtn.style.top });
    }, 580);
  }

  if (stage === 7) {
    clearNoHint();
    setHint("Try and catch me 😏");
    noBtn.style.transition = "none";
    noBtn.style.opacity = "1";
    noStage++;
    stage8SetupListenerAndPosition();
    return;
  }

  if (stage === 8) {
    setHint("Try and catch me 😏");
    stage8SetupListenerAndPosition();
  }

  if (stage === 9) {
    setHint("Fine... go on. Click me. Maybe. 😤");
    if (yesBtn && document.body.contains(yesBtn)) {
      const yesRect = yesBtn.getBoundingClientRect();
      const gap = 14;
      const w = noBtn.offsetWidth || 80;
      const h = noBtn.offsetHeight || 48;
      const noLeft = yesRect.right + gap;
      const noTop = yesRect.top + (yesRect.height - h) / 2;
      setNoButtonPositionUnsafe(noLeft, noTop);
    } else {
      setNoButtonPositionUnsafe(noOriginalLeft, noOriginalTop);
    }
  }

  if (stage < 9 && !(stage === 5 && noDecoys.length > 0) && stage !== 6 && stage !== 8) noStage++;
}

/* Make NO hard to click: trigger on hover/touch/attempted focus */
noBtn.addEventListener("mouseenter", nextNoTrick);
noBtn.addEventListener("touchstart", (e) => { e.preventDefault(); nextNoTrick(); }, { passive:false });
noBtn.addEventListener("focus", () => { nextNoTrick(); });

noBtn.addEventListener("click", (e) => {
  e.preventDefault();
  if (!document.body.contains(noBtn)) return;
  const stage = noStage % TOTAL_NO_STAGES;
  if (stage === 9) {
    runFinaleNo();
    return;
  }
  setHint("Nice try 😌");
  nextNoTrick();
});

/* Start with NO not too evil: only moves after first hover */
setHint("Go on… choose wisely 💛");

(function storeOriginalNoPosition() {
  const r = noBtn.getBoundingClientRect();
  noOriginalLeft = r.left;
  noOriginalTop = r.top;
})();

if (DEBUG_NO) {
  const z = getNoButtonPlacementZone();
  console.log("[NO] init viewport", window.innerWidth, "x", window.innerHeight, "zone", z);
}

window.addEventListener("resize", () => {
  enforceNoButtonInBounds();
  if (DEBUG_NO) console.log("[NO] resize", window.innerWidth, "x", window.innerHeight, "zone", getNoButtonPlacementZone());
});
setInterval(clampNoButtonPositionOnly, 300);
