"use client";
import type { Card, Lecture } from "./db";
import { firstRef, slidePic } from "./slides";

/**
 * Makes an Anki deck (.apkg) on the student's device. An .apkg is a zip with a small SQLite database (Anki's
 * long-supported "schema 11", which every Anki app opens) and the pictures the cards use.
 */
const MODEL_ID = 1766534400001; // never change: Anki uses it to recognise Nursely's cards when a deck is imported again
const US = "\x1f"; // what Anki puts between a note's fields

const html = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/\n/g, "<br>");

async function sha1(s: string) {
  return new Uint8Array(await crypto.subtle.digest("SHA-1", new TextEncoder().encode(s)));
}
/** The same words always give the same number, so importing a newer copy updates the deck instead of doubling it. */
async function idFrom(s: string) {
  return (await sha1(s)).slice(0, 6).reduce((n, b) => n * 256 + b, 0) + 1;
}

const TABLES = `
CREATE TABLE col (id integer primary key, crt integer not null, mod integer not null, scm integer not null, ver integer not null, dty integer not null, usn integer not null, ls integer not null, conf text not null, models text not null, decks text not null, dconf text not null, tags text not null);
CREATE TABLE notes (id integer primary key, guid text not null, mid integer not null, mod integer not null, usn integer not null, tags text not null, flds text not null, sfld integer not null, csum integer not null, flags integer not null, data text not null);
CREATE TABLE cards (id integer primary key, nid integer not null, did integer not null, ord integer not null, mod integer not null, usn integer not null, type integer not null, queue integer not null, due integer not null, ivl integer not null, factor integer not null, reps integer not null, lapses integer not null, left integer not null, odue integer not null, odid integer not null, flags integer not null, data text not null);
CREATE TABLE revlog (id integer primary key, cid integer not null, usn integer not null, ease integer not null, ivl integer not null, lastIvl integer not null, factor integer not null, time integer not null, type integer not null);
CREATE TABLE graves (usn integer not null, oid integer not null, type integer not null);
CREATE INDEX ix_notes_usn on notes (usn); CREATE INDEX ix_cards_usn on cards (usn); CREATE INDEX ix_revlog_usn on revlog (usn);
CREATE INDEX ix_cards_nid on cards (nid); CREATE INDEX ix_cards_sched on cards (did, queue, due); CREATE INDEX ix_revlog_cid on revlog (cid); CREATE INDEX ix_notes_csum on notes (csum);`;

const CSS = `.card{font-family:Nunito,system-ui,sans-serif;font-size:21px;line-height:1.45;text-align:center;color:#3b2240;background:#fffafc;padding:12px}
.nightMode .card,.card.nightMode{color:#f6e9f2;background:#241a28}
.note{margin-top:14px;font-size:17px;opacity:.85}.source{margin-top:12px;font-size:14px;opacity:.65}
img{max-width:100%;margin-top:14px;border-radius:12px}`;

