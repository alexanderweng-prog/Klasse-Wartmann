// Mini-Spiele für die Lernapp. Alle Geschicklichkeitsspiele laufen auf dem gleichen Grundgerüst:
// Spielfeld (Canvas), Eingabe, Countdown, Anzeige (Punkte, Leben, Zeit) und Ende nach Zeit oder ohne Leben.
//   flug     – Globi-Flug: gedrückt halten = steigen, Pakete sammeln, Viren ausweichen
//   faenger  – Bewertungs-Fänger: echte Bewertungen (Sterne) fangen, gefälschte meiden
//   jagd     – Viren-Jagd: Viren auf den Bildschirmen antippen, Datenpakete nicht
(() => {
  "use strict";

  let aktiv = null; // laufendes Spiel (zum Abbrechen)
  function stopp() { if (aktiv) aktiv.beenden(true); }

  function ladeBild(src) {
    return new Promise((resolve) => {
      if (!src) { resolve(null); return; }
      const img = new Image();
      img.onload = () => resolve(img);
      img.onerror = () => resolve(null);
      img.src = src;
    });
  }

  // ---------- Zeichen-Hilfen, die mehrere Spiele nutzen ----------
  function zeichneVirus(ctx, x, y, r, drehung, farbe) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(drehung || 0);
    ctx.fillStyle = farbe || "#c62828";
    for (let i = 0; i < 8; i++) {
      const a = i * Math.PI / 4;
      ctx.beginPath(); ctx.arc(Math.cos(a) * r * 1.15, Math.sin(a) * r * 1.15, r * 0.22, 0, Math.PI * 2); ctx.fill();
    }
    ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fillStyle = farbe || "#e53935"; ctx.fill();
    if (farbe) { ctx.fillStyle = "rgba(255,255,255,.18)"; ctx.beginPath(); ctx.arc(0, 0, r * 0.7, 0, Math.PI * 2); ctx.fill(); }
    ctx.fillStyle = "#ffcdd2";
    ctx.beginPath(); ctx.arc(-r * .35, -r * .2, r * .2, 0, Math.PI * 2); ctx.arc(r * .35, -r * .2, r * .2, 0, Math.PI * 2); ctx.fill();
    ctx.restore();
  }
  function zeichnePaket(ctx, x, y, gr) {
    const w = 26 * gr, hh = 22 * gr;
    ctx.save(); ctx.translate(x, y);
    ctx.fillStyle = "#f5b83d"; ctx.strokeStyle = "#b9850f"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.rect(-w / 2, -hh / 2, w, hh); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#3b2a05"; ctx.font = `bold ${Math.round(11 * gr)}px system-ui, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("01", 0, 1);
    ctx.restore();
  }
  function zeichneStern(ctx, x, y, r, drehung) {
    ctx.save(); ctx.translate(x, y); ctx.rotate(drehung || 0);
    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const rr = i % 2 ? r * 0.45 : r, a = -Math.PI / 2 + i * Math.PI / 5;
      ctx.lineTo(Math.cos(a) * rr, Math.sin(a) * rr);
    }
    ctx.closePath();
    ctx.fillStyle = "#ffd54f"; ctx.fill(); ctx.strokeStyle = "#c79a00"; ctx.lineWidth = 2; ctx.stroke();
    ctx.restore();
  }
  function zeichneFake(ctx, x, y, gr) {
    const w = 52 * gr, hh = 30 * gr;
    ctx.save(); ctx.translate(x, y); ctx.rotate(-0.08);
    ctx.fillStyle = "#d32f2f"; ctx.strokeStyle = "#7f0000"; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.rect(-w / 2, -hh / 2, w, hh); ctx.fill(); ctx.stroke();
    ctx.fillStyle = "#fff"; ctx.font = `bold ${Math.round(14 * gr)}px system-ui, sans-serif`;
    ctx.textAlign = "center"; ctx.textBaseline = "middle"; ctx.fillText("FAKE", 0, 1);
    ctx.restore();
  }

  // ---------- Grundgerüst ----------
  // opt: { sekunden, leben, bild, titel, einheit, anleitung: [Zeilen] }
  // erstelle(env) -> { update(dt), zeichne() }
  function starte(container, opt, erstelle) {
    stopp();
    const { sekunden = 30, leben = 3, bild = "", begleiter = "", titel = "Spiel", einheit = "Punkte", anleitung = [] } = opt;
    return new Promise(async (fertig) => {
      const canvas = document.createElement("canvas");
      canvas.className = "spiel-canvas";
      canvas.setAttribute("role", "img");
      canvas.setAttribute("aria-label", `Spielfeld ${titel}. ${anleitung.join(". ")}`);
      canvas.tabIndex = 0;
      container.replaceChildren(canvas);
      const ctx = canvas.getContext("2d");

      // Spielfläche passt sich an: breit auf Computer/Tablet, hoch auf dem Handy
      const breite = container.clientWidth || 600;
      const B = Math.round(Math.max(320, Math.min(600, breite)));
      const H = B < 560 ? Math.round(B * 1.25) : Math.round(B * 2 / 3);
      canvas.style.aspectRatio = `${B} / ${H}`;
      const dpr = Math.min(window.devicePixelRatio || 1, 2);
      canvas.width = B * dpr; canvas.height = H * dpr;
      ctx.scale(dpr, dpr);

      const figur = await ladeBild(bild);
      const figurH = 72;
      const figurB = figur ? figurH * (figur.naturalWidth / figur.naturalHeight) : 48;
      const hund = await ladeBild(begleiter);
      const hundH = 44;
      const hundB = hund ? hundH * (hund.naturalWidth / hund.naturalHeight) : 0;

      const s = { zeit: 0, rest: sekunden, punkte: 0, leben, unverwundbar: 0, countdown: 3, funken: [], blitz: 0, vorbei: false };

      // Eingabe: gedrückt halten, Zeigerposition, Klicks, Tasten
      const e = { halten: false, zeigerX: null, zeigerY: null, klicks: [], tasten: new Set() };
      const welt = (ev) => {
        const r = canvas.getBoundingClientRect();
        return { x: (ev.clientX - r.left) * B / r.width, y: (ev.clientY - r.top) * H / r.height };
      };
      const down = (ev) => {
        ev.preventDefault();
        e.halten = true;
        const p = welt(ev); e.zeigerX = p.x; e.zeigerY = p.y;
        if (s.countdown <= 0) e.klicks.push(p);
      };
      const move = (ev) => {
        if (ev.pointerType === "mouse" || e.halten) { const p = welt(ev); e.zeigerX = p.x; e.zeigerY = p.y; }
      };
      const up = () => { e.halten = false; };
      const spielTasten = ["Space", "ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight", "KeyW", "KeyA", "KeyD"];
      const keyDown = (ev) => {
        const ziffer = /^Digit[1-9]$|^Numpad[1-9]$/.test(ev.code);
        if (!spielTasten.includes(ev.code) && !ziffer) return;
        ev.preventDefault();
        if (ev.code === "Space" || ev.code === "ArrowUp" || ev.code === "KeyW") e.halten = true;
        if (ziffer && !ev.repeat && s.countdown <= 0) e.klicks.push({ taste: Number(ev.code.slice(-1)) });
        e.tasten.add(ev.code);
        if (ev.code.startsWith("Arrow") || ev.code === "KeyA" || ev.code === "KeyD") e.zeigerX = null; // Tastatur übernimmt
      };
      const keyUp = (ev) => {
        e.tasten.delete(ev.code);
        if (ev.code === "Space" || ev.code === "ArrowUp" || ev.code === "KeyW") e.halten = false;
      };
      canvas.addEventListener("pointerdown", down);
      canvas.addEventListener("pointermove", move);
      window.addEventListener("pointerup", up);
      canvas.addEventListener("pointercancel", up);
      window.addEventListener("keydown", keyDown);
      window.addEventListener("keyup", keyUp);
      canvas.focus({ preventScroll: true });

      let rafId = 0, letzte = 0;
      aktiv = {
        beenden(abbruch) {
          if (s.vorbei) return;
          s.vorbei = true;
          cancelAnimationFrame(rafId);
          window.removeEventListener("pointerup", up);
          window.removeEventListener("keydown", keyDown);
          window.removeEventListener("keyup", keyUp);
          aktiv = null;
          fertig({ punkte: s.punkte, leben: s.leben, zeitUm: s.rest <= 0, abgebrochen: !!abbruch });
        }
      };

      const env = {
        ctx, B, H, s, e, figur, figurB, figurH, hund, hundB, hundH,
        massstab: Math.max(0.75, B / 600),
        funken(x, y, farbe, n = 8, kraft = 240) {
          for (let i = 0; i < n; i++) s.funken.push({ x, y, vx: (Math.random() - .5) * kraft, vy: (Math.random() - .5) * kraft, t: .45, farbe });
        },
        treffer(x, y, dauer = 1.5) {
          if (s.unverwundbar > 0) return false;
          s.leben--; s.unverwundbar = dauer; s.blitz = 0.25;
          env.funken(x, y, "#ef5350", 12, 300);
          return true;
        },
        zeichneFigur(x, y, drehung = 0) {
          if (s.unverwundbar > 0 && Math.floor(s.unverwundbar * 10) % 2 === 0) return; // blinken nach Treffer
          ctx.save(); ctx.translate(x, y);
          const schein = ctx.createRadialGradient(0, 0, 4, 0, 0, figurH * 0.75);
          schein.addColorStop(0, "rgba(255, 240, 190, .55)"); schein.addColorStop(1, "rgba(255, 240, 190, 0)");
          ctx.fillStyle = schein; ctx.beginPath(); ctx.arc(0, 0, figurH * 0.75, 0, Math.PI * 2); ctx.fill();
          ctx.rotate(drehung);
          if (figur) ctx.drawImage(figur, -figurB / 2, -figurH / 2, figurB, figurH);
          else {
            ctx.fillStyle = "#f5b83d"; ctx.beginPath(); ctx.arc(0, 0, 22, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#fff"; ctx.beginPath(); ctx.arc(-7, -5, 6, 0, Math.PI * 2); ctx.arc(9, -5, 6, 0, Math.PI * 2); ctx.fill();
            ctx.fillStyle = "#1c2233"; ctx.beginPath(); ctx.arc(-6, -4, 3, 0, Math.PI * 2); ctx.arc(10, -4, 3, 0, Math.PI * 2); ctx.fill();
          }
          ctx.restore();
        },
        zeichneHund(x, y, drehung = 0, spiegeln = false) {
          if (!hund) return;
          ctx.save(); ctx.translate(x, y); ctx.rotate(drehung);
          if (spiegeln) ctx.scale(-1, 1);
          ctx.drawImage(hund, -hundB / 2, -hundH / 2, hundB, hundH);
          ctx.restore();
        }
      };
      const spiel = erstelle(env);

      function zeichneRahmen() {
        for (const f of s.funken) { ctx.globalAlpha = Math.max(0, f.t * 2); ctx.fillStyle = f.farbe; ctx.fillRect(f.x - 2, f.y - 2, 4, 4); }
        ctx.globalAlpha = 1;
        if (s.blitz > 0) { ctx.fillStyle = `rgba(229, 57, 53, ${s.blitz})`; ctx.fillRect(0, 0, B, H); }
        // Anzeige oben
        ctx.fillStyle = "rgba(0,0,0,.4)"; ctx.fillRect(0, 0, B, 34);
        ctx.font = "bold 17px system-ui, sans-serif"; ctx.textBaseline = "middle";
        ctx.fillStyle = "#f5b83d"; ctx.textAlign = "left"; ctx.fillText(`${einheit}: ${s.punkte}`, 12, 18);
        ctx.textAlign = "center"; ctx.fillStyle = "#ff8a80";
        ctx.fillText("♥".repeat(Math.max(0, s.leben)) + "♡".repeat(Math.max(0, leben - s.leben)), B / 2 + (B < 400 ? 20 : 0), 18);
        ctx.textAlign = "right"; ctx.fillStyle = s.rest <= 5 ? "#ff8a80" : "#ffffff";
        ctx.fillText(`${Math.ceil(s.rest)} s`, B - 12, 18);
        if (s.countdown > 0) {
          ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(0, 34, B, H - 34);
          ctx.fillStyle = "#fff"; ctx.textAlign = "center";
          ctx.font = "bold 64px system-ui, sans-serif"; ctx.fillText(String(Math.ceil(s.countdown)), B / 2, H / 2 - 30);
          ctx.font = `${B < 450 ? 15 : 18}px system-ui, sans-serif`;
          anleitung.forEach((z, i) => ctx.fillText(z, B / 2, H / 2 + 30 + i * 25));
        }
      }

      function schleife(t) {
        if (s.vorbei) return;
        if (!canvas.isConnected) { aktiv && aktiv.beenden(true); return; }
        const dt = letzte ? Math.min(0.05, (t - letzte) / 1000) : 0;
        letzte = t;
        if (s.countdown > 0) s.countdown -= dt;
        else {
          s.zeit += dt; s.rest = Math.max(0, sekunden - s.zeit);
          if (s.unverwundbar > 0) s.unverwundbar -= dt;
          if (s.blitz > 0) s.blitz = Math.max(0, s.blitz - dt);
          for (const f of s.funken) { f.x += f.vx * dt; f.y += f.vy * dt; f.t -= dt; }
          s.funken = s.funken.filter(f => f.t > 0);
          spiel.update(dt);
          e.klicks.length = 0;
        }
        spiel.zeichne();
        zeichneRahmen();
        if (s.leben <= 0 || s.rest <= 0) { aktiv && aktiv.beenden(false); return; }
        rafId = requestAnimationFrame(schleife);
      }
      rafId = requestAnimationFrame(schleife);
    });
  }

  // ---------- Spiel 1: Globi-Flug ----------
  // Stufen: Leicht / Mittel (bisheriges Spiel) / Schwer
  const FLUG_STUFEN = {
    leicht: { start: 2.4, abstand: 2.2, abstandMin: 0.95, abbau: 0.025, tempo: 170, beschl: 3, rMin: 13, rVar: 8, welle: 0.3, schutz: 2.5 },
    mittel: { start: 1.8, abstand: 1.6, abstandMin: 0.6, abbau: 0.03, tempo: 200, beschl: 5, rMin: 16, rVar: 10, welle: 0.5, schutz: 2 },
    schwer: { start: 1.2, abstand: 1.15, abstandMin: 0.42, abbau: 0.03, tempo: 245, beschl: 7, rMin: 18, rVar: 11, welle: 0.75, schutz: 1.5 }
  };
  const FAENGER_STUFEN = {
    leicht: { fake: 0.18, fakeMax: 0.3, fakeAnstieg: 0.004, abstand: 0.8, abstandMin: 0.5, abbau: 0.008, fall: 105, beschl: 3 },
    mittel: { fake: 0.28, fakeMax: 0.45, fakeAnstieg: 0.006, abstand: 0.7, abstandMin: 0.35, abbau: 0.01, fall: 130, beschl: 5 },
    schwer: { fake: 0.38, fakeMax: 0.55, fakeAnstieg: 0.006, abstand: 0.55, abstandMin: 0.28, abbau: 0.01, fall: 170, beschl: 7 }
  };

  function flug(container, opt = {}) {
    const st = FLUG_STUFEN[opt.stufe] || FLUG_STUFEN.mittel;
    return starte(container, {
      ...opt, titel: "Globi-Flug", einheit: "Pakete",
      anleitung: ["Gedrückt halten = steigen", "Loslassen = sinken", "Pakete sammeln, Viren ausweichen!"]
    }, (env) => {
      const { ctx, B, H, s, e, figurB, figurH, massstab } = env;
      const SCHWERKRAFT = 950, SCHUB = 1900, MAX_V = 340;
      const X = Math.round(B * 0.18);
      const z = {
        y: H / 2, vy: 0, hundY: H / 2 + 20, viren: [], pakete: [], naechsterVirus: st.start, naechstesPaket: 0.4,
        knoten: Array.from({ length: 26 }, () => ({ x: Math.random() * B, y: Math.random() * H, r: 1.5 + Math.random() * 2, tiefe: 0.3 + Math.random() * 0.7 }))
      };
      return {
        update(dt) {
          const tempo = (st.tempo + s.zeit * st.beschl) * massstab;
          z.vy += (e.halten ? -SCHUB + SCHWERKRAFT : SCHWERKRAFT) * dt;
          z.vy = Math.max(-MAX_V, Math.min(MAX_V, z.vy));
          z.y += z.vy * dt;
          const rand = figurH / 2 + 6;
          if (z.y < rand + 34) { z.y = rand + 34; z.vy = 0; }
          if (z.y > H - rand) { z.y = H - rand; z.vy = 0; }
          z.hundY += (z.y + 18 - z.hundY) * Math.min(1, dt * 4); // Hund folgt mit Verzögerung

          z.naechsterVirus -= dt;
          if (z.naechsterVirus <= 0) {
            z.viren.push({ x: B + 40, y: 50 + Math.random() * (H - 90), r: st.rMin + Math.random() * st.rVar, phase: Math.random() * 6, welle: Math.random() < st.welle ? 25 + Math.random() * 30 : 0 });
            z.naechsterVirus = Math.max(st.abstandMin, st.abstand - s.zeit * st.abbau) * (0.75 + Math.random() * 0.5);
          }
          z.naechstesPaket -= dt;
          if (z.naechstesPaket <= 0) {
            z.pakete.push({ x: B + 30, y: 50 + Math.random() * (H - 85), w: 0 });
            z.naechstesPaket = 0.55 + Math.random() * 0.5;
          }
          for (const v of z.viren) { v.x -= tempo * dt; v.phase += dt * 3; }
          for (const p of z.pakete) { p.x -= tempo * dt; p.w += dt * 4; }
          for (const k of z.knoten) { k.x -= tempo * 0.25 * k.tiefe * dt; if (k.x < -10) { k.x = B + 10; k.y = Math.random() * H; } }

          const gr = Math.min(figurB, figurH) * 0.38;
          for (const p of z.pakete) {
            if (Math.hypot(p.x - X, p.y - z.y) < gr + 14) { p.weg = true; s.punkte++; env.funken(p.x, p.y, "#f5b83d", 6, 220); }
          }
          for (const v of z.viren) {
            const vy = v.y + Math.sin(v.phase) * v.welle;
            if (Math.hypot(v.x - X, vy - z.y) < gr + v.r * 0.85 && env.treffer(X, z.y, st.schutz)) { v.x = -100; break; }
          }
          z.viren = z.viren.filter(v => v.x > -50);
          z.pakete = z.pakete.filter(p => p.x > -40 && !p.weg);
        },
        zeichne() {
          const g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, "#0d1838"); g.addColorStop(1, "#1a2f63");
          ctx.fillStyle = g; ctx.fillRect(0, 0, B, H);
          ctx.strokeStyle = "rgba(120, 170, 255, .12)"; ctx.lineWidth = 1;
          for (let i = 0; i < z.knoten.length; i++) for (let j = i + 1; j < z.knoten.length; j++) {
            const a = z.knoten[i], b = z.knoten[j];
            if (Math.abs(a.x - b.x) < 110 && Math.abs(a.y - b.y) < 110) { ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke(); }
          }
          ctx.fillStyle = "rgba(150, 195, 255, .45)";
          for (const k of z.knoten) { ctx.beginPath(); ctx.arc(k.x, k.y, k.r, 0, Math.PI * 2); ctx.fill(); }
          for (const p of z.pakete) zeichnePaket(ctx, p.x, p.y, 1 + Math.sin(p.w) * 0.08);
          for (const v of z.viren) zeichneVirus(ctx, v.x, v.y + Math.sin(v.phase) * v.welle, v.r, v.phase * 0.3);
          env.zeichneHund(X - figurB / 2 - env.hundB / 2 - 4, z.hundY + Math.sin(s.zeit * 8) * 3, Math.sin(s.zeit * 4) * 0.1);
          env.zeichneFigur(X, z.y, Math.max(-0.35, Math.min(0.35, z.vy / 900)));
          if (e.halten && s.countdown <= 0 && !(s.unverwundbar > 0 && Math.floor(s.unverwundbar * 10) % 2 === 0)) {
            ctx.fillStyle = "rgba(120, 200, 255, .8)";
            ctx.beginPath(); ctx.moveTo(X - figurB / 2 + 4, z.y + figurH / 2 - 10); ctx.lineTo(X - figurB / 2 - 14 - Math.random() * 8, z.y + figurH / 2 - 4); ctx.lineTo(X - figurB / 2 + 4, z.y + figurH / 2); ctx.fill();
          }
        }
      };
    });
  }

  // ---------- Spiel 2: Bewertungs-Fänger ----------
  function faenger(container, opt = {}) {
    const st = FAENGER_STUFEN[opt.stufe] || FAENGER_STUFEN.mittel;
    return starte(container, {
      ...opt, titel: "Bewertungs-Fänger", einheit: "Sterne",
      anleitung: ["Globi mit Maus, Finger oder ← → bewegen", "Echte Bewertungen (★) fangen", "«FAKE»-Bewertungen ausweichen!"]
    }, (env) => {
      const { ctx, B, H, s, e, figurB, figurH, massstab } = env;
      const Y = H - figurH / 2 - 8;
      const z = { x: B / 2, hundX: B / 2 - 60, hundRechts: true, dinge: [], naechstes: 0.3, hintergrund: Array.from({ length: 40 }, () => ({ x: Math.random() * B, y: Math.random() * H, r: Math.random() * 1.6 + .4 })) };
      return {
        update(dt) {
          // Bewegung: Zeiger (Maus/Finger) oder Tasten
          const tempo = 460 * massstab;
          if (e.tasten.has("ArrowLeft") || e.tasten.has("KeyA")) z.x -= tempo * dt;
          else if (e.tasten.has("ArrowRight") || e.tasten.has("KeyD")) z.x += tempo * dt;
          else if (e.zeigerX !== null) z.x += (e.zeigerX - z.x) * Math.min(1, dt * 14);
          z.x = Math.max(figurB / 2, Math.min(B - figurB / 2, z.x));
          // Hund bleibt an Globis Seite (links, ausser am linken Rand)
          const ziel = z.x - figurB / 2 - env.hundB / 2 > 0 ? z.x - figurB / 2 - env.hundB / 2 + 6 : z.x + figurB / 2 + env.hundB / 2 - 6;
          const alt = z.hundX;
          z.hundX += (ziel - z.hundX) * Math.min(1, dt * 6);
          if (Math.abs(z.hundX - alt) > 0.3) z.hundRechts = z.hundX > alt;

          z.naechstes -= dt;
          if (z.naechstes <= 0) {
            const fake = Math.random() < Math.min(st.fakeMax, st.fake + s.zeit * st.fakeAnstieg);
            z.dinge.push({ x: 30 + Math.random() * (B - 60), y: 20, vy: (st.fall + s.zeit * st.beschl + Math.random() * 60) * massstab, fake, dreh: Math.random() * 6 });
            z.naechstes = Math.max(st.abstandMin, st.abstand - s.zeit * st.abbau) * (0.7 + Math.random() * 0.6);
          }
          for (const d of z.dinge) { d.y += d.vy * dt; d.dreh += dt * 2; }
          const fangB = figurB * 0.5 + 16;
          for (const d of z.dinge) {
            if (d.y > Y - figurH * 0.45 && d.y < Y + figurH * 0.2 && Math.abs(d.x - z.x) < fangB) {
              d.weg = true;
              if (d.fake) env.treffer(d.x, d.y, 1);
              else { s.punkte++; env.funken(d.x, d.y, "#ffd54f", 8, 240); }
            }
          }
          z.dinge = z.dinge.filter(d => !d.weg && d.y < H + 30);
        },
        zeichne() {
          const g = ctx.createLinearGradient(0, 0, 0, H);
          g.addColorStop(0, "#1b1035"); g.addColorStop(1, "#3a1d5c");
          ctx.fillStyle = g; ctx.fillRect(0, 0, B, H);
          ctx.fillStyle = "rgba(255,255,255,.35)";
          for (const p of z.hintergrund) { ctx.beginPath(); ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2); ctx.fill(); }
          ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.fillRect(0, H - 10, B, 10);
          for (const d of z.dinge) d.fake ? zeichneFake(ctx, d.x, d.y, 1) : zeichneStern(ctx, d.x, d.y, 17, Math.sin(d.dreh) * 0.3);
          env.zeichneHund(z.hundX, H - env.hundH / 2 - 8 - Math.abs(Math.sin(s.zeit * 10)) * 3, 0, !z.hundRechts);
          env.zeichneFigur(z.x, Y, 0);
        }
      };
    });
  }

  // ---------- Spiel 3: Viren-Jagd ----------
  const JAGD_STUFEN = {
    leicht: { sp: 3, ze: 3, dauer: 2.0, dauerMin: 1.3, dauerAbbau: 0.015, abstand: 1.0, abstandMin: 0.6, abstandAbbau: 0.008, paket: 0.15 },
    mittel: { sp: 3, ze: 3, dauer: 1.5, dauerMin: 0.75, dauerAbbau: 0.02, abstand: 0.8, abstandMin: 0.35, abstandAbbau: 0.012, paket: 0.25 },
    schwer: { sp: 4, ze: 4, dauer: 1.15, dauerMin: 0.55, dauerAbbau: 0.02, abstand: 0.6, abstandMin: 0.28, abstandAbbau: 0.01, paket: 0.33 }
  };
  function jagd(container, opt = {}) {
    const st = JAGD_STUFEN[opt.stufe] || JAGD_STUFEN.mittel;
    const tastatur = st.sp * st.ze <= 9;
    return starte(container, {
      ...opt, titel: "Viren-Jagd", einheit: "Viren",
      anleitung: [tastatur ? "Viren schnell antippen (oder Taste 1–9)" : "Viren schnell antippen", "Datenpakete NICHT antippen!", "Jeder Virus zählt."]
    }, (env) => {
      const { ctx, B, H, s, e } = env;
      const SP = st.sp, ZE = st.ze, oben = 50, rand = SP > 3 ? 9 : 12;
      const feldB = (B - rand * (SP + 1)) / SP;
      const feldH = (H - oben - rand * (ZE + 1)) / ZE;
      const felder = [];
      for (let r = 0; r < ZE; r++) for (let c = 0; c < SP; c++)
        felder.push({ x: rand + c * (feldB + rand), y: oben + rand + r * (feldH + rand), inhalt: null, rot: 0, gruen: 0 });
      const z = { naechstes: 0.4 };
      const mitte = (f) => ({ x: f.x + feldB / 2, y: f.y + feldH * 0.45 });

      function tippe(f) {
        if (!f || !f.inhalt) return;
        const m = mitte(f);
        if (f.inhalt.art === "virus") { s.punkte++; f.gruen = 0.3; env.funken(m.x, m.y, "#81c784", 10, 260); }
        else { f.rot = 0.4; env.treffer(m.x, m.y, 0.3); }
        f.inhalt = null;
      }
      return {
        update(dt) {
          for (const k of e.klicks) {
            if (k.taste) { if (tastatur) tippe(felder[k.taste - 1]); }
            else tippe(felder.find(f => k.x >= f.x && k.x <= f.x + feldB && k.y >= f.y && k.y <= f.y + feldH));
          }
          for (const f of felder) {
            if (f.rot > 0) f.rot -= dt;
            if (f.gruen > 0) f.gruen -= dt;
            if (f.inhalt) { f.inhalt.t -= dt; f.inhalt.auf = Math.min(1, f.inhalt.auf + dt * 8); if (f.inhalt.t <= 0) f.inhalt = null; }
          }
          z.naechstes -= dt;
          if (z.naechstes <= 0) {
            const frei = felder.filter(f => !f.inhalt);
            if (frei.length) {
              const f = frei[Math.floor(Math.random() * frei.length)];
              const dauer = Math.max(st.dauerMin, st.dauer - s.zeit * st.dauerAbbau);
              f.inhalt = { art: Math.random() < st.paket ? "paket" : "virus", t: dauer, dauer, auf: 0, dreh: Math.random() * 6 };
            }
            z.naechstes = Math.max(st.abstandMin, st.abstand - s.zeit * st.abstandAbbau) * (0.7 + Math.random() * 0.6);
          }
        },
        zeichne() {
          ctx.fillStyle = "#14263f"; ctx.fillRect(0, 0, B, H);
          felder.forEach((f, i) => {
            // Bildschirm mit Rahmen und Fuss
            ctx.fillStyle = "#3d4f6b"; ctx.fillRect(f.x + feldB * 0.42, f.y + feldH * 0.86, feldB * 0.16, feldH * 0.1);
            ctx.fillStyle = "#c9d3e3"; ctx.fillRect(f.x, f.y, feldB, feldH * 0.88);
            ctx.fillStyle = f.rot > 0 ? "#7a1f1f" : f.gruen > 0 ? "#1f5a33" : "#0b1424";
            ctx.fillRect(f.x + 5, f.y + 5, feldB - 10, feldH * 0.88 - 10);
            ctx.fillStyle = "#6f86a8"; ctx.font = "bold 12px system-ui, sans-serif"; ctx.textAlign = "left"; ctx.textBaseline = "top";
            if (tastatur) ctx.fillText(String(i + 1), f.x + 9, f.y + 8);
            if (f.inhalt) {
              const m = mitte(f), gr = Math.min(feldB, feldH) / 90 * f.inhalt.auf;
              if (f.inhalt.art === "virus") zeichneVirus(ctx, m.x, m.y, 22 * gr, f.inhalt.dreh += 0.02);
              else zeichnePaket(ctx, m.x, m.y, 1.5 * gr);
              // Restzeit-Balken
              ctx.fillStyle = f.inhalt.art === "virus" ? "#81c784" : "#f5b83d";
              ctx.fillRect(f.x + 8, f.y + feldH * 0.88 - 12, (feldB - 16) * Math.max(0, f.inhalt.t / f.inhalt.dauer), 4);
            }
          });
        }
      };
    });
  }

  // ---------- Spiel 4: Firewall-Verteidigung (Turmverteidigung) ----------
  // Viren laufen über eine Datenleitung zu Globis Computer. Türme werden mit Münzen aus
  // richtigen Antworten gebaut. Das Spiel besteht aus Bauphase (statisch) und Wellen (animiert).
  const TURM_TYPEN = {
    firewall: { name: "Firewall", icon: "🧱", preis: 3, reichweite: 1.7, takt: 1.0, schaden: 1.1, farbe: "#ef6c00", text: "Günstig und solide" },
    scanner: { name: "Virenscanner", icon: "🔍", preis: 5, reichweite: 2.7, takt: 0.55, schaden: 2.6, farbe: "#42a5f5", text: "Grosse Reichweite, starker Schuss" },
    turbo: { name: "Turbo-Filter", icon: "⚡", preis: 7, reichweite: 1.5, takt: 3.2, schaden: 0.75, farbe: "#fdd835", text: "Schiesst sehr schnell" },
    hund: { name: "Bläss", icon: "🐕", preis: 4, reichweite: 1.6, takt: 0, schaden: 0, bremse: 0.5, farbe: "#e8b878", text: "Bellt und bremst Viren" }
  };
  const TURM_STUFEN = {
    leicht: { leben: 15, start: 10, hp: 0.7, tempo: 0.85, anzahl: 0.8, bonus: 3 },
    mittel: { leben: 10, start: 8, hp: 1, tempo: 1, anzahl: 1, bonus: 2 },
    schwer: { leben: 8, start: 9, hp: 1.25, tempo: 1.12, anzahl: 1.15, bonus: 1 }
  };
  const GEGNER = {
    virus: { hp: 3, v: 1.1, r: 0.27, schaden: 1, farbe: "#e53935" },
    wurm: { hp: 2, v: 1.9, r: 0.21, schaden: 1, farbe: "#43a047" },
    trojaner: { hp: 9, v: 0.72, r: 0.34, schaden: 2, farbe: "#8e24aa" },
    boss: { hp: 32, v: 0.55, r: 0.44, schaden: 5, farbe: "#b71c1c" }
  };
  // Wege als Wegpunkte (Zellmitten); der erste Punkt liegt ausserhalb des Feldes, der letzte ist Globis Computer
  const TURM_KARTEN = {
    quer: { sp: 12, ze: 7, weg: [[-1, 1], [3, 1], [3, 5], [7, 5], [7, 1], [10, 1], [10, 4], [11, 4]] },
    hoch: { sp: 7, ze: 10, weg: [[1, -1], [1, 2], [5, 2], [5, 5], [1, 5], [1, 8], [5, 8], [5, 9]] }
  };
  const turmWert = (t, key) => {
    const T = TURM_TYPEN[t.typ], s = t.stufe - 1;
    if (key === "schaden") return T.schaden * (1 + 0.6 * s);
    if (key === "reichweite") return T.reichweite * (1 + 0.12 * s);
    if (key === "takt") return T.takt * (1 + 0.25 * s);
    if (key === "bremse") return Math.max(0.3, (T.bremse || 1) - 0.08 * s);
    return 0;
  };
  const upgradePreis = (t) => t.stufe >= 3 ? null : Math.round(TURM_TYPEN[t.typ].preis * (t.stufe === 1 ? 1.2 : 1.8));
  const verkaufWert = (t) => Math.floor(t.investiert / 2);

  function wegZellen(karte) {
    const set = new Set();
    for (let i = 1; i < karte.weg.length; i++) {
      const [x1, y1] = karte.weg[i - 1], [x2, y2] = karte.weg[i];
      const n = Math.max(Math.abs(x2 - x1), Math.abs(y2 - y1));
      for (let k = 0; k <= n; k++) {
        const x = x1 + Math.sign(x2 - x1) * k, y = y1 + Math.sign(y2 - y1) * k;
        if (x >= 0 && y >= 0 && x < karte.sp && y < karte.ze) set.add(x + "," + y);
      }
    }
    return set;
  }

  function neuesTurmSpiel(stufe) {
    const st = TURM_STUFEN[stufe] || TURM_STUFEN.mittel;
    return { stufe, leben: st.leben, maxLeben: st.leben, muenzen: st.start, welle: 1, tuerme: [], layout: null };
  }

  function wellenGegner(w, st) {
    const n = Math.min(40, Math.round((4 + w * 1.6) * st.anzahl));
    const liste = [];
    for (let i = 0; i < n; i++) {
      let art = "virus";
      if (w >= 2 && i % 4 === 3) art = "wurm";
      if (w >= 3 && i % 6 === 5) art = "trojaner";
      if (w % 5 === 0 && i === n - 1) art = "boss";
      const g = GEGNER[art];
      const hp = g.hp * Math.pow(1.17, w - 1) * st.hp; // jede Welle 17 % zäher
      liste.push({ art, hp, max: hp, v: g.v * st.tempo, r: g.r, schaden: g.schaden, farbe: g.farbe, start: i * 0.75, dist: 0, aktiv: false, weg: false, dreh: Math.random() * 6 });
    }
    return liste;
  }

  // Gemeinsamer Aufbau von Spielfeld und Zeichnen für Bau- und Wellenphase
  async function turmFeld(container, spiel, bildSrc, hundSrc) {
    if (!spiel.layout) spiel.layout = (container.clientWidth || 600) < 560 ? "hoch" : "quer";
    const karte = TURM_KARTEN[spiel.layout];
    const breite = Math.max(280, Math.min(720, container.clientWidth || 600));
    const oben = 34;
    // Höchstens etwa 55 % der Bildschirmhöhe, damit Turmauswahl und Knöpfe sichtbar bleiben
    const maxHoehe = Math.max(260, Math.round((window.innerHeight || 800) * 0.55)) - oben;
    const zelle = Math.max(26, Math.floor(Math.min(breite / karte.sp, maxHoehe / karte.ze)));
    const B = zelle * karte.sp, H = zelle * karte.ze + oben;
    const canvas = document.createElement("canvas");
    canvas.className = "spiel-canvas turm-canvas";
    canvas.style.aspectRatio = `${B} / ${H}`;
    canvas.style.width = `${B}px`;
    canvas.style.touchAction = "manipulation"; // Scrollen über das Spielfeld bleibt möglich
    canvas.tabIndex = 0;
    container.replaceChildren(canvas);
    const ctx = canvas.getContext("2d");
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = B * dpr; canvas.height = H * dpr; ctx.scale(dpr, dpr);
    const [figur, hund] = await Promise.all([ladeBild(bildSrc), ladeBild(hundSrc)]);
    const wege = wegZellen(karte);
    const px = (cx) => (cx + 0.5) * zelle;
    const py = (cy) => oben + (cy + 0.5) * zelle;
    // Weglänge in Zellen und Position entlang des Wegs
    const abschnitte = [];
    let gesamt = 0;
    for (let i = 1; i < karte.weg.length; i++) {
      const a = karte.weg[i - 1], b = karte.weg[i];
      const l = Math.abs(b[0] - a[0]) + Math.abs(b[1] - a[1]);
      abschnitte.push({ a, b, l, ab: gesamt }); gesamt += l;
    }
    const position = (dist) => {
      for (const s of abschnitte) {
        if (dist <= s.ab + s.l) {
          const t = s.l ? (dist - s.ab) / s.l : 0;
          return { x: s.a[0] + (s.b[0] - s.a[0]) * t, y: s.a[1] + (s.b[1] - s.a[1]) * t };
        }
      }
      const z = karte.weg[karte.weg.length - 1]; return { x: z[0], y: z[1] };
    };
    const ziel = karte.weg[karte.weg.length - 1];

    function zeichneTurm(t, schiesst) {
      const T = TURM_TYPEN[t.typ];
      const x = px(t.sp), y = py(t.ze), r = zelle * 0.42;
      ctx.save(); ctx.translate(x, y);
      ctx.fillStyle = "#26324a"; ctx.fillRect(-r, -r, r * 2, r * 2);
      ctx.strokeStyle = T.farbe; ctx.lineWidth = 2; ctx.strokeRect(-r, -r, r * 2, r * 2);
      if (t.typ === "hund" && hund) {
        const hh = r * 1.7, hb = hh * hund.naturalWidth / hund.naturalHeight;
        ctx.drawImage(hund, -hb / 2, -hh / 2, hb, hh);
      } else if (t.typ === "firewall") {
        ctx.fillStyle = T.farbe;
        const bw = r * 0.62, bh = r * 0.34;
        for (let row = 0; row < 3; row++) for (let c = -1; c <= 1; c++) {
          const off = row % 2 ? bw / 2 : 0;
          const bx = c * (bw + 2) - bw / 2 + off, by = -r * 0.62 + row * (bh + 2);
          if (bx > -r && bx + bw < r + 1) ctx.fillRect(bx, by, bw, bh);
        }
      } else if (t.typ === "scanner") {
        ctx.strokeStyle = T.farbe; ctx.lineWidth = Math.max(2, r * 0.18);
        ctx.beginPath(); ctx.arc(-r * 0.12, -r * 0.12, r * 0.42, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(r * 0.18, r * 0.18); ctx.lineTo(r * 0.62, r * 0.62); ctx.stroke();
      } else if (t.typ === "turbo") {
        ctx.fillStyle = T.farbe; ctx.beginPath();
        ctx.moveTo(r * 0.15, -r * 0.75); ctx.lineTo(-r * 0.45, r * 0.08); ctx.lineTo(-r * 0.02, r * 0.08);
        ctx.lineTo(-r * 0.2, r * 0.75); ctx.lineTo(r * 0.45, -r * 0.1); ctx.lineTo(r * 0.02, -r * 0.1); ctx.closePath(); ctx.fill();
      } else { ctx.fillStyle = T.farbe; ctx.beginPath(); ctx.arc(0, 0, r * 0.5, 0, Math.PI * 2); ctx.fill(); }
      // Ausbaustufe als Punkte
      ctx.fillStyle = "#fff";
      for (let i = 0; i < t.stufe; i++) { ctx.beginPath(); ctx.arc(-r + 5 + i * 7, r - 5, 2.4, 0, Math.PI * 2); ctx.fill(); }
      if (schiesst) { ctx.fillStyle = "rgba(255,255,255,.25)"; ctx.fillRect(-r, -r, r * 2, r * 2); }
      ctx.restore();
    }

    function zeichneFeld({ gegner = [], schuesse = [], auswahl = null, vorschau = null, hundZeit = 0, text = "" }) {
      ctx.fillStyle = "#16301f"; ctx.fillRect(0, 0, B, H);
      // Raster
      for (let y = 0; y < karte.ze; y++) for (let x = 0; x < karte.sp; x++) {
        if (wege.has(x + "," + y)) continue;
        ctx.fillStyle = (x + y) % 2 ? "#1d3b27" : "#1a3524";
        ctx.fillRect(x * zelle, oben + y * zelle, zelle, zelle);
      }
      // Datenleitung
      ctx.lineCap = "round"; ctx.lineJoin = "round";
      ctx.strokeStyle = "#0e1a33"; ctx.lineWidth = zelle * 0.86;
      ctx.beginPath(); karte.weg.forEach(([x, y], i) => i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y))); ctx.stroke();
      ctx.strokeStyle = "rgba(100, 160, 255, .35)"; ctx.lineWidth = 2; ctx.setLineDash([6, 8]);
      ctx.beginPath(); karte.weg.forEach(([x, y], i) => i ? ctx.lineTo(px(x), py(y)) : ctx.moveTo(px(x), py(y))); ctx.stroke();
      ctx.setLineDash([]);
      // Ziel: Globis Computer
      const zx = px(ziel[0]), zy = py(ziel[1]), m = zelle * 0.4;
      ctx.fillStyle = "#c9d3e3"; ctx.fillRect(zx - m, zy - m * 0.8, m * 2, m * 1.3);
      ctx.fillStyle = "#1f5fd1"; ctx.fillRect(zx - m + 3, zy - m * 0.8 + 3, m * 2 - 6, m * 1.3 - 6);
      ctx.fillStyle = "#c9d3e3"; ctx.fillRect(zx - m * 0.2, zy + m * 0.5, m * 0.4, m * 0.35);
      if (figur) {
        const fh = zelle * 0.95, fb = fh * figur.naturalWidth / figur.naturalHeight;
        const gx = ziel[0] > 0 ? zx - zelle * 0.75 : zx + zelle * 0.75;
        ctx.drawImage(figur, gx - fb / 2, zy - fh / 2, fb, fh);
      }
      // Reichweite der Auswahl / Vorschau
      const ring = (t) => {
        ctx.fillStyle = "rgba(255,255,255,.08)"; ctx.strokeStyle = "rgba(255,255,255,.5)"; ctx.lineWidth = 1.5;
        ctx.beginPath(); ctx.arc(px(t.sp), py(t.ze), turmWert(t, "reichweite") * zelle, 0, Math.PI * 2); ctx.fill(); ctx.stroke();
      };
      if (auswahl) ring(auswahl);
      if (vorschau) ring(vorschau);
      // Bläss bellt: pulsierender Ring
      for (const t of spiel.tuerme) if (t.typ === "hund" && hundZeit) {
        const rr = turmWert(t, "reichweite") * zelle * (0.6 + 0.4 * ((hundZeit * 1.5) % 1));
        ctx.strokeStyle = `rgba(232, 184, 120, ${0.5 - 0.4 * ((hundZeit * 1.5) % 1)})`; ctx.lineWidth = 3;
        ctx.beginPath(); ctx.arc(px(t.sp), py(t.ze), rr, 0, Math.PI * 2); ctx.stroke();
      }
      for (const t of spiel.tuerme) zeichneTurm(t, t.blitz > 0);
      // Gegner mit Lebensbalken
      for (const g of gegner) {
        if (!g.aktiv || g.weg) continue;
        const p = position(g.dist), x = px(p.x), y = py(p.y), r = g.r * zelle;
        zeichneVirus(ctx, x, y, r, g.dreh, g.farbe);
        ctx.fillStyle = "rgba(0,0,0,.6)"; ctx.fillRect(x - r, y - r - 9, r * 2, 4);
        ctx.fillStyle = g.gebremst ? "#e8b878" : "#81c784"; ctx.fillRect(x - r, y - r - 9, r * 2 * Math.max(0, g.hp / g.max), 4);
      }
      for (const s of schuesse) {
        ctx.strokeStyle = s.farbe; ctx.globalAlpha = Math.min(1, s.t * 10); ctx.lineWidth = 3;
        ctx.beginPath(); ctx.moveTo(s.x1, s.y1); ctx.lineTo(s.x2, s.y2); ctx.stroke();
      }
      ctx.globalAlpha = 1;
      // Anzeige oben
      ctx.fillStyle = "rgba(0,0,0,.55)"; ctx.fillRect(0, 0, B, oben);
      const schmal = B < 360;
      ctx.font = `bold ${schmal ? 14 : 16}px system-ui, sans-serif`; ctx.textBaseline = "middle";
      ctx.textAlign = "left"; ctx.fillStyle = "#90caf9"; ctx.fillText(`Welle ${spiel.welle}`, 8, 18);
      ctx.textAlign = "center"; ctx.fillStyle = "#ff8a80"; ctx.fillText(`♥ ${Math.max(0, spiel.leben)}`, B * (schmal ? 0.47 : 0.5), 18);
      ctx.textAlign = "right"; ctx.fillStyle = "#f5b83d";
      ctx.fillText(text ? (schmal ? text.replace("Viren: ", "🦠 ") : text) : (schmal ? `🪙 ${spiel.muenzen}` : `Münzen: ${spiel.muenzen}`), B - 8, 18);
    }

    const zelleBei = (ev) => {
      const r = canvas.getBoundingClientRect();
      const x = (ev.clientX - r.left) * B / r.width, y = (ev.clientY - r.top) * H / r.height - oben;
      if (y < 0) return null;
      return { sp: Math.floor(x / zelle), ze: Math.floor(y / zelle) };
    };
    const frei = (sp, ze) => sp >= 0 && ze >= 0 && sp < karte.sp && ze < karte.ze && !wege.has(sp + "," + ze) &&
      !(sp === ziel[0] && ze === ziel[1]) && !spiel.tuerme.some(t => t.sp === sp && t.ze === ze);
    return { canvas, ctx, karte, zelle, B, H, px, py, position, gesamt, zeichneFeld, zelleBei, frei };
  }

  // Bauphase: Klick auf ein Feld meldet { sp, ze, turm }
  async function turmBau(container, spiel, { bild = "", begleiter = "", onKlick, auswahl, typ } = {}) {
    stopp();
    const f = await turmFeld(container, spiel, bild, begleiter);
    let vorschau = null;
    const neu = () => f.zeichneFeld({ auswahl: auswahl ? auswahl() : null, vorschau });
    f.canvas.addEventListener("pointermove", (ev) => {
      const z = f.zelleBei(ev); const gew = typ ? typ() : null;
      vorschau = z && gew && f.frei(z.sp, z.ze) ? { typ: gew, stufe: 1, sp: z.sp, ze: z.ze } : null;
      neu();
    });
    f.canvas.addEventListener("pointerleave", () => { vorschau = null; neu(); });
    // «click» statt «pointerdown»: wer über das Feld scrollt, baut nicht aus Versehen
    f.canvas.addEventListener("click", (ev) => {
      const z = f.zelleBei(ev); if (!z || !onKlick) return;
      const turm = spiel.tuerme.find(t => t.sp === z.sp && t.ze === z.ze) || null;
      onKlick({ sp: z.sp, ze: z.ze, turm, frei: f.frei(z.sp, z.ze) });
    });
    neu();
    return { neu };
  }

  // Wellenphase: läuft, bis alle Gegner besiegt sind oder keine Leben mehr da sind
  function turmWelle(container, spiel, { bild = "", begleiter = "", tempo = () => 1 } = {}) {
    stopp();
    return new Promise(async (fertig) => {
      const f = await turmFeld(container, spiel, bild, begleiter);
      const st = TURM_STUFEN[spiel.stufe] || TURM_STUFEN.mittel;
      const gegner = wellenGegner(spiel.welle, st);
      let schuesse = [], zeit = 0, rafId = 0, letzte = 0, vorbei = false, besiegt = 0;
      const lebenVorher = spiel.leben;
      for (const t of spiel.tuerme) t.abkuehlung = 0.2;
      aktiv = {
        beenden(abbruch) {
          if (vorbei) return; vorbei = true; cancelAnimationFrame(rafId); aktiv = null;
          fertig({ abgebrochen: !!abbruch, verloren: lebenVorher - spiel.leben, besiegt, ueberlebt: spiel.leben > 0 });
        }
      };
      function update(dt) {
        zeit += dt;
        // Bremse durch Bläss
        for (const g of gegner) g.gebremst = false;
        for (const t of spiel.tuerme) if (t.typ === "hund") {
          const rw = turmWert(t, "reichweite");
          for (const g of gegner) if (g.aktiv && !g.weg) {
            const p = f.position(g.dist);
            if (Math.hypot(p.x - t.sp, p.y - t.ze) <= rw) g.gebremst = Math.min(g.gebremst || 1, turmWert(t, "bremse"));
          }
        }
        for (const g of gegner) {
          if (g.weg) continue;
          if (!g.aktiv) { if (zeit >= g.start) g.aktiv = true; else continue; }
          g.dist += g.v * (g.gebremst || 1) * dt; g.dreh += dt * 2;
          if (g.dist >= f.gesamt) { g.weg = true; spiel.leben -= g.schaden; }
        }
        for (const t of spiel.tuerme) {
          if (t.blitz > 0) t.blitz -= dt;
          if (t.typ === "hund") continue;
          t.abkuehlung -= dt;
          if (t.abkuehlung > 0) continue;
          const rw = turmWert(t, "reichweite");
          let ziel = null;
          for (const g of gegner) {
            if (!g.aktiv || g.weg) continue;
            const p = f.position(g.dist);
            if (Math.hypot(p.x - t.sp, p.y - t.ze) <= rw && (!ziel || g.dist > ziel.dist)) ziel = g;
          }
          if (!ziel) continue;
          t.abkuehlung = 1 / turmWert(t, "takt"); t.blitz = 0.08;
          ziel.hp -= turmWert(t, "schaden");
          const p = f.position(ziel.dist);
          schuesse.push({ x1: f.px(t.sp), y1: f.py(t.ze), x2: f.px(p.x), y2: f.py(p.y), t: 0.1, farbe: TURM_TYPEN[t.typ].farbe });
          if (ziel.hp <= 0) { ziel.weg = true; besiegt++; }
        }
        for (const s of schuesse) s.t -= dt;
        schuesse = schuesse.filter(s => s.t > 0);
      }
      function schleife(t) {
        if (vorbei) return;
        if (!f.canvas.isConnected) { aktiv && aktiv.beenden(true); return; }
        const dt = letzte ? Math.min(0.05, (t - letzte) / 1000) : 0; letzte = t;
        const faktor = tempo();
        for (let i = 0; i < faktor; i++) update(dt);
        const rest = gegner.filter(g => !g.weg).length;
        f.zeichneFeld({ gegner, schuesse, hundZeit: zeit, text: `Viren: ${rest}` });
        if (spiel.leben <= 0 || rest === 0) { aktiv && aktiv.beenden(false); return; }
        rafId = requestAnimationFrame(schleife);
      }
      rafId = requestAnimationFrame(schleife);
    });
  }

  const turm = {
    TYPEN: TURM_TYPEN, STUFEN: TURM_STUFEN,
    neuesSpiel: neuesTurmSpiel, bau: turmBau, welle: turmWelle, upgradePreis, verkaufWert,
    wellenBonus: (spiel) => (TURM_STUFEN[spiel.stufe] || TURM_STUFEN.mittel).bonus,
    _wellenGegner: wellenGegner
  };

  // ---------- Spiel 5: Sortier-Rennen (Lernspiel mit dem Material) ----------
  // Eine Karte mit einem Begriff fällt herunter und muss in die richtige Kiste sortiert werden.
  // Fehler und zu späte Karten zeigen die richtige Kiste und werden am Ende aufgelistet.
  const SORT_STUFEN = {
    leicht: { dauer: 7.5, min: 4.5, leben: 5 },
    mittel: { dauer: 5.5, min: 3.0, leben: 3 },
    schwer: { dauer: 3.8, min: 2.2, leben: 3 }
  };
  function sortieren(container, { satz, stufe = "mittel" } = {}) {
    stopp();
    return new Promise((fertig) => {
      const st = SORT_STUFEN[stufe] || SORT_STUFEN.mittel;
      const el = (tag, cls, text) => { const e = document.createElement(tag); if (cls) e.className = cls; if (text !== undefined) e.textContent = text; return e; };
      const kats = satz.kategorien.map(k => k.name);
      const karten = satz.kategorien.flatMap((k, i) => k.begriffe.map(text => ({ text, kat: i })));
      for (let i = karten.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [karten[i], karten[j]] = [karten[j], karten[i]]; }

      const s = { i: 0, y: 0, dauer: st.dauer, leben: st.leben, punkte: 0, serie: 0, besteSerie: 0, pause: 3, start: true, fehler: [], vorbei: false };

      const kopf = el("div", "sort-kopf");
      const anzeigePunkte = el("span", "sort-punkte"), anzeigeLeben = el("span", "sort-leben"), anzeigeFortschritt = el("span", "sort-fortschritt");
      kopf.append(anzeigePunkte, anzeigeLeben, anzeigeFortschritt);
      const arena = el("div", "sort-arena");
      const karte = el("div", "sort-karte");
      karte.setAttribute("aria-live", "polite");
      const hinweis = el("div", "sort-hinweis");
      arena.append(karte, hinweis);
      const kisten = el("div", "sort-kisten");
      kisten.style.gridTemplateColumns = `repeat(${kats.length}, 1fr)`;
      const knoepfe = kats.map((name, i) => {
        const b = el("button", "sort-kiste");
        b.type = "button";
        b.append(el("span", "sort-nr", String(i + 1)), el("span", "sort-name", name));
        b.addEventListener("click", () => waehle(i));
        kisten.append(b);
        return b;
      });
      container.replaceChildren(kopf, arena, kisten);

      function anzeigen() {
        anzeigePunkte.textContent = `✔ ${s.punkte}${s.serie >= 3 ? `  🔥 ${s.serie}` : ""}`;
        anzeigeLeben.textContent = "♥".repeat(Math.max(0, s.leben)) + "♡".repeat(Math.max(0, st.leben - s.leben));
        anzeigeFortschritt.textContent = `Karte ${Math.min(s.i + 1, karten.length)} / ${karten.length}`;
      }
      function zeigeKarte() {
        karte.className = "sort-karte";
        karte.textContent = karten[s.i].text;
        karte.style.setProperty("--py", "0px");
        hinweis.textContent = "";
        knoepfe.forEach(b => b.classList.remove("richtig", "falsch"));
        s.y = 0;
      }
      function waehle(k) {
        if (s.vorbei || s.pause > 0 || s.i >= karten.length) return;
        const c = karten[s.i];
        if (k === c.kat) {
          s.punkte++; s.serie++; s.besteSerie = Math.max(s.besteSerie, s.serie);
          s.dauer = Math.max(st.min, s.dauer * 0.95);
          karte.classList.add("ok"); knoepfe[k].classList.add("richtig");
          s.pause = 0.45;
        } else fehler(k);
        anzeigen();
      }
      function fehler(gewaehlt) {
        const c = karten[s.i];
        s.leben--; s.serie = 0;
        s.fehler.push({ text: c.text, richtig: kats[c.kat], gewaehlt: gewaehlt === null ? null : kats[gewaehlt] });
        karte.classList.add("nok");
        knoepfe[c.kat].classList.add("richtig");
        if (gewaehlt !== null) knoepfe[gewaehlt].classList.add("falsch");
        hinweis.textContent = (gewaehlt === null ? "Zu spät! " : "") + `Richtig: ${kats[c.kat]}`;
        s.pause = 1.8;
      }
      const tasten = (ev) => {
        let k = -1;
        if (/^(Digit|Numpad)[1-4]$/.test(ev.code)) k = Number(ev.code.slice(-1)) - 1;
        else if (ev.code === "ArrowLeft") k = 0;
        else if (ev.code === "ArrowRight") k = kats.length - 1;
        if (k < 0 || k >= kats.length) return;
        ev.preventDefault(); waehle(k);
      };
      window.addEventListener("keydown", tasten);

      let rafId = 0, letzte = 0;
      aktiv = {
        beenden(abbruch) {
          if (s.vorbei) return; s.vorbei = true; cancelAnimationFrame(rafId);
          window.removeEventListener("keydown", tasten); aktiv = null;
          fertig({ abgebrochen: !!abbruch, punkte: s.punkte, max: karten.length, fehler: s.fehler, leben: s.leben, besteSerie: s.besteSerie });
        }
      };
      function schleife(t) {
        if (s.vorbei) return;
        if (!arena.isConnected) { aktiv && aktiv.beenden(true); return; }
        const dt = letzte ? Math.min(0.05, (t - letzte) / 1000) : 0; letzte = t;
        if (s.pause > 0) {
          s.pause -= dt;
          if (s.start) karte.textContent = s.pause > 0 ? `${Math.ceil(s.pause)}` : "";
          if (s.pause <= 0) {
            if (s.start) { s.start = false; karte.classList.remove("start"); }
            else s.i++;
            if (s.leben <= 0 || s.i >= karten.length) { anzeigen(); aktiv && aktiv.beenden(false); return; }
            zeigeKarte(); anzeigen();
          }
        } else {
          s.y += dt / s.dauer;
          const weg = Math.max(0, arena.clientHeight - karte.offsetHeight - 52); // Platz für den Hinweis unten
          karte.style.setProperty("--py", `${Math.round(Math.min(1, s.y) * weg)}px`);
          if (s.y >= 1) { fehler(null); anzeigen(); }
        }
        rafId = requestAnimationFrame(schleife);
      }
      karte.classList.add("start");
      hinweis.textContent = `Sortiere jede Karte in die richtige Kiste, bevor sie unten ankommt. Tippen oder Tasten 1–${kats.length}.`;
      anzeigen();
      rafId = requestAnimationFrame(schleife);
    });
  }

  window.LernSpiel = { flug, faenger, jagd, turm, sortieren, stopp, version: "11" };
})();
