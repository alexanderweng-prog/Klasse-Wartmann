(() => {
  "use strict";
  window.LernappVersion = "11";

  const { speicher, h, mischen, pruefeMaterial, parseDatei, herunterladen, K_MATERIAL, passwort } = window.Lernapp;

  const eigenesMaterial = speicher.lesen(K_MATERIAL, null);
  const M = (eigenesMaterial && !pruefeMaterial(eigenesMaterial).length) ? eigenesMaterial : window.LERNINHALT;
  const materialQuelle = M === eigenesMaterial ? "eigenes" : "standard";

  // Fortschritt pro Material getrennt speichern
  // Schlüssel aus Fach und Stufe: neue Kapitel oder ein neuer Thementitel löschen den Fortschritt nicht.
  const K_FORTSCHRITT = "lernapp.fortschritt.t-" + hash(JSON.stringify(M ? (M.fach ? M.fach + "|" + (M.stufe || "") : M.titel) : ""));
  function hash(s) { let h = 0; for (const c of s) h = (h * 31 + c.charCodeAt(0)) | 0; return (h >>> 0).toString(36); }
  let fortschritt = speicher.lesen(K_FORTSCHRITT, null) || altenFortschrittUebernehmen() || { gelernt: {}, uebung: {}, tests: [] };
  if (!fortschritt.repetition) fortschritt.repetition = {};
  // Früher hing der Schlüssel auch an den Kapitel-ids. Den alten Stand mit den meisten passenden Kapiteln übernehmen.
  function altenFortschrittUebernehmen() {
    const ids = new Set((M && M.kapitel || []).map(k => k.id));
    let bester = null, punkte = 0;
    try {
      for (let i = 0; i < localStorage.length; i++) {
        const key = localStorage.key(i);
        if (!key || !key.startsWith("lernapp.fortschritt.") || key.startsWith("lernapp.fortschritt.t-")) continue;
        const f = speicher.lesen(key, null);
        if (!f || !f.gelernt) continue;
        const p = Object.keys(f.gelernt).concat(Object.keys(f.uebung || {})).filter(id => ids.has(id)).length;
        if (p > punkte) { punkte = p; bester = f; }
      }
    } catch { /* localStorage gesperrt */ }
    if (bester) speicher.schreiben(K_FORTSCHRITT, bester);
    return bester;
  }
  const sichern = () => speicher.schreiben(K_FORTSCHRITT, fortschritt);

  // ---------- Bereiche: aktuell und Repetition ----------
  // Kapitel mit "bereich": "repetition" (Stoff früherer Prüfungen) erscheinen in einem eigenen Bereich.
  // Die Schüler/innen wählen dort, welche davon in «Gemischt üben» und «Lernen & Spielen» mitkommen.
  const istRep = (k) => !!k && k.bereich === "repetition";
  const kapitelAktiv = (id) => { const k = (M.kapitel || []).find(x => x.id === id); return !istRep(k) || !!fortschritt.repetition[id]; };
  const aktiveUebungen = () => (M.uebungen || []).filter(f => kapitelAktiv(f.kapitel));
  let repOffen = false;

  // ---------- Hilfen ----------
  const app = document.getElementById("app");
  const zufall = (arr) => arr[Math.floor(Math.random() * arr.length)];
  const masko = (M && M.maskottchen) || {};
  const lob = () => zufall(masko.lob && masko.lob.length ? masko.lob : ["Richtig!"]);
  const trost = () => zufall(masko.trost && masko.trost.length ? masko.trost : ["Leider falsch."]);
  function zeige(...knoten) { app.replaceChildren(...knoten); window.scrollTo(0, 0); app.focus({ preventScroll: true }); }

  // ---------- Maskottchen ----------
  // Platzhalter-Figur (neutral). Eigenes Bild: Pfad unter maskottchen.bild in thema.js
  const PLATZHALTER_SVG = `
    <svg viewBox="0 0 120 120" role="img" aria-label="Maskottchen (Platzhalter)">
      <ellipse cx="60" cy="112" rx="30" ry="5" fill="#000" opacity=".12"/>
      <circle cx="60" cy="64" r="42" fill="#f5b83d"/>
      <circle cx="60" cy="64" r="42" fill="none" stroke="#c98a17" stroke-width="3"/>
      <circle cx="45" cy="58" r="10" fill="#fff"/><circle cx="75" cy="58" r="10" fill="#fff"/>
      <circle cx="47" cy="60" r="5" fill="#1c2233"/><circle cx="77" cy="60" r="5" fill="#1c2233"/>
      <path d="M44 80 Q60 94 76 80" fill="none" stroke="#1c2233" stroke-width="4" stroke-linecap="round"/>
      <circle cx="34" cy="76" r="5" fill="#ef7d57" opacity=".6"/><circle cx="86" cy="76" r="5" fill="#ef7d57" opacity=".6"/>
      <path d="M30 30 L60 16 L90 30 L60 44 Z" fill="#1f5fd1"/>
      <path d="M86 32 L86 46" stroke="#1f5fd1" stroke-width="3"/><circle cx="86" cy="48" r="3" fill="#1f5fd1"/>
    </svg>`;
  function figur() {
    const box = h("div", { class: "maskottchen-figur" });
    if (masko.bild) {
      const img = h("img", { src: masko.bild, alt: masko.name || "Maskottchen" });
      img.addEventListener("error", () => { box.innerHTML = PLATZHALTER_SVG; }, { once: true });
      box.append(img);
    } else box.innerHTML = PLATZHALTER_SVG;
    return box;
  }
  // ---------- Begleiter (Hund) ----------
  // Eigene, neutrale Zeichnung. Eigenes Bild: begleiter.bild im Material.
  const begl = (M && M.begleiter) || {};
  const begleiterAn = begl.zeigen !== false;
  const HUND_SVG = `
    <svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 120 120" role="img" aria-label="Hund">
      <ellipse cx="58" cy="113" rx="36" ry="5" fill="#000" opacity=".12"/>
      <path class="hund-schwanz" d="M30 90 Q12 80 15 60" stroke="#c98b4f" stroke-width="8" fill="none" stroke-linecap="round"/>
      <ellipse cx="38" cy="104" rx="13" ry="7" fill="#d9a25f"/>
      <ellipse cx="50" cy="90" rx="26" ry="19" fill="#e8b878"/>
      <ellipse cx="67" cy="86" rx="12" ry="15" fill="#f6e3c3"/>
      <rect x="58" y="90" width="10" height="20" rx="5" fill="#e8b878"/>
      <rect x="71" y="90" width="10" height="20" rx="5" fill="#e8b878"/>
      <ellipse cx="63" cy="110" rx="7" ry="4" fill="#f6e3c3"/><ellipse cx="76" cy="110" rx="7" ry="4" fill="#f6e3c3"/>
      <circle cx="74" cy="52" r="22" fill="#e8b878"/>
      <path d="M58 70 Q72 79 88 69" stroke="#d32f2f" stroke-width="6" fill="none" stroke-linecap="round"/>
      <circle cx="73" cy="79" r="4.5" fill="#f5b83d" stroke="#b9850f" stroke-width="1"/>
      <ellipse cx="90" cy="60" rx="14" ry="10" fill="#f6e3c3"/>
      <ellipse cx="101" cy="55" rx="5.5" ry="4.5" fill="#1c2233"/>
      <path d="M91 67 Q95 71 100 66" stroke="#1c2233" stroke-width="2" fill="none" stroke-linecap="round"/>
      <path d="M93 69 Q96 79 99 68" fill="#ef6f7a"/>
      <circle cx="80" cy="45" r="4.2" fill="#1c2233"/><circle cx="81.4" cy="43.6" r="1.4" fill="#fff"/>
      <path d="M62 32 Q46 34 50 64 Q60 62 67 43 Z" fill="#a8693a"/>
    </svg>`;
  const hundQuelle = () => begl.bild || "data:image/svg+xml;charset=utf-8," + encodeURIComponent(HUND_SVG.trim());
  function hundFigur(freut) {
    const box = h("div", { class: "begleiter-figur" + (freut ? " freut" : "") });
    const svg = () => { box.innerHTML = HUND_SVG; };
    if (begl.bild) {
      const img = h("img", { src: begl.bild, alt: begl.name || "Hund" });
      img.addEventListener("error", svg, { once: true });
      box.append(img);
    } else svg();
    if (freut) box.append(h("span", { class: "wuff", "aria-hidden": "true" }, "Wuff!"));
    return box;
  }

  function sprechblase(text, { klein = false, hopp = false } = {}) {
    const f = figur();
    if (hopp) f.classList.add("hopp");
    const figuren = begleiterAn ? h("div", { class: "figuren" }, f, hundFigur(hopp)) : f;
    return h("div", { class: "maskottchen" + (klein ? " klein" : ""), "aria-live": "polite" },
      figuren, h("div", { class: "blase" }, h("strong", {}, masko.name || "Tipp"), text));
  }

  // ---------- Startseite ----------
  function kapitelStand(k) {
    const gelernt = (fortschritt.gelernt[k.id] || []).length;
    const u = fortschritt.uebung[k.id];
    return { gelernt, total: k.karten.length, uebung: u };
  }
  function startseite() {
    const kachel = (k) => {
      const s = kapitelStand(k);
      const anzahlUebungen = (M.uebungen || []).filter(f => f.kapitel === k.id).length;
      return h("article", { class: "card kapitel-karte" },
        h("h3", {}, h("span", { "aria-hidden": "true" }, k.icon || "📘"), k.titel),
        h("div", { class: "muted" }, `Theorie: ${s.gelernt} von ${s.total} Karten gelernt`),
        h("div", { class: "balken", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": s.total, "aria-valuenow": s.gelernt },
          h("span", { style: `width:${s.total ? (100 * s.gelernt / s.total) : 0}%` })),
        s.uebung ? h("p", { class: "muted" }, `Beste Übung: ${s.uebung.best} von ${s.uebung.von} richtig`) : null,
        h("div", { class: "row" },
          h("button", { class: "btn btn-primary", type: "button", onclick: () => lernen(k, 0) }, "Theorie lernen"),
          anzahlUebungen ? h("button", { class: "btn", type: "button", onclick: () => ueben(k) }, `Üben (${anzahlUebungen})`) : null),
        istRep(k) ? h("label", { class: "rep-wahl" },
          h("input", { type: "checkbox", checked: !!fortschritt.repetition[k.id], onchange: (e) => {
            fortschritt.repetition[k.id] = e.target.checked; sichern(); repOffen = true; startseite();
          } }),
          " in «Gemischt üben» und «Lernen & Spielen» mitnehmen") : null);
    };
    const karten = M.kapitel.filter(k => !istRep(k)).map(kachel);
    const repKapitel = M.kapitel.filter(istRep);
    const gewaehlt = repKapitel.filter(k => fortschritt.repetition[k.id]).length;
    const repBereich = repKapitel.length ? h("details", { class: "card repetition", open: repOffen, ontoggle: (e) => { repOffen = e.target.open; } },
      h("summary", {}, h("strong", {}, `🔁 Repetition (${repKapitel.length} Kapitel)`),
        h("span", { class: "muted" }, ` · ${gewaehlt ? gewaehlt + " gewählt" : "keines gewählt"}`)),
      h("p", { class: "muted" }, "Stoff von früheren Prüfungen. Wähle, was du in «Gemischt üben» und «Lernen & Spielen» wiederholen willst."),
      h("div", { class: "grid" }, repKapitel.map(kachel))) : null;

    const letzte = fortschritt.tests[fortschritt.tests.length - 1];
    const pt = M.probetest;
    const probe = pt && pt.fragen && pt.fragen.length ? h("article", { class: "card probetest-karte" },
      h("h3", {}, "📝 ", pt.titel || "Probetest"),
      h("p", {}, pt.hinweis || ""),
      letzte ? h("p", { class: "muted" }, `Letzter Versuch: ${letzte.punkte} von ${letzte.max} Punkten · Note ${letzte.note.toFixed(2)}`) : null,
      h("button", { class: "btn btn-primary", type: "button", onclick: probetestStart }, "Probetest starten")) : null;

    const alleUebungen = aktiveUebungen().length;
    const spielFragen = spielPool().length + sortierSaetze().length;
    const scfg = spielEinstellungen();
    const spielKarte = spielFragen ? h("article", { class: "card spiel-karte" },
      h("h3", {}, "🎮 Lernen & Spielen"),
      h("p", {}, `Beantworte Fragen richtig und verdiene dir eine Spielrunde: ${antworten(scfg.fragenProRunde)} = 1 Runde.`),
      h("p", { class: "spiel-icons", "aria-label": "Spiele: " + scfg.spiele.map(id => SPIELE[id].name).join(", ") },
        scfg.spiele.map(id => h("span", { title: SPIELE[id].name }, `${SPIELE[id].icon} ${SPIELE[id].name}`))),
      h("button", { class: "btn btn-primary", type: "button", onclick: spielStart }, scfg.spiele.length > 1 ? "Spiel auswählen" : "Spiel starten")) : null;
    zeige(h("div", { class: "stack" },
      sprechblase(masko.begruessung || `Willkommen! Heute lernst du: ${M.titel}.`, { hopp: true }),
      h("h1", {}, M.titel),
      h("div", { class: "grid" }, karten),
      repBereich,
      alleUebungen ? h("div", { class: "row" },
        h("button", { class: "btn", type: "button", onclick: () => ueben(null) }, `🔀 Gemischt üben (alle ${alleUebungen} Fragen)`)) : null,
      spielKarte,
      probe));
  }

  // ---------- Theorie ----------
  function lernen(k, i) {
    const karte = k.karten[i];
    const gelernt = new Set(fortschritt.gelernt[k.id] || []);
    const markieren = () => { gelernt.add(i); fortschritt.gelernt[k.id] = [...gelernt]; sichern(); };

    const nav = h("div", { class: "punkte-nav", role: "tablist", "aria-label": "Karten" },
      k.karten.map((c, j) => h("button", {
        type: "button", class: (j === i ? "aktiv " : "") + (gelernt.has(j) ? "gelernt" : ""),
        "aria-label": `Karte ${j + 1}: ${c.titel}`, "aria-current": j === i ? "true" : null,
        onclick: () => lernen(k, j)
      })));

    const letzte = i === k.karten.length - 1;
    zeige(h("div", { class: "stack" },
      h("div", { class: "row between" },
        h("button", { class: "btn btn-ghost", type: "button", onclick: startseite }, "← Übersicht"),
        h("span", { class: "muted" }, `${k.icon || ""} ${k.titel} · Karte ${i + 1} von ${k.karten.length}`)),
      h("article", { class: "card lernkarte" },
        h("h2", {}, karte.titel),
        h("p", { class: "text" }, karte.text),
        karte.merksatz ? h("div", { class: "merksatz" }, "💡 ", karte.merksatz) : null),
      nav,
      h("div", { class: "row between" },
        h("button", { class: "btn", type: "button", disabled: i === 0, onclick: () => lernen(k, i - 1) }, "← Zurück"),
        letzte
          ? h("button", { class: "btn btn-primary", type: "button", onclick: () => { markieren(); kapitelFertig(k); } }, "Verstanden ✓ Fertig")
          : h("button", { class: "btn btn-primary", type: "button", onclick: () => { markieren(); lernen(k, i + 1); } }, "Verstanden ✓ Weiter →"))));
  }
  function kapitelFertig(k) {
    const anzahl = (M.uebungen || []).filter(f => f.kapitel === k.id).length;
    zeige(h("div", { class: "stack" },
      sprechblase(`Du hast alle Karten zu «${k.titel}» durch. ${anzahl ? "Jetzt testen wir, ob es sitzt!" : ""}`, { hopp: true }),
      h("div", { class: "row" },
        anzahl ? h("button", { class: "btn btn-primary", type: "button", onclick: () => ueben(k) }, "Jetzt üben") : null,
        h("button", { class: "btn", type: "button", onclick: () => lernen(k, 0) }, "Nochmals lesen"),
        h("button", { class: "btn", type: "button", onclick: startseite }, "Zur Übersicht"))));
  }

  // ---------- Fragen rendern (für Üben und Probetest) ----------
  // Gibt { knoten, auswerten() -> {punkte, max, richtig}, sperren() } zurück
  function frageWidget(f, { sofortFeedback, optionenMischen = false }) {
    const max = f.punkte || (f.typ === "zuordnen" ? f.paare.length : 1);
    const teile = [];
    if (f.abschnitt) teile.push(h("div", { class: "abschnitt" }, f.abschnitt));
    teile.push(h("p", { class: "frage-text" }, f.frage));
    if (f.kontext && f.kontext.kopf) {
      teile.push(h("div", { class: "tabelle-wrap" }, h("table", {},
        h("thead", {}, h("tr", {}, f.kontext.kopf.map(x => h("th", { scope: "col" }, x)))),
        h("tbody", {}, f.kontext.zeilen.map(z => h("tr", {}, z.map(x => h("td", {}, x))))))));
    } else if (typeof f.kontext === "string") teile.push(h("p", {}, f.kontext));

    const box = h("div", {});
    let auswerten, sperren;

    if (f.typ === "auswahl" || f.typ === "mehrfach") {
      const mehr = f.typ === "mehrfach";
      const reihenfolge = optionenMischen ? mischen(f.optionen.map((_, j) => j)) : f.optionen.map((_, j) => j);
      const gewaehlt = new Set();
      const buttons = reihenfolge.map(j => h("button", {
        class: "opt", type: "button", "aria-pressed": "false",
        onclick: () => {
          if (mehr) { gewaehlt.has(j) ? gewaehlt.delete(j) : gewaehlt.add(j); }
          else { gewaehlt.clear(); gewaehlt.add(j); }
          buttons.forEach((b, x) => { const an = gewaehlt.has(reihenfolge[x]); b.classList.toggle("gewaehlt", an); b.setAttribute("aria-pressed", String(an)); });
          if (!mehr && sofortFeedback && box.onAntwort) box.onAntwort();
        }
      }, f.optionen[j]));
      if (mehr) box.append(h("p", { class: "muted" }, "Mehrere Antworten möglich."));
      box.append(h("div", { class: "optionen" }, buttons));
      const richtigSet = new Set(mehr ? f.richtig : [f.richtig]);
      auswerten = () => {
        const ok = gewaehlt.size === richtigSet.size && [...gewaehlt].every(x => richtigSet.has(x));
        return { punkte: ok ? max : 0, max, richtig: ok, beantwortet: gewaehlt.size > 0 };
      };
      sperren = () => buttons.forEach((b, x) => {
        const j = reihenfolge[x]; b.disabled = true;
        if (richtigSet.has(j)) b.classList.add("richtig");
        else if (gewaehlt.has(j)) b.classList.add("falsch");
      });
    }

    if (f.typ === "zuordnen") {
      const ziele = mischen(f.paare.map(p => p.rechts));
      const zeilen = f.paare.map((p, j) => {
        const sel = h("select", { "aria-label": `Zuordnung für: ${p.links}`, id: `z-${Math.random().toString(36).slice(2)}` },
          h("option", { value: "" }, "– bitte wählen –"), ziele.map(z => h("option", { value: z }, z)));
        const zeile = h("div", { class: "zuordnung-zeile" }, h("div", { class: "links" }, p.links), sel);
        return { p, sel, zeile };
      });
      box.append(h("div", { class: "zuordnung" }, zeilen.map(z => z.zeile)));
      auswerten = () => {
        let pkt = 0, alle = true;
        zeilen.forEach(z => { if (z.sel.value === z.p.rechts) pkt++; if (!z.sel.value) alle = false; });
        const anteil = pkt / zeilen.length;
        return { punkte: Math.round(anteil * max * 4) / 4, max, richtig: pkt === zeilen.length, beantwortet: alle };
      };
      sperren = () => zeilen.forEach(z => {
        z.sel.disabled = true;
        const ok = z.sel.value === z.p.rechts;
        z.zeile.classList.add(ok ? "richtig" : "falsch");
        if (!ok) z.zeile.append(h("div", { class: "korrektur" }, "Richtig: ", z.p.rechts));
      });
    }

    if (f.typ === "offen") {
      const ta = h("textarea", { "aria-label": "Deine Antwort", placeholder: "Schreibe deine Antwort hier …" });
      box.append(ta);
      let selbst = null;
      const selbstBox = h("div", {});
      box.append(selbstBox);
      auswerten = () => ({ punkte: selbst ?? 0, max, richtig: selbst === max, beantwortet: ta.value.trim().length > 0, offen: true, bewertet: selbst !== null });
      sperren = (onBewertet) => {
        ta.readOnly = true;
        const knoepfe = [];
        for (let p = 0; p <= max; p++) {
          const b = h("button", { class: "btn", type: "button", onclick: () => {
            selbst = p; knoepfe.forEach(k => k.classList.toggle("aktiv", k === b)); onBewertet && onBewertet();
          } }, `${p} ${p === 1 ? "Punkt" : "Punkte"}`);
          knoepfe.push(b);
        }
        selbstBox.replaceChildren(
          h("div", { class: "loesung" }, h("strong", {}, "Lösung: "), f.musterloesung),
          h("p", { class: "muted", style: "margin-top:10px" }, "Vergleiche ehrlich: Wie viele Punkte gibst du dir?"),
          h("div", { class: "selbst", role: "group", "aria-label": "Selbstbewertung" }, knoepfe));
      };
    }

    teile.push(box);
    return { knoten: h("div", {}, teile), auswerten, sperren, box, max };
  }

  // ---------- Üben ----------
  function ueben(k) {
    const pool = k ? (M.uebungen || []).filter(f => f.kapitel === k.id) : aktiveUebungen();
    const fragen = mischen(pool);
    let i = 0, richtigeAnzahl = 0;
    const kapitelName = k ? k.titel : "Gemischt";

    function schritt() {
      const f = fragen[i];
      const w = frageWidget(f, { sofortFeedback: false, optionenMischen: true });
      const feedback = h("div", {});
      const weiter = h("button", { class: "btn btn-primary", type: "button", hidden: true, onclick: () => {
        if (f.typ === "offen" && w.auswerten().richtig) richtigeAnzahl++;
        i++; i < fragen.length ? schritt() : ende();
      } },
        i === fragen.length - 1 ? "Resultat ansehen" : "Nächste Frage →");
      const blaseBox = h("div", {});

      const pruefen = h("button", { class: "btn btn-primary", type: "button", onclick: () => {
        const r = w.auswerten();
        if (!r.beantwortet) { blaseBox.replaceChildren(sprechblase("Wähle oder schreibe zuerst eine Antwort.", { klein: true })); return; }
        pruefen.hidden = true;
        if (f.typ === "offen") {
          w.sperren(() => {
            const r2 = w.auswerten();
            weiter.hidden = false;
            blaseBox.replaceChildren(sprechblase(r2.richtig ? lob() : "Gut, dass du ehrlich bist. Lies die Lösung nochmals genau.", { klein: true, hopp: r2.richtig }));
          });
          return;
        }
        w.sperren();
        if (r.richtig) richtigeAnzahl++;
        feedback.replaceChildren(h("div", { class: "feedback " + (r.richtig ? "ok" : "nok") },
          h("strong", {}, r.richtig ? "Richtig! " : "Nicht ganz. "), f.erklaerung || ""));
        blaseBox.replaceChildren(sprechblase(r.richtig ? lob() : trost(), { klein: true, hopp: r.richtig }));
        weiter.hidden = false;
        weiter.focus();
      } }, "Prüfen");

      zeige(h("div", { class: "stack" },
        h("div", { class: "row between" },
          h("button", { class: "btn btn-ghost", type: "button", onclick: startseite }, "← Übersicht"),
          h("span", { class: "muted" }, `Üben · ${kapitelName} · Frage ${i + 1} von ${fragen.length}`)),
        h("article", { class: "card" }, w.knoten, feedback),
        blaseBox,
        h("div", { class: "row end" }, pruefen, weiter)));
    }

    function ende() {
      const id = k ? k.id : "_gemischt";
      const alt = fortschritt.uebung[id];
      fortschritt.uebung[id] = { best: Math.max(richtigeAnzahl, alt ? alt.best : 0), von: fragen.length };
      sichern();
      const quote = richtigeAnzahl / fragen.length;
      const text = quote === 1 ? "Alles richtig! Du bist bereit für den Test." :
        quote >= .7 ? "Sehr gut! Schau dir die Fehler nochmals an." :
        "Lies die Theorie-Karten nochmals durch und versuch es dann wieder.";
      zeige(h("div", { class: "stack" },
        sprechblase(text, { hopp: quote >= .7 }),
        h("article", { class: "card resultat" },
          h("p", { class: "muted" }, `Übung ${kapitelName}`),
          h("div", { class: "note-gross" }, `${richtigeAnzahl} / ${fragen.length}`),
          h("p", {}, "Fragen richtig")),
        h("div", { class: "row" },
          h("button", { class: "btn btn-primary", type: "button", onclick: () => ueben(k) }, "Nochmals üben"),
          k ? h("button", { class: "btn", type: "button", onclick: () => lernen(k, 0) }, "Theorie wiederholen") : null,
          h("button", { class: "btn", type: "button", onclick: startseite }, "Zur Übersicht"))));
    }

    if (!fragen.length) { startseite(); return; }
    schritt();
  }

  // ---------- Lernspiele ----------
  // Offene Fragen sind ausgeschlossen: Selbstbewertung liesse sich im Spiel zu leicht ausnutzen.
  const SPIELE = {
    flug: { name: "Globi-Flug", icon: "🚀", art: "Geschicklichkeit", einheit: "Pakete", text: "Gedrückt halten zum Steigen. Pakete sammeln, Viren ausweichen." },
    faenger: { name: "Bewertungs-Fänger", icon: "⭐", art: "Geschicklichkeit", einheit: "Sterne", text: "Echte Bewertungen fangen, gefälschte meiden." },
    jagd: { name: "Viren-Jagd", icon: "🦠", art: "Reaktion", einheit: "Viren", text: "Viren schnell antippen, Datenpakete in Ruhe lassen." },
    turm: { name: "Firewall-Verteidigung", icon: "🏰", art: "Strategie", einheit: "Wellen", text: "Baue Abwehr-Türme und schütze Globis Computer vor Viren-Wellen." },
    sortieren: { name: "Sortier-Rennen", icon: "🗂️", art: "Lernspiel – ohne Fragen dazwischen", einheit: "% richtig", text: "Begriffe fallen herunter: Sortiere sie schnell in die richtige Kiste." },
    stadt: { name: "Globis Stadt", icon: "🏗️", art: "Ruhig, ohne Zeitdruck", einheit: "Gold", text: "Baue ein Dorf: Holz, Nahrung und Gold, später Stein, Lehm und Ziegel. Es bleibt gespeichert." }
  };
  // Rohstoffe: Gold liegt aus Kompatibilität in stadt.muenzen, alle anderen in stadt.vorrat
  const RES = {
    gold: { icon: "🪙", name: "Gold" }, holz: { icon: "🪵", name: "Holz" }, nahrung: { icon: "🌾", name: "Nahrung" },
    stein: { icon: "🪨", name: "Stein" }, lehm: { icon: "🟫", name: "Lehm" }, ziegel: { icon: "🧱", name: "Ziegel" }
  };
  // Siedlungsstufe steigt mit den Einwohnern (Häuser); höhere Stufen schalten Gebäude und Rohstoffe frei
  const SIEDLUNG = [{ name: "Siedlung", ab: 0, neu: "" }, { name: "Dorf", ab: 4, neu: "Stein" }, { name: "Stadt", ab: 8, neu: "Lehm und Ziegel" }];
  // [id, Symbol, Name, ab Stufe, Kosten, Ertrag pro Bauphase, Einwohner]
  const GEBAEUDE = [
    ["holzfaeller", "🪓", "Holzfäller", 1, { gold: 3 }, { holz: 2 }],
    ["feld", "🌾", "Feld", 1, { gold: 2, holz: 2 }, { nahrung: 2 }],
    ["haus", "🏠", "Haus", 1, { holz: 3, nahrung: 2 }, {}, 2],
    ["laden", "🏪", "Laden", 1, { holz: 4, nahrung: 2 }, { gold: 1 }],
    ["baum", "🌳", "Baum", 1, { gold: 1 }], ["blumen", "🌷", "Blumen", 1, { gold: 1 }],
    ["steinbruch", "⛏️", "Steinbruch", 2, { holz: 5, gold: 3 }, { stein: 2 }],
    ["brunnen", "⛲", "Brunnen", 2, { stein: 3 }], ["hundepark", "🐕", "Hundepark", 2, { holz: 6, gold: 4 }],
    ["funkmast", "📡", "Funkmast", 2, { stein: 4, gold: 4 }],
    ["lehmgrube", "🟫", "Lehmgrube", 3, { holz: 4, stein: 3 }, { lehm: 2 }],
    ["ziegelei", "🧱", "Ziegelei", 3, { stein: 4, lehm: 3 }, { ziegel: 1 }],
    ["schule", "🏫", "Schule", 3, { ziegel: 4, gold: 5 }], ["spital", "🏥", "Spital", 3, { ziegel: 6, gold: 6 }],
    ["rechenzentrum", "🖥️", "Rechenzentrum", 3, { ziegel: 8, gold: 10 }], ["stadion", "🏟️", "Stadion", 3, { ziegel: 12, gold: 15 }],
    ["schloss", "🏰", "Schloss", 3, { ziegel: 20, stein: 10, gold: 20 }]
  ].map(([id, icon, name, stufe, kosten, ertrag = {}, einwohner = 0]) => ({ id, icon, name, stufe, kosten, ertrag, einwohner }));
  // Schwere einer Übungsfrage (1 leicht bis 3 schwer): Feld «schwierigkeit», sonst nach Fragetyp
  const schwereVon = (f) => {
    const s = Math.round(Number(f.schwierigkeit));
    return s >= 1 && s <= 3 ? s : ({ auswahl: 1, zuordnen: 2, mehrfach: 3 }[f.typ] || 1);
  };
  // Anzahl = Schwere. Qualität: mittel +1 Grundrohstoff, schwer +1 Grundrohstoff und +1 Edelrohstoff (Stein ab Dorf, Ziegel ab Stadt)
  function lohnFuer(st, schwere) {
    const lohn = { gold: schwere };
    const knapp = vorrat(st, "holz") <= vorrat(st, "nahrung") ? "holz" : "nahrung";
    if (schwere >= 2) lohn[knapp] = 1;
    if (schwere >= 3) { const edel = st.stufe >= 3 ? "ziegel" : st.stufe >= 2 ? "stein" : knapp; lohn[edel] = (lohn[edel] || 0) + 1; }
    return lohn;
  }
  const gewinnText = (obj) => Object.entries(obj).map(([r, n]) => `+${n} ${RES[r].icon}`).join(" ");
  const kostenText = (obj) => Object.entries(obj).map(([r, n]) => `${RES[r].icon}${n}`).join(" ");
  const STADT_FELDER = 30;
  const STUFEN = { leicht: { name: "Leicht", icon: "🟢" }, mittel: { name: "Mittel", icon: "🟡" }, schwer: { name: "Schwer", icon: "🔴" } };
  const STUFEN_TEXT = {
    flug: {
      leicht: "Langsam, wenige und kleine Viren. Nach einem Treffer länger geschützt.",
      mittel: "Normales Tempo, mehr Viren, einige bewegen sich auf und ab.",
      schwer: "Schnell, viele grosse Viren, die meisten bewegen sich."
    },
    faenger: {
      leicht: "Langsam fallende Bewertungen, nur wenige Fakes.",
      mittel: "Schneller und mehr Fakes.",
      schwer: "Sehr schnell, fast jede zweite Bewertung ist ein Fake."
    },
    sortieren: {
      leicht: "Karten fallen langsam, 5 Leben.",
      mittel: "Schneller, 3 Leben.",
      schwer: "Sehr schnell, 3 Leben."
    },
    turm: {
      leicht: "Mehr Leben und Startmünzen, schwächere Viren.",
      mittel: "Ausgeglichen: Plane deine Türme gut.",
      schwer: "Wenig Leben, zähe und schnelle Viren."
    },
    jagd: {
      leicht: "Viren bleiben länger sichtbar, nur selten ein Datenpaket.",
      mittel: "Schneller und mehr Datenpakete als Falle.",
      schwer: "16 Bildschirme, sehr schnell, viele Datenpakete."
    }
  };
  const MIT_STUFEN = Object.keys(STUFEN_TEXT);

  const spielPool = () => aktiveUebungen().filter(f => f.typ !== "offen");
  const sortierSaetze = () => (Array.isArray(M.sortieren) ? M.sortieren : []).filter(s => s && (!s.kapitel || kapitelAktiv(s.kapitel))).filter(s =>
    s && Array.isArray(s.kategorien) && s.kategorien.length >= 2 && s.kategorien.every(k => k.name && Array.isArray(k.begriffe) && k.begriffe.length));
  function spielEinstellungen() {
    const s = M.spiel || {};
    let spiele = (Array.isArray(s.spiele) ? s.spiele : Object.keys(SPIELE)).filter(id => SPIELE[id]);
    if (!sortierSaetze().length) spiele = spiele.filter(id => id !== "sortieren"); // ohne Sortieraufgaben kein Sortier-Rennen
    if (!spielPool().length) spiele = spiele.filter(id => id === "sortieren");      // ohne Übungsfragen nur das Sortier-Rennen
    return {
      fragenProRunde: Math.max(1, Math.round(Number(s.fragenProRunde) || 3)),
      sekunden: Math.min(120, Math.max(10, Math.round(Number(s.sekunden) || 30))),
      spiele: spiele.length ? spiele : Object.keys(SPIELE)
    };
  }
  function spielStand(id) {
    fortschritt.spiele = fortschritt.spiele || {};
    return (fortschritt.spiele[id] = fortschritt.spiele[id] || { rekord: 0, total: 0, runden: 0 });
  }
  function stadtStand() {
    const st = (fortschritt.stadt = fortschritt.stadt || { muenzen: 0, felder: [] });
    st.vorrat = st.vorrat || {}; st.stufe = st.stufe || 1;
    while (st.felder.length < STADT_FELDER) st.felder.push(null);
    return st;
  }
  const vorrat = (st, r) => r === "gold" ? st.muenzen : (st.vorrat[r] || 0);
  const vorratAendern = (st, r, n) => { if (r === "gold") st.muenzen += n; else st.vorrat[r] = (st.vorrat[r] || 0) + n; };
  const kannBezahlen = (st, kosten) => Object.entries(kosten).every(([r, n]) => vorrat(st, r) >= n);
  const bauInfo = (id) => GEBAEUDE.find(g => g.id === id);
  const einwohner = (st) => st.felder.reduce((s, id) => s + ((bauInfo(id) || {}).einwohner || 0), 0);
  function ertragProRunde(st) {
    const summe = {};
    for (const id of st.felder) for (const [r, n] of Object.entries((bauInfo(id) || {}).ertrag || {})) summe[r] = (summe[r] || 0) + n;
    return summe;
  }
  // erhöht die Stufe, wenn genug Einwohner da sind; gibt einen Hinweistext zurück
  function stufePruefen(st) {
    const neu = SIEDLUNG.reduce((s, x, i) => einwohner(st) >= x.ab ? i + 1 : s, 1);
    if (neu <= st.stufe) return "";
    st.stufe = neu; sichern();
    return `Neue Stufe: ${SIEDLUNG[neu - 1].name}! Neue Gebäude und ${SIEDLUNG[neu - 1].neu} sind freigeschaltet. `;
  }
  // Rekorde aus der Zeit ohne Stufen entsprechen «Mittel»
  if (fortschritt.spiele) for (const id of ["flug", "faenger"]) {
    if (fortschritt.spiele[id] && !fortschritt.spiele[id + "-mittel"]) fortschritt.spiele[id + "-mittel"] = fortschritt.spiele[id];
    delete fortschritt.spiele[id];
  }
  if (fortschritt.jagdStufe) { fortschritt.stufen = Object.assign({ jagd: fortschritt.jagdStufe }, fortschritt.stufen); delete fortschritt.jagdStufe; }
  // alter Spielstand (nur Globi-Flug) übernehmen
  if (fortschritt.spiel && !fortschritt.spiele) {
    fortschritt.spiele = { flug: { rekord: fortschritt.spiel.rekord || 0, total: fortschritt.spiel.paketeTotal || 0, runden: fortschritt.spiel.fluege || 0 } };
    delete fortschritt.spiel;
  }
  function figurQuelle() {
    if (masko.bild) return masko.bild;
    return "data:image/svg+xml;charset=utf-8," + encodeURIComponent(PLATZHALTER_SVG.trim().replace("<svg ", '<svg xmlns="http://www.w3.org/2000/svg" '));
  }
  const antworten = (n) => n === 1 ? "1 richtige Antwort" : `${n} richtige Antworten`;

  function spielStart() {
    const cfg = spielEinstellungen();
    if (cfg.spiele.length === 1) { spielSitzung(cfg.spiele[0]); return; }
    const karten = cfg.spiele.map(id => {
      const sp = SPIELE[id];
      const st = id === "stadt" || MIT_STUFEN.includes(id) ? null : spielStand(id);
      const stadt = id === "stadt" ? stadtStand() : null;
      const stufenRekorde = MIT_STUFEN.includes(id) ? Object.keys(STUFEN).filter(k => spielStand(`${id}-${k}`).runden).map(k => `${STUFEN[k].name} ${spielStand(`${id}-${k}`).rekord}${id === "sortieren" ? " %" : ""}`) : [];
      const info = stufenRekorde.length ? `Rekord: ${stufenRekorde.join(" · ")}` :
        st && st.runden ? `Rekord: ${st.rekord} ${sp.einheit}` :
        stadt && stadt.felder.some(Boolean) ? `${stadt.felder.filter(Boolean).length} Gebäude gebaut` : "Noch nicht gespielt";
      return h("button", { class: "spiel-wahl", type: "button", onclick: () => { fortschritt.letztesSpiel = id; sichern(); spielSitzung(id); } },
        h("span", { class: "spiel-wahl-icon", "aria-hidden": "true" }, sp.icon),
        h("span", { class: "spiel-wahl-name" }, sp.name),
        h("span", { class: "spiel-wahl-art" }, sp.art),
        h("span", { class: "spiel-wahl-text" }, sp.text),
        h("span", { class: "spiel-wahl-info" }, info));
    });
    zeige(h("div", { class: "stack" },
      h("div", { class: "row between" },
        h("button", { class: "btn btn-ghost", type: "button", onclick: startseite }, "← Übersicht"),
        h("span", { class: "muted" }, "Spiel wählen")),
      sprechblase(`Welches Spiel möchtest du spielen? Für jede Runde brauchst du ${antworten(cfg.fragenProRunde)}.`, { hopp: true }),
      h("div", { class: "spiel-wahl-raster" }, karten)));
  }

  function spielSitzung(id) {
    const sp = SPIELE[id];
    const cfg = spielEinstellungen();
    const pool = spielPool();
    const istStadt = id === "stadt";
    const istTurm = id === "turm";
    const TD = window.LernSpiel.turm;
    const MUENZEN_PRO_ANTWORT = 2;
    let td = null; // Zustand der Firewall-Verteidigung
    let warteschlange = mischen(pool);
    const sitzung = { energie: 0, richtig: 0, beantwortet: 0, punkte: 0, runden: 0 };
    const hatStufen = MIT_STUFEN.includes(id);
    const gemerkt = (fortschritt.stufen || {})[id];
    let stufe = STUFEN[gemerkt] ? gemerkt : "mittel";
    const rekordId = () => hatStufen ? `${id}-${stufe}` : id;

    function stufenWahl(danach) {
      zeige(h("div", { class: "stack" },
        h("div", { class: "row between" },
          h("button", { class: "btn btn-ghost", type: "button", onclick: spielStart }, "← Spiel wählen"),
          h("span", { class: "muted" }, `${sp.icon} ${sp.name}`)),
        sprechblase(`Wie schwer soll «${sp.name}» sein? Du kannst die Stufe später wieder ändern.`, { klein: true }),
        h("div", { class: "spiel-wahl-raster" }, Object.entries(STUFEN).map(([k, v]) => {
          const r = spielStand(`${id}-${k}`);
          return h("button", { class: "spiel-wahl" + (k === stufe ? " zuletzt" : ""), type: "button",
            onclick: () => { stufe = k; fortschritt.stufen = Object.assign({}, fortschritt.stufen, { [id]: k }); sichern(); danach(); } },
            h("span", { class: "spiel-wahl-icon", "aria-hidden": "true" }, v.icon),
            h("span", { class: "spiel-wahl-name" }, v.name),
            h("span", { class: "spiel-wahl-text" }, STUFEN_TEXT[id][k]),
            h("span", { class: "spiel-wahl-info" }, r.runden ? `Rekord: ${r.rekord} ${sp.einheit}` : "Noch nicht gespielt"));
        }))));
    }

    function energieAnzeige() {
      const n = cfg.fragenProRunde;
      return h("div", { class: "energie", role: "group", "aria-label": `Energie ${sitzung.energie} von ${n}` },
        h("span", { class: "energie-label" }, "⚡ Energie"),
        h("div", { class: "energie-zellen" }, Array.from({ length: n }, (_, i) => h("span", { class: i < sitzung.energie ? "voll" : "" }))),
        h("span", { class: "muted" }, istStadt ? `🪙 ${stadtStand().muenzen} Gold` :
          istTurm ? `🪙 ${td.muenzen} · ♥ ${Math.max(0, td.leben)} · Welle ${td.welle}` : `${sp.icon} ${sitzung.punkte} ${sp.einheit}`));
    }
    function kopf(text) {
      return h("div", { class: "row between" },
        h("button", { class: "btn btn-ghost", type: "button", onclick: sitzungEnde }, "← Beenden"),
        h("span", { class: "muted" }, text));
    }

    function frage() {
      if (!warteschlange.length) warteschlange = mischen(pool);
      const f = warteschlange.shift();
      const w = frageWidget(f, { sofortFeedback: false, optionenMischen: true });
      const feedback = h("div", {});
      const blaseBox = h("div", {});
      const energieBox = h("div", {}, energieAnzeige());
      const weiter = h("button", { class: "btn btn-primary", type: "button", hidden: true }, "Weiter");
      const pruefen = h("button", { class: "btn btn-primary", type: "button", onclick: () => {
        const r = w.auswerten();
        if (!r.beantwortet) { blaseBox.replaceChildren(sprechblase("Wähle zuerst eine Antwort.", { klein: true })); return; }
        pruefen.hidden = true;
        w.sperren();
        sitzung.beantwortet++;
        let lohn = null;
        if (r.richtig) {
          sitzung.richtig++; sitzung.energie++;
          if (istStadt) { lohn = lohnFuer(stadtStand(), schwereVon(f)); for (const [r, n] of Object.entries(lohn)) vorratAendern(stadtStand(), r, n); sitzung.punkte += lohn.gold; sichern(); }
          if (istTurm) td.muenzen += MUENZEN_PRO_ANTWORT;
        } else warteschlange.splice(Math.min(3, warteschlange.length), 0, f); // kommt bald nochmals
        energieBox.replaceChildren(energieAnzeige());
        const belohnung = istStadt ? `${gewinnText(lohn || {})} ` : istTurm ? `+${MUENZEN_PRO_ANTWORT} Münzen 🪙 ` : "+1 Energie ⚡ ";
        feedback.replaceChildren(h("div", { class: "feedback " + (r.richtig ? "ok" : "nok") },
          h("strong", {}, r.richtig ? "Richtig! " + belohnung : "Nicht ganz. Diese Frage kommt später nochmals. "), f.erklaerung || ""));
        const bereit = sitzung.energie >= cfg.fragenProRunde;
        blaseBox.replaceChildren(sprechblase(bereit ? (istStadt ? "Energie voll! Zeit zum Bauen!" : "Energie voll! Bereit zum Spielen?") : (r.richtig ? lob() : trost()), { klein: true, hopp: r.richtig }));
        weiter.textContent = bereit ? `${sp.icon} ${istStadt ? "Zur Stadt" : istTurm ? "Zur Verteidigung" : sp.name + " starten"}!` : "Nächste Frage →";
        weiter.onclick = bereit ? (istStadt ? zurStadt : istTurm ? () => verteidigung() : runde) : frage;
        weiter.hidden = false;
        weiter.focus();
      } }, "Prüfen");
      zeige(h("div", { class: "stack" },
        kopf(`${sp.icon} ${sp.name} · ${sitzung.richtig} von ${sitzung.beantwortet} richtig`),
        energieBox,
        h("article", { class: "card" }, w.knoten, feedback),
        blaseBox,
        h("div", { class: "row end" }, pruefen, weiter)));
    }

    // Geschicklichkeitsspiele
    function runde() {
      sitzung.energie -= cfg.fragenProRunde;
      const buehne = h("div", { class: "spiel-buehne" });
      const hilfe = { flug: "Maus, Finger oder Leertaste gedrückt halten = steigen, loslassen = sinken.",
        faenger: "Globi mit Maus oder Finger führen, oder mit den Pfeiltasten ← → bewegen.",
        jagd: stufe === "schwer" ? "Viren antippen oder anklicken." : "Viren antippen oder anklicken. Mit der Tastatur: Ziffern 1–9 für die Bildschirme." }[id];
      zeige(h("div", { class: "stack" }, kopf(`${sp.name} · Stufe ${STUFEN[stufe].name}`), buehne, h("p", { class: "muted spiel-hilfe" }, hilfe)));
      window.LernSpiel[id](buehne, { sekunden: cfg.sekunden, bild: figurQuelle(), begleiter: begleiterAn ? hundQuelle() : "", stufe }).then(res => {
        if (res.abgebrochen) return;
        sitzung.punkte += res.punkte; sitzung.runden++;
        const st = spielStand(rekordId());
        const neuerRekord = res.punkte > st.rekord && st.runden > 0;
        st.rekord = Math.max(st.rekord, res.punkte); st.total += res.punkte; st.runden++;
        sichern();
        const text = neuerRekord ? `Neuer Rekord: ${res.punkte} ${sp.einheit}! Unglaublich!` :
          res.leben <= 0 ? `Oh nein, keine Leben mehr! Trotzdem ${res.punkte} ${sp.einheit}.` :
          `Geschafft! ${res.punkte} ${sp.einheit}.`;
        zeige(h("div", { class: "stack" },
          sprechblase(text + " Jetzt wieder Energie sammeln!", { hopp: true }),
          h("article", { class: "card resultat" },
            h("p", { class: "muted" }, "Diese Runde"),
            h("div", { class: "note-gross" }, `${sp.icon} ${res.punkte}`),
            h("p", {}, `${hatStufen ? "Stufe " + STUFEN[stufe].name + " · " : ""}Rekord: ${st.rekord} · in diesem Spiel total: ${sitzung.punkte} ${sp.einheit}`)),
          h("div", { class: "row" },
            h("button", { class: "btn btn-primary", type: "button", onclick: frage }, "Weiter Fragen beantworten"),
            hatStufen ? h("button", { class: "btn", type: "button", onclick: () => stufenWahl(frage) }, `Stufe ändern (jetzt: ${STUFEN[stufe].name})`) : null,
            h("button", { class: "btn", type: "button", onclick: sitzungEnde }, "Spiel beenden"))));
      });
    }

    // Ruhiges Aufbauspiel: Gebäude liefern bei jedem Besuch Rohstoffe, mehr Einwohner schalten neue Stufen frei
    let gewaehlt = null, stadtHinweis = "";
    function zurStadt() {
      const st = stadtStand();
      const ertrag = ertragProRunde(st);
      for (const [r, n] of Object.entries(ertrag)) vorratAendern(st, r, n);
      sichern();
      const teile = Object.entries(ertrag).map(([r, n]) => `+${n} ${RES[r].icon}`);
      stadtHinweis = (teile.length ? `Ernte: ${teile.join(" ")}. ` : "") + stufePruefen(st);
      stadt();
    }
    function stadt() {
      sitzung.energie = 0; sitzung.runden++;
      const st = stadtStand();
      const wert = st.felder.reduce((s, id) => s + Object.values((bauInfo(id) || {}).kosten || {}).reduce((a, b) => a + b, 0), 0);
      const sichtbar = ["gold", "holz", "nahrung", ...(st.stufe >= 2 ? ["stein"] : []), ...(st.stufe >= 3 ? ["lehm", "ziegel"] : [])];
      const ertrag = ertragProRunde(st);
      const naechste = SIEDLUNG[st.stufe];
      const meldung = h("p", { class: "muted", role: "status" },
        gewaehlt === "abriss" ? "Tippe auf ein Gebäude, um es abzureissen (ohne Rückgabe der Rohstoffe)." :
        gewaehlt ? `Tippe auf ein freies Feld, um ${bauInfo(gewaehlt).name} zu bauen.` : "Wähle unten ein Gebäude.");
      const shop = h("div", { class: "stadt-shop", role: "group", "aria-label": "Gebäude wählen" },
        GEBAEUDE.filter(g => g.stufe <= st.stufe).map(g => h("button", {
          type: "button", class: "stadt-gebaeude" + (gewaehlt === g.id ? " aktiv" : ""), disabled: !kannBezahlen(st, g.kosten),
          "aria-pressed": String(gewaehlt === g.id), onclick: () => { gewaehlt = g.id; stadtNeu(); }
        }, h("span", { class: "stadt-icon", "aria-hidden": "true" }, g.icon), h("span", {}, g.name), h("span", { class: "stadt-preis" }, kostenText(g.kosten)),
          Object.keys(g.ertrag).length ? h("span", { class: "stadt-preis" }, `Ertrag ${kostenText(g.ertrag)}`) : null,
          g.einwohner ? h("span", { class: "stadt-preis" }, `👥 ${g.einwohner}`) : null)),
        h("button", { type: "button", class: "stadt-gebaeude" + (gewaehlt === "abriss" ? " aktiv" : ""), "aria-pressed": String(gewaehlt === "abriss"),
          onclick: () => { gewaehlt = "abriss"; stadtNeu(); } }, h("span", { class: "stadt-icon", "aria-hidden": "true" }, "🧹"), h("span", {}, "Abreissen"), h("span", { class: "stadt-preis" }, "gratis")));
      const raster = h("div", { class: "stadt-raster" }, st.felder.map((idx, i) => {
        const g = bauInfo(idx);
        return h("button", { type: "button", class: "stadt-feld" + (g ? " bebaut" : ""), "aria-label": `Feld ${i + 1}: ${g ? g.name : "frei"}`,
          onclick: () => {
            if (gewaehlt === "abriss") { if (g) { st.felder[i] = null; sichern(); stadtHinweis = ""; stadtNeu(); } return; }
            const neu = bauInfo(gewaehlt);
            if (!neu || g || !kannBezahlen(st, neu.kosten)) return;
            for (const [r, n] of Object.entries(neu.kosten)) vorratAendern(st, r, -n);
            st.felder[i] = neu.id;
            stadtHinweis = stufePruefen(st); sichern();
            if (!kannBezahlen(st, neu.kosten)) gewaehlt = null;
            stadtNeu();
          } }, g ? g.icon : "");
      }));
      zeige(h("div", { class: "stack" },
        kopf("Globis Stadt"),
        sprechblase(stadtHinweis || (st.felder.every(Boolean) ? "Wow, alles ist bebaut! Du kannst Gebäude abreissen und neu planen." : "Was bauen wir?"), { klein: true, hopp: !!stadtHinweis }),
        h("div", { class: "vorrat" }, sichtbar.map(r => h("strong", {}, `${RES[r].icon} ${vorrat(st, r)}`))),
        h("div", { class: "row between" },
          h("span", {}, `${SIEDLUNG[st.stufe - 1].name} · 👥 ${einwohner(st)}`),
          h("span", { class: "muted" }, naechste ? `Nächste Stufe ab 👥 ${naechste.ab}` : `Wert: ${wert}`)),
        h("p", { class: "muted" }, Object.keys(ertrag).length ? `Ertrag pro Runde: ${kostenText(ertrag)}` : "Baue einen Holzfäller und ein Feld, dann gibt es jede Runde Rohstoffe."),
        h("div", { class: "card stadt-karte" }, raster),
        meldung,
        shop,
        h("div", { class: "row" },
          h("button", { class: "btn btn-primary", type: "button", onclick: () => { gewaehlt = null; stadtHinweis = ""; frage(); } }, "Weiter Fragen beantworten"),
          h("button", { class: "btn", type: "button", onclick: sitzungEnde }, "Spiel beenden"))));
    }
    function stadtNeu() { const y = window.scrollY; sitzung.runden--; stadt(); window.scrollTo(0, y); }

    // Firewall-Verteidigung: Bauphase
    let gewaehltTyp = null, gewaehlterTurm = null, tempo = 1;
    const turmName = (k) => k === "hund" ? (begl.name || "Bläss") : TD.TYPEN[k].name;
    function verteidigungNeu(text) { const y = window.scrollY; verteidigung(text); window.scrollTo(0, y); }
    function verteidigung(text) {
      const buehne = h("div", { class: "spiel-buehne" });
      const n = cfg.fragenProRunde, bereit = sitzung.energie >= n;
      const meldung = h("p", { class: "muted", role: "status" }, text ||
        (gewaehltTyp ? `Tippe auf ein freies grünes Feld, um «${turmName(gewaehltTyp)}» zu bauen.` :
          gewaehlterTurm ? "" : "Wähle unten einen Turm und tippe auf ein freies grünes Feld. Tippe auf einen Turm, um ihn zu verbessern."));
      let info = null;
      if (gewaehlterTurm) {
        const t = gewaehlterTurm, up = TD.upgradePreis(t), wert = TD.verkaufWert(t);
        info = h("div", { class: "card turm-info" },
          h("strong", {}, `${TD.TYPEN[t.typ].icon} ${turmName(t.typ)} · Stufe ${t.stufe} von 3`),
          h("div", { class: "row" },
            up ? h("button", { class: "btn btn-primary", type: "button", disabled: td.muenzen < up, onclick: () => {
              td.muenzen -= up; t.investiert += up; t.stufe++; verteidigungNeu(`${turmName(t.typ)} ist jetzt auf Stufe ${t.stufe}.`);
            } }, `⬆️ Verbessern (🪙 ${up})`) : h("span", { class: "muted" }, "Höchste Stufe erreicht"),
            h("button", { class: "btn", type: "button", onclick: () => {
              td.muenzen += wert; td.tuerme = td.tuerme.filter(x => x !== t); gewaehlterTurm = null;
              verteidigungNeu(`Verkauft: +${wert} ${wert === 1 ? "Münze" : "Münzen"}.`);
            } }, `Verkaufen (+🪙 ${wert})`),
            h("button", { class: "btn btn-ghost", type: "button", onclick: () => { gewaehlterTurm = null; verteidigungNeu(); } }, "Schliessen")));
      }
      const shop = h("div", { class: "stadt-shop turm-shop", role: "group", "aria-label": "Turm wählen" },
        Object.entries(TD.TYPEN).map(([k, v]) => h("button", {
          type: "button", class: "stadt-gebaeude" + (gewaehltTyp === k ? " aktiv" : ""), disabled: td.muenzen < v.preis,
          "aria-pressed": String(gewaehltTyp === k),
          onclick: () => {
            gewaehltTyp = gewaehltTyp === k ? null : k; gewaehlterTurm = null; verteidigungNeu();
            // Auf kleinen Bildschirmen liegt der Shop unter dem Spielfeld: zum Feld scrollen
            const feld = document.querySelector(".spiel-buehne");
            if (gewaehltTyp && feld && feld.getBoundingClientRect().top < 70) feld.scrollIntoView({ block: "center", behavior: "smooth" });
          }
        }, h("span", { class: "stadt-icon", "aria-hidden": "true" }, v.icon), h("span", {}, turmName(k)),
          h("span", { class: "stadt-preis" }, `🪙 ${v.preis}`), h("span", { class: "turm-text" }, v.text))));
      zeige(h("div", { class: "stack" },
        kopf(`🏰 Firewall-Verteidigung · Stufe ${STUFEN[stufe].name}`),
        h("div", { class: "row between" }, h("strong", {}, `🪙 ${td.muenzen} Münzen`), h("span", { class: "muted" }, `♥ ${Math.max(0, td.leben)} · nächste: Welle ${td.welle}`)),
        buehne, meldung, info, shop,
        h("div", { class: "row" },
          h("button", { class: "btn btn-primary", type: "button", disabled: !bereit, onclick: welleStarten },
            bereit ? `🌊 Welle ${td.welle} starten` : `🌊 Noch ${n - sitzung.energie} richtige Antwort(en) bis zur Welle`),
          h("button", { class: "btn", type: "button", onclick: () => { gewaehltTyp = null; gewaehlterTurm = null; frage(); } }, "Fragen beantworten (mehr Münzen)"))));
      TD.bau(buehne, td, {
        bild: figurQuelle(), begleiter: hundQuelle(), typ: () => gewaehltTyp, auswahl: () => gewaehlterTurm,
        onKlick: ({ sp: x, ze: y, turm, frei }) => {
          if (turm) {
            gewaehlterTurm = turm; gewaehltTyp = null; verteidigungNeu();
            const box = document.querySelector(".turm-info");
            if (box && box.getBoundingClientRect().bottom > window.innerHeight) box.scrollIntoView({ block: "nearest", behavior: "smooth" });
            return;
          }
          if (gewaehltTyp && frei) {
            const v = TD.TYPEN[gewaehltTyp];
            if (td.muenzen < v.preis) return;
            td.muenzen -= v.preis;
            td.tuerme.push({ typ: gewaehltTyp, sp: x, ze: y, stufe: 1, investiert: v.preis });
            const gebaut = turmName(gewaehltTyp);
            if (td.muenzen < v.preis) gewaehltTyp = null;
            verteidigungNeu(`«${gebaut}» gebaut.`);
          } else if (gewaehltTyp && !frei) verteidigungNeu("Hier kann man nicht bauen. Wähle ein freies grünes Feld neben der Datenleitung.");
          else if (gewaehlterTurm) { gewaehlterTurm = null; verteidigungNeu(); }
        }
      });
    }

    // Firewall-Verteidigung: Welle
    function welleStarten() {
      sitzung.energie = 0; gewaehltTyp = null; gewaehlterTurm = null;
      const buehne = h("div", { class: "spiel-buehne" });
      const tempoBtn = h("button", { class: "btn", type: "button", onclick: () => {
        tempo = tempo === 1 ? 2 : 1; tempoBtn.textContent = tempo === 1 ? "⏩ Schneller" : "▶️ Normales Tempo";
      } }, tempo === 1 ? "⏩ Schneller" : "▶️ Normales Tempo");
      zeige(h("div", { class: "stack" },
        kopf(`🌊 Welle ${td.welle} läuft …`), buehne,
        h("div", { class: "row between" }, h("span", { class: "muted" }, "Die Türme schiessen automatisch."), tempoBtn)));
      TD.welle(buehne, td, { bild: figurQuelle(), begleiter: hundQuelle(), tempo: () => tempo }).then(res => {
        if (res.abgebrochen) return;
        const st = spielStand(rekordId());
        if (res.ueberlebt) {
          const geschafft = td.welle; td.welle++;
          const bonus = TD.wellenBonus(td); td.muenzen += bonus;
          const neuerRekord = geschafft > st.rekord && st.runden > 0;
          sitzung.punkte = geschafft; sitzung.runden++;
          st.rekord = Math.max(st.rekord, geschafft); st.total = Math.max(st.total, geschafft); st.runden++;
          sichern();
          zeige(h("div", { class: "stack" },
            sprechblase(`${neuerRekord ? "Neuer Rekord! " : ""}Welle ${geschafft} abgewehrt! ` +
              (res.verloren ? `${res.verloren} ${res.verloren === 1 ? "Leben" : "Leben"} verloren. ` : "Kein einziger Virus ist durchgekommen! ") +
              `+${bonus} Bonus-Münzen.`, { hopp: true }),
            h("article", { class: "card resultat" },
              h("p", { class: "muted" }, `Stufe ${STUFEN[stufe].name}`),
              h("div", { class: "note-gross" }, `🏰 ${geschafft}`),
              h("p", {}, `${geschafft === 1 ? "Welle" : "Wellen"} abgewehrt · ♥ ${td.leben} · 🪙 ${td.muenzen} · Rekord: ${st.rekord}`)),
            h("div", { class: "row" },
              h("button", { class: "btn btn-primary", type: "button", onclick: frage }, "Weiter Fragen beantworten"),
              h("button", { class: "btn", type: "button", onclick: () => verteidigung() }, "Türme ansehen"),
              h("button", { class: "btn", type: "button", onclick: sitzungEnde }, "Spiel beenden"))));
        } else {
          const geschafft = td.welle - 1;
          const neuerRekord = geschafft > st.rekord && st.runden > 0;
          st.rekord = Math.max(st.rekord, geschafft); st.runden++; sichern();
          sitzung.punkte = geschafft;
          zeige(h("div", { class: "stack" },
            sprechblase(`Oh nein, die Viren haben Globis Computer erreicht! ${geschafft ? `Du hast ${geschafft} ${geschafft === 1 ? "Welle" : "Wellen"} abgewehrt.` : ""}${neuerRekord ? " Das ist ein neuer Rekord!" : ""}`, { hopp: false }),
            h("article", { class: "card resultat" },
              h("p", { class: "muted" }, `Spiel vorbei · Stufe ${STUFEN[stufe].name}`),
              h("div", { class: "note-gross" }, `🏰 ${geschafft}`),
              h("p", {}, `Rekord: ${st.rekord} ${st.rekord === 1 ? "Welle" : "Wellen"}`)),
            h("div", { class: "row" },
              h("button", { class: "btn btn-primary", type: "button", onclick: () => stufenWahl(neuesTurmSpiel) }, "Neues Spiel"),
              h("button", { class: "btn", type: "button", onclick: sitzungEnde }, "Spiel beenden"))));
        }
      });
    }
    function neuesTurmSpiel() { td = TD.neuesSpiel(stufe); sitzung.energie = 0; frage(); }

    // Sortier-Rennen: Lernspiel ohne Fragen dazwischen
    let satz = null;
    function satzWahl() {
      const saetze = sortierSaetze();
      zeige(h("div", { class: "stack" },
        h("div", { class: "row between" },
          h("button", { class: "btn btn-ghost", type: "button", onclick: spielStart }, "← Spiel wählen"),
          h("span", { class: "muted" }, `${sp.icon} ${sp.name}`)),
        sprechblase("Was möchtest du sortieren?", { klein: true }),
        h("div", { class: "spiel-wahl-raster" }, saetze.map(x => {
          const anzahl = x.kategorien.reduce((n, k) => n + k.begriffe.length, 0);
          return h("button", { class: "spiel-wahl" + (satz === x ? " zuletzt" : ""), type: "button", onclick: () => { satz = x; stufenWahl(sortierRunde); } },
            h("span", { class: "spiel-wahl-name" }, x.titel),
            h("span", { class: "spiel-wahl-text" }, x.kategorien.map(k => k.name).join(" · ")),
            h("span", { class: "spiel-wahl-info" }, `${anzahl} Begriffe`));
        }))));
    }
    function sortierRunde() {
      const buehne = h("div", { class: "sort-buehne" });
      zeige(h("div", { class: "stack" }, kopf(`${sp.icon} ${satz.titel} · ${STUFEN[stufe].name}`), buehne));
      window.LernSpiel.sortieren(buehne, { satz, stufe }).then(res => {
        if (res.abgebrochen) return;
        const quote = Math.round(100 * res.punkte / Math.max(1, res.max));
        sitzung.runden++; sitzung.punkte += res.punkte; sitzung.richtig += res.punkte; sitzung.beantwortet += res.punkte + res.fehler.length;
        const st = spielStand(rekordId());
        const neuerRekord = quote > st.rekord && st.runden > 0;
        st.rekord = Math.max(st.rekord, quote); st.total += res.punkte; st.runden++;
        sichern();
        const text = res.fehler.length === 0 ? "Perfekt! Alles richtig sortiert." :
          res.leben <= 0 ? "Keine Leben mehr. Schau dir die Liste unten an und versuch es nochmals!" :
          quote >= 75 ? "Gut sortiert! Schau dir die paar Fehler unten nochmals an." : "Das braucht noch Übung. Lies die Fehler unten genau durch.";
        const liste = res.fehler.length ? h("article", { class: "card stack" },
          h("h2", {}, "Das solltest du nochmals anschauen"),
          h("ul", { class: "sort-fehler" }, res.fehler.map(f => h("li", {},
            h("strong", {}, `«${f.text}»`), " gehört zu ", h("strong", { class: "sort-richtig" }, f.richtig),
            h("span", { class: "muted" }, f.gewaehlt ? ` (du: ${f.gewaehlt})` : " (zu spät)"))))) : null;
        zeige(h("div", { class: "stack" },
          sprechblase((neuerRekord ? "Neuer Rekord! " : "") + text, { hopp: quote >= 75 }),
          h("article", { class: "card resultat" },
            h("p", { class: "muted" }, `${satz.titel} · Stufe ${STUFEN[stufe].name}`),
            h("div", { class: "note-gross" }, `${res.punkte} / ${res.max}`),
            h("p", {}, `richtig sortiert (${quote} %) · beste Serie: ${res.besteSerie} · Rekord: ${st.rekord} %`)),
          liste,
          h("div", { class: "row" },
            h("button", { class: "btn btn-primary", type: "button", onclick: sortierRunde }, "Nochmals"),
            sortierSaetze().length > 1 ? h("button", { class: "btn", type: "button", onclick: satzWahl }, "Andere Sortieraufgabe") : null,
            h("button", { class: "btn", type: "button", onclick: () => stufenWahl(sortierRunde) }, `Stufe ändern (jetzt: ${STUFEN[stufe].name})`),
            h("button", { class: "btn", type: "button", onclick: sitzungEnde }, "Spiel beenden"))));
      });
    }

    function sitzungEnde() {
      window.LernSpiel.stopp();
      const quote = sitzung.beantwortet ? Math.round(100 * sitzung.richtig / sitzung.beantwortet) : 0;
      zeige(h("div", { class: "stack" },
        sprechblase(sitzung.beantwortet ? `Gut gespielt! Du hast ${sitzung.richtig} von ${sitzung.beantwortet} Fragen richtig beantwortet (${quote} %).` : "Schade, dass du schon gehst. Bis zum nächsten Mal!", { hopp: true }),
        h("article", { class: "card resultat" },
          h("p", { class: "muted" }, `${sp.icon} ${sp.name}`),
          h("div", { class: "note-gross" }, istStadt ? `🪙 ${sitzung.punkte}` : `${sp.icon} ${sitzung.punkte}`),
          h("p", {}, istStadt ? `${sitzung.punkte} Gold verdient` : istTurm ? `${sitzung.punkte} ${sitzung.punkte === 1 ? "Welle" : "Wellen"} abgewehrt · ${sitzung.richtig} richtige Antworten` : `${sitzung.runden} ${sitzung.runden === 1 ? "Runde" : "Runden"} · ${sitzung.richtig} richtige Antworten`)),
        h("div", { class: "row" },
          h("button", { class: "btn btn-primary", type: "button", onclick: spielStart }, "Anderes Spiel wählen"),
          h("button", { class: "btn", type: "button", onclick: startseite }, "Zur Übersicht"))));
    }

    if (id === "sortieren") {
      const saetze = sortierSaetze();
      if (saetze.length > 1) satzWahl(); else { satz = saetze[0]; stufenWahl(sortierRunde); }
    } else if (istTurm) stufenWahl(neuesTurmSpiel);
    else if (hatStufen) stufenWahl(frage); else frage();
  }

  // ---------- Probetest ----------
  let timerId = null;
  function stoppeTimer() { if (timerId) { clearInterval(timerId); timerId = null; } }

  function note(punkte, max) {
    const nk = M.probetest.notenschluessel;
    if (Array.isArray(nk) && nk.length) {
      const passend = nk.filter(e => punkte >= e.punkte).sort((a, b) => b.punkte - a.punkte)[0];
      return passend ? passend.note : nk.reduce((a, b) => (a.punkte < b.punkte ? a : b)).note;
    }
    return Math.round((1 + 5 * punkte / max) * 4) / 4; // Standardformel, auf Viertelnoten
  }

  function probetestStart() {
    const pt = M.probetest;
    const widgets = pt.fragen.map(f => frageWidget(f, { sofortFeedback: false }));
    const max = widgets.reduce((s, w) => s + w.max, 0);
    let rest = (pt.minuten || 15) * 60;
    const timer = h("span", { class: "timer", role: "timer", "aria-live": "off" });
    const anzeigen = () => {
      const m = Math.floor(rest / 60), s = rest % 60;
      timer.textContent = `⏱ ${m}:${String(s).padStart(2, "0")}`;
      timer.classList.toggle("knapp", rest <= 120);
    };
    anzeigen();
    stoppeTimer();
    timerId = setInterval(() => { rest--; anzeigen(); if (rest <= 0) { stoppeTimer(); abgeben(true); } }, 1000);

    const abgeben = (zeitAbgelaufen = false) => {
      stoppeTimer();
      korrektur(widgets, max, zeitAbgelaufen);
    };

    zeige(h("div", { class: "stack" },
      h("div", { class: "row between" },
        h("button", { class: "btn btn-ghost", type: "button", onclick: () => { if (confirm("Probetest abbrechen?")) { stoppeTimer(); startseite(); } } }, "← Abbrechen"),
        timer),
      h("h1", {}, pt.titel || "Probetest"),
      h("p", { class: "muted" }, `${max} Punkte · ${pt.minuten || 15} Minuten`),
      widgets.map((w, i) => h("article", { class: "card" },
        h("div", { class: "frage-kopf" }, h("span", {}, `Frage ${i + 1}`), h("span", {}, `${w.max} P`)), w.knoten)),
      h("div", { class: "row end" },
        h("button", { class: "btn btn-primary", type: "button", onclick: () => { if (confirm("Test abgeben? Danach kannst du nichts mehr ändern.")) abgeben(); } }, "Test abgeben"))));
  }

  function korrektur(widgets, max, zeitAbgelaufen) {
    const offene = widgets.filter(w => w.auswerten().offen);
    const fertigBtn = h("button", { class: "btn btn-primary", type: "button", disabled: offene.length > 0, onclick: () => resultat(widgets, max) }, "Note berechnen");
    const status = h("p", { class: "muted", role: "status" });
    const aktualisieren = () => {
      const fehlend = offene.filter(w => !w.auswerten().bewertet).length;
      fertigBtn.disabled = fehlend > 0;
      status.textContent = fehlend ? `Noch ${fehlend} offene ${fehlend === 1 ? "Antwort" : "Antworten"} selbst bewerten.` : "Alles bewertet.";
    };
    widgets.forEach(w => w.sperren(aktualisieren));
    aktualisieren();

    const knoten = [...app.querySelectorAll("article.card")];
    zeige(h("div", { class: "stack" },
      sprechblase(zeitAbgelaufen ? "Die Zeit ist um! Schauen wir, wie es gelaufen ist." :
        "Abgegeben! Bei den offenen Fragen vergleichst du jetzt deine Antwort mit der Lösung und gibst dir ehrlich Punkte.", { hopp: true }),
      h("h1", {}, "Korrektur"),
      knoten,
      status,
      h("div", { class: "row end" }, fertigBtn)));
  }

  function resultat(widgets, max) {
    const punkte = widgets.reduce((s, w) => s + w.auswerten().punkte, 0);
    const n = note(Math.floor(punkte), max);
    fortschritt.tests.push({ punkte, max, note: n, datum: new Date().toISOString() });
    fortschritt.tests = fortschritt.tests.slice(-20);
    sichern();
    const text = n >= 5.5 ? "Hervorragend! Du bist top vorbereitet." :
      n >= 4.5 ? "Gut gemacht! Mit etwas Wiederholung schaffst du noch mehr." :
      n >= 4 ? "Genügend. Übe die Kapitel, bei denen du Punkte verloren hast." :
      "Das reicht noch nicht. Lies die Theorie nochmals und übe dann gezielt – du schaffst das!";
    zeige(h("div", { class: "stack" },
      sprechblase(text, { hopp: n >= 4.5 }),
      h("article", { class: "card resultat" },
        h("p", { class: "muted" }, "Dein Resultat"),
        h("div", { class: "note-gross" }, `Note ${n.toFixed(2)}`),
        h("p", {}, `${punkte} von ${max} Punkten`)),
      h("div", { class: "row" },
        h("button", { class: "btn btn-primary", type: "button", onclick: probetestStart }, "Nochmals versuchen"),
        h("button", { class: "btn", type: "button", onclick: startseite }, "Zur Übersicht"))));
  }

  // ---------- Bereich Lehrperson ----------
  const dlg = document.getElementById("lp-dialog");
  const meldung = document.getElementById("lp-meldung");
  const melde = (t, art) => { meldung.textContent = t; meldung.className = "lp-meldung " + (art || ""); };
  // Passwortschutz: gilt das Passwort aus dem aktiven Material, sonst das aus inhalt/thema.js
  const lpSchutz = (() => {
    const gueltig = (x) => x && x.salz && x.pruefwert ? x : null;
    if (M.lehrperson && M.lehrperson.aus) return null; // im Editor bewusst entfernt
    return gueltig(M.lehrperson) || gueltig((window.LERNINHALT || {}).lehrperson);
  })();
  const K_OFFEN = "lernapp.lp-offen";
  const istOffen = () => { if (!lpSchutz) return true; try { return sessionStorage.getItem(K_OFFEN) === lpSchutz.pruefwert; } catch { return false; } };
  const merkeOffen = (an) => { try { an ? sessionStorage.setItem(K_OFFEN, lpSchutz.pruefwert) : sessionStorage.removeItem(K_OFFEN); } catch { /* ignorieren */ } };

  function lpOeffnen() {
    document.getElementById("lp-quelle").textContent = (materialQuelle === "eigenes"
      ? `Aktiv: eigenes Material «${M.titel}» (in diesem Browser gespeichert).`
      : `Aktiv: Standardmaterial aus inhalt/thema.js («${M.titel}»).`) +
      (lpSchutz ? "" : " Achtung: Kein Passwort festgelegt – im Editor unter «Allgemein» einrichten.");
    document.getElementById("lp-sperren").hidden = !lpSchutz;
    melde("");
    dlg.showModal();
  }
  const pwDlg = document.getElementById("pw-dialog");
  const pwEingabe = document.getElementById("pw-eingabe");
  const pwMeldung = document.getElementById("pw-meldung");
  let fehlversuche = 0;
  document.getElementById("lp-btn").addEventListener("click", () => {
    if (istOffen()) { lpOeffnen(); return; }
    pwEingabe.value = ""; pwMeldung.textContent = ""; pwMeldung.className = "lp-meldung";
    pwDlg.showModal(); pwEingabe.focus();
  });
  document.getElementById("pw-abbrechen").addEventListener("click", () => pwDlg.close());
  document.getElementById("pw-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const ok = document.getElementById("pw-ok");
    ok.disabled = true; pwMeldung.textContent = "Wird geprüft …"; pwMeldung.className = "lp-meldung";
    setTimeout(() => {
      if (passwort.pruefen(pwEingabe.value, lpSchutz)) {
        fehlversuche = 0; merkeOffen(true); ok.disabled = false; pwDlg.close(); lpOeffnen(); return;
      }
      fehlversuche++;
      const warten = Math.min(30, fehlversuche >= 3 ? 2 ** (fehlversuche - 2) : 0);
      pwMeldung.className = "lp-meldung fehler";
      pwMeldung.textContent = warten ? `Falsches Passwort. Bitte ${warten} Sekunden warten.` : "Falsches Passwort.";
      pwEingabe.select();
      setTimeout(() => { ok.disabled = false; }, warten * 1000);
    }, 30);
  });
  document.getElementById("lp-sperren").addEventListener("click", () => { merkeOffen(false); dlg.close(); });
  document.getElementById("lp-datei").addEventListener("change", async (e) => {
    const datei = e.target.files[0];
    if (!datei) return;
    try {
      const daten = parseDatei(await datei.text());
      const fehler = pruefeMaterial(daten);
      if (fehler.length) { melde("Fehler im Material: " + fehler.slice(0, 5).join(" "), "fehler"); return; }
      if (!daten.lehrperson && lpSchutz) daten.lehrperson = lpSchutz; // Passwortschutz bleibt erhalten
      if (!speicher.schreiben(K_MATERIAL, daten)) {
        melde("Der Browser erlaubt kein Speichern. Ersetze stattdessen die Datei inhalt/thema.js.", "fehler"); return;
      }
      melde(`«${daten.titel}» geladen. Die App startet neu …`, "ok");
      setTimeout(() => location.reload(), 900);
    } catch (err) {
      melde("Die Datei konnte nicht gelesen werden (kein gültiges JSON): " + err.message, "fehler");
    } finally { e.target.value = ""; }
  });
  document.getElementById("lp-export").addEventListener("click", () => {
    herunterladen(JSON.stringify(M, null, 2), "lernmaterial.json", "application/json");
  });
  document.getElementById("lp-editor").addEventListener("click", () => {
    if (!window.LernEditor || window.LernEditor.version !== window.LernappVersion) {
      melde("Der Editor konnte nicht geladen werden: Die Datei editor.js fehlt oder ist veraltet. Lade alle Dateien der App neu herunter und lade die Seite neu (Mac: Cmd + Shift + R, Windows: Ctrl + F5).", "fehler");
      return;
    }
    dlg.close();
    stoppeTimer();
    if (!istOffen()) return;
    window.LernEditor.oeffnen(M, app, startseite);
  });
  document.getElementById("lp-standard").addEventListener("click", () => {
    if (!confirm("Eigenes Material entfernen und Standardmaterial aus inhalt/thema.js verwenden?")) return;
    speicher.loeschen(K_MATERIAL); location.reload();
  });
  document.getElementById("lp-fortschritt").addEventListener("click", () => {
    if (!confirm("Lernfortschritt für dieses Material in diesem Browser löschen?")) return;
    speicher.loeschen(K_FORTSCHRITT);
    fortschritt = { gelernt: {}, uebung: {}, tests: [] };
    melde("Lernfortschritt gelöscht.", "ok");
    startseite();
  });

  // ---------- Start ----------
  document.getElementById("home-btn").addEventListener("click", () => { stoppeTimer(); if (window.LernSpiel) window.LernSpiel.stopp(); startseite(); });
  if (!M) {
    zeige(h("div", { class: "hinweis-box" }, "Kein Lernmaterial gefunden. Prüfe die Datei inhalt/thema.js."));
    return;
  }
  const fehlerStandard = pruefeMaterial(M);
  document.title = `${M.titel} – Lernapp`;
  document.getElementById("brand-titel").textContent = M.titel;
  document.getElementById("brand-fach").textContent = [M.fach, M.stufe].filter(Boolean).join(" · ");
  if (fehlerStandard.length) {
    zeige(h("div", { class: "hinweis-box" }, h("strong", {}, "Fehler im Material: "), fehlerStandard.join(" ")));
    return;
  }
  startseite();
})();
