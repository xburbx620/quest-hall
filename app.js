const STORAGE_KEY = "quest-hall-complete-v1";

const state = {
  view: "home",
  category: null,
  query: "",
  player: null,
};

function loadDone() {
  try {
    return JSON.parse(localStorage.getItem(STORAGE_KEY) || "{}");
  } catch {
    return {};
  }
}

function saveDone(map) {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(map));
}

function keyFor(categoryId, videoId) {
  return `${categoryId}:${videoId}`;
}

function isDone(categoryId, videoId) {
  return Boolean(loadDone()[keyFor(categoryId, videoId)]);
}

function setDone(categoryId, videoId, value) {
  const map = loadDone();
  const key = keyFor(categoryId, videoId);
  if (value) map[key] = true;
  else delete map[key];
  saveDone(map);
}

function counts() {
  let total = 0;
  let done = 0;
  const per = {};
  for (const id of CATEGORY_ORDER) {
    const videos = CATALOG[id].videos;
    const complete = videos.filter((v) => isDone(id, v.id)).length;
    per[id] = { done: complete, total: videos.length };
    total += videos.length;
    done += complete;
  }
  return { done, total, per };
}

function thumbUrl(id) {
  return `https://img.youtube.com/vi/${id}/hqdefault.jpg`;
}

function escapeHtml(value) {
  return String(value)
    .replaceAll("&", "&amp;")
    .replaceAll("<", "&lt;")
    .replaceAll(">", "&gt;")
    .replaceAll('"', "&quot;");
}

function updateChrome() {
  const { done, total } = counts();
  document.getElementById("overallLabel").textContent = `${done} of ${total} complete`;
  document.getElementById("overallFill").style.width = `${Math.round((done / total) * 100)}%`;
  document.getElementById("overallBar").setAttribute("aria-valuenow", String(done));
  document.getElementById("overallBar").setAttribute("aria-valuemax", String(total));
}

function renderHome() {
  const { per } = counts();
  const cards = CATEGORY_ORDER.map((id) => {
    const cat = CATALOG[id];
    const { done, total } = per[id];
    return `
      <button class="cat" data-open="${id}">
        <span class="tag">${escapeHtml(cat.tag)}</span>
        <h2>${escapeHtml(cat.title)}</h2>
        <p>${escapeHtml(cat.blurb)}</p>
        <span class="count">${done} / ${total} watched</span>
      </button>
    `;
  }).join("");

  document.getElementById("app").innerHTML = `
    <section class="hero">
      <h1>Pick a trail. Check a box when you finish.</h1>
      <p>
        Twenty lessons in each hall. Watch the video, then mark it complete.
        Your checks stay on this computer so you can keep going next time.
      </p>
    </section>
    <section class="grid">${cards}</section>
  `;

  document.querySelectorAll("[data-open]").forEach((btn) => {
    btn.addEventListener("click", () => {
      state.category = btn.getAttribute("data-open");
      state.view = "category";
      state.query = "";
      render();
    });
  });
}

