






"use strict";
const { DatabaseSync } = require("node:sqlite");
const fs = require("fs");
const path = require("path");

const DB = path.join(__dirname, "tzcc.sqlite3");
const KEY = "changelog";

function readList() {
  const db = new DatabaseSync(DB, { readOnly: true });
  const row = db.prepare("select value from app_data where key = ?").get(KEY);
  db.close();
  if (!row) return [];
  try { return JSON.parse(row.value); } catch (e) { return []; }
}

function writeList(list) {
  const db = new DatabaseSync(DB);
  db.prepare(
    "insert into app_data (key, value, updated_at) values (?, ?, current_timestamp) " +
      "on conflict(key) do update set value = excluded.value, updated_at = current_timestamp"
  ).run(KEY, JSON.stringify(list));
  db.close();
}

function list() {
  const entries = readList();
  if (!entries.length) { console.log("（暂无更新记录）"); return; }
  console.log(entries.length + " 条记录：");
  entries.forEach(function (e) {
    console.log("  " + e.version + "  " + e.date + "  " + e.title + "  (" + (e.items || []).length + " 条要点)");
  });
}

function add(version, title, rawItems, badge) {
  if (!version || !title) {
    console.error("用法：node update-log.js add <version> <title> <items> [badge]");
    process.exit(1);
  }
  var items;
  if (rawItems && rawItems.startsWith("@")) {
    var file = rawItems.slice(1);
    if (!fs.existsSync(file)) { console.error("文件不存在：" + file); process.exit(1); }
    items = fs
      .readFileSync(file, "utf8")
      .split(/\r?\n/)
      .map(function (s) { return s.trim(); })
      .filter(Boolean);
  } else {
    items = String(rawItems || "").split("||").map(function (s) { return s.trim(); }).filter(Boolean);
  }
  var entries = readList();
  
  var idx = entries.findIndex(function (e) { return e.version === version; });
  var entry = {
    id: "chg-" + Date.now().toString(36) + "-" + Math.random().toString(16).slice(2, 4),
    version: version,
    date: new Date().toISOString().slice(0, 10),
    title: title,
    badge: badge || "",
    items: items,
  };
  if (idx >= 0) { entry.id = entries[idx].id; entries[idx] = entry; }
  else entries.push(entry);
  writeList(entries);
  console.log("✅ 已记录 " + version + "「" + title + "」（" + items.length + " 条要点）");
}

var cmd = process.argv[2];
if (cmd === "add") {
  add(process.argv[3], process.argv[4], process.argv[5], process.argv[6]);
} else {
  list();
}
