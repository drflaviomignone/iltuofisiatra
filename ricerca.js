/* Ricerca interna di iltuofisiatra.it — nessun servizio esterno, tutto sul dispositivo.
   Richiede un <div id="ricerca"></div> nella pagina e il file ricerca-indice.json. */
(function () {
  "use strict";
  var host = document.getElementById("ricerca");
  if (!host) return;

  var CSS = '' +
    '#ricerca{position:relative;max-width:560px;margin:0 auto 22px}' +
    '#ricerca .rc-campo{position:relative;display:flex;align-items:center}' +
    '#ricerca svg{position:absolute;left:13px;width:17px;height:17px;fill:none;stroke:#5b6b78;stroke-width:2;pointer-events:none}' +
    '#ricerca input{width:100%;padding:12px 14px 12px 40px;border:1px solid #c3d2dc;border-radius:11px;background:#fff;' +
    'font:inherit;font-size:1rem;color:#14212b;box-shadow:0 1px 4px rgba(15,61,94,.05)}' +
    '#ricerca input:focus{outline:none;border-color:#0f3d5e;box-shadow:0 0 0 3px rgba(15,61,94,.12)}' +
    '#ricerca input::-webkit-search-cancel-button{cursor:pointer}' +
    '#ricerca ul{position:absolute;z-index:40;left:0;right:0;top:calc(100% + 6px);margin:0;padding:6px;list-style:none;' +
    'background:#fff;border:1px solid #dbe3e9;border-radius:12px;box-shadow:0 10px 28px rgba(15,61,94,.16);max-height:62vh;overflow:auto}' +
    '#ricerca ul.su{top:auto;bottom:calc(100% + 6px);box-shadow:0 -10px 28px rgba(15,61,94,.16)}' +
    '#ricerca ul[hidden]{display:none}' +
    '#ricerca li{margin:0}' +
    '#ricerca a{display:block;padding:9px 11px;border-radius:8px;text-decoration:none;color:#14212b}' +
    '#ricerca a:hover,#ricerca a.su{background:#eef4f9}' +
    '#ricerca b{display:block;font-size:.97rem;font-weight:600;color:#0f3d5e;line-height:1.3}' +
    '#ricerca span{display:block;font-size:.82rem;color:#5b6b78;margin-top:2px}' +
    '#ricerca mark{background:#d8f2e7;color:inherit;padding:0 1px;border-radius:2px}' +
    '#ricerca .rc-eti{display:inline-block;font-size:.68rem;font-weight:700;text-transform:uppercase;letter-spacing:.4px;' +
    'color:#1b8a6b;background:#e3f5ee;padding:2px 7px;border-radius:9px;margin-right:6px;vertical-align:1px}' +
    '#ricerca .rc-nulla{padding:11px;font-size:.9rem;color:#5b6b78}' +
    'section.rc-coda{background:#fff;border:1px solid #dbe3e9;border-radius:14px;padding:20px 22px;margin:26px 0 0}' +
    'section.rc-coda h2{margin:0 0 6px;font-size:1.05rem;color:#0f3d5e;border:none;padding:0}' +
    'section.rc-coda > p{margin:0 0 14px;font-size:.9rem;color:#5b6b78}' +
    'section.rc-coda #ricerca{margin:0}';
  var st = document.createElement("style"); st.textContent = CSS; document.head.appendChild(st);

  host.innerHTML =
    '<div class="rc-campo">' +
    '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="11" cy="11" r="7"/><path d="M20 20l-4.2-4.2" stroke-linecap="round"/></svg>' +
    '<input type="search" id="rc-q" role="combobox" aria-expanded="false" aria-controls="rc-ris" aria-autocomplete="list" ' +
    'autocomplete="off" placeholder="Cerca un disturbo o un trattamento…" aria-label="Cerca nel sito">' +
    '</div><ul id="rc-ris" role="listbox" aria-label="Risultati" hidden></ul>';

  var base = host.getAttribute("data-base") || "";
  var q = document.getElementById("rc-q"), box = document.getElementById("rc-ris");
  var dati = null, voci = [], att = -1;

  var pulisci = function (s) {
    return s.toLowerCase().normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-z0-9 ]+/g, " ").replace(/\s+/g, " ").trim();
  };

  /* Parole che non dicono niente su che cosa si sta cercando: se le contassimo,
     «dolore al ginocchio» varrebbe meno di «ginocchio» da solo. */
  var VUOTE = {};
  ("di il lo la i gli le un uno una del dello della dei degli delle da dal dalla in nel nella " +
   "con per su tra fra a al allo alla ai agli alle e o ma che non mi ho si come quando dopo").split(" ")
    .forEach(function (w) { VUOTE[w] = 1; });

  /* Togliere la vocale finale fa incontrare singolare e plurale: caduta/cadute,
     crampo/crampi, mano/mani. Sotto le quattro lettere non si tocca, altrimenti
     «mal» diventerebbe «m». */
  function radice(w) { return w.length >= 4 ? w.replace(/[aeiou]$/, "") : w; }

  function spezza(s) {
    var p = s ? s.split(" ") : [], r = [];
    for (var i = 0; i < p.length; i++) r.push(radice(p[i]));
    return { p: p, r: r };
  }

  function carica() {
    if (dati) return Promise.resolve(dati);
    return fetch(base + "ricerca-indice.json").then(function (r) { return r.json(); }).then(function (j) {
      dati = j.map(function (v) {
        v._t = pulisci(v.t); v._k = pulisci(v.k); v._d = pulisci(v.d);
        v._T = spezza(v._t); v._K = spezza(v._k); v._D = spezza(v._d);
        return v;
      });
      return dati;
    }).catch(function () { dati = []; return dati; });
  }

  /* Il confronto è parola per parola, non per sottostringa: così «mal» non
     pesca più dentro «Malattia». */
  function inCampo(c, p, r, esatto, stessaRadice, inizia, out) {
    var best = 0;
    for (var i = 0; i < c.p.length; i++) {
      var w = c.p[i];
      if (w === p) { best = Math.max(best, esatto + (i === 0 ? 8 : 0)); out.pieno = true; continue; }
      if (r.length >= 3 && c.r[i] === r) { best = Math.max(best, stessaRadice); out.pieno = true; continue; }
      if (p.length >= 3 && w.indexOf(p) === 0) best = Math.max(best, inizia);
    }
    return best;
  }

  /* `pieno` distingue la parola trovata per intero da quella trovata solo come
     inizio: senza, «mal di testa» finiva su «Malattia di Freiberg», perché
     «mal» è l'inizio di «malattia». */
  function punteggio(v, p, out) {
    var r = radice(p);
    return Math.max(inCampo(v._T, p, r, 100, 88, 74, out),
                    inCampo(v._K, p, r, 62, 56, 48, out),
                    inCampo(v._D, p, r, 26, 22, 16, out));
  }

  /* Non più tutto o niente: chi risponde a una parola sola compare lo stesso,
     dopo chi le soddisfa tutte. Prima «ginocchio gonfio» non dava nulla. */
  function cerca(testo) {
    var pz = pulisci(testo);
    if (pz.length < 2) return { ris: [], parziale: false };
    var grezze = pz.split(" "), parole = [];
    for (var i = 0; i < grezze.length; i++) if (grezze[i].length > 1 && !VUOTE[grezze[i]]) parole.push(grezze[i]);
    if (!parole.length) parole = grezze;
    var piene = 0;
    var ris = dati.map(function (v) {
      var tot = 0, presi = 0, interi = 0;
      for (var j = 0; j < parole.length; j++) {
        var out = { pieno: false }, s = punteggio(v, parole[j], out);
        if (s) { tot += s; presi++; if (out.pieno) interi++; }
      }
      if (!presi) return null;
      var cop = presi / parole.length;
      if (cop === 1) piene++;
      return { v: v, s: Math.round(tot * (0.35 + 0.65 * cop)) + (cop === 1 ? 70 : 0) + interi * 20 + (v.c === "patologia" ? 12 : 0) + (v.w || 0), cop: cop };
    }).filter(Boolean).sort(function (a, b) { return b.s - a.s || a.v.t.localeCompare(b.v.t); }).slice(0, 8);
    return { ris: ris, parziale: parole.length > 1 && piene === 0 && ris.length > 0, prima: parole[0] };
  }

  function evidenzia(testo, p) {
    var i = pulisci(testo).indexOf(p);
    if (i < 0 || p.length < 2) return testo;
    return testo.slice(0, i) + "<mark>" + testo.slice(i, i + p.length) + "</mark>" + testo.slice(i + p.length);
  }

  function mostra(esito, p) {
    var ris = esito.ris;
    att = -1;
    if (!ris.length) {
      box.innerHTML = '<li class="rc-nulla">Nessun risultato. Prova con una parola diversa, per esempio «spalla», «formicolio» o «infiltrazione».</li>';
    } else {
      box.innerHTML = (esito.parziale ? '<li class="rc-nulla">Nessuna scheda contiene tutte le parole. Le più vicine:</li>' : "") +
        ris.map(function (r, i) {
        var v = r.v;
        var eti = v.c === "procedura" ? "Procedura" : (v.r || "Patologia");
        return '<li role="presentation"><a role="option" id="rc-o' + i + '" aria-selected="false" href="' + base + v.s + '.html">' +
          "<b>" + evidenzia(v.t, p) + "</b>" +
          '<span><i class="rc-eti">' + eti + "</i>" + v.d + "</span></a></li>";
      }).join("");
    }
    box.classList.remove("su");
    box.hidden = false; q.setAttribute("aria-expanded", "true");
    // se sotto non c'è spazio ma sopra sì, il menu si apre verso l'alto
    var r = q.getBoundingClientRect(), alto = box.offsetHeight;
    if (r.bottom + 6 + alto > innerHeight && r.top - 6 - alto > 0) box.classList.add("su");
  }

  function chiudi() { box.hidden = true; q.setAttribute("aria-expanded", "false"); q.removeAttribute("aria-activedescendant"); att = -1; }

  function muovi(d) {
    var voci2 = box.querySelectorAll("a");
    if (!voci2.length) return;
    if (att >= 0) { voci2[att].classList.remove("su"); voci2[att].setAttribute("aria-selected", "false"); }
    var n = voci2.length;
    att = ((att + 1 + d) + (n + 1)) % (n + 1) - 1;
    if (att < 0) { q.removeAttribute("aria-activedescendant"); return; }
    voci2[att].classList.add("su"); voci2[att].setAttribute("aria-selected", "true");
    q.setAttribute("aria-activedescendant", voci2[att].id);
    voci2[att].scrollIntoView({ block: "nearest" });
  }

  q.addEventListener("input", function () {
    var testo = q.value;
    if (pulisci(testo).length < 2) { chiudi(); return; }
    carica().then(function () { var e = cerca(testo); mostra(e, e.prima || pulisci(testo).split(" ")[0]); });
  });
  q.addEventListener("focus", carica);
  q.addEventListener("keydown", function (e) {
    if (e.key === "ArrowDown") { e.preventDefault(); muovi(1); }
    else if (e.key === "ArrowUp") { e.preventDefault(); muovi(-1); }
    else if (e.key === "Enter") { var a = box.querySelector("a.su"); if (a) { e.preventDefault(); location.href = a.href; } }
    else if (e.key === "Escape") { chiudi(); }
  });
  document.addEventListener("click", function (e) { if (!host.contains(e.target)) chiudi(); });
})();
