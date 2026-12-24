// Leuchttisch & horizontale Reihe: blättern mit Pfeilen, Tasten, Mausrad oder Wischen. Daumenkino spielt die Serie ab.
(() => {
  const N = 40, lt = document.getElementById("lt"), bild = document.getElementById("lt-bild"), zahl = document.getElementById("lt-zahl");
  const kino = document.getElementById("lt-kino");
  const zwei = (i) => String(i).padStart(2, "0");
  let i = 1, uhr = 0, zuletzt = null;

  // Große Fassungen vorladen, sobald der Leuchttisch das erste Mal aufgeht, damit das Daumenkino nicht stockt.
  let geladen = false;
  const vorladen = () => { if (geladen) return; geladen = true; for (let k = 1; k <= N; k++) { const im = new Image(); im.src = `bild/${zwei(k)}.webp`; } };

  function zeige(n) {
    i = ((n - 1 + N) % N) + 1;
    bild.src = `bild/${zwei(i)}.webp`;
    bild.alt = `Blatt ${zwei(i)} von ${N}`;
    zahl.textContent = `${zwei(i)} / ${N}`;
  }
  function stoppe() { clearInterval(uhr); uhr = 0; kino.setAttribute("aria-pressed", "false"); }
  function oeffne(n, von) { zuletzt = von; vorladen(); zeige(n); lt.hidden = false; document.body.style.overflow = "hidden"; document.getElementById("lt-zu").focus(); }
  function schliesse() { stoppe(); lt.hidden = true; document.body.style.overflow = ""; zuletzt?.focus(); }

  const tafel = document.getElementById("raster");
  const folgeWrap = document.getElementById("folge-wrap");
  const folge = document.getElementById("raster-folge");
  const btnTafel = document.getElementById("ansicht-tafel");
  const btnReihe = document.getElementById("ansicht-reihe");
  const reiheZurueck = document.getElementById("reihe-zurueck");
  const reiheVor = document.getElementById("reihe-vor");
  const reiheStand = document.getElementById("reihe-stand");
  const karten = folge ? [...folge.querySelectorAll(".blatt-folge")] : [];
  let reiheIdx = 0;

  // Versatz, bei dem Blatt idx genau in der Mitte des Streifens steht.
  function mitteVon(idx) {
    const r = folge.getBoundingClientRect(), k = karten[idx].getBoundingClientRect();
    return folge.scrollLeft + (k.left + k.width / 2) - (r.left + r.width / 2);
  }
  function naechstesBlatt() {
    let best = 0, dist = Infinity;
    karten.forEach((_, idx) => { const d = Math.abs(mitteVon(idx) - folge.scrollLeft); if (d < dist) { dist = d; best = idx; } });
    return best;
  }
  function zeigeStand(idx) {
    reiheIdx = idx;
    if (reiheStand) reiheStand.textContent = `${zwei(idx + 1)} / ${N}`;
    if (reiheZurueck) reiheZurueck.disabled = idx === 0;
    if (reiheVor) reiheVor.disabled = idx === karten.length - 1;
  }

  // Ein Gleitwerk für alles, was nicht nativ scrollt: Mausrad, Pfeile, Tasten und das Einrasten in der Ruhe.
  // Die Position nähert sich dem Ziel pro Bild um einen festen Anteil an, dadurch läuft es weich aus.
  let ziel = 0, laeuft = 0, einrastend = false, ruhe = 0, beruehrt = false;
  const max = () => folge.scrollWidth - folge.clientWidth;
  function gleite(nach, rasten = false) {
    ziel = Math.max(0, Math.min(max(), nach));
    einrastend = rasten;
    if (!laeuft) laeuft = requestAnimationFrame(schritt);
  }
  function schritt() {
    const pos = folge.scrollLeft, d = ziel - pos;
    if (Math.abs(d) < .6) {
      folge.scrollLeft = ziel; laeuft = 0;
      if (!einrastend) planeEinrasten();
      return;
    }
    folge.scrollLeft = pos + d * (einrastend ? .14 : .2);
    laeuft = requestAnimationFrame(schritt);
  }
  function halte() { cancelAnimationFrame(laeuft); laeuft = 0; }
  // Nach kurzer Ruhe ohne Finger auf dem Streifen sanft ins nächstliegende Blatt fallen.
  function planeEinrasten() {
    clearTimeout(ruhe);
    ruhe = setTimeout(() => {
      if (beruehrt || laeuft) return;
      const idx = naechstesBlatt(), m = mitteVon(idx);
      if (Math.abs(m - folge.scrollLeft) > 1) gleite(m, true);
    }, 170);
  }
  function springeReihe(nach) {
    if (!karten.length) return;
    const idx = Math.max(0, Math.min(karten.length - 1, nach));
    zeigeStand(idx);
    gleite(mitteVon(idx), true);
  }

  function setzeAnsicht(modus) {
    const istTafel = modus === "tafel";
    if (tafel) tafel.hidden = !istTafel;
    if (folgeWrap) folgeWrap.hidden = istTafel;
    btnTafel?.setAttribute("aria-pressed", String(istTafel));
    btnReihe?.setAttribute("aria-pressed", String(!istTafel));
    if (!istTafel) requestAnimationFrame(() => zeigeStand(naechstesBlatt()));
  }
  btnTafel?.addEventListener("click", () => setzeAnsicht("tafel"));
  btnReihe?.addEventListener("click", () => setzeAnsicht("reihe"));

  // Zähler höchstens einmal pro Bild nachführen; natives Scrollen (Wischen, seitliches Trackpad) plant das Einrasten.
  let messung = 0;
  folge?.addEventListener("scroll", () => {
    if (!messung) messung = requestAnimationFrame(() => { messung = 0; if (!(laeuft && einrastend)) zeigeStand(naechstesBlatt()); });
    if (!laeuft) { ziel = folge.scrollLeft; planeEinrasten(); }
  }, { passive: true });
  folge?.addEventListener("pointerdown", () => { beruehrt = true; halte(); clearTimeout(ruhe); });
  addEventListener("pointerup", () => { if (beruehrt) { beruehrt = false; planeEinrasten(); } });
  addEventListener("pointercancel", () => { if (beruehrt) { beruehrt = false; planeEinrasten(); } });
  // Mausrad und Trackpad: fortlaufend und frei, senkrecht wird seitwärts. Kein Blatt-Zwang während der Bewegung.
  folge?.addEventListener("wheel", (e) => {
    const zeile = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? folge.clientWidth : 1;
    const dx = e.deltaX * zeile, dy = e.deltaY * zeile;
    const senkrecht = Math.abs(dy) > Math.abs(dx);
    if (!senkrecht && !laeuft) return; // seitliches Trackpad läuft nativ
    e.preventDefault();
    clearTimeout(ruhe);
    const basis = laeuft && !einrastend ? ziel : folge.scrollLeft;
    gleite(basis + (senkrecht ? dy : dx), false);
  }, { passive: false });
  reiheZurueck?.addEventListener("click", () => springeReihe(reiheIdx - 1));
  reiheVor?.addEventListener("click", () => springeReihe(reiheIdx + 1));

  for (const feld of [tafel, folge]) feld?.addEventListener("click", (e) => {
    const b = e.target.closest("button[data-i]"); if (b) oeffne(+b.dataset.i, b);
  });
  let x0 = null, gewischt = false;
  document.getElementById("lt-zu").addEventListener("click", schliesse);
  lt.addEventListener("click", (e) => {
    if (gewischt) { gewischt = false; return; }
    if (e.target === lt || e.target.tagName === "FIGURE") schliesse();
  });
  document.getElementById("lt-vor").addEventListener("click", () => { stoppe(); zeige(i + 1); });
  document.getElementById("lt-zurueck").addEventListener("click", () => { stoppe(); zeige(i - 1); });
  kino.addEventListener("click", () => {
    if (uhr) return stoppe();
    kino.setAttribute("aria-pressed", "true");
    uhr = setInterval(() => zeige(i + 1), 160);
  });
  const orig = document.getElementById("lt-original");
  orig.addEventListener("click", () => { const an = !lt.classList.contains("original"); lt.classList.toggle("original", an); orig.setAttribute("aria-pressed", String(an)); });
  addEventListener("keydown", (e) => {
    if (!lt.hidden) {
      if (e.key === "Escape") schliesse();
      if (e.key === "ArrowRight") { stoppe(); zeige(i + 1); }
      if (e.key === "ArrowLeft") { stoppe(); zeige(i - 1); }
      return;
    }
    if (folgeWrap && !folgeWrap.hidden) {
      if (e.key === "ArrowRight") { e.preventDefault(); springeReihe(reiheIdx + 1); }
      if (e.key === "ArrowLeft") { e.preventDefault(); springeReihe(reiheIdx - 1); }
    }
  });
  lt.addEventListener("pointerdown", (e) => { if (e.target.tagName !== "BUTTON") { x0 = e.clientX; gewischt = false; } });
  lt.addEventListener("pointerup", (e) => {
    if (x0 === null) return; const dx = e.clientX - x0; x0 = null;
    if (Math.abs(dx) > 50) {
      gewischt = true;
      setTimeout(() => { gewischt = false; }, 0);
      stoppe(); zeige(i + (dx < 0 ? 1 : -1));
    }
  });
})();
