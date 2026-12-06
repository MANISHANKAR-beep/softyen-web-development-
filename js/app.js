/* Softyen – shared behaviour. Needs js/data.js loaded first. */
(function () {
  "use strict";

  const $ = (s, el = document) => el.querySelector(s);
  const $$ = (s, el = document) => Array.from(el.querySelectorAll(s));
  const rupee = n => "₹" + n.toLocaleString("en-IN");
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const waLink = text => "https://wa.me/" + SHOP.phoneRaw + "?text=" + encodeURIComponent(text);

  /* ---------- Header and footer ---------- */
  const page = document.body.dataset.page || "";
  const links = [
    ["index.html", "Home", "home"],
    ["menu.html", "Menu", "menu"],
    ["cakes.html", "Cakes", "cakes"],
    ["about.html", "About", "about"],
    ["contact.html", "Contact", "contact"]
  ];

  const header = $("#site-header");
  if (header) {
    header.className = "site-header";
    header.innerHTML = `
      <div class="wrap nav">
        <a class="brand" href="index.html" aria-label="Softyen home">
          <img src="img/logo.jpg" alt="Softyen logo"><span>Softyen</span>
        </a>
        <button class="menu-toggle" aria-label="Open menu" aria-expanded="false">☰</button>
        <ul id="nav-list">
          ${links.map(l => `<li><a class="link ${l[2] === page ? "active" : ""}" href="${l[0]}">${l[1]}</a></li>`).join("")}
        </ul>
      </div>`;
    const toggle = $(".menu-toggle", header), list = $("#nav-list", header);
    toggle.addEventListener("click", () => {
      const open = list.classList.toggle("open");
      toggle.setAttribute("aria-expanded", open);
    });
  }

  const footer = $("#site-footer");
  if (footer) {
    footer.className = "site-footer";
    footer.innerHTML = `
      <div class="wrap">
        <div class="foot-grid">
          <div>
            <h3>Softyen</h3>
            <p>Cakes, softy ice creams, thick shakes and fast food. 100% vegetarian.</p>
            <p style="margin-top:10px">${esc(SHOP.address)}</p>
          </div>
          <div>
            <h3>Explore</h3>
            <ul>${links.map(l => `<li><a href="${l[0]}">${l[1]}</a></li>`).join("")}</ul>
          </div>
          <div>
            <h3>Reach us</h3>
            <ul>
              <li><a href="tel:+${SHOP.phoneRaw}">📞 ${SHOP.phone}</a></li>
              <li><a href="mailto:${SHOP.email}">✉️ ${SHOP.email}</a></li>
              <li><a href="https://instagram.com/${SHOP.instagram}" target="_blank" rel="noopener">📷 ${SHOP.instagram}</a></li>
            </ul>
          </div>
        </div>
        <p class="copy">© ${new Date().getFullYear()} Softyen. Prices are as printed on our menu cards and may change.</p>
      </div>`;
  }

  /* Floating WhatsApp button on every page */
  const fab = document.createElement("a");
  fab.className = "wa-float";
  fab.href = waLink("Hi Softyen, I would like to place an order.");
  fab.target = "_blank"; fab.rel = "noopener";
  fab.innerHTML = "💬 Order<span class=\"long\">&nbsp;on WhatsApp</span>";
  document.body.appendChild(fab);

  /* Reveal on scroll */
  const reveals = $$(".reveal");
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver(entries => {
      entries.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } });
    }, { threshold: .12 });
    reveals.forEach(r => io.observe(r));
  } else reveals.forEach(r => r.classList.add("in"));

  /* ---------- Home: flavour marquee ---------- */
  const marquee = $("#marquee-track");
  if (marquee) {
    const words = ["Eggless Ice Cakes", "Red Velvet", "Waffle Cones", "Thick Shakes", "Falooda", "Lotus Biscoff",
      "Cheese Burger", "Faloodas", "Rasamalai Cake", "Family Bowl", "Peri Peri Fries", "Sundaes", "Pizza", "Choco Almond"];
    const html = words.map(w => `<span>🍦 ${w}</span>`).join("");
    marquee.innerHTML = html + html;
  }

  /* ---------- Menu page ---------- */
  const menuRoot = $("#menu-root");
  if (menuRoot) {
    const groups = ["All", ...Array.from(new Set(MENU.map(s => s.group)))];
    const chips = $("#chips"), search = $("#search"), empty = $("#empty");
    let activeGroup = "All";

    chips.innerHTML = groups.map((g, i) => `<button class="chip" type="button" data-g="${esc(g)}" aria-pressed="${i === 0}">${esc(g)}</button>`).join("");

    function render() {
      const q = search.value.trim().toLowerCase();
      let shown = 0;
      menuRoot.innerHTML = MENU.filter(s => activeGroup === "All" || s.group === activeGroup).map(s => {
        const items = s.items.filter(it => !q || (it[0] + " " + (it[2] || "") + " " + s.title).toLowerCase().includes(q));
        if (!items.length) return "";
        shown += items.length;
        return `
          <div class="section-block" id="${s.id}">
            <h2><span aria-hidden="true">${s.emoji}</span> ${esc(s.title)} <span class="count">${items.length} item${items.length > 1 ? "s" : ""}</span></h2>
            <div class="items">
              ${items.map(it => `
                <div class="item">
                  <span class="n">${esc(it[0])}${it[2] ? `<span class="note">${esc(it[2])}</span>` : ""}</span>
                  <span class="price">${rupee(it[1])}</span>
                </div>`).join("")}
            </div>
          </div>`;
      }).join("");
      empty.style.display = shown ? "none" : "block";
    }

    chips.addEventListener("click", e => {
      const b = e.target.closest(".chip"); if (!b) return;
      activeGroup = b.dataset.g;
      $$(".chip", chips).forEach(c => c.setAttribute("aria-pressed", c === b));
      render();
    });
    search.addEventListener("input", render);
    render();
  }

  /* ---------- Cakes page ---------- */
  const catalogue = $("#cake-catalogue");
  if (catalogue) {
    catalogue.innerHTML = CAKES.map(c => `
      <div class="section-block reveal" id="${c.id}">
        <h2>${esc(c.title)}</h2>
        <table class="cake-table">
          <thead><tr><th>Flavour</th>${c.sizes.map(s => `<th>${s}</th>`).join("")}</tr></thead>
          <tbody>
            ${c.items.map(it => `
              <tr data-cat="${c.id}" data-name="${esc(it[0])}" tabindex="0" title="Pick this cake in the order form">
                <td>${esc(it[0])}</td>
                ${c.single
                  ? `<td class="p">${rupee(it[1])}</td>`
                  : [1, 2].map(i => it[i] == null ? `<td class="p na">–</td>` : `<td class="p">${rupee(it[i])}</td>`).join("")}
              </tr>`).join("")}
          </tbody>
        </table>
      </div>`).join("");
    $$(".reveal", catalogue).forEach(r => r.classList.add("in"));

    const sel = $("#cake-select"), msg = $("#cake-msg"), totalEl = $("#cake-total"),
      extrasBox = $("#cake-extras"), orderBtn = $("#cake-order"), sizeBox = $("#cake-size"),
      nameEl = $("#cust-name"), dateEl = $("#cust-date");

    /* Cake dropdown, grouped by category */
    sel.innerHTML = CAKES.map(c => `<optgroup label="${esc(c.title)}">
      ${c.items.map(it => `<option value="${c.id}|${esc(it[0])}">${esc(it[0])}</option>`).join("")}</optgroup>`).join("");

    extrasBox.innerHTML = CAKE_EXTRAS.map((x, i) => `
      <label><span><input type="checkbox" value="${i}"> ${esc(x[0])}</span><span class="extra-price"></span></label>`).join("");

    function current() {
      const [cid, name] = sel.value.split("|");
      const cat = CAKES.find(c => c.id === cid);
      const item = cat.items.find(it => it[0] === name);
      return { cat, item };
    }

    function sizeOptions() {
      const { cat, item } = current();
      if (cat.single) {
        sizeBox.innerHTML = `<label><input type="radio" name="size" value="250" checked><span>250 g</span></label>`;
        return;
      }
      const prev = (document.querySelector('input[name="size"]:checked') || {}).value;
      const half = item[1] != null, full = item[2] != null;
      let pick = prev === "full" && full ? "full" : prev === "half" && half ? "half" : (half ? "half" : "full");
      sizeBox.innerHTML = `
        <label><input type="radio" name="size" value="half" ${half ? "" : "disabled"} ${pick === "half" ? "checked" : ""}><span>½ kg</span></label>
        <label><input type="radio" name="size" value="full" ${full ? "" : "disabled"} ${pick === "full" ? "checked" : ""}><span>1 kg</span></label>`;
    }

    function calc() {
      const { cat, item } = current();
      const size = (document.querySelector('input[name="size"]:checked') || {}).value;
      let base = 0, sizeLabel = "";
      if (cat.single) { base = item[1]; sizeLabel = "250 g"; }
      else if (size === "half") { base = item[1]; sizeLabel = "½ kg"; }
      else { base = item[2]; sizeLabel = "1 kg"; }
      const idx = size === "half" ? 1 : 2;
      let extras = [], extraTotal = 0;
      $$("input[type=checkbox]", extrasBox).forEach(cb => {
        const x = CAKE_EXTRAS[+cb.value];
        const price = size === "half" || cat.single ? x[1] : x[2];
        cb.closest("label").querySelector(".extra-price").textContent = "+" + rupee(price);
        if (cb.checked) { extras.push(x[0] + " (" + rupee(price) + ")"); extraTotal += price; }
      });
      const total = (base || 0) + extraTotal;
      totalEl.textContent = rupee(total);
      return { cat, item, sizeLabel, base, extras, total };
    }

    function refresh() { sizeOptions(); calc(); }

    sel.addEventListener("change", refresh);
    extrasBox.addEventListener("change", calc);
    sizeBox.addEventListener("change", calc);

    orderBtn.addEventListener("click", () => {
      const o = calc();
      const lines = [
        "Hi Softyen, I would like to order a cake:",
        `• Cake: ${o.item[0]} (${o.cat.title})`,
        `• Size: ${o.sizeLabel}`,
        `• Cake price: ${rupee(o.base)}`
      ];
      if (o.extras.length) lines.push("• Extras: " + o.extras.join(", "));
      if (msg.value.trim()) lines.push(`• Message on cake: "${msg.value.trim()}"`);
      if (dateEl.value) lines.push("• Needed on: " + dateEl.value);
      if (nameEl.value.trim()) lines.push("• Name: " + nameEl.value.trim());
      lines.push(`Estimated total: ${rupee(o.total)}`);
      window.open(waLink(lines.join("\n")), "_blank", "noopener");
    });

    /* Clicking a row in the price list picks it in the form */
    function pickRow(tr) {
      sel.value = tr.dataset.cat + "|" + tr.dataset.name;
      refresh();
      $("#builder").scrollIntoView({ behavior: "smooth", block: "center" });
    }
    catalogue.addEventListener("click", e => { const tr = e.target.closest("tr[data-cat]"); if (tr) pickRow(tr); });
    catalogue.addEventListener("keydown", e => {
      if (e.key !== "Enter") return;
      const tr = e.target.closest("tr[data-cat]"); if (tr) pickRow(tr);
    });

    dateEl.min = new Date().toISOString().slice(0, 10);
    refresh();
  }

  /* ---------- Contact page ---------- */
  const form = $("#enquiry-form");
  if (form) {
    form.addEventListener("submit", e => {
      e.preventDefault();
      const f = new FormData(form);
      const text = `Hi Softyen,\nName: ${f.get("name")}\nPhone: ${f.get("phone")}\n\n${f.get("message")}`;
      window.open(waLink(text), "_blank", "noopener");
    });
  }

  /* Fill contact details wherever the page asks for them */
  $$("[data-shop]").forEach(el => {
    const k = el.dataset.shop;
    if (k === "address") el.textContent = SHOP.address;
    if (k === "phone") { el.textContent = SHOP.phone; if (el.tagName === "A") el.href = "tel:+" + SHOP.phoneRaw; }
    if (k === "email") { el.textContent = SHOP.email; if (el.tagName === "A") el.href = "mailto:" + SHOP.email; }
    if (k === "instagram") { el.textContent = SHOP.instagram; if (el.tagName === "A") el.href = "https://instagram.com/" + SHOP.instagram; }
  });
})();
