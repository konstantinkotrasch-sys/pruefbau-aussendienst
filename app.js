/* ============================================================================
 * PRÜFBAU – Digitale Plattform (Offline-PWA im 1:1 PRÜFBAU-Design)
 * IndexedDB + Kamera-Zoom + EXIF-GPS + automatischer GitHub-Sync (projekte-daten)
 * ============================================================================ */
(function () {
  "use strict";

  const PERZENTILKORN_OPTIONEN = [2, 8, 16, 32, 63, 90, 125, 150, 200, 300];
  const PERZENTILKORN_MAP = {
    2: ["Ton-Schluff-Sand-Gemisch", "≥ 10"],
    8: ["Ton-Schluff-Sand-Kies-Gemisch", "≥ 10"],
    16: ["Ton-Schluff-Sand-Kies-Gemisch", "≥ 10"],
    32: ["Ton-Schluff-Sand-Kies-Gemisch", "≥ 19,2"],
    63: ["Ton-Schluff-Sand-Kies-Gemisch", "≥ 37,8"],
    90: ["Schluff-Sand-Kies-Stein-Gemisch", "≥ 54"],
    125: ["Schluff-Sand-Kies-Stein-Gemisch", "≥ 75"],
    150: ["Schluff-Sand-Kies-Stein-Gemisch", "≥ 90"],
    200: ["Schluff-Sand-Kies-Stein-Gemisch", "≥ 120"],
    300: ["Schluff-Sand-Kies-Stein-Gemisch", "≥ 180"],
  };
  const AUSHUBKATEGORIEN = [
    "Aushubkategorie II (in Siedlungsbereichen / Nähe Infrastruktur: 7.500 t / mind. 1 qSP je 500 t)",
    "Aushubkategorie I (außerhalb Siedlungsbereich / ungestört: 7.500 t / mind. 1 qSP je 1.500 t)",
    "Aushubkategorie III (nicht gefährlich verunreinigt / >5% min. od. >1% org.: 500 t / mind. 1 qSP je 250 t)",
    "Aushubkategorie IV (gefährlich verunreinigt / Verdachtsfläche: 100 t / mind. 1 qSP je 50 t)",
  ];
  const FARBEN_OPTIONEN = ["", "braun", "grau", "schwarz", "rot", "blau"];
  const GERUCH_OPTIONEN = ["unauffällig", "leicht stechend nach KW", "Individuelle Eingabe"];
  const ORG_ANTEIL_OPTIONEN = ["keine", "< 1%", "> 1% < 3%", "> 3%"];
  const ORG_MATERIAL_OPTIONEN = ["Kunststoff", "Holz", "Papier", "Karton"];
  const MIN_ANTEIL_OPTIONEN = ["keine", "< 5%", "> 5% < 30%", "> 30%"];
  const MIN_MATERIAL_OPTIONEN = ["Beton", "Ziegel", "Keramik", "Asphalt", "Bauschutt"];
  const PROBENEHMER_LISTE = [
    "Herrn Kotrasch",
    "Herrn Katzbauer BSc",
    "Herrn Krug",
    "Herrn Weber",
    "Herrn Wonisch",
    "Herrn Purgstaller",
    "Herrn Koller",
  ];
  const AB_OPTIONEN = ["1", "2", "3", "4", "5", "6", "7", "8"];

  const SACHBEREICH_ICONS = {
    "ASPHALT": "🛣️ ASPHALT",
    "BETON": "🧱 BETON",
    "ERDBAU / GESTEIN": "🪨 ERDBAU / GESTEIN",
    "UMWELTANALYTIK": "🌱 UMWELTANALYTIK",
    "RECYCLING / SCHADSTOFFERKUNDUNG": "♻️ RECYCLING / SCHADSTOFF",
  };

  const UMWELT_VERFAHREN = [
    {
      id: "s2126_vor_aushub",
      icon: "⛏️",
      titel: "Vor Aushub (In-situ)",
      norm: "ÖNORM S 2126 | UV 1.2 | DVO 2008 & BAWP 2023",
      beschreibung: "Schurfdoku, Auto-Formular C, Direkt-Kamera mit Zoom & Offline-GPS. Nach Sync im Firmen-WLAN direkt bereit für NIEVELT & 1:1 Word-Bericht.",
      aktiv: true,
    },
    {
      id: "s2127_nach_aushub",
      icon: "⛰️",
      titel: "Nach Aushub / Haufwerk",
      norm: "ÖNORM S 2127 | UV 1.3 | DVO 2008 & BAWP 2023",
      beschreibung: "Haufwerk- & Teilmengen-Berechnung (S 2127), Direkt-Kamera mit Zoom & Offline-GPS. Nach Sync im Firmen-WLAN direkt bereit für NIEVELT & 1:1 Haufen-Word-Bericht.",
      aktiv: true,
    },
    {
      id: "bankett_rvs",
      icon: "🛣️",
      titel: "Bankettschälgut",
      norm: "RVS 12.01.11 | UV 1.2 | DVO 2008",
      beschreibung: "In-situ Beprobung entlang von Straßenbanketten inkl. Kilometer-Abschnitten & Bewertung.",
      aktiv: false,
    },
    {
      id: "sonstige_abfaelle_uv18",
      icon: "🗑️",
      titel: "Sonstige einmalige Abfälle",
      norm: "DVO 2008 | UV 1.8 | ÖNORM S 2127",
      beschreibung: "Einmalig anfallende Abfälle (z. B. Ölabscheider, Schlämme, Asche, Industrieabfälle).",
      aktiv: false,
    },
    {
      id: "rbv_abbruch_asphalt",
      icon: "🧱",
      titel: "Abbruch / Asphalt / Recycling",
      norm: "Recycling-BaustoffV (RBV) | Bohrkerne",
      beschreibung: "Asphaltfräsgut, Bohrkerne vor Abbruch, Baurestmassen und Qualitätsklassen U-A / U-B.",
      aktiv: false,
    },
    {
      id: "deponie_identitaet",
      icon: "🚛",
      titel: "Deponie-Identitäts- & Kontrollprüfung",
      norm: "DVO 2008 | ÖNORM S 2127 (ZT)",
      beschreibung: "Identitätskontrolle und Kontrollprüfung auf Bodenaushub-, Baurestmassen- oder Reststoffdeponien.",
      aktiv: false,
    },
  ];

  const LS_CFG_KEY = "pruefbau_offline_sync_cfg_v1";
  const LS_OPEN_ID_KEY = "pruefbau_offline_open_proj_id";
  const TOMBSTONE_GIT_PATH = "geloeschte_projekte.json";

  // --- Zustand ---
  let db = null;
  let projekteCache = [];
  let aktiverSachbereich = null;
  let aktivesVerfahren = null;
  let aktivesProjekt = null;
  let aktiveFotos = [];
  let sbDeleteConfirmId = null;
  let syncLaeuft = false;
  let saveTimer = null;
  let letztesGpsCache = null;

  function aktualisiereGpsLeise() {
    if (!navigator.geolocation) return;
    try {
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          letztesGpsCache = {
            lat: pos.coords.latitude.toFixed(6),
            lon: pos.coords.longitude.toFixed(6),
            ts: Date.now(),
          };
        },
        () => {},
        { enableHighAccuracy: true, timeout: 6000, maximumAge: 60000 }
      );
    } catch (e) {}
  }

  function holeGpsFuerFotoAsync(timeoutMs = 3500) {
    if (letztesGpsCache && Date.now() - letztesGpsCache.ts < 120000) {
      return Promise.resolve({ lat: letztesGpsCache.lat, lon: letztesGpsCache.lon });
    }
    if (!navigator.geolocation) return Promise.resolve(null);
    return new Promise((resolve) => {
      let done = false;
      const finish = (val) => {
        if (done) return;
        done = true;
        resolve(val);
      };
      const timer = setTimeout(() => finish(letztesGpsCache ? { lat: letztesGpsCache.lat, lon: letztesGpsCache.lon } : null), timeoutMs);
      try {
        navigator.geolocation.getCurrentPosition(
          (pos) => {
            clearTimeout(timer);
            const g = { lat: pos.coords.latitude.toFixed(6), lon: pos.coords.longitude.toFixed(6) };
            letztesGpsCache = { lat: g.lat, lon: g.lon, ts: Date.now() };
            finish(g);
          },
          () => {
            clearTimeout(timer);
            finish(letztesGpsCache ? { lat: letztesGpsCache.lat, lon: letztesGpsCache.lon } : null);
          },
          { enableHighAccuracy: true, timeout: timeoutMs, maximumAge: 60000 }
        );
      } catch (e) {
        clearTimeout(timer);
        finish(null);
      }
    });
  }

  function aktualisiereAutoGpsStatusAnzeige(obj, labelText) {
    const el = $("autoGpsStatus");
    if (!el) return;
    if (obj && obj.lat && obj.lon) {
      el.textContent = `📍 Auto-GPS (${labelText}): ${obj.lat}, ${obj.lon}`;
    } else {
      el.textContent = `📍 Auto-GPS (${labelText}): wird beim Fotografieren automatisch erfasst.`;
    }
  }

  let camStream = null;
  let camTrack = null;
  let camZoom = { level: 1.0, min: 1.0, max: 4.0, step: 0.1, digital: true, pinching: false };
  let fotoObjectUrls = [];

  const $ = (id) => document.getElementById(id);

  function showToast(msg, ms = 2800) {
    const el = $("toast");
    el.textContent = msg;
    el.classList.remove("hidden");
    clearTimeout(el._t);
    el._t = setTimeout(() => el.classList.add("hidden"), ms);
  }

  function escapeHtml(s) {
    return String(s == null ? "" : s)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  function heuteIso() {
    const d = new Date();
    return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  }

  function formatWienUndUtc() {
    const now = new Date();
    const utcIso = now.toISOString();
    try {
      const parts = new Intl.DateTimeFormat("de-AT", {
        timeZone: "Europe/Vienna",
        year: "numeric",
        month: "2-digit",
        day: "2-digit",
        hour: "2-digit",
        minute: "2-digit",
        second: "2-digit",
        hour12: false,
      }).formatToParts(now);
      const get = (t) => (parts.find((p) => p.type === t) || {}).value || "00";
      return { wienStr: `${get("day")}.${get("month")}.${get("year")} ${get("hour")}:${get("minute")}:${get("second")}`, utcIso };
    } catch (e) {
      return { wienStr: `${String(now.getDate()).padStart(2, "0")}.${String(now.getMonth() + 1).padStart(2, "0")}.${now.getFullYear()} ${now.toTimeString().slice(0, 8)}`, utcIso };
    }
  }

  function formatIsoZuDeDatum(isoStr) {
    const m = String(isoStr || "").match(/^(\d{4})-(\d{2})-(\d{2})/);
    return m ? `${m[3]}.${m[2]}.${m[1]}` : formatWienUndUtc().wienStr.slice(0, 10);
  }

  function bereinigeDateiname(text, maxLen = 60) {
    let s = String(text || "").trim().replace(/[\\/:*?"<>|\r\n]/g, "_").replace(/\s+/g, "_");
    s = s.replace(/^[._]+|[._]+$/g, "");
    if (!s) s = "Neues_Projekt";
    return s.slice(0, maxLen);
  }

  function erzeugeProjektOrdnername(berichtNr, bv, pnDatumIso) {
    return `${bereinigeDateiname(berichtNr || "ÜK_Neu")} - ${bereinigeDateiname(bv || "Bauvorhaben")} - ${formatIsoZuDeDatum(pnDatumIso)}`;
  }

  function parseZahlDe(val) {
    if (val === null || val === undefined || val === "") return null;
    if (typeof val === "number") return isFinite(val) ? val : null;
    let s = String(val).trim().replace(/[^0-9.,-]/g, "");
    if (!s || s === "-" || s === "." || s === ",") return null;
    if (s.includes(",") && s.includes(".")) s = s.replace(/\./g, "").replace(",", ".");
    else if (s.includes(",")) s = s.replace(",", ".");
    else if (/^-?\d{1,3}(?:\.\d{3})+$/.test(s)) s = s.replace(/\./g, "");
    const n = parseFloat(s);
    return isFinite(n) ? n : null;
  }

  function fmtDezimalDe(n, stellen = 2) {
    if (n === null || n === undefined || !isFinite(n)) return "";
    return Number(n).toFixed(stellen).replace(".", ",");
  }

  function parseGpsText(txt) {
    const m = String(txt || "").trim().match(/(-?\d+[.,]\d+)\s*[,;\s/]+\s*(-?\d+[.,]\d+)/);
    if (!m) return null;
    const lat = parseFloat(m[1].replace(",", "."));
    const lon = parseFloat(m[2].replace(",", "."));
    if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return { lat, lon };
  }

  // --- IndexedDB ---
  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open("PruefbauOfflineDB", 1);
      req.onupgradeneeded = (e) => {
        const d = e.target.result;
        if (!d.objectStoreNames.contains("projekte")) d.createObjectStore("projekte", { keyPath: "id" });
        if (!d.objectStoreNames.contains("fotos")) {
          const fs = d.createObjectStore("fotos", { keyPath: "id" });
          fs.createIndex("projektId", "projektId", { unique: false });
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error);
    });
  }

  function idbGetAll(storeName) {
    return new Promise((resolve, reject) => {
      const req = db.transaction(storeName, "readonly").objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  function idbGetFotosForProject(projektId) {
    return new Promise((resolve, reject) => {
      const req = db.transaction("fotos", "readonly").objectStore("fotos").index("projektId").getAll(projektId);
      req.onsuccess = () => resolve((req.result || []).sort((a, b) => (a.createdAt || 0) - (b.createdAt || 0)));
      req.onerror = () => reject(req.error);
    });
  }

  function idbPut(storeName, obj) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).put(obj);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  function idbDelete(storeName, key) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction(storeName, "readwrite");
      tx.objectStore(storeName).delete(key);
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  async function idbDeleteProjectAndFotos(projektId) {
    const fotos = await idbGetFotosForProject(projektId);
    const tx = db.transaction(["projekte", "fotos"], "readwrite");
    tx.objectStore("projekte").delete(projektId);
    const fs = tx.objectStore("fotos");
    for (const f of fotos) fs.delete(f.id);
    return new Promise((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onerror = () => reject(tx.error);
    });
  }

  // --- Sync-Konfiguration ---
  function loadSyncCfg() {
    try {
      const raw = localStorage.getItem(LS_CFG_KEY);
      if (!raw) return { token: "", repo: "konstantinkotrasch-sys/pruefbau-app", branch: "projekte-daten" };
      const parsed = JSON.parse(raw);
      return {
        token: String(parsed.token || "").trim(),
        repo: String(parsed.repo || "konstantinkotrasch-sys/pruefbau-app").trim(),
        branch: String(parsed.branch || "projekte-daten").trim(),
      };
    } catch (e) {
      return { token: "", repo: "konstantinkotrasch-sys/pruefbau-app", branch: "projekte-daten" };
    }
  }

  function saveSyncCfg(cfg) {
    localStorage.setItem(LS_CFG_KEY, JSON.stringify(cfg));
  }

  // --- Datenmodelle ---
  function erzeugeNeueSchicht(schurfNr, idx, startTiefe = "0,00") {
    return {
      von: startTiefe,
      bis: "",
      gk95: idx === 0 ? 2 : 63,
      farbe1: "",
      farbe2: "",
      farbe3: "",
      geruch_wahl: "unauffällig",
      geruch_freitext: "",
      qsp_nr: `${schurfNr}${String.fromCharCode(97 + idx)}`,
      org_anteil: "keine",
      org_material: [],
      min_anteil: "keine",
      min_material: [],
      schicht1_boden: idx === 0 ? "Oberboden" : "Bodenaushubmaterial",
      ab_nr: "1",
    };
  }

  function erzeugeLeeresProjekt(bauvorhaben = "") {
    const { wienStr, utcIso } = formatWienUndUtc();
    const pnDatum = heuteIso();
    return {
      id: "proj_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      bauvorhaben_voll: bauvorhaben.trim(),
      bericht_nr: "",
      auftragsnummer: "",
      auftraggeber_firma: "",
      bauherr_name: "",
      anfallsort_plz_ort: "",
      pn_datum: pnDatum,
      probenehmer: PROBENEHMER_LISTE[0],
      gesamtflaeche_m2: 0,
      gesamtmasse_vorgabe_t: 0,
      standard_dichte_tm3: 1.8,
      ab_kategorien_basis: { "1": AUSHUBKATEGORIEN[0] },
      auffaelligkeiten_text: "---",
      abweichungen_plan_text: "---",
      aktiver_schurf_idx: 0,
      aktives_umwelt_verfahren: aktivesVerfahren || "s2126_vor_aushub",
      aktiver_haufen_idx: 0,
      aktive_sp_idx: 0,
      aktive_tm_idx: 0,
      haufen_liste: [erzeugeDefaultHaufenJs(1, 1)],
      schuerfe_struktur: [
        {
          schurf_nr: 1,
          lat: "",
          lon: "",
          gps_text: "",
          schichten: [erzeugeNeueSchicht(1, 0, "0,00")],
        },
      ],
      ordner_name: erzeugeProjektOrdnername("", bauvorhaben.trim(), pnDatum),
      zuletzt_gespeichert: wienStr,
      zuletzt_gespeichert_utc: utcIso,
      dirty: true,
      lastSyncedAt: "",
      fotoCount: 0,
      persisted: false,
    };
  }

  const BEURTEILUNG_S2127 = [
    "nicht verunreinigtes Bodenaushubmaterial",
    "nicht verunreinigtes technisches Schüttmaterial",
    "verunreinigtes Aushubmaterial / sonstiger Abfall",
  ];
  const GK95_S2127 = [2, 8, 16, 32, 63, 90, 125, 150, 200, 300];
  function bodenartAusGk95Js(gk95) {
    const gk = parseInt(gk95, 10) || 63;
    if (PERZENTILKORN_MAP[gk]) return PERZENTILKORN_MAP[gk][0];
    if (gk <= 2) return "Ton-Schluff-Sand-Gemisch";
    if (gk <= 63) return "Ton-Schluff-Sand-Kies-Gemisch";
    return "Schluff-Sand-Kies-Stein-Gemisch";
  }
  const MATERIAL_BASIS_S2127 = [
    "Bodenaushubmaterial",
    "Oberboden",
    "Technisches Schüttmaterial",
    "Sonstiges Aushubmaterial / Abfall",
  ];
  const MIN_ANTEIL_S2127 = ["keine", "≤ 5 Vol-%", "> 5 bis 30 Vol-%", "> 30 Vol-%"];
  const MIN_MAT_S2127 = ["Beton", "Ziegel", "Keramik", "Asphalt", "Bauschutt", "Schlacke"];
  const ORG_ANTEIL_S2127 = ["keine", "≤ 1 Vol-%", "> 1 bis 3 Vol-%", "> 3 Vol-%"];
  const ORG_MAT_S2127 = ["Kunststoff", "Holz", "Papier", "Karton", "Wurzeln / Laub"];
  const GERUCH_S2127 = ["unauffällig", "erdig / unauffällig", "leicht stechend nach KW / Mineralöl", "modrig / faulig / organisch", "Individuelle Eingabe"];
  const KONTAM_STATUS_S2127 = [
    "Keine Verunreinigung bekannt / offensichtlich / zu vermuten",
    "Verunreinigung bekannt",
    "Verunreinigung offensichtlich",
    "Verunreinigung zu vermuten",
  ];
  const KONTAM_ARTEN_S2127 = [
    "Mineralöl / Kohlenwasserstoffe (KW)",
    "PAK / Teer / Asphalt",
    "Schwermetalle",
    "BTEX / LHKW (flüchtig – Methanol-Fläschchen!)",
    "Sulfat / Bauschutt / Gips",
    "Sonstige Kontamination",
  ];

  function bewerteMaterialQualitaetS2127Js(h) {
    const matBasis = h.material_basis || "Bodenaushubmaterial";
    const minA = h.min_anteil || "keine";
    const minM = Array.isArray(h.min_material) ? h.min_material : [];
    const orgA = h.org_anteil || "keine";
    const orgM = Array.isArray(h.org_material) ? h.org_material : [];
    const gerW = h.geruch_wahl || "unauffällig";
    const gerF = String(h.geruch_freitext || "").trim();
    const kontSt = h.kontamination_status || KONTAM_STATUS_S2127[0];
    const kontArt = Array.isArray(h.kontamination_arten) ? h.kontamination_arten : [];
    const kontTxt = String(h.kontamination_beschreibung || "").trim();

    const gerEff = gerW === "Individuelle Eingabe" && gerF ? gerF : gerW;
    const gerAuff = gerW !== "unauffällig" && gerW !== "erdig / unauffällig";
    const minUeber5 = minA === "> 5 bis 30 Vol-%" || minA === "> 30 Vol-%";
    const orgUeber1 = orgA === "> 1 bis 3 Vol-%" || orgA === "> 3 Vol-%";
    const kontJa = kontSt !== KONTAM_STATUS_S2127[0];

    const gruende = [];
    if (matBasis === "Sonstiges Aushubmaterial / Abfall") gruende.push("Sonstiges Aushubmaterial / Abfall");
    if (minUeber5) gruende.push(`Mineralische Fremdstoffe ${minA}${minM.length ? ` (${minM.join(", ")})` : ""} (> 5 Vol-%)`);
    if (orgUeber1) gruende.push(`Organische Fremdstoffe ${orgA}${orgM.length ? ` (${orgM.join(", ")})` : ""} (> 1 Vol-%)`);
    if (gerAuff) gruende.push(`Geruch: ${gerEff}`);
    if (kontJa) {
      const kd = [kontArt.join(", "), kontTxt].filter(Boolean).join(" – ");
      gruende.push(`${kontSt}${kd ? ": " + kd : ""}`);
    }

    const istVerunreinigt = gruende.length > 0;
    const maxBm = istVerunreinigt ? 200 : 500;
    const bgText = istVerunreinigt
      ? BEURTEILUNG_S2127[2]
      : matBasis === "Technisches Schüttmaterial"
        ? BEURTEILUNG_S2127[1]
        : BEURTEILUNG_S2127[0];
    let matText = "Bodenaushubmaterial";
    if (!istVerunreinigt) {
      if (matBasis === "Oberboden") matText = "Oberboden";
      else if (matBasis === "Technisches Schüttmaterial") matText = "Technisches Schüttmaterial";
    } else if (minA === "> 5 bis 30 Vol-%" && !orgUeber1 && !kontJa && !gerAuff) {
      matText = "Aushubmaterial mit kleiner 30 Volumsprozent mineralischen bodenfremden Bestandteilen";
    } else {
      matText = "„sonstig verunreinigter Boden“";
    }
    const fr = [];
    if (minA !== "keine") fr.push(`mineralisch ${minA}${minM.length ? ` (${minM.join(", ")})` : ""}`);
    if (orgA !== "keine") fr.push(`organisch ${orgA}${orgM.length ? ` (${orgM.join(", ")})` : ""}`);
    return {
      ist_verunreinigt: istVerunreinigt,
      gruende,
      max_bm_t: maxBm,
      max_sp_t: maxBm * 5,
      beurteilungsgrundlage: bgText,
      material_text: matText,
      fremdstoffe_text: fr.length ? fr.join("; ") : "keine",
      geruch_text: gerEff,
    };
  }

  function berechneS2127VorgabenJs(mengeT, bg, gk95, maxBmOverride) {
    const masse = Math.max(0, Number(mengeT) || 0);
    const bgLow = String(bg || "").toLowerCase();
    const maxBm = maxBmOverride === 200 || maxBmOverride === 500
      ? maxBmOverride
      : (bgLow.includes("verunreinigt") && !bgLow.includes("nicht verunreinigt") ? 200 : 500);
    let anzTm = 2;
    let bmJeTm = maxBm;
    if (masse <= 0) { anzTm = 2; bmJeTm = maxBm; }
    else if (masse < maxBm) { anzTm = 2; bmJeTm = Math.max(1, Math.round(masse / 2)); }
    else { anzTm = Math.max(2, Math.ceil(masse / maxBm)); bmJeTm = Math.max(1, Math.round(masse / anzTm)); }
    const gk = Math.max(1, parseInt(gk95, 10) || 63);
    const mSp = Math.round(Math.max(0.2, 0.06 * gk) * 100) / 100;
    const mQsp = Math.round(Math.max(2.0, mSp * 10) * 10) / 10;
    const anzSam = Math.max(1, Math.ceil(anzTm / 5));
    return { max_bm_t: maxBm, max_sp_t: maxBm * 5, anz_tm: anzTm, bm_je_tm_t: bmJeTm, anz_qsp: anzTm, qsp_je_tm: 1, masse_stichprobe_kg: mSp, anz_stichproben_je_qsp: 10, probemenge_qsp_kg: mQsp, anz_sammelproben: anzSam };
  }

  function formatiereTmBereichJs(tms) {
    if (!Array.isArray(tms) || !tms.length) return "";
    if (tms.length === 1) return tms[0].tm_nr;
    const nrs = tms.map((t) => {
      const m = String(t.tm_nr || "").match(/(\d+)/);
      return m ? parseInt(m[1], 10) : null;
    });
    const fortlaufend = nrs.every((n, i) => n !== null && (i === 0 || n === nrs[i - 1] + 1));
    if (fortlaufend) return `${tms[0].tm_nr} bis ${tms[tms.length - 1].tm_nr}`;
    return tms.map((t) => t.tm_nr).join(", ");
  }

  function erzeugeDefaultSpJs(spNr, vorlage, mengeT) {
    const v = vorlage || {};
    const mT = mengeT !== undefined && mengeT !== null ? Math.max(1, Math.round(Number(mengeT) || 1000)) : Math.max(1, Math.round(Number(v.menge_sp_t || v.menge_t || 2500)));
    const d = Math.max(0.2, Number(v.dichte_tm3) || 1.8);
    const gk = Number(v.gk95_mm) || 63;
    return {
      sp_nr: spNr,
      sp_name: `SP ${spNr}`,
      tm_bereich: "",
      qsp_liste_str: "",
      menge_sp_t: mT,
      dichte_tm3: d,
      kubatur_m3: Math.round((mT / d) * 10) / 10,
      gk95_mm: gk,
      bodenart: v.bodenart || bodenartAusGk95Js(gk),
      material_basis: v.material_basis || "Bodenaushubmaterial",
      farbe: v.farbe || "grau/braun",
      konsistenz: v.konsistenz || "fest und feucht",
      min_anteil: v.min_anteil || "keine",
      min_material: Array.isArray(v.min_material) ? [...v.min_material] : [],
      org_anteil: v.org_anteil || "keine",
      org_material: Array.isArray(v.org_material) ? [...v.org_material] : [],
      geruch_wahl: v.geruch_wahl || "unauffällig",
      geruch_freitext: v.geruch_freitext || "",
      kontamination_status: v.kontamination_status || KONTAM_STATUS_S2127[0],
      kontamination_arten: Array.isArray(v.kontamination_arten) ? [...v.kontamination_arten] : [],
      kontamination_beschreibung: v.kontamination_beschreibung || "",
      beurteilungsgrundlage: v.beurteilungsgrundlage || BEURTEILUNG_S2127[0],
      material: v.material || "Bodenaushubmaterial",
      fremdstoffe: v.fremdstoffe || "keine",
      geruch: v.geruch || "unauffällig",
      max_bm_t: 500,
      max_sp_t: 2500,
      ist_verunreinigt: false,
      anz_tm_sp: 2,
      bm_je_tm_t: 500,
      masse_stichprobe_kg: 3.78,
      probemenge_qsp_kg: 37.8,
      labor_nr: "",
    };
  }

  function ensureSpFelderAufHaufenJs(h) {
    if (!Array.isArray(h.analysen_liste) || !h.analysen_liste.length) {
      h.analysen_liste = [erzeugeDefaultSpJs(1, h, Number(h.menge_t || 2500))];
    }
    h.analysen_liste = h.analysen_liste.map((spRaw, idx) => {
      const vorl = idx === 0 ? h : {};
      const dflt = erzeugeDefaultSpJs(idx + 1, vorl, spRaw && spRaw.menge_sp_t !== undefined ? spRaw.menge_sp_t : (idx === 0 ? h.menge_t : 1000));
      const sp = Object.assign({}, dflt, spRaw || {});
      sp.sp_nr = idx + 1;
      sp.menge_sp_t = Math.max(1, Math.round(Number(sp.menge_sp_t) || 1));
      sp.dichte_tm3 = Math.max(0.2, Number(sp.dichte_tm3) || 1.8);
      if (spRaw && spRaw.kubatur_m3 === undefined) sp.kubatur_m3 = Math.round((sp.menge_sp_t / sp.dichte_tm3) * 10) / 10;
      sp.gk95_mm = parseInt(sp.gk95_mm, 10) || 63;
      if (!sp.bodenart) sp.bodenart = bodenartAusGk95Js(sp.gk95_mm);
      if (!Array.isArray(sp.min_material)) sp.min_material = [];
      if (!Array.isArray(sp.org_material)) sp.org_material = [];
      if (!Array.isArray(sp.kontamination_arten)) sp.kontamination_arten = [];
      return sp;
    });
  }

  function aktualisiereHaufenUndSpJs(h, erzwingeNorm = false) {
    ensureSpFelderAufHaufenJs(h);
    if (erzwingeNorm) h.tm_manuell = false;

    const anL = h.analysen_liste;
    const altTms = Array.isArray(h.teilmengen) ? h.teilmengen : [];
    const altMap = {};
    for (const t of altTms) altMap[t.tm_nr] = t;

    let gesamtT = 0;
    let gesamtKub = 0;
    const spInfos = anL.map((sp) => {
      const qual = bewerteMaterialQualitaetS2127Js(sp);
      const vorg = berechneS2127VorgabenJs(sp.menge_sp_t, qual.beurteilungsgrundlage, sp.gk95_mm, qual.max_bm_t);
      sp.ist_verunreinigt = qual.ist_verunreinigt;
      sp.gruende = qual.gruende;
      sp.max_bm_t = qual.max_bm_t;
      sp.max_sp_t = qual.max_sp_t;
      sp.beurteilungsgrundlage = qual.beurteilungsgrundlage;
      sp.material = qual.material_text;
      sp.fremdstoffe = qual.fremdstoffe_text;
      sp.geruch = qual.geruch_text;
      sp.anz_tm_norm = vorg.anz_tm;
      sp.bm_je_tm_t = vorg.bm_je_tm_t;
      sp.masse_stichprobe_kg = vorg.masse_stichprobe_kg;
      sp.probemenge_qsp_kg = vorg.probemenge_qsp_kg;
      sp.verjuengung_noetig = vorg.verjuengung_noetig;
      gesamtT += Number(sp.menge_sp_t || 0);
      gesamtKub += Number(sp.kubatur_m3 || 0);
      return { sp, qual, vorg };
    });

    if (!h.tm_manuell || !altTms.length) {
      const neueTms = [];
      let nr = 1;
      for (const { sp, vorg } of spInfos) {
        for (let k = 0; k < Math.max(1, vorg.anz_tm); k++) {
          const tmKey = `TM${nr}`;
          const prev = altMap[tmKey] || {};
          neueTms.push({
            tm_nr: tmKey,
            qsp_nr: prev.qsp_nr || `T${nr}`,
            sp_nr: sp.sp_nr,
            tiefenstufe: prev.tiefenstufe || h.tiefenstufe_gesamt || "ca. 0,0 bis 3,0",
            anmerkung: prev.anmerkung || "",
            lat: prev.lat || "",
            lon: prev.lon || "",
            gps_text: prev.gps_text || "",
          });
          nr++;
        }
      }
      h.teilmengen = neueTms;
    } else {
      for (const tm of h.teilmengen) {
        const curSp = parseInt(tm.sp_nr, 10);
        if (!curSp || curSp < 1 || curSp > anL.length) tm.sp_nr = 1;
      }
    }

    for (const sp of anL) {
      const spTms = h.teilmengen.filter((t) => Number(t.sp_nr || 1) === sp.sp_nr);
      const ber = formatiereTmBereichJs(spTms) || `SP ${sp.sp_nr}`;
      sp.tm_bereich = ber;
      sp.sp_name = `SP ${sp.sp_nr}: ${ber}`;
      sp.qsp_liste_str = spTms.map((t) => t.qsp_nr).join(", ");
      sp.anz_tm_sp = spTms.length;
    }

    h.menge_t = Math.max(1, Math.round(gesamtT));
    h.kubatur_m3 = Math.round(gesamtKub * 10) / 10;
    h.bezeichnung = formatiereTmBereichJs(h.teilmengen) || "TM1 bis TM2";
    h.anz_tm = h.teilmengen.length;
    h.anz_qsp = h.teilmengen.length;
    h.anz_sammelproben = anL.length;

    const sp0 = anL[0];
    if (sp0) {
      h.dichte_tm3 = sp0.dichte_tm3;
      h.gk95_mm = sp0.gk95_mm;
      h.bodenart = sp0.bodenart;
      h.material_basis = sp0.material_basis;
      h.farbe = sp0.farbe;
      h.konsistenz = sp0.konsistenz;
      h.min_anteil = sp0.min_anteil;
      h.min_material = [...(sp0.min_material || [])];
      h.org_anteil = sp0.org_anteil;
      h.org_material = [...(sp0.org_material || [])];
      h.geruch_wahl = sp0.geruch_wahl;
      h.geruch_freitext = sp0.geruch_freitext;
      h.kontamination_status = sp0.kontamination_status;
      h.kontamination_arten = [...(sp0.kontamination_arten || [])];
      h.kontamination_beschreibung = sp0.kontamination_beschreibung;
      h.beurteilungsgrundlage = sp0.beurteilungsgrundlage;
      h.material = sp0.material;
      h.fremdstoffe = sp0.fremdstoffe;
      h.geruch = sp0.geruch;
      h.max_bm_t = sp0.max_bm_t;
      h.max_sp_t = sp0.max_sp_t;
      h.bm_je_tm_t = sp0.bm_je_tm_t;
      h.masse_stichprobe_kg = sp0.masse_stichprobe_kg;
      h.probemenge_qsp_kg = sp0.probemenge_qsp_kg;
      h.labor_nr = anL.map((a) => a.labor_nr).filter(Boolean).join(", ");
    }
  }

  function teileSpAutomatischAufJs(h, spIdx) {
    ensureSpFelderAufHaufenJs(h);
    const sp = h.analysen_liste[spIdx];
    if (!sp) return;
    const qual = bewerteMaterialQualitaetS2127Js(sp);
    const vorg = berechneS2127VorgabenJs(sp.menge_sp_t, qual.beurteilungsgrundlage, sp.gk95_mm, qual.max_bm_t);
    const anzahlTeile = Math.max(2, vorg.anz_sammelproben);
    const gesamtSp = Math.max(1, Math.round(Number(sp.menge_sp_t) || 0));
    const maxProSp = qual.max_sp_t;
    const teile = [];
    let rest = gesamtSp;
    for (let k = 0; k < anzahlTeile; k++) {
      const mTeil = k < anzahlTeile - 1 ? Math.min(rest, maxProSp) : rest;
      rest = Math.max(0, rest - mTeil);
      const klon = erzeugeDefaultSpJs(1, sp, Math.max(1, mTeil));
      if (k === 0) klon.labor_nr = sp.labor_nr || "";
      teile.push(klon);
    }
    h.analysen_liste.splice(spIdx, 1, ...teile);
    h.analysen_liste.forEach((a, i) => { a.sp_nr = i + 1; });
    h.tm_manuell = false;
    aktualisiereHaufenUndSpJs(h, true);
  }

  function naechsteFreieTmNrJs(h) {
    let maxNr = 0;
    for (const tm of h.teilmengen || []) {
      const m = String(tm.tm_nr || "").match(/(\d+)/);
      if (m) maxNr = Math.max(maxNr, parseInt(m[1], 10));
    }
    return maxNr + 1;
  }

  function synchronisiereSammelprobenJs(h, erzwinge) {
    aktualisiereHaufenUndSpJs(h, erzwinge);
  }

  function erzeugeTeilmengenJs(startNr, anzahl, tief, alt) {
    const altMap = {};
    for (const t of alt || []) altMap[t.tm_nr] = t;
    const out = [];
    for (let i = 0; i < Math.max(1, anzahl); i++) {
      const nr = startNr + i;
      const key = `TM${nr}`;
      const prev = altMap[key] || {};
      out.push({ tm_nr: key, qsp_nr: prev.qsp_nr || `T${nr}`, sp_nr: prev.sp_nr || 1, tiefenstufe: prev.tiefenstufe || tief || "ca. 0,0 bis 3,0", anmerkung: prev.anmerkung || "", lat: prev.lat || "", lon: prev.lon || "", gps_text: prev.gps_text || "" });
    }
    return out;
  }

  function erzeugeDefaultHaufenJs(idx, startTm) {
    const vorg = berechneS2127VorgabenJs(2500, BEURTEILUNG_S2127[0], 63);
    const tms = erzeugeTeilmengenJs(startTm, vorg.anz_tm, "ca. 0,0 bis 3,0", []);
    const bez = tms.length > 1 ? `${tms[0].tm_nr} bis ${tms[tms.length - 1].tm_nr}` : tms[0].tm_nr;
    const hObj = Object.assign({
      haufen_nr: idx,
      bezeichnung: bez,
      kubatur_m3: 1388.9,
      dichte_tm3: 1.8,
      menge_t: 2500,
      tm_manuell: false,
      material_basis: "Bodenaushubmaterial",
      min_anteil: "keine",
      min_material: [],
      org_anteil: "keine",
      org_material: [],
      geruch_wahl: "unauffällig",
      geruch_freitext: "",
      kontamination_status: KONTAM_STATUS_S2127[0],
      kontamination_arten: [],
      kontamination_beschreibung: "",
      beurteilungsgrundlage: BEURTEILUNG_S2127[0],
      material: "Bodenaushubmaterial",
      bodenart: "Ton-Schluff-Sand-Kies-Gemisch",
      tiefenstufe_gesamt: "ca. 0,0 bis 3,0",
      fremdstoffe: "keine",
      geruch: "unauffällig",
      farbe: "grau/braun",
      korngroesse_von_mm: 0,
      korngroesse_bis_mm: 200,
      gk95_mm: 63,
      konsistenz: "fest und feucht",
      reaktivitaet: "reaktionsträge",
      homogen_farbe: true,
      homogen_geruch: true,
      homogen_korngroesse: true,
      art_probenahme: "Haufenbeprobung",
      probebehaelter: "Kunststoffkübel mit Deckel (2x6,5 l)",
      vergleichsproben: "Ja, Rückstellproben im Labor",
      schutzausruestung: "Ja, Baustellenschutzausrüstung",
      auffaelligkeiten: "keine",
      abweichungen: "keine",
      teilmengen: tms,
      analysen_liste: [],
      labor_nr: "",
    }, vorg);
    aktualisiereHaufenUndSpJs(hObj, true);
    return hObj;
  }

  function istHaufenModus() {
    return aktivesVerfahren === "s2127_nach_aushub";
  }

  function ensureHaufenListeAufProjekt() {
    if (!aktivesProjekt) return;
    if (!Array.isArray(aktivesProjekt.haufen_liste) || !aktivesProjekt.haufen_liste.length) {
      aktivesProjekt.haufen_liste = [erzeugeDefaultHaufenJs(1, 1)];
    }
    aktivesProjekt.aktiver_haufen_idx = Math.min(Math.max(0, aktivesProjekt.aktiver_haufen_idx || 0), aktivesProjekt.haufen_liste.length - 1);
    const h = aktivesProjekt.haufen_liste[aktivesProjekt.aktiver_haufen_idx];
    ensureSpFelderAufHaufenJs(h);
    aktivesProjekt.aktive_sp_idx = Math.min(Math.max(0, aktivesProjekt.aktive_sp_idx || 0), h.analysen_liste.length - 1);
    if (!Array.isArray(h.teilmengen) || !h.teilmengen.length) {
      aktualisiereHaufenUndSpJs(h, true);
    }
    aktivesProjekt.aktive_tm_idx = Math.min(Math.max(0, aktivesProjekt.aktive_tm_idx || 0), h.teilmengen.length - 1);
  }

  function aktuellesFotoZiel() {
    if (!aktivesProjekt) return null;
    if (istHaufenModus()) {
      ensureHaufenListeAufProjekt();
      const h = aktivesProjekt.haufen_liste[aktivesProjekt.aktiver_haufen_idx];
      const tm = h.teilmengen[aktivesProjekt.aktive_tm_idx];
      return { tag: tm.tm_nr, defaultBeschr: `Material aus Teilmenge ${tm.tm_nr} (${tm.qsp_nr})`, obj: tm, label: `${tm.tm_nr} (${tm.qsp_nr})` };
    }
    const schurf = aktivesProjekt.schuerfe_struktur[aktivesProjekt.aktiver_schurf_idx];
    if (!schurf) return null;
    return { tag: `S${schurf.schurf_nr}`, defaultBeschr: `Schurf ${schurf.schurf_nr}`, obj: schurf, label: `Schurf ${schurf.schurf_nr}` };
  }

  function ermittleEffektiveBis(schichten, idx) {
    const sch = schichten[idx];
    const bisRaw = String(sch.bis || "").trim();
    const bisF = parseZahlDe(bisRaw);
    if (bisF !== null) return { str: bisRaw, val: bisF, auto: false };
    if (idx + 1 < schichten.length) {
      const vCurr = parseZahlDe(sch.von);
      const nextVonRaw = String(schichten[idx + 1].von || "").trim();
      const nextVonF = parseZahlDe(nextVonRaw);
      if (nextVonF !== null && (vCurr === null || nextVonF > vCurr)) {
        return { str: nextVonRaw, val: nextVonF, auto: true };
      }
    }
    return { str: "", val: null, auto: false };
  }

  function berechneSchichtAusgabe(schurfNr, idx, sch, autoBisStr) {
    const gk = parseInt(sch.gk95, 10) || 2;
    const [gemisch, prozent] = PERZENTILKORN_MAP[gk] || PERZENTILKORN_MAP[2];
    const farben = [sch.farbe1, sch.farbe2, sch.farbe3].filter((f) => f && f.trim());
    const geruch = sch.geruch_wahl === "Individuelle Eingabe" ? (sch.geruch_freitext || "unauffällig") : (sch.geruch_wahl || "unauffällig");
    const minOk = sch.min_anteil === "keine" || sch.min_anteil === "< 5%";
    const orgOk = sch.org_anteil === "keine" || sch.org_anteil === "< 1%";
    let bodenKlasse = "Bodenaushubmaterial";
    if (idx === 0 && sch.schicht1_boden === "Oberboden") bodenKlasse = "Oberboden";
    if (!minOk || !orgOk) bodenKlasse = "Verunreinigtes Aushubmaterial";

    const teile = [bodenKlasse];
    if (farben.length) teile.push(farben.join("/"));
    teile.push(gemisch);
    if (sch.min_anteil && sch.min_anteil !== "keine") {
      const mats = (sch.min_material || []).join(", ");
      teile.push(`min. Fremdstoffe ${sch.min_anteil}${mats ? " (" + mats + ")" : ""}`);
    }
    if (sch.org_anteil && sch.org_anteil !== "keine") {
      const mats = (sch.org_material || []).join(", ");
      teile.push(`org. Fremdstoffe ${sch.org_anteil}${mats ? " (" + mats + ")" : ""}`);
    }

    const vonS = String(sch.von || "0,00").trim();
    const bisS = String(sch.bis || autoBisStr || "").trim();
    return {
      schurf_nr: String(schurfNr),
      tiefe: bisS ? `${vonS}\nbis\n${bisS}` : vonS,
      gk95_mm: `${gk} mm (${prozent} kg)`,
      bodenart_farbe: teile.join(", "),
      geruch,
      qsp_nr: sch.qsp_nr || `${schurfNr}${String.fromCharCode(97 + idx)}`,
      ab_nr: String(sch.ab_nr || "1"),
      boden_klasse: bodenKlasse,
    };
  }

  function baueProjektExportDateien(proj, fotos) {
    const ordner = erzeugeProjektOrdnername(proj.bericht_nr, proj.bauvorhaben_voll, proj.pn_datum);
    const dfSchuerfe = [];
    const dfGps = [];
    const gpsSeen = new Set();

    for (const s of proj.schuerfe_struktur || []) {
      const sTag = `S${s.schurf_nr}`;
      if (s.lat && s.lon) {
        gpsSeen.add(sTag);
        dfGps.push({
          schurf_kennung: sTag,
          beschreibung: `Schurf ${s.schurf_nr}`,
          lat: String(s.lat),
          lon: String(s.lon),
          zeitstempel: (proj.zuletzt_gespeichert || "").slice(0, 16),
          maps_link: `https://www.google.com/maps?q=${s.lat},${s.lon}`,
        });
      }
      const schichten = s.schichten || [];
      schichten.forEach((sch, idx) => {
        const eff = ermittleEffektiveBis(schichten, idx);
        const erg = berechneSchichtAusgabe(s.schurf_nr, idx, sch, eff.str);
        dfSchuerfe.push({
          schurf_nr: erg.schurf_nr,
          tiefe: erg.tiefe,
          gk95_mm: erg.gk95_mm,
          bodenart_farbe: erg.bodenart_farbe,
          geruch: erg.geruch,
          qsp_nr: erg.qsp_nr,
          ab_nr: erg.ab_nr,
        });
      });
    }

    const fotosMeta = [];
    for (const f of fotos) {
      fotosMeta.push({
        datei: f.datei,
        schurf: f.schurf,
        beschreibung: f.beschreibung,
        lat: f.lat || "",
        lon: f.lon || "",
        zeitstempel: f.zeitstempel || "",
      });
      if (f.lat && f.lon && !gpsSeen.has(f.schurf)) {
        gpsSeen.add(f.schurf);
        dfGps.push({
          schurf_kennung: f.schurf,
          beschreibung: f.beschreibung || f.schurf,
          lat: String(f.lat),
          lon: String(f.lon),
          zeitstempel: f.zeitstempel || "",
          maps_link: `https://www.google.com/maps?q=${f.lat},${f.lon}`,
        });
      }
    }
    if (!dfGps.length) {
      dfGps.push({ schurf_kennung: "S1", beschreibung: "Schurf 1", lat: "", lon: "", zeitstempel: "", maps_link: "" });
    }

    const abNums = new Set([1]);
    for (const s of proj.schuerfe_struktur || []) {
      for (const sch of s.schichten || []) {
        const n = parseInt(sch.ab_nr, 10);
        if (n >= 1) abNums.add(n);
      }
    }

    const jsonObj = {
      zuletzt_gespeichert: proj.zuletzt_gespeichert,
      zuletzt_gespeichert_utc: proj.zuletzt_gespeichert_utc,
      ordner_name: ordner,
      felder: {
        aktiver_sachbereich: "UMWELTANALYTIK",
        aktives_umwelt_verfahren: proj.aktives_umwelt_verfahren || "s2126_vor_aushub",
        bericht_nr: proj.bericht_nr || "",
        auftragsnummer: proj.auftragsnummer || "",
        ausstellungsdatum: proj.pn_datum || heuteIso(),
        kuerzel: "KK/WK",
        sachbearbeiter: "W. Krug",
        planer_name: "Walther Krug",
        planungsdatum: proj.pn_datum || heuteIso(),
        beauftragung_datum: proj.pn_datum || heuteIso(),
        pn_datum: proj.pn_datum || heuteIso(),
        probenehmer: proj.probenehmer || PROBENEHMER_LISTE[0],
        labor_auswahl: "Nievelt Labor GmbH (Höbersdorf)",
        bauvorhaben_voll: proj.bauvorhaben_voll || "",
        kurzbeschreibung_bv: "",
        auftraggeber_firma: proj.auftraggeber_firma || "",
        bauherr_name: proj.bauherr_name || "",
        anfallsort_plz_ort: proj.anfallsort_plz_ort || "",
        bauwerk_typ: "Flächenbauwerken",
        auffaelligkeiten_text: proj.auffaelligkeiten_text || "---",
        abweichungen_plan_text: proj.abweichungen_plan_text || "---",
        anzahl_ab: Math.max(...abNums),
        gps_im_bericht_drucken: false,
        erkannte_abfallinfo: null,
        gesamtflaeche_m2: Number(proj.gesamtflaeche_m2 || 0),
        gesamtmasse_vorgabe_t: Number(proj.gesamtmasse_vorgabe_t || 0),
        standard_dichte_tm3: Number(proj.standard_dichte_tm3 || 1.8),
        ab_kategorien_basis: proj.ab_kategorien_basis || { "1": AUSHUBKATEGORIEN[0] },
        ab_kategorien_manuell: [],
        aktiver_schurf_idx: Number(proj.aktiver_schurf_idx || 0),
        schuerfe_struktur: proj.schuerfe_struktur || [],
      },
      ab_daten: [],
      haufen_liste: proj.haufen_liste || [],
      df_schuerfe: dfSchuerfe,
      df_gps: dfGps,
      gespeicherte_fotos_meta: fotosMeta,
      lp_formular_daten: null,
    };

    const csvLines = ["schurf_kennung;beschreibung;lat;lon;zeitstempel;maps_link"];
    for (const r of dfGps) {
      csvLines.push([r.schurf_kennung, r.beschreibung, r.lat, r.lon, r.zeitstempel, r.maps_link].map((v) => String(v || "").replace(/;/g, ",")).join(";"));
    }
    return { ordner, jsonStr: JSON.stringify(jsonObj, null, 2), csvStr: "\uFEFF" + csvLines.join("\r\n") + "\r\n" };
  }

  // --- Lokales Speichern in IndexedDB ---
  async function speichereAktivesProjektLokal(markDirty = true) {
    if (!aktivesProjekt || !String(aktivesProjekt.bauvorhaben_voll || "").trim()) return;
    const { wienStr, utcIso } = formatWienUndUtc();
    aktivesProjekt.ordner_name = erzeugeProjektOrdnername(
      aktivesProjekt.bericht_nr,
      aktivesProjekt.bauvorhaben_voll,
      aktivesProjekt.pn_datum
    );
    aktivesProjekt.zuletzt_gespeichert = wienStr;
    aktivesProjekt.zuletzt_gespeichert_utc = utcIso;
    aktivesProjekt.fotoCount = aktiveFotos.length;
    aktivesProjekt.persisted = true;
    if (markDirty) aktivesProjekt.dirty = true;

    await idbPut("projekte", aktivesProjekt);
    localStorage.setItem(LS_OPEN_ID_KEY, aktivesProjekt.id);
    const idx = projekteCache.findIndex((p) => p.id === aktivesProjekt.id);
    if (idx >= 0) projekteCache[idx] = aktivesProjekt;
    else projekteCache.unshift(aktivesProjekt);

    updateHeaderStatus();
    renderSidebarProjects();
  }

  function scheduleLocalSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      speichereAktivesProjektLokal(true).catch(() => {});
    }, 180);
  }

  // --- EXIF-GPS Parser & Bild-Optimierung ---
  function leseExifGpsAusArrayBuffer(buf) {
    try {
      const view = new DataView(buf);
      if (view.byteLength < 12 || view.getUint16(0, false) !== 0xffd8) return null;
      let offset = 2;
      while (offset + 4 < view.byteLength) {
        const marker = view.getUint16(offset, false);
        offset += 2;
        if (marker === 0xffe1) {
          const segLen = view.getUint16(offset, false);
          if (view.getUint32(offset + 2, false) !== 0x45786966) { offset += segLen; continue; }
          const tiffStart = offset + 8;
          const little = view.getUint16(tiffStart, false) === 0x4949;
          const ifd0 = tiffStart + view.getUint32(tiffStart + 4, little);
          const entries = view.getUint16(ifd0, little);
          let gpsIfdOffset = null;
          for (let i = 0; i < entries; i++) {
            const eOff = ifd0 + 2 + i * 12;
            if (view.getUint16(eOff, little) === 0x8825) { gpsIfdOffset = view.getUint32(eOff + 8, little); break; }
          }
          if (!gpsIfdOffset) return null;
          const gpsStart = tiffStart + gpsIfdOffset;
          const gpsEntries = view.getUint16(gpsStart, little);
          let latRef = "N", lonRef = "E", latDms = null, lonDms = null;
          const readRat3 = (valOff) => {
            const base = tiffStart + valOff;
            return [0, 1, 2].map((k) => {
              const num = view.getUint32(base + k * 8, little);
              const den = view.getUint32(base + k * 8 + 4, little);
              return den ? num / den : 0;
            });
          };
          for (let i = 0; i < gpsEntries; i++) {
            const eOff = gpsStart + 2 + i * 12;
            const tag = view.getUint16(eOff, little);
            if (tag === 1) latRef = String.fromCharCode(view.getUint8(eOff + 8));
            else if (tag === 2) latDms = readRat3(view.getUint32(eOff + 8, little));
            else if (tag === 3) lonRef = String.fromCharCode(view.getUint8(eOff + 8));
            else if (tag === 4) lonDms = readRat3(view.getUint32(eOff + 8, little));
          }
          if (!latDms || !lonDms) return null;
          let lat = latDms[0] + latDms[1] / 60 + latDms[2] / 3600;
          let lon = lonDms[0] + lonDms[1] / 60 + lonDms[2] / 3600;
          if (latRef === "S") lat = -lat;
          if (lonRef === "W") lon = -lon;
          if (!isFinite(lat) || !isFinite(lon) || (lat === 0 && lon === 0)) return null;
          return { lat: lat.toFixed(6), lon: lon.toFixed(6) };
        } else if ((marker & 0xff00) !== 0xff00) break;
        else offset += view.getUint16(offset, false);
      }
    } catch (e) {}
    return null;
  }

  function bildDateiZuJpegBlob(fileOrBlob, maxDim = 2000) {
    return new Promise((resolve) => {
      const url = URL.createObjectURL(fileOrBlob);
      const img = new Image();
      img.onload = () => {
        try {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            const r = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * r);
            h = Math.round(h * r);
          }
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          c.getContext("2d").drawImage(img, 0, 0, w, h);
          c.toBlob((blob) => { URL.revokeObjectURL(url); resolve(blob || fileOrBlob); }, "image/jpeg", 0.88);
        } catch (e) {
          URL.revokeObjectURL(url);
          resolve(fileOrBlob);
        }
      };
      img.onerror = () => { URL.revokeObjectURL(url); resolve(fileOrBlob); };
      img.src = url;
    });
  }

  async function fuegeFotoSofortHinzu(blobRaw, origName, exifGps) {
    const ziel = aktuellesFotoZiel();
    if (!aktivesProjekt || !ziel) return;
    const sTag = ziel.tag;
    const targetObj = ziel.obj;
    const beschr = ($("inpFotoBeschr").value || ziel.defaultBeschr).trim();
    const { wienStr } = formatWienUndUtc();

    const jpegBlob = await bildDateiZuJpegBlob(blobRaw);
    const basisClean = bereinigeDateiname((origName || sTag).replace(/\.[^.]+$/, ""), 36);
    const vorhandene = new Set(aktiveFotos.map((f) => f.datei));
    let nr = aktiveFotos.length + 1;
    let dateiName = "";
    while (true) {
      dateiName = `foto_${String(nr).padStart(2, "0")}_${sTag}_${basisClean}.jpg`;
      if (!vorhandene.has(dateiName)) break;
      nr++;
    }

    let finalLat = (exifGps && exifGps.lat) || "";
    let finalLon = (exifGps && exifGps.lon) || "";
    if (!finalLat || !finalLon) {
      const autoGps = await holeGpsFuerFotoAsync(3500);
      if (autoGps && autoGps.lat && autoGps.lon) {
        finalLat = autoGps.lat;
        finalLon = autoGps.lon;
      }
    }
    if (!finalLat || !finalLon) {
      finalLat = (targetObj.lat && String(targetObj.lat).trim()) || "";
      finalLon = (targetObj.lon && String(targetObj.lon).trim()) || "";
    }
    if (finalLat && finalLon) {
      targetObj.lat = finalLat;
      targetObj.lon = finalLon;
      targetObj.gps_text = `${finalLat}, ${finalLon}`;
      aktualisiereAutoGpsStatusAnzeige(targetObj, ziel.label);
    }

    const fotoObj = {
      id: "foto_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      projektId: aktivesProjekt.id,
      datei: dateiName,
      schurf: sTag,
      beschreibung: beschr,
      lat: finalLat,
      lon: finalLon,
      zeitstempel: wienStr.slice(0, 16),
      createdAt: Date.now(),
      blob: jpegBlob,
    };
    await idbPut("fotos", fotoObj);
    aktiveFotos.push(fotoObj);
    await speichereAktivesProjektLokal(true);
    renderSchurfTabs();
    renderSchurfFotos();
  }

  async function verarbeiteAusgewaehlteDateien(fileList) {
    const files = Array.from(fileList || []).filter((f) => f && f.type.startsWith("image/"));
    if (!files.length) return;
    let cnt = 0;
    for (const f of files) {
      try {
        const ab = await f.arrayBuffer();
        await fuegeFotoSofortHinzu(f, f.name, leseExifGpsAusArrayBuffer(ab));
        cnt++;
      } catch (e) {}
    }
    if (cnt > 0) {
      showToast(`✅ ${cnt} Foto(s) sofort automatisch übernommen!`);
      if (navigator.onLine && loadSyncCfg().token) syncProjektNachGitHub(aktivesProjekt, { silent: true });
    }
  }

  // --- Kamera & Zoom ---
  function updateZoomUI() {
    $("zoomValLabel").textContent = camZoom.level.toFixed(1).replace(".", ",") + "×";
    $("zoomModeBadge").textContent = camZoom.digital ? "Digital" : "Optisch";
    const slider = $("zoomSlider");
    slider.min = String(camZoom.min);
    slider.max = String(camZoom.max);
    slider.step = String(camZoom.step);
    slider.value = String(camZoom.level.toFixed(2));
    document.querySelectorAll(".zoom-preset").forEach((btn) => {
      const z = parseFloat(btn.getAttribute("data-zoom"));
      btn.style.display = (z >= camZoom.min - 0.01 && z <= camZoom.max + 0.01) ? "" : "none";
      btn.classList.toggle("aktiv", Math.abs(camZoom.level - z) < 0.08);
    });
    const vid = $("camVideo");
    if (camZoom.digital && camZoom.level > 1.005) {
      vid.style.transform = `scale(${camZoom.level.toFixed(3)})`;
      vid.style.transition = camZoom.pinching ? "none" : "transform 0.08s ease-out";
    } else {
      vid.style.transform = "";
      vid.style.transition = "";
    }
  }

  async function setCamZoom(val, isPinch = false) {
    const clamped = Math.max(camZoom.min, Math.min(camZoom.max, Number(val) || 1.0));
    const rounded = Math.round(clamped * 20) / 20;
    camZoom.level = rounded;
    camZoom.pinching = Boolean(isPinch);
    if (!camZoom.digital && camTrack && camTrack.readyState === "live") {
      try {
        await camTrack.applyConstraints({ advanced: [{ zoom: rounded }] });
        updateZoomUI();
        return;
      } catch (e) {
        camZoom.digital = true;
        camZoom.min = 1.0;
        camZoom.max = 4.0;
        camZoom.step = 0.1;
        camZoom.level = Math.max(1.0, Math.min(4.0, rounded));
      }
    }
    updateZoomUI();
  }

  function stopKamera() {
    if (camStream) {
      camStream.getTracks().forEach((t) => t.stop());
      camStream = null;
      camTrack = null;
    }
    const vid = $("camVideo");
    if (vid) vid.srcObject = null;
    const pnl = $("liveCamPanel");
    if (pnl) pnl.classList.add("hidden");
  }

  async function startKamera() {
    stopKamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast("⚠️ Direkt-Kamera nicht verfügbar – nutze 'Tablet-Kamera-App'.", 3500);
      return;
    }
    const versuche = [
      { video: { facingMode: { exact: "environment" }, zoom: true, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false },
      { video: { facingMode: { exact: "environment" }, width: { ideal: 1920 }, height: { ideal: 1080 } }, audio: false },
      { video: { facingMode: { ideal: "environment" }, zoom: true }, audio: false },
      { video: { facingMode: { ideal: "environment" } }, audio: false },
      { video: true, audio: false },
    ];
    for (const c of versuche) {
      try { camStream = await navigator.mediaDevices.getUserMedia(c); break; } catch (e) {}
    }
    if (!camStream) { showToast("⚠️ Kamera-Zugriff nicht verfügbar.", 3500); return; }
    $("camVideo").srcObject = camStream;
    $("liveCamPanel").classList.remove("hidden");

    const tracks = camStream.getVideoTracks();
    camTrack = tracks.length ? tracks[0] : null;
    camZoom = { level: 1.0, min: 1.0, max: 4.0, step: 0.1, digital: true, pinching: false };
    if (camTrack && typeof camTrack.getCapabilities === "function") {
      try {
        const caps = camTrack.getCapabilities();
        if (caps && caps.zoom && typeof caps.zoom.max === "number" && caps.zoom.max > (Number(caps.zoom.min) || 1) + 0.05) {
          camZoom.digital = false;
          camZoom.min = Math.max(0.5, Number(caps.zoom.min) || 1.0);
          camZoom.max = Math.min(8.0, Number(caps.zoom.max));
          camZoom.step = (caps.zoom.step && caps.zoom.step <= 0.5) ? caps.zoom.step : 0.1;
          const stg = typeof camTrack.getSettings === "function" ? camTrack.getSettings() : {};
          camZoom.level = (typeof stg.zoom === "number" && stg.zoom >= camZoom.min && stg.zoom <= camZoom.max) ? stg.zoom : Math.max(camZoom.min, 1.0);
        }
      } catch (e) {}
    }
    updateZoomUI();
  }

  async function fotoAusLiveKameraAufnehmen() {
    const vid = $("camVideo");
    if (!vid || !vid.videoWidth || !vid.videoHeight) return;
    const vw = vid.videoWidth, vh = vid.videoHeight;
    const c = document.createElement("canvas");
    c.width = vw;
    c.height = vh;
    const ctx = c.getContext("2d");
    if (camZoom.digital && camZoom.level > 1.005) {
      const cw = vw / camZoom.level, ch = vh / camZoom.level;
      ctx.drawImage(vid, (vw - cw) / 2, (vh - ch) / 2, cw, ch, 0, 0, vw, vh);
    } else {
      ctx.drawImage(vid, 0, 0, vw, vh);
    }
    const blob = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.9));
    if (!blob) return;
    const schurf = aktivesProjekt.schuerfe_struktur[aktivesProjekt.aktiver_schurf_idx];
    await fuegeFotoSofortHinzu(blob, `S${schurf.schurf_nr}.jpg`, null);
    showToast(`📸 Foto für Schurf ${schurf.schurf_nr} sofort gespeichert!`);
    if (navigator.onLine && loadSyncCfg().token) syncProjektNachGitHub(aktivesProjekt, { silent: true });
  }

  // --- GitHub Sync ---
  async function gitBlobSha1Hex(uint8) {
    const header = new TextEncoder().encode(`blob ${uint8.byteLength}\0`);
    const combined = new Uint8Array(header.length + uint8.length);
    combined.set(header, 0);
    combined.set(uint8, header.length);
    const hashBuf = await crypto.subtle.digest("SHA-1", combined);
    return Array.from(new Uint8Array(hashBuf)).map((b) => b.toString(16).padStart(2, "0")).join("");
  }

  function uint8ToBase64(uint8) {
    let bin = "";
    for (let i = 0; i < uint8.length; i += 0x8000) bin += String.fromCharCode.apply(null, uint8.subarray(i, i + 0x8000));
    return btoa(bin);
  }

  async function ghReq(cfg, method, endpoint, payload = null) {
    const opts = {
      method,
      headers: {
        Authorization: `Bearer ${cfg.token}`,
        Accept: "application/vnd.github+json",
        "X-GitHub-Api-Version": "2022-11-28",
      },
    };
    if (payload !== null) {
      opts.headers["Content-Type"] = "application/json";
      opts.body = JSON.stringify(payload);
    }
    const resp = await fetch(`https://api.github.com/repos/${cfg.repo}${endpoint}`, opts);
    if (!resp.ok) {
      const txt = await resp.text().catch(() => "");
      if (resp.status === 401) throw new Error("GitHub-Token ungültig (HTTP 401).");
      if (resp.status === 403) throw new Error("Fehlende GitHub-Berechtigung 'Contents: Read and write' (HTTP 403).");
      const err = new Error(`GitHub HTTP ${resp.status}: ${txt.slice(0, 180)}`);
      err.status = resp.status;
      throw err;
    }
    return resp.status === 204 ? {} : await resp.json();
  }

  async function stelleBranchSicher(cfg) {
    try { return (await ghReq(cfg, "GET", `/git/ref/heads/${cfg.branch}`)).object.sha; }
    catch (e) { if (e.status !== 404) throw e; }
    const readme = new TextEncoder().encode("# PRÜFBAU Projekt-Synchronisation\n");
    const bResp = await ghReq(cfg, "POST", "/git/blobs", { content: uint8ToBase64(readme), encoding: "base64" });
    const tResp = await ghReq(cfg, "POST", "/git/trees", { tree: [{ path: "README.md", mode: "100644", type: "blob", sha: bResp.sha }] });
    const cResp = await ghReq(cfg, "POST", "/git/commits", { message: "Initialisiere PRUEFBAU Projekt-Sync Branch", tree: tResp.sha, parents: [] });
    await ghReq(cfg, "POST", "/git/refs", { ref: `refs/heads/${cfg.branch}`, sha: cResp.sha });
    return cResp.sha;
  }

  async function holeRemoteZustand(cfg) {
    const headSha = await stelleBranchSicher(cfg);
    const baseTreeSha = (await ghReq(cfg, "GET", `/git/commits/${headSha}`)).tree.sha;
    const tData = await ghReq(cfg, "GET", `/git/trees/${baseTreeSha}?recursive=1`);
    const blobs = {};
    for (const item of tData.tree || []) {
      if (item.type === "blob" && item.path && item.sha) blobs[item.path] = item.sha;
    }
    return { headSha, baseTreeSha, blobs };
  }

  async function syncProjektNachGitHub(proj, { silent = false } = {}) {
    const cfg = loadSyncCfg();
    if (!cfg.token) {
      if (!silent) { openSidebar(); $("sbTokenExpander").open = true; showToast("⚙️ Bitte zuerst einmalig dein GitHub-Token im Projekt-Manager speichern.", 4000); }
      return false;
    }
    if (!navigator.onLine) {
      if (!silent) showToast("📴 Aktuell offline – Projekt bleibt sicher am Tablet gespeichert.", 3500);
      return false;
    }
    if (syncLaeuft) return false;
    syncLaeuft = true;
    try {
      const fotos = await idbGetFotosForProject(proj.id);
      const { ordner, jsonStr, csvStr } = baueProjektExportDateien(proj, fotos);
      const enc = new TextEncoder();
      const dateien = [
        { gitPath: `Projekte/${ordner}/projektdaten.json`, bytes: enc.encode(jsonStr) },
        { gitPath: `Projekte/${ordner}/schurf_koordinaten.csv`, bytes: enc.encode(csvStr) },
      ];
      for (const f of fotos) {
        dateien.push({ gitPath: `Projekte/${ordner}/fotos/${f.datei}`, bytes: new Uint8Array(await f.blob.arrayBuffer()) });
      }
      for (const d of dateien) d.sha = await gitBlobSha1Hex(d.bytes);

      let hochgeladen = 0;
      for (let attempt = 0; attempt < 3; attempt++) {
        const { headSha, baseTreeSha, blobs } = await holeRemoteZustand(cfg);
        const changed = dateien.filter((d) => blobs[d.gitPath] !== d.sha);
        if (!changed.length) break;
        const treeEntries = [];
        for (const d of changed) {
          const bResp = await ghReq(cfg, "POST", "/git/blobs", { content: uint8ToBase64(d.bytes), encoding: "base64" });
          treeEntries.push({ path: d.gitPath, mode: "100644", type: "blob", sha: bResp.sha });
        }
        const tResp = await ghReq(cfg, "POST", "/git/trees", { base_tree: baseTreeSha, tree: treeEntries });
        const cResp = await ghReq(cfg, "POST", "/git/commits", { message: `Sync Offline-Tablet: ${ordner}`, tree: tResp.sha, parents: [headSha] });
        try {
          await ghReq(cfg, "PATCH", `/git/refs/heads/${cfg.branch}`, { sha: cResp.sha, force: false });
          hochgeladen = changed.length;
          break;
        } catch (ePatch) {
          if (ePatch.status === 422 && attempt < 2) continue;
          throw ePatch;
        }
      }

      const { wienStr } = formatWienUndUtc();
      proj.dirty = false;
      proj.lastSyncedAt = wienStr;
      await idbPut("projekte", proj);
      const idx = projekteCache.findIndex((p) => p.id === proj.id);
      if (idx >= 0) projekteCache[idx] = proj;

      if (!silent) showToast(`☁️ Hochgeladen (${hochgeladen} Datei/en) – in ~1 Min. auch am PC!`);
      updateHeaderStatus();
      renderSidebarProjects();
      renderStartResumeCard();
      return true;
    } catch (err) {
      if (!silent) showToast(`⚠️ Sync-Fehler: ${err.message}`, 4500);
      return false;
    } finally {
      syncLaeuft = false;
    }
  }

  async function syncAlleOffenenProjekte({ silent = false } = {}) {
    const cfg = loadSyncCfg();
    if (!cfg.token) {
      if (!silent) { openSidebar(); $("sbTokenExpander").open = true; showToast("⚙️ Bitte zuerst einmalig dein GitHub-Token speichern.", 4000); }
      return;
    }
    if (!navigator.onLine) {
      if (!silent) showToast("📴 Kein Internet – Projekte bleiben sicher auf dem Tablet.", 3500);
      return;
    }
    const offene = projekteCache.filter((p) => p.dirty);
    if (!offene.length) {
      if (!silent) showToast("✅ Alle Offline-Projekte sind bereits in der Cloud synchronisiert!");
      return;
    }
    if (!silent) showToast(`☁️ Lade ${offene.length} Offline-Projekt(e) hoch...`, 3500);
    let okCount = 0;
    for (const p of offene) {
      if (await syncProjektNachGitHub(p, { silent: true })) okCount++;
    }
    if (okCount > 0) showToast(`✅ ${okCount} Projekt(e) hochgeladen – landen in ~1 Min. im PC-Ordner!`, 4000);
    else if (!silent) showToast("⚠️ Upload fehlgeschlagen – bitte WLAN & GitHub-Token prüfen.", 4000);
  }

  async function loescheProjektAuchInCloud(ordnerName) {
    const cfg = loadSyncCfg();
    if (!cfg.token || !navigator.onLine || !ordnerName) return;
    try {
      const praefix = `Projekte/${ordnerName}/`;
      const { headSha, baseTreeSha, blobs } = await holeRemoteZustand(cfg);
      const toDel = Object.keys(blobs).filter((k) => k.startsWith(praefix));
      let tombstones = {};
      if (blobs[TOMBSTONE_GIT_PATH]) {
        const tb = await ghReq(cfg, "GET", `/git/blobs/${blobs[TOMBSTONE_GIT_PATH]}`);
        try { tombstones = JSON.parse(atob((tb.content || "").replace(/\s+/g, ""))); } catch (e) {}
      }
      tombstones[ordnerName] = new Date().toISOString();
      const tombBlob = await ghReq(cfg, "POST", "/git/blobs", {
        content: uint8ToBase64(new TextEncoder().encode(JSON.stringify(tombstones, null, 2))),
        encoding: "base64",
      });
      const entries = toDel.map((gp) => ({ path: gp, mode: "100644", type: "blob", sha: null }));
      entries.push({ path: TOMBSTONE_GIT_PATH, mode: "100644", type: "blob", sha: tombBlob.sha });
      const tResp = await ghReq(cfg, "POST", "/git/trees", { base_tree: baseTreeSha, tree: entries });
      const cResp = await ghReq(cfg, "POST", "/git/commits", { message: `Loesche Projekt: ${ordnerName}`, tree: tResp.sha, parents: [headSha] });
      await ghReq(cfg, "PATCH", `/git/refs/heads/${cfg.branch}`, { sha: cResp.sha, force: false });
    } catch (e) {}
  }

  // --- Sidebar Steuerung ---
  function openSidebar() {
    $("stSidebar").classList.add("open");
    $("sidebarBackdrop").classList.remove("hidden");
    const cfg = loadSyncCfg();
    $("cfgToken").value = cfg.token;
    $("cfgRepo").value = cfg.repo;
    $("cfgBranch").value = cfg.branch;
    renderSidebarProjects();
  }

  function closeSidebar() {
    $("stSidebar").classList.remove("open");
    $("sidebarBackdrop").classList.add("hidden");
  }

  // --- Status- & View-Rendering ---
  function updateHeaderStatus() {
    const pill = $("netStatusPill");
    const pending = projekteCache.filter((p) => p.dirty).length;
    if (navigator.onLine) {
      pill.className = pending ? "pill pill-pending" : "pill pill-online";
      pill.textContent = pending ? `🟢 Online · ⬆️ ${pending} offen` : "🟢 Online · Synchron";
    } else {
      pill.className = "pill pill-offline";
      pill.textContent = pending ? `🟠 Offline · 💾 ${pending} lokal` : "🟠 Offline-Modus";
    }

    const cfg = loadSyncCfg();
    $("sbSyncStatus").innerHTML = cfg.token
      ? (pending ? `✅ Token aktiv · <strong>${pending} Projekt(e) warten auf Upload</strong>` : "✅ Verbunden mit privatem GitHub-Speicher (<code>projekte-daten</code>).")
      : "⚪ Noch nicht eingerichtet – bitte unten einmalig deinen GitHub-Token speichern.";

    $("topSetupNotice").innerHTML = cfg.token
      ? ""
      : `<div class="st-alert st-alert-info" style="display:flex; align-items:center; justify-content:space-between; gap:10px; flex-wrap:wrap;">
          <span>⚙️ <strong>Einmalige Sync-Einrichtung:</strong> Bitte im Projekt-Manager (links oben <strong>»</strong>) dein GitHub-Token hinterlegen, damit deine Offline-Projekte im Firmen-WLAN automatisch auf deinen PC synchronisiert werden.</span>
          <button type="button" id="btnQuickOpenToken" class="st-btn st-btn-sm">⚙️ Jetzt einrichten</button>
        </div>`;
    const qBtn = $("btnQuickOpenToken");
    if (qBtn) qBtn.addEventListener("click", () => { openSidebar(); $("sbTokenExpander").open = true; });

    if (aktivesProjekt && aktivesProjekt.bauvorhaben_voll) {
      $("sbFolderCaption").innerHTML = `Projektordner:<br><code>Projekte/${escapeHtml(aktivesProjekt.ordner_name)}</code>`;
      const zeit = (aktivesProjekt.zuletzt_gespeichert || "").slice(11);
      const syncTag = aktivesProjekt.dirty ? " · 📴 lokal am Tablet" : " · ☁️ synchronisiert";
      $("topActiveInfo").textContent = `${SACHBEREICH_ICONS[aktiverSachbereich] || "🌱 UMWELTANALYTIK"} · 💾 Gespeichert: ${zeit}${syncTag}`;
    } else if (aktiverSachbereich) {
      $("sbFolderCaption").innerHTML = `Projektordner:<br><code>Projekte/—</code>`;
      $("topActiveInfo").textContent = `Aktiver Sachbereich: ${SACHBEREICH_ICONS[aktiverSachbereich] || aktiverSachbereich}`;
    }
  }

  function renderStartResumeCard() {
    const wrap = $("resumeLastCardWrap");
    const sorted = [...projekteCache].sort((a, b) => (b.zuletzt_gespeichert_utc || "").localeCompare(a.zuletzt_gespeichert_utc || ""));
    if (!sorted.length) { wrap.innerHTML = ""; return; }
    const p = sorted[0];
    const badge = p.dirty ? "📴 Offline gespeichert (wartet auf WLAN)" : "☁️ Synchronisiert";
    wrap.innerHTML = `
      <div class="st-box" style="display:grid; grid-template-columns: 2.6fr 1.2fr; gap:12px; align-items:center;">
        <div>
          <div style="font-weight:700; font-size:15px;">📂 Zuletzt bearbeitetes Projekt: ${escapeHtml(p.bauvorhaben_voll || p.ordner_name)}</div>
          <div class="st-caption" style="margin:3px 0 0;">
            Ordner: <code>${escapeHtml(p.ordner_name)}</code> · Gespeichert: <strong>${escapeHtml(p.zuletzt_gespeichert || "—")}</strong> · ${(p.schuerfe_struktur || []).length} Schurf/Schürfe · ${p.fotoCount || 0} Foto(s) · ${badge}
          </div>
        </div>
        <button type="button" id="btnResumeLast" class="st-btn st-btn-primary st-btn-full">▶️ Projekt fortsetzen</button>
      </div>`;
    $("btnResumeLast").addEventListener("click", () => oeffneProjektNachId(p.id));
  }

  function renderSidebarProjects() {
    const wrap = $("sbProjectSelectWrap");
    const filter = ($("sbSearch").value || "").trim().toLowerCase();
    const list = [...projekteCache]
      .sort((a, b) => (b.zuletzt_gespeichert_utc || "").localeCompare(a.zuletzt_gespeichert_utc || ""))
      .filter((p) => !filter || (p.ordner_name || "").toLowerCase().includes(filter) || (p.bauvorhaben_voll || "").toLowerCase().includes(filter));

    if (!list.length) {
      sbDeleteConfirmId = null;
      wrap.innerHTML = `<div class="st-caption">Keine gespeicherten Projekte gefunden.</div>`;
      return;
    }

    const prevSel = $("sbProjectSelect") ? $("sbProjectSelect").value : (aktivesProjekt && aktivesProjekt.persisted ? aktivesProjekt.id : list[0].id);
    const selVal = list.some((x) => x.id === prevSel) ? prevSel : list[0].id;
    const selObj = list.find((x) => x.id === selVal) || list[0];
    const isDel = sbDeleteConfirmId === selObj.id;

    const opts = list.map((p) => `<option value="${p.id}" ${p.id === selVal ? "selected" : ""}>${p.dirty ? "📴 " : "☁️ "}${escapeHtml(p.ordner_name)}</option>`).join("");
    wrap.innerHTML = `
      <label class="st-label" for="sbProjectSelect">Projekte am Tablet:</label>
      <select id="sbProjectSelect" style="margin-bottom:8px;">${opts}</select>
      <button type="button" id="btnSbLoad" class="st-btn st-btn-full" style="margin-bottom:8px;">📂 Projekt laden &amp; weiterbearbeiten</button>
      <button type="button" id="btnSbDel1" class="st-btn st-btn-full">🗑️ Gewähltes Projekt löschen...</button>
      ${
        isDel
          ? `<div class="st-alert st-alert-err" style="margin-top:8px;">
              <div>⚠️ <strong>Sicherheitsabfrage:</strong><br>Projekt <code>${escapeHtml(selObj.ordner_name)}</code> wirklich dauerhaft löschen (am Tablet &amp; Cloud/PC)?</div>
              <label style="display:flex; align-items:center; gap:8px; margin:8px 0; font-size:13px; cursor:pointer;">
                <input type="checkbox" id="sbDelChk" style="width:18px; height:18px;" />
                Ja, ich bin sicher – unwiderruflich löschen
              </label>
              <div class="grid-2" style="gap:6px;">
                <button type="button" id="btnSbDelFinal" class="st-btn st-btn-primary st-btn-sm" disabled>🗑️ Endgültig</button>
                <button type="button" id="btnSbDelCancel" class="st-btn st-btn-sm">Abbrechen</button>
              </div>
            </div>`
          : ""
      }`;

    $("sbProjectSelect").addEventListener("change", () => { sbDeleteConfirmId = null; renderSidebarProjects(); });
    $("btnSbLoad").addEventListener("click", async () => {
      sbDeleteConfirmId = null;
      await oeffneProjektNachId($("sbProjectSelect").value);
      closeSidebar();
    });
    $("btnSbDel1").addEventListener("click", () => {
      sbDeleteConfirmId = $("sbProjectSelect").value;
      renderSidebarProjects();
    });
    if (isDel) {
      $("sbDelChk").addEventListener("change", () => { $("btnSbDelFinal").disabled = !$("sbDelChk").checked; });
      $("btnSbDelCancel").addEventListener("click", () => { sbDeleteConfirmId = null; renderSidebarProjects(); });
      $("btnSbDelFinal").addEventListener("click", async () => {
        const delId = selObj.id;
        const delOrdner = selObj.ordner_name;
        const wasSynced = !selObj.dirty;
        sbDeleteConfirmId = null;
        await idbDeleteProjectAndFotos(delId);
        projekteCache = projekteCache.filter((x) => x.id !== delId);
        if (localStorage.getItem(LS_OPEN_ID_KEY) === delId) localStorage.removeItem(LS_OPEN_ID_KEY);
        if (aktivesProjekt && aktivesProjekt.id === delId) {
          aktivesProjekt = null;
          aktiveFotos = [];
          aktiverSachbereich = null;
          aktivesVerfahren = null;
          renderView();
        }
        if (wasSynced) await loescheProjektAuchInCloud(delOrdner);
        updateHeaderStatus();
        renderSidebarProjects();
        renderStartResumeCard();
        showToast("🗑️ Projekt dauerhaft gelöscht.");
      });
    }
  }

  function renderVerfahrenGrid() {
    $("verfahrenGrid").innerHTML = UMWELT_VERFAHREN.map((v) => {
      const badge = v.aktiv ? "✅ Aktiv (Offline bereit)" : "🚧 Vorbereitet";
      const btnCls = v.aktiv ? "st-btn st-btn-primary st-btn-full" : "st-btn st-btn-full";
      const btnTxt = v.aktiv ? `🚀 ${v.titel} öffnen` : `📂 ${v.titel} (Vorbereitet)`;
      return `
        <div class="st-box" style="display:flex; flex-direction:column; justify-content:space-between; margin-bottom:0;">
          <div>
            <h4 style="margin:0 0 4px; font-size:17px;">${v.icon} ${escapeHtml(v.titel)}</h4>
            <div class="st-caption"><strong>${escapeHtml(v.norm)}</strong> · ${badge}</div>
            <p style="font-size:14px; margin:8px 0 14px;">${escapeHtml(v.beschreibung)}</p>
          </div>
          <button type="button" class="${btnCls}" data-verf-id="${v.id}">${escapeHtml(btnTxt)}</button>
        </div>`;
    }).join("");

    $("verfahrenGrid").querySelectorAll("[data-verf-id]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const vid = btn.getAttribute("data-verf-id");
        aktivesVerfahren = vid;
        if (vid === "s2126_vor_aushub" && !aktivesProjekt) {
          aktivesProjekt = erzeugeLeeresProjekt("");
          aktiveFotos = [];
        }
        renderView();
      });
    });
  }

  function renderAbKategorien() {
    if (!aktivesProjekt) return;
    const abSet = new Set([1]);
    for (const s of aktivesProjekt.schuerfe_struktur || []) {
      for (const sch of s.schichten || []) {
        const n = parseInt(sch.ab_nr, 10);
        if (n >= 1) abSet.add(n);
      }
    }
    const maxAb = Math.max(...abSet);
    const items = [];
    for (let k = 1; k <= maxAb; k++) {
      const key = String(k);
      if (!aktivesProjekt.ab_kategorien_basis[key]) aktivesProjekt.ab_kategorien_basis[key] = AUSHUBKATEGORIEN[0];
      const opts = AUSHUBKATEGORIEN.map((kat) => `<option value="${escapeHtml(kat)}" ${aktivesProjekt.ab_kategorien_basis[key] === kat ? "selected" : ""}>${escapeHtml(kat)}</option>`).join("");
      items.push(`<div><label class="st-label">Aushubkategorie AB ${k}:</label><select data-ab-kat="${key}">${opts}</select></div>`);
    }
    $("abKategorienArea").innerHTML = `<div class="grid-2">${items.join("")}</div>`;
    $("abKategorienArea").querySelectorAll("[data-ab-kat]").forEach((sel) => {
      sel.addEventListener("change", () => {
        aktivesProjekt.ab_kategorien_basis[sel.getAttribute("data-ab-kat")] = sel.value;
        scheduleLocalSave();
      });
    });
  }

  function renderPlausiWarnings() {
    if (!aktivesProjekt) return;
    const abKlassen = {};
    for (const s of aktivesProjekt.schuerfe_struktur || []) {
      (s.schichten || []).forEach((sch, idx) => {
        const ab = String(sch.ab_nr || "1");
        const eff = ermittleEffektiveBis(s.schichten, idx);
        const erg = berechneSchichtAusgabe(s.schurf_nr, idx, sch, eff.str);
        if (!abKlassen[ab]) abKlassen[ab] = new Set();
        abKlassen[ab].add(erg.boden_klasse);
      });
    }
    const warns = [];
    for (const [ab, set] of Object.entries(abKlassen)) {
      if (set.has("Oberboden") && set.has("Bodenaushubmaterial")) {
        warns.push(`<div class="st-alert st-alert-warn">⚠️ <strong>AB ${escapeHtml(ab)}:</strong> Oberboden (Regelfall A1) und Bodenaushubmaterial (Regelfall A2) sind demselben Aushubbereich zugeordnet. Bitte prüfen!</div>`);
      }
    }
    $("plausiWarnings").innerHTML = warns.join("");
  }

  function renderSchurfTabs() {
    if (!aktivesProjekt) return;
    if (istHaufenModus()) {
      ensureHaufenListeAufProjekt();
      const h = aktivesProjekt.haufen_liste[aktivesProjekt.aktiver_haufen_idx];
      aktualisiereHaufenUndSpJs(h, false);
      const siAkt = Math.min(Math.max(0, aktivesProjekt.aktive_sp_idx || 0), h.analysen_liste.length - 1);
      aktivesProjekt.aktive_sp_idx = siAkt;
      $("btnAddSchurf").textContent = "➕ Weitere Sammelprobe (SP) hinzufügen";
      $("btnDelSchurf").textContent = "➖ Aktive Sammelprobe entfernen";
      $("btnDelSchurf").disabled = h.analysen_liste.length <= 1;
      $("schurfTabs").innerHTML = h.analysen_liste
        .map((sp, idx) => {
          const badge = sp.ist_verunreinigt ? "⚠️ 200t/TM" : "✅ 500t/TM";
          const warnMax = Number(sp.menge_sp_t || 0) > Number(sp.max_sp_t || 2500) ? " ❗>Norm" : "";
          const cls = idx === siAkt ? "st-btn st-btn-primary" : "st-btn";
          return `<button type="button" class="${cls}" data-sel-sp="${idx}">🧪 SP ${sp.sp_nr}: ${escapeHtml(sp.tm_bereich || `SP ${sp.sp_nr}`)} (${sp.menge_sp_t || 0} t · ${badge}${warnMax})</button>`;
        })
        .join("");
      $("schurfTabs").querySelectorAll("[data-sel-sp]").forEach((btn) => {
        btn.addEventListener("click", () => {
          const neuIdx = parseInt(btn.getAttribute("data-sel-sp"), 10) || 0;
          aktivesProjekt.aktive_sp_idx = neuIdx;
          const spZiel = h.analysen_liste[neuIdx];
          if (spZiel && Array.isArray(h.teilmengen)) {
            const firstTmIdx = h.teilmengen.findIndex((t) => Number(t.sp_nr || 1) === spZiel.sp_nr);
            if (firstTmIdx >= 0) aktivesProjekt.aktive_tm_idx = firstTmIdx;
          }
          scheduleLocalSave();
          renderActiveHaufen();
        });
      });
      return;
    }

    $("btnAddSchurf").textContent = "➕ Weiteren Schurf anlegen";
    $("btnDelSchurf").textContent = "🗑️ Aktiven Schurf entfernen";
    const schuerfe = aktivesProjekt.schuerfe_struktur;
    if (aktivesProjekt.aktiver_schurf_idx >= schuerfe.length) aktivesProjekt.aktiver_schurf_idx = schuerfe.length - 1;
    if (aktivesProjekt.aktiver_schurf_idx < 0) aktivesProjekt.aktiver_schurf_idx = 0;

    $("schurfTabs").innerHTML = schuerfe
      .map((s, idx) => {
        const sTag = `S${s.schurf_nr}`;
        const fCnt = aktiveFotos.filter((f) => f.schurf === sTag).length;
        const badge = fCnt ? ` | 📸 ${fCnt}` : "";
        const cls = idx === aktivesProjekt.aktiver_schurf_idx ? "st-btn st-btn-primary" : "st-btn";
        return `<button type="button" class="${cls}" data-sel-schurf="${idx}">⛏️ Schurf ${s.schurf_nr} (${s.schichten.length} Sch.${badge})</button>`;
      })
      .join("");

    $("schurfTabs").querySelectorAll("[data-sel-schurf]").forEach((btn) => {
      btn.addEventListener("click", () => {
        aktivesProjekt.aktiver_schurf_idx = parseInt(btn.getAttribute("data-sel-schurf"), 10);
        scheduleLocalSave();
        renderActiveSchurf();
      });
    });
    $("btnDelSchurf").disabled = schuerfe.length <= 1;
  }

  function renderSchurfFotos() {
    fotoObjectUrls.forEach((u) => URL.revokeObjectURL(u));
    fotoObjectUrls = [];
    const ziel = aktuellesFotoZiel();
    if (!aktivesProjekt || !ziel) return;
    const sTag = ziel.tag;
    const meineFotos = aktiveFotos.filter((f) => f.schurf === sTag);
    const grid = $("schurfFotoGrid");
    if (!meineFotos.length) { grid.innerHTML = ""; return; }
    grid.innerHTML = meineFotos
      .map((f, i) => {
        const url = URL.createObjectURL(f.blob);
        fotoObjectUrls.push(url);
        const gpsBadge = f.lat && f.lon ? `📍 ${f.lat}, ${f.lon}` : "ohne GPS";
        return `
          <div class="foto-card">
            <img src="${url}" alt="${escapeHtml(f.beschreibung)}" />
            <div class="foto-meta">
              <strong>${i + 1}. ${escapeHtml(f.beschreibung)}</strong>
              <span style="color:#64748b;">${escapeHtml(gpsBadge)}</span>
              <button type="button" class="st-btn st-btn-sm" data-del-foto="${f.id}">🗑️ Löschen</button>
            </div>
          </div>`;
      })
      .join("");

    grid.querySelectorAll("[data-del-foto]").forEach((btn) => {
      btn.addEventListener("click", async () => {
        const fid = btn.getAttribute("data-del-foto");
        await idbDelete("fotos", fid);
        aktiveFotos = aktiveFotos.filter((x) => x.id !== fid);
        await speichereAktivesProjektLokal(true);
        renderSchurfTabs();
        renderSchurfFotos();
        showToast("🗑️ Foto gelöscht.");
      });
    });
  }

  function renderTmButtonsHtmlJs(h, tiCur) {
    return h.teilmengen
      .map((t, idx) => {
        const cnt = aktiveFotos.filter((f) => f.schurf === t.tm_nr).length;
        const spTag = `SP ${t.sp_nr || 1}`;
        const cls = idx === tiCur ? "st-btn st-btn-primary st-btn-sm" : "st-btn st-btn-sm";
        return `<button type="button" class="${cls}" data-sel-tm="${idx}">🪣 ${escapeHtml(t.tm_nr)}/${escapeHtml(t.qsp_nr)} (${spTag}${cnt ? ` | 📸 ${cnt}` : ""})</button>`;
      })
      .join("");
  }

  function renderLiveInfoBoxHtmlJs(h, sp) {
    const spTms = h.teilmengen.filter((t) => Number(t.sp_nr || 1) === sp.sp_nr);
    const tmListeKurz = spTms.map((t) => t.tm_nr).join(", ") || "—";
    const normHinw = Number(sp.menge_sp_t || 0) > Number(sp.max_sp_t || 2500)
      ? `<div style="margin-top:6px; color:#9b1c1c; font-weight:700;">⚠️ SP ${sp.sp_nr} überschreitet mit ${sp.menge_sp_t} t das Norm-Maximum von ${sp.max_sp_t} t je Analyse! <button type="button" id="btnSplitSpJs" class="st-btn st-btn-primary st-btn-sm" style="margin-left:6px;">⚡ SP ${sp.sp_nr} automatisch aufteilen</button></div>`
      : (spTms.length > 5
          ? `<div style="margin-top:6px; color:#7c5800; font-weight:600;">⚠️ SP ${sp.sp_nr} sind aktuell ${spTms.length} Teilmengen zugeordnet (ÖNORM S 2127 max. 5 TM je SP).</div>`
          : "");
    const gesamtInfo = h.analysen_liste.length > 1
      ? ` · <strong>Gesamtbaustelle: ${h.menge_t} t</strong> in ${h.analysen_liste.length} Sammelproben`
      : "";
    return `
      📊 <strong>SP ${sp.sp_nr}:</strong> <strong>${spTms.length} Teilmenge(n)</strong> (<code>${escapeHtml(tmListeKurz)}</code>, je ca. ${sp.bm_je_tm_t} t · max. ${sp.max_bm_t} t/TM) · Bodenart: <strong>${escapeHtml(sp.bodenart)}</strong>${gesamtInfo}
      <button type="button" id="btnAutoTmJs" class="st-btn st-btn-sm" style="margin-left:8px;">🔄 Norm-Aufteilung zurücksetzen</button>
      ${normHinw}`;
  }

  function bindInfoBoxEventsJs(h, spIdx, area) {
    const btnAutoTm = area.querySelector("#btnAutoTmJs");
    if (btnAutoTm) {
      btnAutoTm.addEventListener("click", () => {
        aktualisiereHaufenUndSpJs(h, true);
        aktivesProjekt.aktive_tm_idx = Math.min(aktivesProjekt.aktive_tm_idx || 0, h.teilmengen.length - 1);
        scheduleLocalSave();
        renderActiveHaufen();
      });
    }
    const btnSplit = area.querySelector("#btnSplitSpJs");
    if (btnSplit) {
      btnSplit.addEventListener("click", () => {
        teileSpAutomatischAufJs(h, spIdx);
        aktivesProjekt.aktive_tm_idx = 0;
        scheduleLocalSave();
        renderActiveHaufen();
      });
    }
  }

  function bindTmButtonsEventsJs(h, area) {
    area.querySelectorAll("[data-sel-tm]").forEach((btn) => {
      btn.addEventListener("click", () => {
        aktivesProjekt.aktive_tm_idx = parseInt(btn.getAttribute("data-sel-tm"), 10);
        scheduleLocalSave();
        renderActiveHaufen();
      });
    });
  }

  function aktualisiereHaufenLiveInPlace(h, sp, spIdx, area) {
    const prevTmSig = (h.teilmengen || []).map((t) => `${t.tm_nr}:${t.sp_nr}:${t.qsp_nr}`).join("|");
    aktualisiereHaufenUndSpJs(h, false);
    const newTmSig = (h.teilmengen || []).map((t) => `${t.tm_nr}:${t.sp_nr}:${t.qsp_nr}`).join("|");
    if (aktivesProjekt.aktive_tm_idx >= h.teilmengen.length) aktivesProjekt.aktive_tm_idx = Math.max(0, h.teilmengen.length - 1);

    const infoBox = area.querySelector("#hfLiveInfoBox");
    if (infoBox) {
      infoBox.innerHTML = renderLiveInfoBoxHtmlJs(h, sp);
      bindInfoBoxEventsJs(h, spIdx, area);
    }

    const tmHeading = area.querySelector("#hfTmHeading");
    if (tmHeading) {
      tmHeading.textContent = `🪣 Schritt 1c: Teilmengen / qSP (${h.teilmengen.length} Teilmengen, frei zuteilbar auf SP 1..${h.analysen_liste.length}):`;
    }
    if (prevTmSig !== newTmSig) {
      const tmWrap = area.querySelector("#hfTmBtnsWrap");
      if (tmWrap) {
        tmWrap.innerHTML = renderTmButtonsHtmlJs(h, aktivesProjekt.aktive_tm_idx || 0);
        bindTmButtonsEventsJs(h, area);
      }
    }

    const tmAkt = h.teilmengen[aktivesProjekt.aktive_tm_idx || 0];
    if (tmAkt) {
      $("fotoSectionTitle").textContent = `📸 Fotos & Auto-GPS für ${tmAkt.tm_nr} (${tmAkt.qsp_nr}) – SP ${tmAkt.sp_nr || 1}`;
      $("inpFotoBeschr").value = `Material aus Teilmenge ${tmAkt.tm_nr} (${tmAkt.qsp_nr})`;
      aktualisiereAutoGpsStatusAnzeige(tmAkt, `${tmAkt.tm_nr}/${tmAkt.qsp_nr}`);
    }
    renderSchurfTabs();
  }

  function renderActiveHaufen() {
    ensureHaufenListeAufProjekt();
    const hi = aktivesProjekt.aktiver_haufen_idx;
    const h = aktivesProjekt.haufen_liste[hi];
    aktualisiereHaufenUndSpJs(h, false);
    const si = Math.min(Math.max(0, aktivesProjekt.aktive_sp_idx || 0), h.analysen_liste.length - 1);
    aktivesProjekt.aktive_sp_idx = si;
    const sp = h.analysen_liste[si];
    if (aktivesProjekt.aktive_tm_idx >= h.teilmengen.length) aktivesProjekt.aktive_tm_idx = Math.max(0, h.teilmengen.length - 1);

    renderSchurfTabs();
    $("plausiWarnings").innerHTML = "";

    const ti = aktivesProjekt.aktive_tm_idx;
    const tm = h.teilmengen[ti];
    $("fotoSectionTitle").textContent = `📸 Fotos & Auto-GPS für ${tm.tm_nr} (${tm.qsp_nr}) – SP ${tm.sp_nr || 1}`;
    $("inpFotoBeschr").value = `Material aus Teilmenge ${tm.tm_nr} (${tm.qsp_nr})`;
    aktualisiereAutoGpsStatusAnzeige(tm, `${tm.tm_nr}/${tm.qsp_nr}`);

    const mbOpts = MATERIAL_BASIS_S2127.map((m) => `<option value="${escapeHtml(m)}" ${(sp.material_basis || "Bodenaushubmaterial") === m ? "selected" : ""}>${escapeHtml(m)}</option>`).join("");
    const minAOpts = MIN_ANTEIL_S2127.map((o) => `<option value="${escapeHtml(o)}" ${(sp.min_anteil || "keine") === o ? "selected" : ""}>${escapeHtml(o)}</option>`).join("");
    const orgAOpts = ORG_ANTEIL_S2127.map((o) => `<option value="${escapeHtml(o)}" ${(sp.org_anteil || "keine") === o ? "selected" : ""}>${escapeHtml(o)}</option>`).join("");
    const gerOpts = GERUCH_S2127.map((g) => `<option value="${escapeHtml(g)}" ${(sp.geruch_wahl || "unauffällig") === g ? "selected" : ""}>${escapeHtml(g)}</option>`).join("");
    const kontOpts = KONTAM_STATUS_S2127.map((k) => `<option value="${escapeHtml(k)}" ${(sp.kontamination_status || KONTAM_STATUS_S2127[0]) === k ? "selected" : ""}>${escapeHtml(k)}</option>`).join("");
    const gkOpts = GK95_S2127.map((g) => `<option value="${g}" ${Number(sp.gk95_mm) === g ? "selected" : ""}>${g} mm</option>`).join("");

    const minPills = MIN_MAT_S2127.map((m) => `<button type="button" class="multi-pill ${(sp.min_material || []).includes(m) ? "aktiv" : ""}" data-hf-pill="min_material" data-val="${escapeHtml(m)}">${escapeHtml(m)}</button>`).join("");
    const orgPills = ORG_MAT_S2127.map((m) => `<button type="button" class="multi-pill ${(sp.org_material || []).includes(m) ? "aktiv" : ""}" data-hf-pill="org_material" data-val="${escapeHtml(m)}">${escapeHtml(m)}</button>`).join("");
    const kontPills = KONTAM_ARTEN_S2127.map((m) => `<button type="button" class="multi-pill ${(sp.kontamination_arten || []).includes(m) ? "aktiv" : ""}" data-hf-pill="kontamination_arten" data-val="${escapeHtml(m)}">${escapeHtml(m)}</button>`).join("");

    const spSelectOpts = h.analysen_liste
      .map((sItem) => `<option value="${sItem.sp_nr}" ${Number(tm.sp_nr || 1) === sItem.sp_nr ? "selected" : ""}>SP ${sItem.sp_nr} (${escapeHtml(sItem.ist_verunreinigt ? "verunreinigt · 200t/TM" : "sauber · 500t/TM")})</option>`)
      .join("");

    const statusBanner = sp.ist_verunreinigt
      ? `<div class="st-alert st-alert-warn" style="margin:10px 0 0; font-size:13px;">⚠️ <strong>SP ${sp.sp_nr} (ÖNORM S 2127 Pkt. 3.3 &amp; 4.3) – VERUNREINIGT:</strong> ${escapeHtml((sp.gruende || []).join(" · "))}<br/>→ Max. Beurteilungsmaßstab: <strong>200 t/TM</strong> · <strong>max. 1.000 t pro Analyse (1 SP aus 5 TM)</strong></div>`
      : `<div class="st-alert st-alert-ok" style="margin:10px 0 0; font-size:13px;">✅ <strong>SP ${sp.sp_nr} (ÖNORM S 2127 Pkt. 3.3 &amp; 4.3) – NICHT VERUNREINIGT:</strong> anorg. ≤ 5 Vol-%, org. ≤ 1 Vol-%, keine Verunreinigung.<br/>→ Max. Beurteilungsmaßstab: <strong>500 t/TM</strong> · <strong>max. 2.500 t pro Analyse (1 SP aus 5 TM)</strong></div>`;

    const area = $("activeSchurfArea");
    area.innerHTML = `
      <div class="st-box">
        <div style="font-weight:700; font-size:15px; margin-bottom:8px;">📐 Schritt 1a: Masse, Größtkorn &amp; Norm-Aufteilung für <strong>SP ${sp.sp_nr}</strong> (ÖNORM S 2127 Pkt. 4.3 &amp; 7.3.1)</div>
        <div class="grid-4">
          <div><label class="st-label">Masse SP ${sp.sp_nr} [t] (Tonnen):</label><input type="text" value="${escapeHtml(String(sp.menge_sp_t || 0))}" data-hf="menge_sp_t" /></div>
          <div><label class="st-label">Dichte [t/m³]:</label><input type="text" value="${escapeHtml(fmtDezimalDe(sp.dichte_tm3 || 1.8, 1))}" data-hf="dichte_tm3" /></div>
          <div><label class="st-label">Kubatur [m³]:</label><input type="text" value="${escapeHtml(fmtDezimalDe(sp.kubatur_m3 || 0, 1))}" data-hf="kubatur_m3" /></div>
          <div><label class="st-label">Größtkorn GK95 [mm] (steuert Bodenart):</label><select data-hf="gk95_mm">${gkOpts}</select></div>
        </div>
        <div id="hfLiveInfoBox" class="st-alert st-alert-info" style="margin:10px 0 0; font-size:13px;">
          ${renderLiveInfoBoxHtmlJs(h, sp)}
        </div>
      </div>

      <div class="st-box" style="margin-top:10px;">
        <div style="font-weight:700; font-size:15px; margin-bottom:8px;">🔍 Schritt 1b: Materialqualität &amp; Verunreinigungs-Check für <strong>SP ${sp.sp_nr}</strong> (ÖNORM S 2127 Pkt. 3.3)</div>
        <div class="grid-3">
          <div><label class="st-label">Materialart:</label><select data-hf="material_basis">${mbOpts}</select></div>
          <div><label class="st-label">Bodenart (auto aus GK95):</label><input type="text" value="${escapeHtml(sp.bodenart)}" data-hf="bodenart" /></div>
          <div><label class="st-label">Farbe:</label><input type="text" value="${escapeHtml(sp.farbe)}" data-hf="farbe" /></div>
        </div>
        <div class="grid-2" style="margin-top:10px;">
          <div>
            <label class="st-label">Anorg./min. Fremdstoffe (Grenze 5 Vol-%):</label>
            <select data-hf="min_anteil">${minAOpts}</select>
            ${(sp.min_anteil || "keine") !== "keine" ? `<div class="multi-pills">${minPills}</div>` : ""}
          </div>
          <div>
            <label class="st-label">Organische Fremdstoffe (Grenze 1 Vol-%):</label>
            <select data-hf="org_anteil">${orgAOpts}</select>
            ${(sp.org_anteil || "keine") !== "keine" ? `<div class="multi-pills">${orgPills}</div>` : ""}
          </div>
        </div>
        <div class="grid-2" style="margin-top:10px;">
          <div>
            <label class="st-label">Geruch:</label>
            <select data-hf="geruch_wahl">${gerOpts}</select>
            ${sp.geruch_wahl === "Individuelle Eingabe" ? `<input type="text" style="margin-top:6px;" value="${escapeHtml(sp.geruch_freitext || "")}" placeholder="Geruch beschreiben" data-hf="geruch_freitext" />` : ""}
          </div>
          <div>
            <label class="st-label">Verunreinigung / Kontamination (Anhang A.2):</label>
            <select data-hf="kontamination_status">${kontOpts}</select>
          </div>
        </div>
        ${(sp.kontamination_status || KONTAM_STATUS_S2127[0]) !== KONTAM_STATUS_S2127[0] ? `<div style="margin-top:8px;"><label class="st-label">Womit verunreinigt? (Verdachtsparameter):</label><div class="multi-pills">${kontPills}</div><input type="text" style="margin-top:6px;" value="${escapeHtml(sp.kontamination_beschreibung || "")}" placeholder="Nähere Beschreibung der Verunreinigung" data-hf="kontamination_beschreibung" /></div>` : ""}
        ${statusBanner}
      </div>

      <div class="st-box" style="margin-top:10px;">
        <div id="hfTmHeading" style="font-weight:700; font-size:14px; margin-bottom:8px;">🪣 Schritt 1c: Teilmengen / qSP (${h.teilmengen.length} Teilmengen, frei zuteilbar auf SP 1..${h.analysen_liste.length}):</div>
        <div style="display:flex; gap:8px; flex-wrap:wrap; margin-bottom:8px;">
          <button type="button" id="btnAddTmJs" class="st-btn st-btn-sm">➕ Weitere Teilmenge (TM) hinzufügen</button>
          <button type="button" id="btnDelTmJs" class="st-btn st-btn-sm" ${h.teilmengen.length <= 1 ? "disabled" : ""}>➖ Letzte TM entfernen</button>
        </div>
        <div id="hfTmBtnsWrap" style="display:flex; flex-wrap:wrap; gap:6px; margin-bottom:10px;">${renderTmButtonsHtmlJs(h, ti)}</div>
        <div class="grid-4">
          <div><label class="st-label">Zuordnung Sammelprobe:</label><select id="selTmSpZuordnung">${spSelectOpts}</select></div>
          <div><label class="st-label">Tiefenstufe ${escapeHtml(tm.tm_nr)} [m]:</label><input type="text" value="${escapeHtml(tm.tiefenstufe || "")}" data-tm="tiefenstufe" /></div>
          <div><label class="st-label">qSP-Bezeichnung:</label><input type="text" value="${escapeHtml(tm.qsp_nr || "")}" data-tm="qsp_nr" /></div>
          <div><label class="st-label">Anmerkung ${escapeHtml(tm.tm_nr)}:</label><input type="text" value="${escapeHtml(tm.anmerkung || "")}" data-tm="anmerkung" /></div>
        </div>
      </div>
    `;

    bindInfoBoxEventsJs(h, si, area);
    bindTmButtonsEventsJs(h, area);

    area.querySelectorAll("[data-hf]").forEach((el) => {
      el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => {
        const f = el.getAttribute("data-hf");
        if (f === "menge_sp_t") {
          sp._lastEdited = "tonnen";
          const val = parseZahlDe(el.value);
          if (val !== null && val > 0) {
            sp.menge_sp_t = Math.max(1, Math.round(val));
            const d = Math.max(0.2, Number(sp.dichte_tm3) || 1.8);
            sp.kubatur_m3 = Math.round((sp.menge_sp_t / d) * 10) / 10;
            const kubEl = area.querySelector('[data-hf="kubatur_m3"]');
            if (kubEl) kubEl.value = fmtDezimalDe(sp.kubatur_m3, 1);
            aktualisiereHaufenLiveInPlace(h, sp, si, area);
            scheduleLocalSave();
          }
        } else if (f === "kubatur_m3") {
          sp._lastEdited = "kubatur";
          const val = parseZahlDe(el.value);
          if (val !== null && val >= 0) {
            sp.kubatur_m3 = Math.round(val * 10) / 10;
            const d = Math.max(0.2, Number(sp.dichte_tm3) || 1.8);
            sp.menge_sp_t = Math.max(1, Math.round(sp.kubatur_m3 * d));
            const mtEl = area.querySelector('[data-hf="menge_sp_t"]');
            if (mtEl) mtEl.value = String(sp.menge_sp_t);
            aktualisiereHaufenLiveInPlace(h, sp, si, area);
            scheduleLocalSave();
          }
        } else if (f === "dichte_tm3") {
          const val = parseZahlDe(el.value);
          if (val !== null && val >= 0.2 && val <= 5.0) {
            sp.dichte_tm3 = val;
            if ((sp._lastEdited || "tonnen") === "kubatur") {
              sp.menge_sp_t = Math.max(1, Math.round((Number(sp.kubatur_m3) || 0) * val));
              const mtEl = area.querySelector('[data-hf="menge_sp_t"]');
              if (mtEl) mtEl.value = String(sp.menge_sp_t);
            } else {
              sp.kubatur_m3 = Math.round(((Number(sp.menge_sp_t) || 0) / val) * 10) / 10;
              const kubEl = area.querySelector('[data-hf="kubatur_m3"]');
              if (kubEl) kubEl.value = fmtDezimalDe(sp.kubatur_m3, 1);
            }
            aktualisiereHaufenLiveInPlace(h, sp, si, area);
            scheduleLocalSave();
          }
        } else if (f === "gk95_mm") {
          sp.gk95_mm = parseInt(el.value, 10) || 63;
          sp.bodenart = bodenartAusGk95Js(sp.gk95_mm);
          aktualisiereHaufenUndSpJs(h, false);
          scheduleLocalSave();
          renderActiveHaufen();
        } else {
          sp[f] = el.value;
          scheduleLocalSave();
          if (el.tagName === "SELECT" && ["material_basis", "min_anteil", "org_anteil", "geruch_wahl", "kontamination_status"].includes(f)) {
            aktualisiereHaufenUndSpJs(h, false);
            renderActiveHaufen();
          } else if (f === "bodenart") {
            aktualisiereHaufenLiveInPlace(h, sp, si, area);
          } else {
            aktualisiereHaufenUndSpJs(h, false);
          }
        }
      });
    });

    area.querySelectorAll("[data-hf-pill]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const field = btn.getAttribute("data-hf-pill");
        const val = btn.getAttribute("data-val");
        if (!Array.isArray(sp[field])) sp[field] = [];
        const pos = sp[field].indexOf(val);
        if (pos >= 0) sp[field].splice(pos, 1); else sp[field].push(val);
        aktualisiereHaufenUndSpJs(h, false);
        scheduleLocalSave();
        renderActiveHaufen();
      });
    });

    const selTmSp = area.querySelector("#selTmSpZuordnung");
    if (selTmSp) {
      selTmSp.addEventListener("change", () => {
        tm.sp_nr = parseInt(selTmSp.value, 10) || 1;
        h.tm_manuell = true;
        aktualisiereHaufenUndSpJs(h, false);
        scheduleLocalSave();
        renderActiveHaufen();
      });
    }

    const btnAddTm = area.querySelector("#btnAddTmJs");
    if (btnAddTm) {
      btnAddTm.addEventListener("click", () => {
        const nr = naechsteFreieTmNrJs(h);
        h.teilmengen.push({
          tm_nr: `TM${nr}`,
          qsp_nr: `T${nr}`,
          sp_nr: sp.sp_nr,
          tiefenstufe: h.tiefenstufe_gesamt || "ca. 0,0 bis 3,0",
          anmerkung: "",
          lat: "",
          lon: "",
          gps_text: "",
        });
        h.tm_manuell = true;
        aktivesProjekt.aktive_tm_idx = h.teilmengen.length - 1;
        aktualisiereHaufenUndSpJs(h, false);
        scheduleLocalSave();
        renderActiveHaufen();
      });
    }

    const btnDelTm = area.querySelector("#btnDelTmJs");
    if (btnDelTm) {
      btnDelTm.addEventListener("click", () => {
        if (h.teilmengen.length <= 1) return;
        h.teilmengen.pop();
        h.tm_manuell = true;
        if (aktivesProjekt.aktive_tm_idx >= h.teilmengen.length) aktivesProjekt.aktive_tm_idx = h.teilmengen.length - 1;
        aktualisiereHaufenUndSpJs(h, false);
        scheduleLocalSave();
        renderActiveHaufen();
      });
    }

    area.querySelectorAll("[data-tm]").forEach((el) => {
      el.addEventListener("input", () => {
        tm[el.getAttribute("data-tm")] = el.value;
        aktualisiereHaufenUndSpJs(h, false);
        renderSchurfTabs();
        scheduleLocalSave();
      });
    });

    renderSchurfFotos();
  }

  function renderActiveSchurf() {
    if (!aktivesProjekt) return;
    if (istHaufenModus()) {
      renderActiveHaufen();
      return;
    }
    renderSchurfTabs();
    renderAbKategorien();
    renderPlausiWarnings();

    const schurf = aktivesProjekt.schuerfe_struktur[aktivesProjekt.aktiver_schurf_idx];
    const sNr = schurf.schurf_nr;
    $("fotoSectionTitle").textContent = `📸 Fotos & Auto-GPS für Schurf ${sNr}`;
    $("inpFotoBeschr").value = `Schurf ${sNr}`;
    aktualisiereAutoGpsStatusAnzeige(schurf, `Schurf ${sNr}`);

    const area = $("activeSchurfArea");
    const blocks = schurf.schichten.map((sch, idx) => {
      const buchst = String.fromCharCode(97 + idx);
      const eff = ermittleEffektiveBis(schurf.schichten, idx);
      const vNum = parseZahlDe(sch.von);
      let dickeTxt = "⚠️ Tiefe bis [m] eintragen (für Kubatur/Masse)";
      if (vNum !== null && eff.val !== null && eff.val > vNum) {
        dickeTxt = `Mächtigkeit: <strong>${fmtDezimalDe(eff.val - vNum, 2)} m</strong>${eff.auto ? ` (bis auto aus Schicht ${idx + 2}: ${eff.str} m)` : ""}`;
      }
      const gkOpts = PERZENTILKORN_OPTIONEN.map((g) => `<option value="${g}" ${Number(sch.gk95) === g ? "selected" : ""}>${g} mm</option>`).join("");
      const abOpts = AB_OPTIONEN.map((a) => `<option value="${a}" ${String(sch.ab_nr) === a ? "selected" : ""}>${a}</option>`).join("");
      const farbeOpts = (cur) => FARBEN_OPTIONEN.map((f) => `<option value="${f}" ${cur === f ? "selected" : ""}>${f || "—"}</option>`).join("");
      const gerOpts = GERUCH_OPTIONEN.map((g) => `<option value="${g}" ${sch.geruch_wahl === g ? "selected" : ""}>${g}</option>`).join("");
      const minAOpts = MIN_ANTEIL_OPTIONEN.map((o) => `<option value="${o}" ${sch.min_anteil === o ? "selected" : ""}>${o}</option>`).join("");
      const orgAOpts = ORG_ANTEIL_OPTIONEN.map((o) => `<option value="${o}" ${sch.org_anteil === o ? "selected" : ""}>${o}</option>`).join("");
      const minPills = MIN_MATERIAL_OPTIONEN.map((m) => `<button type="button" class="multi-pill ${(sch.min_material || []).includes(m) ? "aktiv" : ""}" data-s-idx="${idx}" data-pill-field="min_material" data-pill-val="${m}">${m}</button>`).join("");
      const orgPills = ORG_MATERIAL_OPTIONEN.map((m) => `<button type="button" class="multi-pill ${(sch.org_material || []).includes(m) ? "aktiv" : ""}" data-s-idx="${idx}" data-pill-field="org_material" data-pill-val="${m}">${m}</button>`).join("");

      const bodenSel = idx === 0
        ? `<div><label class="st-label">Bodenart (Schicht 1):</label><select data-s-idx="${idx}" data-field="schicht1_boden"><option value="Oberboden" ${sch.schicht1_boden === "Oberboden" ? "selected" : ""}>Oberboden (A1)</option><option value="Bodenaushubmaterial" ${sch.schicht1_boden === "Bodenaushubmaterial" ? "selected" : ""}>Bodenaushubmaterial (A2)</option></select></div>`
        : `<div><label class="st-label">Bodenart:</label><input type="text" value="Bodenaushubmaterial" disabled /></div>`;

      return `
        <div class="st-box">
          <div style="display:flex; align-items:center; justify-content:space-between; gap:8px; flex-wrap:wrap; margin-bottom:10px;">
            <div style="font-weight:700; font-size:15px;">🔹 Schurf ${sNr} – Schicht ${idx + 1} (<code>${sNr}${buchst}</code>) — <span style="font-weight:500; color:#475569;">${dickeTxt}</span></div>
            ${schurf.schichten.length > 1 ? `<button type="button" class="st-btn st-btn-sm" data-del-schicht="${idx}">🗑️ Schicht entfernen</button>` : ""}
          </div>
          <div class="grid-5">
            <div><label class="st-label">Tiefe von [m]:</label><input type="text" value="${escapeHtml(sch.von)}" data-s-idx="${idx}" data-field="von" /></div>
            <div><label class="st-label">Tiefe bis [m]:</label><input type="text" value="${escapeHtml(sch.bis)}" placeholder="${eff.auto ? "auto: " + eff.str : "z. B. 0,30"}" data-s-idx="${idx}" data-field="bis" /></div>
            <div><label class="st-label">Größtkorn 95%-Perzentil [mm]:</label><select data-s-idx="${idx}" data-field="gk95">${gkOpts}</select></div>
            <div><label class="st-label">Bez. qual. Stichprobe:</label><input type="text" value="${escapeHtml(sch.qsp_nr)}" data-s-idx="${idx}" data-field="qsp_nr" /></div>
            <div><label class="st-label">Aushubbereich:</label><select data-s-idx="${idx}" data-field="ab_nr">${abOpts}</select></div>
          </div>
          <div class="grid-5" style="margin-top:10px;">
            <div><label class="st-label">Farbe 1 (Hauptfarbe):</label><select data-s-idx="${idx}" data-field="farbe1">${farbeOpts(sch.farbe1)}</select></div>
            <div><label class="st-label">Farbe 2 (optional):</label><select data-s-idx="${idx}" data-field="farbe2">${farbeOpts(sch.farbe2)}</select></div>
            <div><label class="st-label">Farbe 3 (optional):</label><select data-s-idx="${idx}" data-field="farbe3">${farbeOpts(sch.farbe3)}</select></div>
            <div><label class="st-label">Geruch:</label><select data-s-idx="${idx}" data-field="geruch_wahl">${gerOpts}</select></div>
            ${bodenSel}
          </div>
          ${sch.geruch_wahl === "Individuelle Eingabe" ? `<div style="margin-top:10px;"><label class="st-label">Geruch (eigene Angabe):</label><input type="text" value="${escapeHtml(sch.geruch_freitext)}" data-s-idx="${idx}" data-field="geruch_freitext" placeholder="z. B. leicht modrig" /></div>` : ""}
          <div class="grid-2" style="margin-top:10px;">
            <div>
              <label class="st-label">Mineralische Fremdstoffe (Anteil):</label>
              <select data-s-idx="${idx}" data-field="min_anteil">${minAOpts}</select>
              ${sch.min_anteil !== "keine" ? `<div class="multi-pills">${minPills}</div>` : ""}
            </div>
            <div>
              <label class="st-label">Organische Fremdstoffe (Anteil):</label>
              <select data-s-idx="${idx}" data-field="org_anteil">${orgAOpts}</select>
              ${sch.org_anteil !== "keine" ? `<div class="multi-pills">${orgPills}</div>` : ""}
            </div>
          </div>
        </div>`;
    });

    area.innerHTML = blocks.join("") + `<button type="button" id="btnAddSchicht" class="st-btn st-btn-full">➕ Weitere Schicht in Schurf ${sNr} hinzufügen</button>`;

    area.querySelectorAll("[data-field]").forEach((el) => {
      el.addEventListener(el.tagName === "SELECT" ? "change" : "input", () => {
        const idx = parseInt(el.getAttribute("data-s-idx"), 10);
        const field = el.getAttribute("data-field");
        schurf.schichten[idx][field] = field === "gk95" ? parseInt(el.value, 10) : el.value;
        scheduleLocalSave();
        if (["geruch_wahl", "min_anteil", "org_anteil", "ab_nr", "schicht1_boden"].includes(field)) renderActiveSchurf();
        else renderPlausiWarnings();
      });
    });

    area.querySelectorAll("[data-pill-field]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.getAttribute("data-s-idx"), 10);
        const field = btn.getAttribute("data-pill-field");
        const val = btn.getAttribute("data-pill-val");
        const arr = schurf.schichten[idx][field] || [];
        const pos = arr.indexOf(val);
        if (pos >= 0) arr.splice(pos, 1); else arr.push(val);
        schurf.schichten[idx][field] = arr;
        btn.classList.toggle("aktiv", pos < 0);
        scheduleLocalSave();
      });
    });

    area.querySelectorAll("[data-del-schicht]").forEach((btn) => {
      btn.addEventListener("click", () => {
        schurf.schichten.splice(parseInt(btn.getAttribute("data-del-schicht"), 10), 1);
        scheduleLocalSave();
        renderActiveSchurf();
      });
    });

    $("btnAddSchicht").addEventListener("click", () => {
      const letzte = schurf.schichten[schurf.schichten.length - 1];
      const nextVon = (letzte && String(letzte.bis || "").trim()) || "0,30";
      schurf.schichten.push(erzeugeNeueSchicht(sNr, schurf.schichten.length, nextVon));
      scheduleLocalSave();
      renderActiveSchurf();
    });

    renderSchurfFotos();
  }

  function syncBauvorhabenGate() {
    if (!aktivesProjekt) return;
    const hatBv = Boolean(String(aktivesProjekt.bauvorhaben_voll || "").trim());
    $("bvGateWarning").classList.toggle("hidden", hatBv);
    $("s2126UnlockedArea").classList.toggle("hidden", !hatBv);
    if (hatBv) renderActiveSchurf();
  }

  function fuelleS2126Felder() {
    if (!aktivesProjekt) return;
    $("inpBauvorhaben").value = aktivesProjekt.bauvorhaben_voll || "";
    $("inpFlaeche").value = aktivesProjekt.gesamtflaeche_m2 ? String(aktivesProjekt.gesamtflaeche_m2) : "0";
    $("inpMasse").value = aktivesProjekt.gesamtmasse_vorgabe_t ? String(aktivesProjekt.gesamtmasse_vorgabe_t) : "0";
    $("inpDichte").value = fmtDezimalDe(aktivesProjekt.standard_dichte_tm3 || 1.8, 1);
    $("inpAuffaelligkeiten").value = aktivesProjekt.auffaelligkeiten_text || "---";
    $("inpAbweichungen").value = aktivesProjekt.abweichungen_plan_text || "---";
    $("inpBerichtNr").value = aktivesProjekt.bericht_nr || "";
    $("inpAuftragsNr").value = aktivesProjekt.auftragsnummer || "";
    $("inpPnDatum").value = aktivesProjekt.pn_datum || heuteIso();
    $("selProbenehmer").value = aktivesProjekt.probenehmer || PROBENEHMER_LISTE[0];
    $("inpAuftraggeber").value = aktivesProjekt.auftraggeber_firma || "";
    $("inpBauherr").value = aktivesProjekt.bauherr_name || "";
    $("inpAnfallsort").value = aktivesProjekt.anfallsort_plz_ort || "";
    aktualisiereGpsLeise();
    syncBauvorhabenGate();
  }

  function renderView() {
    stopKamera();
    const istStart = !aktiverSachbereich;
    $("viewStart").classList.toggle("hidden", !istStart);
    $("viewWorkspace").classList.toggle("hidden", istStart);

    if (istStart) {
      renderStartResumeCard();
    } else {
      $("subViewVerfahren").classList.add("hidden");
      $("subViewS2126").classList.add("hidden");
      $("subViewOther").classList.add("hidden");

      if (aktiverSachbereich === "UMWELTANALYTIK") {
        if (!aktivesVerfahren) {
          $("subViewVerfahren").classList.remove("hidden");
          renderVerfahrenGrid();
        } else if (aktivesVerfahren === "s2126_vor_aushub" || aktivesVerfahren === "s2127_nach_aushub") {
          if (!aktivesProjekt) { aktivesProjekt = erzeugeLeeresProjekt(""); aktiveFotos = []; }
          aktivesProjekt.aktives_umwelt_verfahren = aktivesVerfahren;
          if (aktivesVerfahren === "s2127_nach_aushub") {
            $("procTitle").textContent = "⛰️ Umweltanalytik – Nach Aushub / Haufwerk";
            $("procNorm").innerHTML = "Norm / Verfahren: <strong>ÖNORM S 2127 | UV 1.3 | DVO 2008 &amp; BAWP 2023</strong>";
            $("sec1Heading").textContent = "⛰️ 1. Haufwerks- & Teilmengen-Dokumentation (ÖNORM S 2127), Direkt-Kamera & GPS";
            $("s2126BasisDetails").classList.add("hidden");
          } else {
            $("procTitle").textContent = "⛏️ Umweltanalytik – Vor Aushub (In-situ)";
            $("procNorm").innerHTML = "Norm / Verfahren: <strong>ÖNORM S 2126 | UV 1.2 | DVO 2008 &amp; BAWP 2023</strong>";
            $("sec1Heading").textContent = "🪨 1. Schurfdokumentation, Auto-Formular C, Direkt-Kamera & GIS-Lageplan";
            $("s2126BasisDetails").classList.remove("hidden");
          }
          $("subViewS2126").classList.remove("hidden");
          fuelleS2126Felder();
        } else {
          const vObj = UMWELT_VERFAHREN.find((x) => x.id === aktivesVerfahren);
          $("otherInfoText").innerHTML = `🚧 Das Modul <strong>${escapeHtml(vObj ? vObj.titel : aktivesVerfahren)}</strong> ist vorbereitet. Nutze im Offline-Außendienst aktuell <strong>⛏️ Vor Aushub (In-situ)</strong>.`;
          $("subViewOther").classList.remove("hidden");
        }
      } else {
        $("otherInfoText").innerHTML = `🚧 Im Offline-Außendienst ist aktuell <strong>🌱 UMWELTANALYTIK → Vor Aushub (In-situ)</strong> vollständig offline-fähig. Für <strong>${escapeHtml(aktiverSachbereich)}</strong> nutze bitte im Büro/WLAN die Haupt-App.`;
        $("subViewOther").classList.remove("hidden");
      }
    }
    updateHeaderStatus();
    renderSidebarProjects();
  }

  async function oeffneProjektNachId(projektId) {
    const p = projekteCache.find((x) => x.id === projektId);
    if (!p) return;
    aktivesProjekt = p;
    aktiveFotos = await idbGetFotosForProject(p.id);
    aktiverSachbereich = "UMWELTANALYTIK";
    aktivesVerfahren = p.aktives_umwelt_verfahren || "s2126_vor_aushub";
    localStorage.setItem(LS_OPEN_ID_KEY, p.id);
    renderView();
  }

  function bindePinchZoom() {
    const vid = $("camVideo");
    if (!vid) return;
    let startDist = 0, startZ = 1.0;
    const dist2 = (t1, t2) => Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);
    vid.addEventListener("touchstart", (e) => {
      if (e.touches && e.touches.length === 2) { startDist = dist2(e.touches[0], e.touches[1]); startZ = camZoom.level; camZoom.pinching = true; }
    }, { passive: true });
    vid.addEventListener("touchmove", (e) => {
      if (e.touches && e.touches.length === 2 && startDist > 10) { e.preventDefault(); setCamZoom(startZ * (dist2(e.touches[0], e.touches[1]) / startDist), true); }
    }, { passive: false });
    vid.addEventListener("touchend", () => { if (camZoom.pinching) { camZoom.pinching = false; updateZoomUI(); } }, { passive: true });
  }

  async function init() {
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("./sw.js").catch(() => {});
    $("selProbenehmer").innerHTML = PROBENEHMER_LISTE.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join("");

    db = await openDB();
    projekteCache = await idbGetAll("projekte");

    // Sidebar Events
    $("btnOpenSidebar").addEventListener("click", openSidebar);
    $("btnCloseSidebar").addEventListener("click", closeSidebar);
    $("sidebarBackdrop").addEventListener("click", closeSidebar);
    $("sbSearch").addEventListener("input", renderSidebarProjects);

    $("btnSbSave").addEventListener("click", async () => {
      if (!aktivesProjekt || !String(aktivesProjekt.bauvorhaben_voll || "").trim()) {
        showToast("🔒 Bitte zuerst ein Bauvorhaben eintragen.", 3000);
        return;
      }
      await speichereAktivesProjektLokal(true);
      showToast("💾 Projekt lokal gespeichert!");
      if (navigator.onLine && loadSyncCfg().token) await syncProjektNachGitHub(aktivesProjekt, { silent: false });
    });

    $("btnSbNew").addEventListener("click", () => {
      aktivesProjekt = null;
      aktiveFotos = [];
      aktiverSachbereich = null;
      aktivesVerfahren = null;
      localStorage.removeItem(LS_OPEN_ID_KEY);
      closeSidebar();
      renderView();
    });

    $("btnSbSyncAll").addEventListener("click", () => syncAlleOffenenProjekte({ silent: false }));
    $("btnHeaderSync").addEventListener("click", () => syncAlleOffenenProjekte({ silent: false }));

    $("btnSaveCfg").addEventListener("click", () => {
      saveSyncCfg({
        token: $("cfgToken").value.trim(),
        repo: $("cfgRepo").value.trim() || "konstantinkotrasch-sys/pruefbau-app",
        branch: $("cfgBranch").value.trim() || "projekte-daten",
      });
      $("cfgStatusMsg").innerHTML = `<div class="st-alert st-alert-ok">✅ Token lokal am Tablet gespeichert!</div>`;
      updateHeaderStatus();
    });

    $("btnTestCfg").addEventListener("click", async () => {
      const cfg = {
        token: $("cfgToken").value.trim(),
        repo: $("cfgRepo").value.trim() || "konstantinkotrasch-sys/pruefbau-app",
        branch: $("cfgBranch").value.trim() || "projekte-daten",
      };
      saveSyncCfg(cfg);
      $("cfgStatusMsg").innerHTML = `<div class="st-alert st-alert-info">⏳ Prüfe Verbindung...</div>`;
      try {
        const repoInfo = await ghReq(cfg, "GET", "");
        await stelleBranchSicher(cfg);
        $("cfgStatusMsg").innerHTML = `<div class="st-alert st-alert-ok">✅ Verbunden mit <strong>${escapeHtml(repoInfo.full_name)}</strong> (Branch: <code>${escapeHtml(cfg.branch)}</code>).</div>`;
        updateHeaderStatus();
      } catch (e) {
        $("cfgStatusMsg").innerHTML = `<div class="st-alert st-alert-err">❌ ${escapeHtml(e.message)}</div>`;
      }
    });

    // Startseite: 5 Sachbereich-Buttons
    $("sachbereichGrid").querySelectorAll("[data-sb]").forEach((btn) => {
      btn.addEventListener("click", () => {
        aktiverSachbereich = btn.getAttribute("data-sb");
        aktivesVerfahren = null;
        aktivesProjekt = null;
        aktiveFotos = [];
        localStorage.removeItem(LS_OPEN_ID_KEY);
        renderView();
      });
    });

    // Workspace Top-Bar
    $("btnBackToStart").addEventListener("click", async () => {
      if (aktivesProjekt && aktivesProjekt.bauvorhaben_voll) await speichereAktivesProjektLokal(false);
      aktiverSachbereich = null;
      aktivesVerfahren = null;
      localStorage.removeItem(LS_OPEN_ID_KEY);
      renderView();
    });

    $("btnSwitchVerfahren").addEventListener("click", async () => {
      if (aktivesProjekt && aktivesProjekt.bauvorhaben_voll) await speichereAktivesProjektLokal(false);
      aktivesVerfahren = null;
      renderView();
    });

    const handleExplicitSaveAndSync = async () => {
      if (!aktivesProjekt || !String(aktivesProjekt.bauvorhaben_voll || "").trim()) {
        showToast("🔒 Bitte zuerst das Bauvorhaben eintragen!", 3000);
        return;
      }
      await speichereAktivesProjektLokal(true);
      if (navigator.onLine && loadSyncCfg().token) {
        await syncProjektNachGitHub(aktivesProjekt, { silent: false });
      } else {
        showToast("💾 Lokal am Tablet gespeichert (wird im WLAN automatisch hochgeladen)!");
      }
    };
    $("btnQuickSave").addEventListener("click", handleExplicitSaveAndSync);
    $("btnBottomSave").addEventListener("click", async () => {
      await speichereAktivesProjektLokal(true);
      showToast("💾 Projekt lokal am Tablet gespeichert!");
    });
    $("btnBottomSync").addEventListener("click", handleExplicitSaveAndSync);

    // Pflichtfeld Bauvorhaben + Weiter-Button
    const bestaetigeBauvorhaben = async () => {
      if (!aktivesProjekt) return;
      aktivesProjekt.bauvorhaben_voll = $("inpBauvorhaben").value.trim();
      if (!aktivesProjekt.bauvorhaben_voll) {
        showToast("🔒 Bitte zuerst das Bauvorhaben eintragen!", 3000);
        $("inpBauvorhaben").focus();
        syncBauvorhabenGate();
        return;
      }
      await speichereAktivesProjektLokal(true);
      syncBauvorhabenGate();
    };
    $("btnBvWeiter").addEventListener("click", bestaetigeBauvorhaben);
    $("inpBauvorhaben").addEventListener("keydown", (e) => { if (e.key === "Enter") bestaetigeBauvorhaben(); });
    $("inpBauvorhaben").addEventListener("input", () => {
      if (!aktivesProjekt) return;
      aktivesProjekt.bauvorhaben_voll = $("inpBauvorhaben").value;
      if (aktivesProjekt.bauvorhaben_voll.trim()) {
        scheduleLocalSave();
        if ($("s2126UnlockedArea").classList.contains("hidden")) syncBauvorhabenGate();
      }
    });

    // Weitere Felder binden
    const bindField = (id, key, isNum = false) => {
      const el = $(id);
      el.addEventListener(el.tagName === "SELECT" || el.type === "date" ? "change" : "input", () => {
        if (!aktivesProjekt) return;
        aktivesProjekt[key] = isNum ? (parseZahlDe(el.value) ?? 0) : el.value;
        scheduleLocalSave();
      });
    };
    bindField("inpFlaeche", "gesamtflaeche_m2", true);
    bindField("inpMasse", "gesamtmasse_vorgabe_t", true);
    bindField("inpDichte", "standard_dichte_tm3", true);
    bindField("inpAuffaelligkeiten", "auffaelligkeiten_text");
    bindField("inpAbweichungen", "abweichungen_plan_text");
    bindField("inpBerichtNr", "bericht_nr");
    bindField("inpAuftragsNr", "auftragsnummer");
    bindField("inpPnDatum", "pn_datum");
    bindField("selProbenehmer", "probenehmer");
    bindField("inpAuftraggeber", "auftraggeber_firma");
    bindField("inpBauherr", "bauherr_name");
    bindField("inpAnfallsort", "anfallsort_plz_ort");

    // Schürfe / Sammelproben
    $("btnAddSchurf").addEventListener("click", () => {
      if (!aktivesProjekt) return;
      if (istHaufenModus()) {
        ensureHaufenListeAufProjekt();
        const h = aktivesProjekt.haufen_liste[aktivesProjekt.aktiver_haufen_idx];
        ensureSpFelderAufHaufenJs(h);
        const nr = h.analysen_liste.length + 1;
        const basisSp = h.analysen_liste[0] || h;
        const neuSp = erzeugeDefaultSpJs(nr, {
          dichte_tm3: basisSp.dichte_tm3 || 1.8,
          gk95_mm: basisSp.gk95_mm || 63,
          bodenart: basisSp.bodenart,
          material_basis: basisSp.material_basis || "Bodenaushubmaterial",
          farbe: basisSp.farbe || "grau/braun",
          konsistenz: basisSp.konsistenz || "fest und feucht",
        }, 1000);
        h.analysen_liste.push(neuSp);
        if (h.tm_manuell) {
          const tmNr = naechsteFreieTmNrJs(h);
          h.teilmengen.push({
            tm_nr: `TM${tmNr}`,
            qsp_nr: `T${tmNr}`,
            sp_nr: nr,
            tiefenstufe: h.tiefenstufe_gesamt || "ca. 0,0 bis 3,0",
            anmerkung: "",
            lat: "",
            lon: "",
            gps_text: "",
          });
        }
        aktivesProjekt.aktive_sp_idx = h.analysen_liste.length - 1;
        aktualisiereHaufenUndSpJs(h, false);
        const idxFirst = h.teilmengen.findIndex((t) => Number(t.sp_nr || 1) === nr);
        if (idxFirst >= 0) aktivesProjekt.aktive_tm_idx = idxFirst;
        scheduleLocalSave();
        renderActiveSchurf();
        return;
      }
      const maxNr = Math.max(0, ...aktivesProjekt.schuerfe_struktur.map((s) => s.schurf_nr));
      aktivesProjekt.schuerfe_struktur.push({
        schurf_nr: maxNr + 1,
        lat: "",
        lon: "",
        gps_text: "",
        schichten: [erzeugeNeueSchicht(maxNr + 1, 0, "0,00")],
      });
      aktivesProjekt.aktiver_schurf_idx = aktivesProjekt.schuerfe_struktur.length - 1;
      scheduleLocalSave();
      renderActiveSchurf();
    });
    $("btnDelSchurf").addEventListener("click", () => {
      if (!aktivesProjekt) return;
      if (istHaufenModus()) {
        const h = aktivesProjekt.haufen_liste[aktivesProjekt.aktiver_haufen_idx];
        ensureSpFelderAufHaufenJs(h);
        if (h.analysen_liste.length <= 1) return;
        const siDel = Math.min(Math.max(0, aktivesProjekt.aktive_sp_idx || 0), h.analysen_liste.length - 1);
        const delNr = h.analysen_liste[siDel].sp_nr;
        h.analysen_liste.splice(siDel, 1);
        h.analysen_liste.forEach((a, i) => { a.sp_nr = i + 1; });
        if (h.tm_manuell && Array.isArray(h.teilmengen)) {
          h.teilmengen.forEach((tmItem) => {
            const cur = Number(tmItem.sp_nr || 1);
            if (cur === delNr) tmItem.sp_nr = 1;
            else if (cur > delNr) tmItem.sp_nr = cur - 1;
          });
        }
        aktivesProjekt.aktive_sp_idx = Math.max(0, Math.min(siDel, h.analysen_liste.length - 1));
        aktualisiereHaufenUndSpJs(h, false);
        scheduleLocalSave();
        renderActiveSchurf();
        return;
      }
      if (aktivesProjekt.schuerfe_struktur.length <= 1) return;
      aktivesProjekt.schuerfe_struktur.splice(aktivesProjekt.aktiver_schurf_idx, 1);
      if (aktivesProjekt.aktiver_schurf_idx >= aktivesProjekt.schuerfe_struktur.length) aktivesProjekt.aktiver_schurf_idx = aktivesProjekt.schuerfe_struktur.length - 1;
      scheduleLocalSave();
      renderActiveSchurf();
    });

    // Tablet-Kamera-App, Galerie & Drag & Drop (inkl. Auto-GPS im Hintergrund)
    if ($("btnToggleCam")) $("btnToggleCam").addEventListener("click", () => { if (camStream) stopKamera(); else startKamera(); });
    if ($("btnCloseCam")) $("btnCloseCam").addEventListener("click", stopKamera);
    if ($("btnSnapPhoto")) $("btnSnapPhoto").addEventListener("click", fotoAusLiveKameraAufnehmen);
    $("btnNativeCam").addEventListener("click", () => { aktualisiereGpsLeise(); $("inpNativeCamFile").click(); });
    $("btnPickGallery").addEventListener("click", () => $("inpGalleryFiles").click());
    $("inpNativeCamFile").addEventListener("change", async (e) => { await verarbeiteAusgewaehlteDateien(e.target.files); e.target.value = ""; });
    $("inpGalleryFiles").addEventListener("change", async (e) => { await verarbeiteAusgewaehlteDateien(e.target.files); e.target.value = ""; });

    const dz = $("dropzoneFotos");
    dz.addEventListener("click", () => $("inpGalleryFiles").click());
    dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("dragover"); });
    dz.addEventListener("dragleave", () => dz.classList.remove("dragover"));
    dz.addEventListener("drop", async (e) => { e.preventDefault(); dz.classList.remove("dragover"); await verarbeiteAusgewaehlteDateien(e.dataTransfer.files); });

    // Zoom (nur falls Live-Kamera vorhanden)
    document.querySelectorAll(".zoom-preset").forEach((btn) => btn.addEventListener("click", () => setCamZoom(parseFloat(btn.getAttribute("data-zoom")), false)));
    if ($("btnZoomMinus")) $("btnZoomMinus").addEventListener("click", () => setCamZoom(camZoom.level - 0.25, false));
    if ($("btnZoomPlus")) $("btnZoomPlus").addEventListener("click", () => setCamZoom(camZoom.level + 0.25, false));
    if ($("zoomSlider")) {
      $("zoomSlider").addEventListener("input", () => setCamZoom(parseFloat($("zoomSlider").value), true));
      $("zoomSlider").addEventListener("change", () => setCamZoom(parseFloat($("zoomSlider").value), false));
    }
    bindePinchZoom();

    // Auto-Sync bei Rückkehr ins Firmen-WLAN
    window.addEventListener("online", () => {
      updateHeaderStatus();
      if (loadSyncCfg().token && projekteCache.some((p) => p.dirty)) {
        showToast("📶 WLAN erkannt – lade Offline-Projekte automatisch hoch...", 3500);
        syncAlleOffenenProjekte({ silent: false });
      }
    });
    window.addEventListener("offline", () => {
      updateHeaderStatus();
      showToast("📴 Offline – alle Eingaben & Fotos werden sicher am Tablet gespeichert.", 3200);
    });

    // Auto-Resume nach Tablet-Standby / Galerie-Wechsel
    const lastOpenId = localStorage.getItem(LS_OPEN_ID_KEY);
    if (lastOpenId && projekteCache.some((p) => p.id === lastOpenId)) {
      await oeffneProjektNachId(lastOpenId);
    } else {
      renderView();
    }
  }

  init().catch((e) => {
    console.error(e);
    showToast("Fehler beim Starten: " + e.message, 5000);
  });
})();
