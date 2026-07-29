const PAGE_SIZE = 40;
let ALL_ENTRIES = [];
let filtered = [];
let shown = 0;
let activeLetter = null;
let fuse = null;

const entryList = document.getElementById("entry-list");
const resultsCount = document.getElementById("results-count");
const loadMoreBtn = document.getElementById("load-more");
const searchInput = document.getElementById("search-input");
const letterNav = document.getElementById("letter-nav");
const modal = document.getElementById("entry-modal");
const modalContent = document.getElementById("modal-content");

function loadFuse(cb) {
  const script = document.createElement("script");
  script.src = "https://cdnjs.cloudflare.com/ajax/libs/fuse.js/6.6.2/fuse.min.js";
  script.onload = cb;
  document.head.appendChild(script);
}

fetch("dictionary.json")
  .then(r => r.json())
  .then(data => {
    ALL_ENTRIES = data;
    document.getElementById("total-count").textContent = data.length.toLocaleString();
    buildLetterNav();
    loadFuse(() => {
      fuse = new Fuse(ALL_ENTRIES, {
        keys: ["headword", "definition"],
        threshold: 0.3,
        ignoreLocation: true,
      });
      applyFilters();
    });
  })
  .catch(err => {
    entryList.innerHTML = `<p class="empty-state">Could not load the dictionary data. (${err.message})</p>`;
  });

function buildLetterNav() {
  const letters = [...new Set(ALL_ENTRIES.map(e => e.letter))].sort();
  letterNav.innerHTML = "";
  letters.forEach(letter => {
    const chip = document.createElement("button");
    chip.className = "letter-chip";
    chip.textContent = letter;
    chip.addEventListener("click", () => {
      activeLetter = activeLetter === letter ? null : letter;
      [...letterNav.children].forEach(c => c.classList.toggle("active", c.textContent === activeLetter));
      applyFilters();
    });
    letterNav.appendChild(chip);
  });
}

let searchTimer;
searchInput.addEventListener("input", () => {
  clearTimeout(searchTimer);
  searchTimer = setTimeout(applyFilters, 120);
});

function applyFilters() {
  const q = searchInput.value.trim();
  let results;
  if (q && fuse) {
    results = fuse.search(q).map(r => r.item);
  } else {
    results = ALL_ENTRIES;
  }
  if (activeLetter) {
    results = results.filter(e => e.letter === activeLetter);
  }
  filtered = results;
  shown = 0;
  entryList.innerHTML = "";
  renderNextPage();
}

function renderNextPage() {
  const slice = filtered.slice(shown, shown + PAGE_SIZE);
  slice.forEach(entry => entryList.appendChild(renderRow(entry)));
  shown += slice.length;

  resultsCount.textContent = filtered.length
    ? `${filtered.length.toLocaleString()} ${filtered.length === 1 ? "entry" : "entries"}`
    : "";
  if (filtered.length === 0) {
    entryList.innerHTML = `<p class="empty-state">No entries found. Try a different spelling or a shorter search.</p>`;
  }
  loadMoreBtn.hidden = shown >= filtered.length;
}

loadMoreBtn.addEventListener("click", renderNextPage);

function renderRow(entry) {
  const row = document.createElement("div");
  row.className = "entry-row";
  row.addEventListener("click", () => openModal(entry));
  const posText = entry.part_of_speech ? `<span class="pos">${escapeHtml(entry.part_of_speech)}</span>` : "";
  const badge = entry.verified ? "" : `<span class="badge unverified">unverified</span>`;
  row.innerHTML = `
    <span class="headword">${escapeHtml(entry.headword)}</span>
    <span class="meta">${posText}${truncate(entry.definition, 40)}${badge}</span>
  `;
  return row;
}

function openModal(entry) {
  const posText = entry.part_of_speech ? `<p class="modal-pos">${escapeHtml(entry.part_of_speech)}</p>` : "";
  const example = entry.example && entry.example.edo
    ? `<div class="modal-example">
         <p class="edo">${escapeHtml(entry.example.edo)}</p>
         ${entry.example.english ? `<p class="eng">${escapeHtml(entry.example.english)}</p>` : ""}
       </div>`
    : "";
  const note = entry.verified
    ? ""
    : `<p class="modal-note">This entry hasn't been verified by a fluent speaker yet — the definition may be incomplete or imprecise.</p>`;
  modalContent.innerHTML = `
    <h2 class="modal-headword">${escapeHtml(entry.headword)}</h2>
    ${posText}
    <p class="modal-def">${escapeHtml(entry.definition || "No definition recorded yet.")}</p>
    ${example}
    ${note}
  `;
  modal.hidden = false;
}

document.getElementById("modal-close").addEventListener("click", () => modal.hidden = true);
document.getElementById("modal-backdrop").addEventListener("click", () => modal.hidden = true);
document.addEventListener("keydown", e => { if (e.key === "Escape") modal.hidden = true; });

function truncate(str, n) {
  if (!str) return "";
  return str.length > n ? str.slice(0, n).trim() + "…" : str;
}
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str ?? "";
  return div.innerHTML;
}
