(function () {
  const KEY = "shoppingList.v3";
  const CATEGORIES = ["Fruits", "Dairy", "Other"];

  const form = document.getElementById("add-form");
  const input = document.getElementById("item-input");
  const qtyInput = document.getElementById("qty-input");
  const categorySelect = document.getElementById("category-select");
  const list = document.getElementById("list");
  const empty = document.getElementById("empty");
  const count = document.getElementById("count");
  const doneBtn = document.getElementById("done-btn");
  const historyEl = document.getElementById("history");
  const noHistory = document.getElementById("no-history");
  const todayEl = document.getElementById("today");
  const userChip = document.getElementById("user-chip");
  const userName = document.getElementById("user-name");
  const changeUser = document.getElementById("change-user");
  const welcome = document.getElementById("welcome");
  const welcomeForm = document.getElementById("welcome-form");
  const welcomeName = document.getElementById("welcome-name");
  const welcomeCancel = document.getElementById("welcome-cancel");

  let state = load();

  // ---------- helpers ----------
  function newId() {
    return Date.now().toString(36) + Math.random().toString(36).slice(2);
  }

  function clampQty(q) {
    const n = parseInt(q, 10);
    return Number.isFinite(n) && n > 0 ? Math.min(n, 999) : 1;
  }

  function pad(n) { return String(n).padStart(2, "0"); }

  function isoToday() {
    const d = new Date();
    return d.getFullYear() + "-" + pad(d.getMonth() + 1) + "-" + pad(d.getDate());
  }

  function prettyDate(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d).toLocaleDateString(undefined, {
      weekday: "short", month: "short", day: "numeric", year: "numeric",
    });
  }

  function el(tag, className, text) {
    const node = document.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  // ---------- storage ----------
  function normalize(d) {
    return {
      user: typeof d.user === "string" ? d.user : "",
      items: (Array.isArray(d.items) ? d.items : [])
        .map((i) => ({
          id: i.id || newId(),
          text: String(i.text || "").trim(),
          qty: clampQty(i.qty),
          category: CATEGORIES.includes(i.category) ? i.category : "Other",
          done: !!i.done,
        }))
        .filter((i) => i.text),
      trips: (Array.isArray(d.trips) ? d.trips : []).map((t) => ({
        id: t.id || newId(),
        date: t.date || isoToday(),
        shopper: t.shopper || "Unnamed",
        items: (t.items || []).map((x) =>
          typeof x === "string"
            ? { text: x, qty: 1 }
            : { text: String(x.text || ""), qty: clampQty(x.qty) }),
      })),
    };
  }

  function load() {
    try {
      const v3 = JSON.parse(localStorage.getItem(KEY));
      if (v3 && typeof v3 === "object") return normalize(v3);
    } catch (e) { /* fall through */ }
    try {
      // Migrate data from the earlier version (shopper name was typed per session).
      const v2 = JSON.parse(localStorage.getItem("shoppingList.v2"));
      if (v2 && typeof v2 === "object") return normalize({ ...v2, user: v2.shopper });
    } catch (e) { /* fall through */ }
    try {
      const v1 = JSON.parse(localStorage.getItem("shoppingList.v1"));
      if (Array.isArray(v1)) return normalize({ items: v1 });
    } catch (e) { /* fall through */ }
    return normalize({});
  }

  function save() {
    localStorage.setItem(KEY, JSON.stringify(state));
  }

  // ---------- actions ----------
  function addItem(text, qty, category) {
    const clean = text.trim();
    if (!clean) return;
    state.items.push({
      id: newId(),
      text: clean,
      qty: clampQty(qty),
      category: CATEGORIES.includes(category) ? category : "Other",
      done: false,
    });
    save();
    render();
  }

  function toggleItem(id) {
    const item = state.items.find((i) => i.id === id);
    if (!item) return;
    item.done = !item.done;
    save();
    render();
  }

  function changeQty(id, delta) {
    const item = state.items.find((i) => i.id === id);
    if (!item) return;
    item.qty = clampQty(item.qty + delta);
    save();
    render();
  }

  function removeItem(id) {
    state.items = state.items.filter((i) => i.id !== id);
    save();
    render();
  }

  // "Done": ticked items are saved to past shopping (with the shopper name and date),
  // then removed from the active list.
  function finishShopping() {
    const bought = state.items.filter((i) => i.done);
    if (bought.length === 0) return;
    state.trips.unshift({
      id: newId(),
      date: isoToday(),
      shopper: state.user || "Unnamed",
      items: bought.map((i) => ({ text: i.text, qty: i.qty })),
    });
    state.items = state.items.filter((i) => !i.done);
    save();
    render();
  }

  // ---------- name ----------
  function showWelcome(prefill) {
    welcomeName.value = prefill || "";
    welcomeCancel.hidden = !state.user; // first run must enter a name
    welcome.hidden = false;
    welcomeName.focus();
  }

  function renderUser() {
    if (state.user) {
      userName.textContent = state.user;
      userChip.hidden = false;
    } else {
      userChip.hidden = true;
      showWelcome("");
    }
  }

  // ---------- rendering ----------
  function renderList() {
    list.replaceChildren();

    for (const cat of CATEGORIES) {
      const group = state.items
        .filter((i) => i.category === cat)
        .sort((a, b) => Number(a.done) - Number(b.done));
      if (group.length === 0) continue;

      const section = el("li", "group");
      section.dataset.cat = cat;
      const sub = el("ul", "group-items");
      section.append(el("h3", "group-title", cat), sub);
      list.appendChild(section);

      for (const item of group) {
      const li = el("li", "item" + (item.done ? " done" : ""));

      const cb = el("input");
      cb.type = "checkbox";
      cb.checked = item.done;
      cb.dataset.id = item.id;
      cb.dataset.action = "toggle";
      cb.setAttribute("aria-label", "Mark " + item.text + " as bought");

      const span = el("span", "text", item.text);

      const stepper = el("div", "stepper");
      const dec = el("button", "", "−");
      dec.type = "button";
      dec.dataset.id = item.id;
      dec.dataset.action = "dec";
      dec.setAttribute("aria-label", "Decrease quantity");
      const qty = el("span", "", String(item.qty));
      const inc = el("button", "", "+");
      inc.type = "button";
      inc.dataset.id = item.id;
      inc.dataset.action = "inc";
      inc.setAttribute("aria-label", "Increase quantity");
      stepper.append(dec, qty, inc);

      const del = el("button", "delete-btn", "×");
      del.type = "button";
      del.dataset.id = item.id;
      del.dataset.action = "delete";
      del.setAttribute("aria-label", "Delete " + item.text);

      li.append(cb, span, stepper, del);
      sub.appendChild(li);
      }
    }

    const total = state.items.length;
    const left = state.items.filter((i) => !i.done).length;
    count.textContent = left + " left · " + total + " total";
    empty.hidden = total > 0;
    doneBtn.disabled = total - left === 0;
  }

  function renderHistory() {
    historyEl.replaceChildren();
    noHistory.hidden = state.trips.length > 0;

    for (const trip of state.trips) {
      const details = el("details", "trip");

      const summary = el("summary", "", prettyDate(trip.date));
      const n = trip.items.length;
      summary.append(el("span", "meta", trip.shopper + " · " + n + " item" + (n === 1 ? "" : "s")));
      details.appendChild(summary);

      const ul = el("ul");
      for (const x of trip.items) {
        ul.appendChild(el("li", "", (x.qty > 1 ? x.qty + " × " : "") + x.text));
      }
      details.appendChild(ul);

      historyEl.appendChild(details);
    }
  }

  function render() {
    renderList();
    renderHistory();
  }

  // ---------- events ----------
  form.addEventListener("submit", (e) => {
    e.preventDefault();
    addItem(input.value, qtyInput.value, categorySelect.value);
    input.value = "";
    qtyInput.value = "1";
    input.focus();
  });

  list.addEventListener("click", (e) => {
    const target = e.target;
    if (!(target instanceof HTMLElement)) return;
    const action = target.dataset.action;
    const id = target.dataset.id;
    if (action === "toggle") toggleItem(id);
    if (action === "delete") removeItem(id);
    if (action === "inc") changeQty(id, 1);
    if (action === "dec") changeQty(id, -1);
  });

  doneBtn.addEventListener("click", finishShopping);

  welcomeForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const name = welcomeName.value.trim();
    if (!name) return;
    state.user = name;
    save();
    welcome.hidden = true;
    renderUser();
  });

  welcomeCancel.addEventListener("click", () => {
    welcome.hidden = true;
  });

  changeUser.addEventListener("click", () => showWelcome(state.user));

  document.getElementById("fab").addEventListener("click", () => {
    input.focus();
    window.scrollTo({ top: 0, behavior: "smooth" });
  });

  // ---------- init ----------
  todayEl.textContent = prettyDate(isoToday());
  renderUser();
  render();
})();