function renderCategory() {
  const id = state.category;
  const cat = CATALOG[id];
  const q = state.query.trim().toLowerCase();
  const videos = cat.videos
    .map((video, index) => ({ video, index }))
    .filter(({ video }) => {
      if (!q) return true;
      return `${video.title} ${video.channel}`.toLowerCase().includes(q);
    });

  const { per } = counts();
  const rows = videos.map(({ video, index }) => {
    const done = isDone(id, video.id);
    return `
      <article class="lesson ${done ? "complete" : ""}">
        <button class="thumb" data-play="${video.id}" aria-label="Play ${escapeHtml(video.title)}">
          <img src="${thumbUrl(video.id)}" alt="" />
        </button>
        <div>
          <h3>${index + 1}. ${escapeHtml(video.title)}</h3>
          <p class="meta">${escapeHtml(video.channel)} · about ${video.minutes} min</p>
          <button class="watch" data-play="${video.id}" type="button">Watch</button>
        </div>
        <label class="done-box">
          <input type="checkbox" data-done="${video.id}" ${done ? "checked" : ""} />
          <span>${done ? "Done" : "Mark done"}</span>
        </label>
      </article>
    `;
  }).join("");

  document.getElementById("app").innerHTML = `
    <div class="toolbar">
      <button class="back" id="backHome" type="button">All subjects</button>
      <input class="search" id="search" type="search" placeholder="Search this trail" value="${escapeHtml(state.query)}" />
      <span class="count">${per[id].done} / ${per[id].total} complete</span>
    </div>
    <section class="hero">
      <h1>${escapeHtml(cat.title)}</h1>
      <p>${escapeHtml(cat.blurb)}</p>
    </section>
    <section class="lessons">
      ${rows || `<div class="empty">No videos match that search.</div>`}
    </section>
  `;

  document.getElementById("backHome").addEventListener("click", () => {
    state.view = "home";
    state.category = null;
    closePlayer();
  });
  document.getElementById("search").addEventListener("input", (event) => {
    state.query = event.target.value;
    renderCategory();
    document.getElementById("search").focus();
    const el = document.getElementById("search");
    el.setSelectionRange(el.value.length, el.value.length);
  });
  document.querySelectorAll("[data-play]").forEach((btn) => {
    btn.addEventListener("click", () => openPlayer(id, btn.getAttribute("data-play")));
  });
  document.querySelectorAll("[data-done]").forEach((box) => {
    box.addEventListener("change", () => {
      setDone(id, box.getAttribute("data-done"), box.checked);
      render();
    });
  });
}

function getFrame() {
  return document.getElementById("ytFrame");
}

function openPlayer(categoryId, videoId) {
  const video = CATALOG[categoryId].videos.find((v) => v.id === videoId);
  if (!video) return;
  state.player = { categoryId, videoId };
  const frame = getFrame();
  frame.src = `https://www.youtube-nocookie.com/embed/${videoId}?rel=0`;
  document.getElementById("playerKicker").textContent = CATALOG[categoryId].title;
  document.getElementById("playerTitle").textContent = video.title;
  document.getElementById("playerByline").textContent = `${video.channel} · about ${video.minutes} minutes`;
  document.getElementById("playerDone").checked = isDone(categoryId, videoId);
  const playerEl = document.getElementById("player");
  playerEl.hidden = false;
  playerEl.classList.add("is-open");
  document.body.style.overflow = "hidden";
}

function closePlayer() {
  const frame = getFrame();
  if (frame) {
    const next = frame.cloneNode(false);
    next.removeAttribute("src");
    frame.replaceWith(next);
  }
  const playerEl = document.getElementById("player");
  playerEl.hidden = true;
  playerEl.classList.remove("is-open");
  state.player = null;
  document.body.style.overflow = "";
  render();
}

window.closePlayer = closePlayer;

function render() {
  updateChrome();
  if (state.view === "home") renderHome();
  else renderCategory();
}

document.getElementById("homeBtn").addEventListener("click", () => {
  state.view = "home";
  state.category = null;
  closePlayer();
});

function bindClose(id) {
  const el = document.getElementById(id);
  if (!el) return;
  el.addEventListener("click", (event) => {
    event.preventDefault();
    event.stopPropagation();
    closePlayer();
  });
}

bindClose("closePlayer");
bindClose("closePlayerBottom");
document.getElementById("player").addEventListener("click", (event) => {
  if (event.target.id === "player") closePlayer();
});
document.addEventListener("keydown", (event) => {
  if (event.key === "Escape" && state.player) closePlayer();
}, true);
document.getElementById("playerDone").addEventListener("change", (event) => {
  if (!state.player) return;
  setDone(state.player.categoryId, state.player.videoId, event.target.checked);
  updateChrome();
});

render();