export async function makeAnkiDeck(lecture: Lecture, cards: Card[]): Promise<Blob> {
  const [{ default: initSqlJs }, { default: JSZip }] = await Promise.all([import("sql.js"), import("jszip")]);
  const SQL = await initSqlJs({ locateFile: () => "/sql-wasm-1.17.0.wasm" });
  const now = Date.now();
  const secs = Math.floor(now / 1000);
  const deckId = await idFrom(`deck:${lecture.id}`);
  const deck = (id: number, name: string) => ({
    id, name, mod: secs, usn: -1, desc: "", dyn: 0, conf: 1, collapsed: false, browserCollapsed: false, extendNew: 0, extendRev: 0,
    newToday: [0, 0], revToday: [0, 0], lrnToday: [0, 0], timeToday: [0, 0],
  });
  const field = (name: string, ord: number) => ({ name, ord, sticky: false, rtl: false, font: "Arial", size: 20, media: [] });
  const model = {
    id: MODEL_ID, name: "Nursely", type: 0, mod: secs, usn: -1, sortf: 0, did: deckId, tags: [], vers: [], css: CSS, latexPre: "", latexPost: "",
    flds: ["Front", "Back", "My note", "Slide", "Source"].map(field),
    tmpls: [{
      name: "Card 1", ord: 0, did: null, bqfmt: "", bafmt: "", qfmt: "{{Front}}",
      afmt: '{{FrontSide}}<hr id="answer">{{Back}}{{#My note}}<div class="note">📝 {{My note}}</div>{{/My note}}{{Slide}}{{#Source}}<div class="source">{{Source}}</div>{{/Source}}',
    }],
    req: [[0, "any", [0]]],
  };
  const dconf = {
    id: 1, name: "Default", mod: 0, usn: 0, maxTaken: 60, autoplay: true, timer: 0, replayq: true, dyn: false,
    new: { delays: [1, 10], ints: [1, 4, 7], initialFactor: 2500, order: 1, perDay: 20, bury: false, separate: true },
    rev: { perDay: 200, ease4: 1.3, fuzz: 0.05, ivlFct: 1, maxIvl: 36500, bury: false, minSpace: 1 },
    lapse: { delays: [10], mult: 0, minInt: 1, leechFails: 8, leechAction: 0 },
  };
  const conf = { nextPos: cards.length + 1, estTimes: true, activeDecks: [1], sortType: "noteFld", timeLim: 0, sortBackwards: false, addToCur: true, curDeck: 1, newBury: true, newSpread: 0, dueCounts: true, curModel: MODEL_ID, collapseTime: 1200 };

  const zip = new JSZip();
  const media: Record<string, string> = {};
  const pictures = new Map<string, string>();
  /** The slide the card came from, as an <img>. Several cards on one slide share one picture. */
  const slide = async (c: Card) => {
    const ref = c.mine ? null : (firstRef(c.source) ?? firstRef(c.back));
    if (!ref) return "";
    const key = `${ref.kind}-${ref.n}`.toLowerCase();
    if (!pictures.has(key)) {
      const pic = await slidePic(lecture.id, ref);
      if (!pic) pictures.set(key, "");
      else {
        const file = `nursely-${lecture.id.slice(0, 8)}-${key}.${pic.blob.type.split("/")[1]?.replace("jpeg", "jpg") || "jpg"}`;
        const n = Object.keys(media).length;
        media[n] = file;
        zip.file(String(n), pic.blob);
        pictures.set(key, `<img src="${file}">`);
      }
    }
    return pictures.get(key)!;
  };

  const sql = new SQL.Database();
  try {
    sql.run(TABLES);
    sql.run("INSERT INTO col VALUES (1,?,?,?,11,0,0,0,?,?,?,?,'{}')", [
      secs, now, now, JSON.stringify(conf), JSON.stringify({ [MODEL_ID]: model }),
      JSON.stringify({ 1: deck(1, "Default"), [deckId]: deck(deckId, `Nursely::${lecture.title.replace(/::+/g, ":").replace(/"/g, "'")}`) }),
      JSON.stringify({ 1: dconf }),
    ]);
    for (const [i, c] of cards.entries()) {
      const front = html(c.front);
      const fields = [front, html(c.back), html(c.note ?? ""), await slide(c), html(c.source)].join(US);
      const first4 = (await sha1(front)).slice(0, 4).reduce((n, b) => n * 256 + b, 0); // how Anki spots duplicates
      const tag = c.topic.trim().replace(/\s+/g, "_").replace(/["]/g, "");
      const id = now + i;
      sql.run("INSERT INTO notes VALUES (?,?,?,?,-1,?,?,?,?,0,'')", [id, c.id, MODEL_ID, secs, tag ? ` ${tag} ` : "", fields, front, first4]);
      sql.run("INSERT INTO cards VALUES (?,?,?,0,?,-1,0,0,?,0,0,0,0,0,0,0,0,'')", [id, id, deckId, secs, i + 1]);
    }
    zip.file("collection.anki2", sql.export());
  } finally {
    sql.close();
  }
  zip.file("media", JSON.stringify(media));
  return zip.generateAsync({ type: "blob", mimeType: "application/octet-stream", compression: "DEFLATE" });
}

export async function downloadAnkiDeck(lecture: Lecture, cards: Card[]) {
  const url = URL.createObjectURL(await makeAnkiDeck(lecture, cards));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${lecture.title.replace(/[^\p{L}\p{N} _-]+/gu, "").trim().slice(0, 60) || "Nursely deck"}.apkg`;
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
