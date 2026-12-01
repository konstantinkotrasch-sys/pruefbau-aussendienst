/* ============================================================================
 * PRÜFBAU Außendienst Offline-PWA (IndexedDB + Kamera-Zoom + EXIF-GPS + GitHub-Sync)
 * 100% kompatibel mit stammdaten.py / modul_schurf.py / projekt_sync.py
 * ============================================================================ */
(function () {
  "use strict";

  // --- Exakte PRÜFBAU-Stammdaten (identisch zu modul_schurf.py & stammdaten.py) ---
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

  const LS_CFG_KEY = "pruefbau_offline_sync_cfg_v1";
  const LS_OPEN_ID_KEY = "pruefbau_offline_open_proj_id";
  const TOMBSTONE_GIT_PATH = "geloeschte_projekte.json";

  // --- App-Zustand ---
  let db = null;
  let projekteCache = [];
  let aktivesProjekt = null;
  let aktiveFotos = [];
  let deleteConfirmId = null;
  let syncLaeuft = false;
  let saveTimer = null;

  // Kamera- & Zoom-Zustand
  let camStream = null;
  let camTrack = null;
  let camZoom = { level: 1.0, min: 1.0, max: 4.0, step: 0.1, digital: true, pinching: false };
  let fotoObjectUrls = [];

  // --- DOM-Helfer ---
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
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, "0");
    const day = String(d.getDate()).padStart(2, "0");
    return `${y}-${m}-${day}`;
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
      const wienStr = `${get("day")}.${get("month")}.${get("year")} ${get("hour")}:${get("minute")}:${get("second")}`;
      return { wienStr, utcIso };
    } catch (e) {
      const dd = String(now.getDate()).padStart(2, "0");
      const mm = String(now.getMonth() + 1).padStart(2, "0");
      const hh = String(now.getHours()).padStart(2, "0");
      const mi = String(now.getMinutes()).padStart(2, "0");
      const ss = String(now.getSeconds()).padStart(2, "0");
      return { wienStr: `${dd}.${mm}.${now.getFullYear()} ${hh}:${mi}:${ss}`, utcIso };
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
    const nr = bereinigeDateiname(berichtNr || "ÜK_Neu");
    const bvClean = bereinigeDateiname(bv || "Bauvorhaben");
    const dat = formatIsoZuDeDatum(pnDatumIso);
    return `${nr} - ${bvClean} - ${dat}`;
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
    const s = String(txt || "").trim();
    if (!s) return null;
    const m = s.match(/(-?\d+[.,]\d+)\s*[,;\s/]+\s*(-?\d+[.,]\d+)/);
    if (!m) return null;
    const lat = parseFloat(m[1].replace(",", "."));
    const lon = parseFloat(m[2].replace(",", "."));
    if (!isFinite(lat) || !isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180) return null;
    return { lat, lon };
  }

  // --- IndexedDB-Schicht (permanenter Offline-Speicher am Tablet) ---
  function openDB() {
    return new Promise((resolve, reject) => {
      const req = indexedDB.open("PruefbauOfflineDB", 1);
      req.onupgradeneeded = (e) => {
        const d = e.target.result;
        if (!d.objectStoreNames.contains("projekte")) {
          d.createObjectStore("projekte", { keyPath: "id" });
        }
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
      const tx = db.transaction(storeName, "readonly");
      const req = tx.objectStore(storeName).getAll();
      req.onsuccess = () => resolve(req.result || []);
      req.onerror = () => reject(req.error);
    });
  }

  function idbGetFotosForProject(projektId) {
    return new Promise((resolve, reject) => {
      const tx = db.transaction("fotos", "readonly");
      const idx = tx.objectStore("fotos").index("projektId");
      const req = idx.getAll(projektId);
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

  // --- Sync-Konfiguration (lokal im Tablet-Speicher) ---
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

  // --- Neues Projekt / Schicht / Schurf ---
  function erzeugeNeueSchicht(schurfNr, idx, startTiefe = "0,00") {
    const buchstabe = String.fromCharCode(97 + idx);
    return {
      von: startTiefe,
      bis: "",
      gk95: idx === 0 ? 2 : 63,
      farbe1: "",
      farbe2: "",
      farbe3: "",
      geruch_wahl: "unauffällig",
      geruch_freitext: "",
      qsp_nr: `${schurfNr}${buchstabe}`,
      org_anteil: "keine",
      org_material: [],
      min_anteil: "keine",
      min_material: [],
      schicht1_boden: idx === 0 ? "Oberboden" : "Bodenaushubmaterial",
      ab_nr: "1",
    };
  }

  function erzeugeNeuesProjekt(bauvorhaben) {
    const { wienStr, utcIso } = formatWienUndUtc();
    const pnDatum = heuteIso();
    return {
      id: "proj_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7),
      bauvorhaben_voll: bauvorhaben.trim(),
      bericht_nr: "",
      pn_datum: pnDatum,
      probenehmer: PROBENEHMER_LISTE[0],
      gesamtflaeche_m2: 0,
      gesamtmasse_vorgabe_t: 0,
      standard_dichte_tm3: 1.8,
      ab_kategorien_basis: { "1": AUSHUBKATEGORIEN[0] },
      auffaelligkeiten_text: "---",
      abweichungen_plan_text: "---",
      aktiver_schurf_idx: 0,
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
    };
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
    const farbeStr = farben.join("/");
    const geruch = sch.geruch_wahl === "Individuelle Eingabe" ? (sch.geruch_freitext || "unauffällig") : (sch.geruch_wahl || "unauffällig");
    const minOk = sch.min_anteil === "keine" || sch.min_anteil === "< 5%";
    const orgOk = sch.org_anteil === "keine" || sch.org_anteil === "< 1%";
    let bodenKlasse = "Bodenaushubmaterial";
    if (idx === 0 && sch.schicht1_boden === "Oberboden") bodenKlasse = "Oberboden";
    if (!minOk || !orgOk) bodenKlasse = "Verunreinigtes Aushubmaterial";

    const teile = [bodenKlasse];
    if (farbeStr) teile.push(farbeStr);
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
          zeitstempel: proj.zuletzt_gespeichert.slice(0, 16),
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

    if (dfGps.length === 0) {
      dfGps.push({ schurf_kennung: "S1", beschreibung: "Schurf 1", lat: "", lon: "", zeitstempel: "", maps_link: "" });
    }

    const abNums = new Set();
    for (const s of proj.schuerfe_struktur || []) {
      for (const sch of s.schichten || []) {
        const n = parseInt(sch.ab_nr, 10);
        if (n >= 1) abNums.add(n);
      }
    }
    const maxAb = abNums.size ? Math.max(...abNums) : 1;

    const jsonObj = {
      zuletzt_gespeichert: proj.zuletzt_gespeichert,
      zuletzt_gespeichert_utc: proj.zuletzt_gespeichert_utc,
      ordner_name: ordner,
      felder: {
        aktiver_sachbereich: "UMWELTANALYTIK",
        aktives_umwelt_verfahren: "s2126_vor_aushub",
        bericht_nr: proj.bericht_nr || "",
        auftragsnummer: "",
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
        bauwerk_typ: "Flächenbauwerken",
        auffaelligkeiten_text: proj.auffaelligkeiten_text || "---",
        abweichungen_plan_text: proj.abweichungen_plan_text || "---",
        anzahl_ab: maxAb,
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
      df_schuerfe: dfSchuerfe,
      df_gps: dfGps,
      gespeicherte_fotos_meta: fotosMeta,
      lp_formular_daten: null,
    };

    const csvLines = ["schurf_kennung;beschreibung;lat;lon;zeitstempel;maps_link"];
    for (const r of dfGps) {
      csvLines.push(
        [r.schurf_kennung, r.beschreibung, r.lat, r.lon, r.zeitstempel, r.maps_link]
          .map((v) => String(v || "").replace(/;/g, ","))
          .join(";")
      );
    }
    const csvUtf8Bom = "\uFEFF" + csvLines.join("\r\n") + "\r\n";

    return {
      ordner,
      jsonStr: JSON.stringify(jsonObj, null, 2),
      csvStr: csvUtf8Bom,
    };
  }

  // --- Speichern in IndexedDB (sofort & offline-sicher) ---
  async function speichereAktivesProjektLokal(markDirty = true) {
    if (!aktivesProjekt) return;
    const { wienStr, utcIso } = formatWienUndUtc();
    aktivesProjekt.ordner_name = erzeugeProjektOrdnername(
      aktivesProjekt.bericht_nr,
      aktivesProjekt.bauvorhaben_voll,
      aktivesProjekt.pn_datum
    );
    aktivesProjekt.zuletzt_gespeichert = wienStr;
    aktivesProjekt.zuletzt_gespeichert_utc = utcIso;
    aktivesProjekt.fotoCount = aktiveFotos.length;
    if (markDirty) aktivesProjekt.dirty = true;
    await idbPut("projekte", aktivesProjekt);
    const idx = projekteCache.findIndex((p) => p.id === aktivesProjekt.id);
    if (idx >= 0) projekteCache[idx] = aktivesProjekt;
    else projekteCache.unshift(aktivesProjekt);
    updateProjectSaveStatusUI();
    updateNetworkPill();
  }

  function scheduleLocalSave() {
    clearTimeout(saveTimer);
    saveTimer = setTimeout(() => {
      speichereAktivesProjektLokal(true).catch(() => {});
    }, 180);
  }

  // --- Pure-JS EXIF-GPS Parser (funktioniert 100% offline für Galerie- & Kamera-App-Fotos) ---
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
          if (view.getUint32(offset + 2, false) !== 0x45786966) {
            offset += segLen;
            continue;
          }
          const tiffStart = offset + 8;
          const little = view.getUint16(tiffStart, false) === 0x4949;
          const firstIfdOffset = view.getUint32(tiffStart + 4, little);
          const ifd0 = tiffStart + firstIfdOffset;
          const entries = view.getUint16(ifd0, little);
          let gpsIfdOffset = null;
          for (let i = 0; i < entries; i++) {
            const eOff = ifd0 + 2 + i * 12;
            const tag = view.getUint16(eOff, little);
            if (tag === 0x8825) {
              gpsIfdOffset = view.getUint32(eOff + 8, little);
              break;
            }
          }
          if (!gpsIfdOffset) return null;
          const gpsStart = tiffStart + gpsIfdOffset;
          const gpsEntries = view.getUint16(gpsStart, little);
          let latRef = "N", lonRef = "E", latDms = null, lonDms = null;
          const readRat3 = (valOff) => {
            const base = tiffStart + valOff;
            const out = [];
            for (let k = 0; k < 3; k++) {
              const num = view.getUint32(base + k * 8, little);
              const den = view.getUint32(base + k * 8 + 4, little);
              out.push(den ? num / den : 0);
            }
            return out;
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
        } else if ((marker & 0xff00) !== 0xff00) {
          break;
        } else {
          offset += view.getUint16(offset, false);
        }
      }
    } catch (e) {}
    return null;
  }

  // Bild auf max. 2000 px Kantenlänge als sauberes JPEG komprimieren (schnell & scharf im Word-Bericht)
  function bildDateiZuJpegBlob(fileOrBlob, maxDim = 2000) {
    return new Promise((resolve, reject) => {
      const url = URL.createObjectURL(fileOrBlob);
      const img = new Image();
      img.onload = () => {
        try {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > maxDim || h > maxDim) {
            const ratio = Math.min(maxDim / w, maxDim / h);
            w = Math.round(w * ratio);
            h = Math.round(h * ratio);
          }
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const ctx = c.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          c.toBlob(
            (blob) => {
              URL.revokeObjectURL(url);
              resolve(blob || fileOrBlob);
            },
            "image/jpeg",
            0.88
          );
        } catch (err) {
          URL.revokeObjectURL(url);
          resolve(fileOrBlob);
        }
      };
      img.onerror = () => {
        URL.revokeObjectURL(url);
        reject(new Error("Bild konnte nicht gelesen werden."));
      };
      img.src = url;
    });
  }

  async function fuegeFotoSofortHinzu(blobRaw, origName, exifGps) {
    if (!aktivesProjekt) return;
    const schurf = aktivesProjekt.schuerfe_struktur[aktivesProjekt.aktiver_schurf_idx];
    if (!schurf) return;
    const sTag = `S${schurf.schurf_nr}`;
    const beschr = ($("inpFotoBeschr").value || `Schurf ${schurf.schurf_nr}`).trim();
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

    const finalLat = (schurf.lat && String(schurf.lat).trim()) || (exifGps && exifGps.lat) || "";
    const finalLon = (schurf.lon && String(schurf.lon).trim()) || (exifGps && exifGps.lon) || "";
    if (!schurf.lat && finalLat && finalLon) {
      schurf.lat = finalLat;
      schurf.lon = finalLon;
      schurf.gps_text = `${finalLat}, ${finalLon}`;
      $("inpSchurfGps").value = schurf.gps_text;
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
    let count = 0;
    for (const f of files) {
      try {
        const ab = await f.arrayBuffer();
        const exifGps = leseExifGpsAusArrayBuffer(ab);
        await fuegeFotoSofortHinzu(f, f.name, exifGps);
        count++;
      } catch (e) {}
    }
    if (count > 0) {
      showToast(`✅ ${count} Foto(s) sofort offline gespeichert!`);
      if (navigator.onLine && loadSyncCfg().token) {
        syncProjektNachGitHub(aktivesProjekt, { silent: true });
      }
    }
  }

  // --- Rückkamera mit optischem + digitalem Zoom & 2-Finger-Pinch ---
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
      const ok = z >= camZoom.min - 0.01 && z <= camZoom.max + 0.01;
      btn.style.display = ok ? "" : "none";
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
    $("camVideo").srcObject = null;
    $("liveCamPanel").classList.add("hidden");
  }

  async function startKamera() {
    stopKamera();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showToast("⚠️ Direkt-Kamera nicht verfügbar – nutze 'Tablet-Kamera-App'.", 4000);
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
      try {
        camStream = await navigator.mediaDevices.getUserMedia(c);
        break;
      } catch (e) {}
    }
    if (!camStream) {
      showToast("⚠️ Kamera-Zugriff verweigert oder nicht verfügbar.", 4000);
      return;
    }
    const vid = $("camVideo");
    vid.srcObject = camStream;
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
    const vw = vid.videoWidth;
    const vh = vid.videoHeight;
    const c = document.createElement("canvas");
    c.width = vw;
    c.height = vh;
    const ctx = c.getContext("2d");

    if (camZoom.digital && camZoom.level > 1.005) {
      const cw = vw / camZoom.level;
      const ch = vh / camZoom.level;
      ctx.drawImage(vid, (vw - cw) / 2, (vh - ch) / 2, cw, ch, 0, 0, vw, vh);
    } else {
      ctx.drawImage(vid, 0, 0, vw, vh);
    }

    const blob = await new Promise((res) => c.toBlob(res, "image/jpeg", 0.9));
    if (!blob) return;
    const schurf = aktivesProjekt.schuerfe_struktur[aktivesProjekt.aktiver_schurf_idx];
    await fuegeFotoSofortHinzu(blob, `S${schurf.schurf_nr}.jpg`, null);
    showToast(`📸 Foto für Schurf ${schurf.schurf_nr} sofort gespeichert!`);
    if (navigator.onLine && loadSyncCfg().token) {
      syncProjektNachGitHub(aktivesProjekt, { silent: true });
    }
  }

  // --- GitHub Git Data API Sync (1:1 kompatibel mit projekt_sync.py) ---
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
    const chunk = 0x8000;
    for (let i = 0; i < uint8.length; i += chunk) {
      bin += String.fromCharCode.apply(null, uint8.subarray(i, i + chunk));
    }
    return btoa(bin);
  }

  async function ghReq(cfg, method, endpoint, payload = null) {
    const url = `https://api.github.com/repos/${cfg.repo}${endpoint}`;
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
    const resp = await fetch(url, opts);
    if (!resp.ok) {
      const txt = await resp.text().catch(() => "");
      if (resp.status === 401) throw new Error("GitHub-Token ungültig (HTTP 401).");
      if (resp.status === 403) throw new Error("Fehlende GitHub-Berechtigung 'Contents: Read and write' (HTTP 403).");
      const err = new Error(`GitHub HTTP ${resp.status}: ${txt.slice(0, 180)}`);
      err.status = resp.status;
      throw err;
    }
    if (resp.status === 204) return {};
    return await resp.json();
  }

  async function stelleBranchSicher(cfg) {
    try {
      const refData = await ghReq(cfg, "GET", `/git/ref/heads/${cfg.branch}`);
      return refData.object.sha;
    } catch (e) {
      if (e.status !== 404) throw e;
    }
    const readme = new TextEncoder().encode("# PRÜFBAU Projekt-Synchronisation\n");
    const bResp = await ghReq(cfg, "POST", "/git/blobs", { content: uint8ToBase64(readme), encoding: "base64" });
    const tResp = await ghReq(cfg, "POST", "/git/trees", {
      tree: [{ path: "README.md", mode: "100644", type: "blob", sha: bResp.sha }],
    });
    const cResp = await ghReq(cfg, "POST", "/git/commits", {
      message: "Initialisiere PRUEFBAU Projekt-Sync Branch",
      tree: tResp.sha,
      parents: [],
    });
    await ghReq(cfg, "POST", "/git/refs", { ref: `refs/heads/${cfg.branch}`, sha: cResp.sha });
    return cResp.sha;
  }

  async function holeRemoteZustand(cfg) {
    const headSha = await stelleBranchSicher(cfg);
    const cData = await ghReq(cfg, "GET", `/git/commits/${headSha}`);
    const baseTreeSha = cData.tree.sha;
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
      if (!silent) showToast("⚙️ Bitte zuerst einmalig dein GitHub-Token unter 'Setup' eintragen.", 4000);
      return false;
    }
    if (!navigator.onLine) {
      if (!silent) showToast("📴 Aktuell offline – Daten bleiben sicher am Tablet gespeichert.", 3500);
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
        const ab = await f.blob.arrayBuffer();
        dateien.push({ gitPath: `Projekte/${ordner}/fotos/${f.datei}`, bytes: new Uint8Array(ab) });
      }

      for (const d of dateien) {
        d.sha = await gitBlobSha1Hex(d.bytes);
      }

      let hochgeladen = 0;
      for (let attempt = 0; attempt < 3; attempt++) {
        const { headSha, baseTreeSha, blobs } = await holeRemoteZustand(cfg);
        const changed = dateien.filter((d) => blobs[d.gitPath] !== d.sha);
        if (!changed.length) break;

        const treeEntries = [];
        for (const d of changed) {
          const bResp = await ghReq(cfg, "POST", "/git/blobs", {
            content: uint8ToBase64(d.bytes),
            encoding: "base64",
          });
          treeEntries.push({ path: d.gitPath, mode: "100644", type: "blob", sha: bResp.sha });
        }
        const tResp = await ghReq(cfg, "POST", "/git/trees", { base_tree: baseTreeSha, tree: treeEntries });
        const cResp = await ghReq(cfg, "POST", "/git/commits", {
          message: `Sync Offline-Tablet: ${ordner}`,
          tree: tResp.sha,
          parents: [headSha],
        });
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
      updateNetworkPill();
      updateProjectSaveStatusUI();
      renderProjectList();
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
      if (!silent) showToast("⚙️ Bitte zuerst unter 'Setup' einmalig dein GitHub-Token speichern.", 4000);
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
    if (!silent) showToast(`☁️ Lade ${offene.length} Offline-Projekt(e) hoch...`, 4000);
    let okCount = 0;
    for (const p of offene) {
      const ok = await syncProjektNachGitHub(p, { silent: true });
      if (ok) okCount++;
    }
    if (okCount > 0) {
      showToast(`✅ ${okCount} Projekt(e) hochgeladen – landen in ~1 Min. im PC-Ordner!`, 4000);
    } else if (!silent) {
      showToast("⚠️ Upload fehlgeschlagen – bitte WLAN & Setup-Token prüfen.", 4000);
    }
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
      const tombBytes = new TextEncoder().encode(JSON.stringify(tombstones, null, 2));
      const tombBlob = await ghReq(cfg, "POST", "/git/blobs", {
        content: uint8ToBase64(tombBytes),
        encoding: "base64",
      });
      const entries = toDel.map((gp) => ({ path: gp, mode: "100644", type: "blob", sha: null }));
      entries.push({ path: TOMBSTONE_GIT_PATH, mode: "100644", type: "blob", sha: tombBlob.sha });
      const tResp = await ghReq(cfg, "POST", "/git/trees", { base_tree: baseTreeSha, tree: entries });
      const cResp = await ghReq(cfg, "POST", "/git/commits", {
        message: `Loesche Projekt: ${ordnerName}`,
        tree: tResp.sha,
        parents: [headSha],
      });
      await ghReq(cfg, "PATCH", `/git/refs/heads/${cfg.branch}`, { sha: cResp.sha, force: false });
    } catch (e) {}
  }

  // --- UI Rendering ---
  function updateNetworkPill() {
    const pill = $("netStatusPill");
    const pending = projekteCache.filter((p) => p.dirty).length;
    if (navigator.onLine) {
      pill.className = pending ? "pill pill-pending" : "pill pill-online";
      pill.textContent = pending ? `🟢 Online · ⬆️ ${pending} offen` : "🟢 Online · Synchron";
    } else {
      pill.className = "pill pill-offline";
      pill.textContent = pending ? `🟠 Offline · 💾 ${pending} lokal` : "🟠 Offline-Modus";
    }
  }

  function updateProjectSaveStatusUI() {
    if (!aktivesProjekt) return;
    const el = $("projSaveStatus");
    if (aktivesProjekt.dirty) {
      el.style.color = "#92400e";
      el.textContent = `💾 Lokal am Tablet (${aktivesProjekt.zuletzt_gespeichert.slice(11)}) · wartet auf Cloud-Sync`;
    } else {
      el.style.color = "#166534";
      el.textContent = `☁️ Gespeichert & synchron (${(aktivesProjekt.lastSyncedAt || aktivesProjekt.zuletzt_gespeichert).slice(11)})`;
    }
  }

  function renderBanner() {
    const cfg = loadSyncCfg();
    const area = $("bannerArea");
    if (!cfg.token) {
      area.innerHTML = `<div class="alert alert-warn">⚙️ <strong>Einmaliger Hinweis:</strong> Tippe oben rechts auf <strong>⚙️ Setup</strong> und hinterlege dein GitHub-Token, damit deine Offline-Projekte im Firmen-WLAN automatisch in die Cloud & auf deinen PC geladen werden.</div>`;
    } else {
      area.innerHTML = "";
    }
  }

  function renderProjectList() {
    const listEl = $("projectList");
    const sorted = [...projekteCache].sort((a, b) => (b.zuletzt_gespeichert_utc || "").localeCompare(a.zuletzt_gespeichert_utc || ""));
    if (!sorted.length) {
      listEl.innerHTML = `<p style="color:#64748b; margin:6px 0;">Noch keine Offline-Projekte auf diesem Tablet gespeichert. Trage oben einfach ein Bauvorhaben ein und tippe auf <strong>➡️ Projekt starten</strong>.</p>`;
      return;
    }

    listEl.innerHTML = sorted
      .map((p) => {
        const badge = p.dirty
          ? `<span class="pill pill-offline">📴 Offline lokal (noch nicht hochgeladen)</span>`
          : `<span class="pill pill-synced">☁️ Synchronisiert (${escapeHtml((p.lastSyncedAt || "").slice(0, 16))})</span>`;
        const isConfirming = deleteConfirmId === p.id;
        return `
        <div class="proj-item">
          <div class="row-between">
            <strong style="font-size:16px; color:#002B49;">${escapeHtml(p.bauvorhaben_voll || p.ordner_name)}</strong>
            ${badge}
          </div>
          <div style="font-size:13px; color:#475569;">
            Ordner: <code>${escapeHtml(p.ordner_name)}</code> ·
            ${(p.schuerfe_struktur || []).length} Schurf/Schürfe ·
            ${p.fotoCount || 0} Foto(s) ·
            Gespeichert: ${escapeHtml(p.zuletzt_gespeichert || "")}
          </div>
          <div style="display:flex; gap:8px; flex-wrap:wrap;">
            <button type="button" class="btn btn-primary btn-sm" data-open-proj="${p.id}">📂 Öffnen & weiterarbeiten</button>
            <button type="button" class="btn btn-navy btn-sm" data-sync-proj="${p.id}">☁️ Jetzt hochladen</button>
            <button type="button" class="btn btn-sm" data-del-step1="${p.id}">🗑️ Löschen...</button>
          </div>
          ${
            isConfirming
              ? `<div class="alert alert-err" style="margin:6px 0 0;">
                  <div>⚠️ <strong>Doppelte Bestätigung:</strong> Projekt <em>${escapeHtml(p.bauvorhaben_voll)}</em> wirklich endgültig löschen (am Tablet & wenn online auch in Cloud/PC)?</div>
                  <label style="display:flex; align-items:center; gap:8px; margin:8px 0; font-size:13px; cursor:pointer;">
                    <input type="checkbox" id="chkDel_${p.id}" style="width:20px; height:20px;" />
                    Ja, ich bin sicher – unwiderruflich löschen
                  </label>
                  <div style="display:flex; gap:8px;">
                    <button type="button" class="btn btn-danger btn-sm" id="btnDelFinal_${p.id}" data-del-final="${p.id}" disabled>🗑️ Endgültig löschen</button>
                    <button type="button" class="btn btn-sm" data-del-cancel="${p.id}">Abbrechen</button>
                  </div>
                </div>`
              : ""
          }
        </div>`;
      })
      .join("");

    listEl.querySelectorAll("[data-open-proj]").forEach((btn) => {
      btn.addEventListener("click", () => oeffneProjekt(btn.getAttribute("data-open-proj")));
    });
    listEl.querySelectorAll("[data-sync-proj]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const p = projekteCache.find((x) => x.id === btn.getAttribute("data-sync-proj"));
        if (p) syncProjektNachGitHub(p, { silent: false });
      });
    });
    listEl.querySelectorAll("[data-del-step1]").forEach((btn) => {
      btn.addEventListener("click", () => {
        deleteConfirmId = btn.getAttribute("data-del-step1");
        renderProjectList();
      });
    });
    listEl.querySelectorAll("[data-del-cancel]").forEach((btn) => {
      btn.addEventListener("click", () => {
        deleteConfirmId = null;
        renderProjectList();
      });
    });
    if (deleteConfirmId) {
      const chk = $(`chkDel_${deleteConfirmId}`);
      const btnFin = $(`btnDelFinal_${deleteConfirmId}`);
      if (chk && btnFin) {
        chk.addEventListener("change", () => {
          btnFin.disabled = !chk.checked;
        });
        btnFin.addEventListener("click", async () => {
          const id = deleteConfirmId;
          const p = projekteCache.find((x) => x.id === id);
          deleteConfirmId = null;
          await idbDeleteProjectAndFotos(id);
          projekteCache = projekteCache.filter((x) => x.id !== id);
          if (localStorage.getItem(LS_OPEN_ID_KEY) === id) localStorage.removeItem(LS_OPEN_ID_KEY);
          if (p && !p.dirty) await loescheProjektAuchInCloud(p.ordner_name);
          updateNetworkPill();
          renderProjectList();
          showToast("🗑️ Projekt dauerhaft gelöscht.");
        });
      }
    }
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
    const wrap = $("abKategorienArea");
    const items = [];
    for (let k = 1; k <= maxAb; k++) {
      const key = String(k);
      if (!aktivesProjekt.ab_kategorien_basis[key]) aktivesProjekt.ab_kategorien_basis[key] = AUSHUBKATEGORIEN[0];
      const opts = AUSHUBKATEGORIEN.map(
        (kat) => `<option value="${escapeHtml(kat)}" ${aktivesProjekt.ab_kategorien_basis[key] === kat ? "selected" : ""}>${escapeHtml(kat)}</option>`
      ).join("");
      items.push(`<div><label class="field-label">Aushubkategorie AB ${k}:</label><select data-ab-kat="${key}">${opts}</select></div>`);
    }
    wrap.innerHTML = `<div class="grid-2">${items.join("")}</div>`;
    wrap.querySelectorAll("[data-ab-kat]").forEach((sel) => {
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
        warns.push(
          `<div class="alert alert-warn">⚠️ <strong>AB ${escapeHtml(ab)}:</strong> Oberboden (Regelfall A1) und Bodenaushubmaterial (Regelfall A2) sind demselben Aushubbereich zugeordnet. Bitte prüfen, ob sie getrennt gehören!</div>`
        );
      }
    }
    $("plausiWarnings").innerHTML = warns.join("");
  }

  function renderSchurfTabs() {
    if (!aktivesProjekt) return;
    const schuerfe = aktivesProjekt.schuerfe_struktur;
    if (aktivesProjekt.aktiver_schurf_idx >= schuerfe.length) aktivesProjekt.aktiver_schurf_idx = schuerfe.length - 1;
    if (aktivesProjekt.aktiver_schurf_idx < 0) aktivesProjekt.aktiver_schurf_idx = 0;

    $("schurfTabs").innerHTML = schuerfe
      .map((s, idx) => {
        const sTag = `S${s.schurf_nr}`;
        const fCnt = aktiveFotos.filter((f) => f.schurf === sTag).length;
        const fBadge = fCnt ? ` · 📸 ${fCnt}` : "";
        return `<button type="button" class="schurf-tab ${idx === aktivesProjekt.aktiver_schurf_idx ? "aktiv" : ""}" data-sel-schurf="${idx}">⛏️ Schurf ${s.schurf_nr} (${s.schichten.length} Sch.${fBadge})</button>`;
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
    if (!aktivesProjekt) return;
    const schurf = aktivesProjekt.schuerfe_struktur[aktivesProjekt.aktiver_schurf_idx];
    const sTag = `S${schurf.schurf_nr}`;
    const meineFotos = aktiveFotos.filter((f) => f.schurf === sTag);
    const grid = $("schurfFotoGrid");
    if (!meineFotos.length) {
      grid.innerHTML = "";
      return;
    }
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
            <span>${escapeHtml(gpsBadge)}</span>
            <button type="button" class="btn btn-sm" data-del-foto="${f.id}">🗑️ Entfernen</button>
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
        showToast("🗑️ Foto entfernt.");
      });
    });
  }

  function renderActiveSchurf() {
    if (!aktivesProjekt) return;
    renderSchurfTabs();
    renderAbKategorien();
    renderPlausiWarnings();

    const schurf = aktivesProjekt.schuerfe_struktur[aktivesProjekt.aktiver_schurf_idx];
    const sNr = schurf.schurf_nr;
    $("fotoSectionTitle").textContent = `📸 Fotos & GPS für Schurf ${sNr}`;
    $("inpSchurfGps").value = schurf.gps_text || "";
    $("inpFotoBeschr").value = `Schurf ${sNr}`;

    const area = $("activeSchurfArea");
    const blocks = schurf.schichten.map((sch, idx) => {
      const buchst = String.fromCharCode(97 + idx);
      const eff = ermittleEffektiveBis(schurf.schichten, idx);
      const vNum = parseZahlDe(sch.von);
      let dickeTxt = "⚠️ Tiefe bis [m] eintragen";
      if (vNum !== null && eff.val !== null && eff.val > vNum) {
        dickeTxt = `Mächtigkeit: ${fmtDezimalDe(eff.val - vNum, 2)} m${eff.auto ? ` (auto bis ${eff.str} m)` : ""}`;
      }

      const gkOpts = PERZENTILKORN_OPTIONEN.map((g) => `<option value="${g}" ${Number(sch.gk95) === g ? "selected" : ""}>${g} mm</option>`).join("");
      const abOpts = AB_OPTIONEN.map((a) => `<option value="${a}" ${String(sch.ab_nr) === a ? "selected" : ""}>AB ${a}</option>`).join("");
      const farbeOpts = (cur) => FARBEN_OPTIONEN.map((f) => `<option value="${f}" ${cur === f ? "selected" : ""}>${f || "—"}</option>`).join("");
      const gerOpts = GERUCH_OPTIONEN.map((g) => `<option value="${g}" ${sch.geruch_wahl === g ? "selected" : ""}>${g}</option>`).join("");
      const minAOpts = MIN_ANTEIL_OPTIONEN.map((o) => `<option value="${o}" ${sch.min_anteil === o ? "selected" : ""}>${o}</option>`).join("");
      const orgAOpts = ORG_ANTEIL_OPTIONEN.map((o) => `<option value="${o}" ${sch.org_anteil === o ? "selected" : ""}>${o}</option>`).join("");

      const minPills = MIN_MATERIAL_OPTIONEN.map((m) => {
        const akt = (sch.min_material || []).includes(m);
        return `<button type="button" class="multi-pill ${akt ? "aktiv" : ""}" data-s-idx="${idx}" data-pill-field="min_material" data-pill-val="${m}">${m}</button>`;
      }).join("");
      const orgPills = ORG_MATERIAL_OPTIONEN.map((m) => {
        const akt = (sch.org_material || []).includes(m);
        return `<button type="button" class="multi-pill ${akt ? "aktiv" : ""}" data-s-idx="${idx}" data-pill-field="org_material" data-pill-val="${m}">${m}</button>`;
      }).join("");

      const bodenSel =
        idx === 0
          ? `<div>
              <label class="field-label">Bodenart (Schicht 1):</label>
              <select data-s-idx="${idx}" data-field="schicht1_boden">
                <option value="Oberboden" ${sch.schicht1_boden === "Oberboden" ? "selected" : ""}>Oberboden (Regelfall A1)</option>
                <option value="Bodenaushubmaterial" ${sch.schicht1_boden === "Bodenaushubmaterial" ? "selected" : ""}>Bodenaushubmaterial (Regelfall A2)</option>
              </select>
            </div>`
          : `<div><label class="field-label">Bodenart:</label><input type="text" value="Bodenaushubmaterial" disabled /></div>`;

      return `
      <div class="schicht-box">
        <div class="schicht-header">
          <span>🔹 Schurf ${sNr} – Schicht ${idx + 1} (${sNr}${buchst}) · <span style="font-weight:600; color:#475569;">${dickeTxt}</span></span>
          ${schurf.schichten.length > 1 ? `<button type="button" class="btn btn-sm" data-del-schicht="${idx}">🗑️ Schicht</button>` : ""}
        </div>

        <div class="grid-5">
          <div>
            <label class="field-label">Tiefe von [m]:</label>
            <input type="text" inputmode="decimal" value="${escapeHtml(sch.von)}" data-s-idx="${idx}" data-field="von" />
          </div>
          <div>
            <label class="field-label">Tiefe bis [m]:</label>
            <input type="text" inputmode="decimal" value="${escapeHtml(sch.bis)}" placeholder="${eff.auto ? "auto: " + eff.str : "z. B. 0,30"}" data-s-idx="${idx}" data-field="bis" />
          </div>
          <div>
            <label class="field-label">Größtkorn 95% [mm]:</label>
            <select data-s-idx="${idx}" data-field="gk95">${gkOpts}</select>
          </div>
          <div>
            <label class="field-label">Bez. qSP:</label>
            <input type="text" value="${escapeHtml(sch.qsp_nr)}" data-s-idx="${idx}" data-field="qsp_nr" />
          </div>
          <div>
            <label class="field-label">Aushubbereich:</label>
            <select data-s-idx="${idx}" data-field="ab_nr">${abOpts}</select>
          </div>
        </div>

        <div class="grid-5" style="margin-top:8px;">
          <div><label class="field-label">Farbe 1:</label><select data-s-idx="${idx}" data-field="farbe1">${farbeOpts(sch.farbe1)}</select></div>
          <div><label class="field-label">Farbe 2:</label><select data-s-idx="${idx}" data-field="farbe2">${farbeOpts(sch.farbe2)}</select></div>
          <div><label class="field-label">Farbe 3:</label><select data-s-idx="${idx}" data-field="farbe3">${farbeOpts(sch.farbe3)}</select></div>
          <div><label class="field-label">Geruch:</label><select data-s-idx="${idx}" data-field="geruch_wahl">${gerOpts}</select></div>
          ${bodenSel}
        </div>

        ${
          sch.geruch_wahl === "Individuelle Eingabe"
            ? `<div style="margin-top:8px;"><label class="field-label">Geruch (Freitext):</label><input type="text" value="${escapeHtml(sch.geruch_freitext)}" data-s-idx="${idx}" data-field="geruch_freitext" placeholder="z. B. leicht modrig" /></div>`
            : ""
        }

        <div class="grid-2" style="margin-top:10px;">
          <div>
            <label class="field-label">Mineralische Fremdstoffe (Anteil):</label>
            <select data-s-idx="${idx}" data-field="min_anteil">${minAOpts}</select>
            ${sch.min_anteil !== "keine" ? `<div class="multi-pills">${minPills}</div>` : ""}
          </div>
          <div>
            <label class="field-label">Organische Fremdstoffe (Anteil):</label>
            <select data-s-idx="${idx}" data-field="org_anteil">${orgAOpts}</select>
            ${sch.org_anteil !== "keine" ? `<div class="multi-pills">${orgPills}</div>` : ""}
          </div>
        </div>
      </div>`;
    });

    area.innerHTML =
      blocks.join("") +
      `<button type="button" id="btnAddSchicht" class="btn btn-navy btn-full">➕ Weitere Schicht in Schurf ${sNr} hinzufügen</button>`;

    area.querySelectorAll("[data-field]").forEach((el) => {
      const handler = () => {
        const idx = parseInt(el.getAttribute("data-s-idx"), 10);
        const field = el.getAttribute("data-field");
        const val = field === "gk95" ? parseInt(el.value, 10) : el.value;
        schurf.schichten[idx][field] = val;
        scheduleLocalSave();
        if (["geruch_wahl", "min_anteil", "org_anteil", "ab_nr", "schicht1_boden"].includes(field)) {
          renderActiveSchurf();
        } else {
          renderPlausiWarnings();
        }
      };
      el.addEventListener(el.tagName === "SELECT" ? "change" : "input", handler);
    });

    area.querySelectorAll("[data-pill-field]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.getAttribute("data-s-idx"), 10);
        const field = btn.getAttribute("data-pill-field");
        const val = btn.getAttribute("data-pill-val");
        const arr = schurf.schichten[idx][field] || [];
        const pos = arr.indexOf(val);
        if (pos >= 0) arr.splice(pos, 1);
        else arr.push(val);
        schurf.schichten[idx][field] = arr;
        btn.classList.toggle("aktiv", pos < 0);
        scheduleLocalSave();
      });
    });

    area.querySelectorAll("[data-del-schicht]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.getAttribute("data-del-schicht"), 10);
        schurf.schichten.splice(idx, 1);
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

  async function oeffneProjekt(projektId) {
    const p = projekteCache.find((x) => x.id === projektId);
    if (!p) return;
    aktivesProjekt = p;
    aktiveFotos = await idbGetFotosForProject(p.id);
    localStorage.setItem(LS_OPEN_ID_KEY, p.id);

    $("viewHome").classList.add("hidden");
    $("viewSettings").classList.add("hidden");
    $("viewProject").classList.remove("hidden");

    $("editBauvorhaben").value = p.bauvorhaben_voll || "";
    $("inpBerichtNr").value = p.bericht_nr || "";
    $("inpPnDatum").value = p.pn_datum || heuteIso();
    $("selProbenehmer").value = p.probenehmer || PROBENEHMER_LISTE[0];
    $("inpFlaeche").value = p.gesamtflaeche_m2 || 0;
    $("inpMasse").value = p.gesamtmasse_vorgabe_t || 0;
    $("inpDichte").value = p.standard_dichte_tm3 || 1.8;
    $("inpAuffaelligkeiten").value = p.auffaelligkeiten_text || "---";
    $("inpAbweichungen").value = p.abweichungen_plan_text || "---";

    updateProjectSaveStatusUI();
    renderActiveSchurf();
  }

  function zeigeStartseite() {
    stopKamera();
    aktivesProjekt = null;
    aktiveFotos = [];
    localStorage.removeItem(LS_OPEN_ID_KEY);
    $("viewProject").classList.add("hidden");
    $("viewSettings").classList.add("hidden");
    $("viewHome").classList.remove("hidden");
    renderBanner();
    renderProjectList();
  }

  function bindePinchZoom() {
    const vid = $("camVideo");
    let startDist = 0;
    let startZ = 1.0;
    const dist2 = (t1, t2) => Math.hypot(t1.clientX - t2.clientX, t1.clientY - t2.clientY);

    vid.addEventListener("touchstart", (e) => {
      if (e.touches && e.touches.length === 2) {
        startDist = dist2(e.touches[0], e.touches[1]);
        startZ = camZoom.level;
        camZoom.pinching = true;
      }
    }, { passive: true });

    vid.addEventListener("touchmove", (e) => {
      if (e.touches && e.touches.length === 2 && startDist > 10) {
        e.preventDefault();
        const f = dist2(e.touches[0], e.touches[1]) / startDist;
        setCamZoom(startZ * f, true);
      }
    }, { passive: false });

    vid.addEventListener("touchend", () => {
      if (camZoom.pinching) {
        camZoom.pinching = false;
        updateZoomUI();
      }
    }, { passive: true });
  }

  // --- Initialisierung & Events ---
  async function init() {
    // Service Worker registrieren (macht die App 100% offline-fähig!)
    if ("serviceWorker" in navigator) {
      navigator.serviceWorker.register("./sw.js").catch(() => {});
    }

    $("selProbenehmer").innerHTML = PROBENEHMER_LISTE.map((n) => `<option value="${escapeHtml(n)}">${escapeHtml(n)}</option>`).join("");

    db = await openDB();
    projekteCache = await idbGetAll("projekte");
    updateNetworkPill();
    renderBanner();
    renderProjectList();

    // Neues Projekt (Pflichtfeld Bauvorhaben!)
    const starteNeues = async () => {
      const bv = $("newBauvorhaben").value.trim();
      if (!bv) {
        showToast("🔒 Bitte zuerst das Bauvorhaben eintragen!", 3200);
        $("newBauvorhaben").focus();
        return;
      }
      const neu = erzeugeNeuesProjekt(bv);
      await idbPut("projekte", neu);
      projekteCache.unshift(neu);
      $("newBauvorhaben").value = "";
      updateNetworkPill();
      await oeffneProjekt(neu.id);
      showToast("✅ Projekt angelegt & lokal am Tablet gesichert!");
    };
    $("btnCreateProject").addEventListener("click", starteNeues);
    $("newBauvorhaben").addEventListener("keydown", (e) => { if (e.key === "Enter") starteNeues(); });

    // Navigation & Sync-Buttons
    $("btnBackHome").addEventListener("click", async () => {
      await speichereAktivesProjektLokal(false);
      zeigeStartseite();
    });
    $("btnTopSyncAll").addEventListener("click", () => syncAlleOffenenProjekte({ silent: false }));
    $("btnSyncAllHome").addEventListener("click", () => syncAlleOffenenProjekte({ silent: false }));
    $("btnSyncCurrent").addEventListener("click", async () => {
      await speichereAktivesProjektLokal(true);
      await syncProjektNachGitHub(aktivesProjekt, { silent: false });
    });

    // Einstellungen
    $("btnOpenSettings").addEventListener("click", () => {
      stopKamera();
      const cfg = loadSyncCfg();
      $("cfgToken").value = cfg.token;
      $("cfgRepo").value = cfg.repo;
      $("cfgBranch").value = cfg.branch;
      $("cfgStatusMsg").innerHTML = "";
      $("viewHome").classList.add("hidden");
      $("viewProject").classList.add("hidden");
      $("viewSettings").classList.remove("hidden");
    });
    $("btnCloseSettings").addEventListener("click", () => {
      $("viewSettings").classList.add("hidden");
      if (aktivesProjekt) $("viewProject").classList.remove("hidden");
      else $("viewHome").classList.remove("hidden");
    });
    $("btnSaveCfg").addEventListener("click", () => {
      saveSyncCfg({
        token: $("cfgToken").value.trim(),
        repo: $("cfgRepo").value.trim() || "konstantinkotrasch-sys/pruefbau-app",
        branch: $("cfgBranch").value.trim() || "projekte-daten",
      });
      $("cfgStatusMsg").innerHTML = `<div class="alert alert-ok">✅ Einstellungen lokal am Tablet gespeichert!</div>`;
      renderBanner();
    });
    $("btnTestCfg").addEventListener("click", async () => {
      const cfg = {
        token: $("cfgToken").value.trim(),
        repo: $("cfgRepo").value.trim() || "konstantinkotrasch-sys/pruefbau-app",
        branch: $("cfgBranch").value.trim() || "projekte-daten",
      };
      saveSyncCfg(cfg);
      $("cfgStatusMsg").innerHTML = `<div class="alert alert-warn">⏳ Prüfe Verbindung zu GitHub...</div>`;
      try {
        const repoInfo = await ghReq(cfg, "GET", "");
        await stelleBranchSicher(cfg);
        $("cfgStatusMsg").innerHTML = `<div class="alert alert-ok">✅ Verbunden mit <strong>${escapeHtml(repoInfo.full_name)}</strong> (Branch: <code>${escapeHtml(cfg.branch)}</code>).</div>`;
        renderBanner();
      } catch (e) {
        $("cfgStatusMsg").innerHTML = `<div class="alert alert-err">❌ ${escapeHtml(e.message)}</div>`;
      }
    });

    // Basisdaten-Inputs
    const bindBasis = (id, key, isNum = false) => {
      const el = $(id);
      const fn = () => {
        if (!aktivesProjekt) return;
        aktivesProjekt[key] = isNum ? (parseFloat(el.value) || 0) : el.value;
        scheduleLocalSave();
      };
      el.addEventListener(el.tagName === "SELECT" || el.type === "date" ? "change" : "input", fn);
    };
    bindBasis("editBauvorhaben", "bauvorhaben_voll");
    bindBasis("inpBerichtNr", "bericht_nr");
    bindBasis("inpPnDatum", "pn_datum");
    bindBasis("selProbenehmer", "probenehmer");
    bindBasis("inpFlaeche", "gesamtflaeche_m2", true);
    bindBasis("inpMasse", "gesamtmasse_vorgabe_t", true);
    bindBasis("inpDichte", "standard_dichte_tm3", true);
    bindBasis("inpAuffaelligkeiten", "auffaelligkeiten_text");
    bindBasis("inpAbweichungen", "abweichungen_plan_text");

    // Schürfe hinzufügen / entfernen
    $("btnAddSchurf").addEventListener("click", () => {
      if (!aktivesProjekt) return;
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
      if (!aktivesProjekt || aktivesProjekt.schuerfe_struktur.length <= 1) return;
      aktivesProjekt.schuerfe_struktur.splice(aktivesProjekt.aktiver_schurf_idx, 1);
      if (aktivesProjekt.aktiver_schurf_idx >= aktivesProjekt.schuerfe_struktur.length) {
        aktivesProjekt.aktiver_schurf_idx = aktivesProjekt.schuerfe_struktur.length - 1;
      }
      scheduleLocalSave();
      renderActiveSchurf();
    });

    // GPS (funktioniert über Tablet-GPS-Chip auch komplett ohne Internet!)
    $("btnGetGps").addEventListener("click", () => {
      if (!navigator.geolocation) {
        showToast("⚠️ Kein GPS-Sensor verfügbar.", 3000);
        return;
      }
      showToast("🛰️ Suche GPS-Satelliten...");
      navigator.geolocation.getCurrentPosition(
        (pos) => {
          const lat = pos.coords.latitude.toFixed(6);
          const lon = pos.coords.longitude.toFixed(6);
          const acc = Math.round(pos.coords.accuracy || 0);
          const schurf = aktivesProjekt.schuerfe_struktur[aktivesProjekt.aktiver_schurf_idx];
          schurf.lat = lat;
          schurf.lon = lon;
          schurf.gps_text = `${lat}, ${lon}`;
          $("inpSchurfGps").value = schurf.gps_text;
          scheduleLocalSave();
          showToast(`✅ GPS gespeichert: ${lat}, ${lon} (±${acc} m)`);
        },
        () => showToast("⚠️ Standort bitte in den Browser-Einstellungen erlauben.", 3500),
        { enableHighAccuracy: true, timeout: 15000, maximumAge: 0 }
      );
    });

    $("inpSchurfGps").addEventListener("input", () => {
      if (!aktivesProjekt) return;
      const schurf = aktivesProjekt.schuerfe_struktur[aktivesProjekt.aktiver_schurf_idx];
      schurf.gps_text = $("inpSchurfGps").value;
      const parsed = parseGpsText(schurf.gps_text);
      if (parsed) {
        schurf.lat = parsed.lat.toFixed(6);
        schurf.lon = parsed.lon.toFixed(6);
      }
      scheduleLocalSave();
    });

    // Kamera, Native-Kamera, Galerie & Drag-and-Drop (ALLE sofort ohne Bestätigung!)
    $("btnToggleCam").addEventListener("click", () => {
      if (camStream) stopKamera();
      else startKamera();
    });
    $("btnCloseCam").addEventListener("click", stopKamera);
    $("btnSnapPhoto").addEventListener("click", fotoAusLiveKameraAufnehmen);

    $("btnNativeCam").addEventListener("click", () => $("inpNativeCamFile").click());
    $("btnPickGallery").addEventListener("click", () => $("inpGalleryFiles").click());
    $("inpNativeCamFile").addEventListener("change", async (e) => {
      await verarbeiteAusgewaehlteDateien(e.target.files);
      e.target.value = "";
    });
    $("inpGalleryFiles").addEventListener("change", async (e) => {
      await verarbeiteAusgewaehlteDateien(e.target.files);
      e.target.value = "";
    });

    const dz = $("dropzoneFotos");
    dz.addEventListener("click", () => $("inpGalleryFiles").click());
    dz.addEventListener("dragover", (e) => { e.preventDefault(); dz.classList.add("dragover"); });
    dz.addEventListener("dragleave", () => dz.classList.remove("dragover"));
    dz.addEventListener("drop", async (e) => {
      e.preventDefault();
      dz.classList.remove("dragover");
      await verarbeiteAusgewaehlteDateien(e.dataTransfer.files);
    });

    // Zoom-Steuerung
    document.querySelectorAll(".zoom-preset").forEach((btn) => {
      btn.addEventListener("click", () => setCamZoom(parseFloat(btn.getAttribute("data-zoom")), false));
    });
    $("btnZoomMinus").addEventListener("click", () => setCamZoom(camZoom.level - 0.25, false));
    $("btnZoomPlus").addEventListener("click", () => setCamZoom(camZoom.level + 0.25, false));
    $("zoomSlider").addEventListener("input", () => setCamZoom(parseFloat($("zoomSlider").value), true));
    $("zoomSlider").addEventListener("change", () => setCamZoom(parseFloat($("zoomSlider").value), false));
    bindePinchZoom();

    // Automatischer Auto-Upload sobald Tablet wieder im Firmen-WLAN ist!
    window.addEventListener("online", () => {
      updateNetworkPill();
      if (loadSyncCfg().token && projekteCache.some((p) => p.dirty)) {
        showToast("📶 WLAN erkannt – lade Offline-Projekte automatisch hoch...", 3500);
        syncAlleOffenenProjekte({ silent: false });
      }
    });
    window.addEventListener("offline", () => {
      updateNetworkPill();
      showToast("📴 Offline – alle Eingaben & Fotos werden weiter lokal am Tablet gesichert.", 3200);
    });

    // Automatisch letztes offenes Projekt wiederherstellen (nach Standby / Galerie-Wechsel)
    const lastOpenId = localStorage.getItem(LS_OPEN_ID_KEY);
    if (lastOpenId && projekteCache.some((p) => p.id === lastOpenId)) {
      await oeffneProjekt(lastOpenId);
    }
  }

  init().catch((e) => {
    console.error(e);
    showToast("Fehler beim Starten: " + e.message, 5000);
  });
})();
