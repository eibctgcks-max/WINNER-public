






















(function (root, factory) {
  "use strict";
  var api = factory();
  if (typeof module === "object" && module.exports) module.exports = api;
  if (root) root.TZCCResultMatch = api;
})(typeof globalThis !== "undefined" ? globalThis : (typeof window !== "undefined" ? window : this), function () {
  "use strict";

  var METHOD_LABELS = {
    steam: "SteamID 命中",
    name: "姓名命中",
    shortName: "简称命中"
  };

  var STATUS_RANK = { approved: 0, pending: 1, rejected: 2 };

  function textOf(value) {
    return String(value === undefined || value === null ? "" : value);
  }

  function stripDiacritics(value) {
    var text = textOf(value);
    if (typeof text.normalize === "function") text = text.normalize("NFKD");
    return text.replace(/[\u0300-\u036f]/g, "");
  }

  

  function normalizeSteamId(value) {
    var raw = textOf(value);
    if (!raw) return "";
    var digits = raw.replace(/^s/i, "").replace(/\D/g, "");
    return digits.length >= 6 ? digits : "";
  }

  

  function normalizeName(value) {
    return stripDiacritics(value)
      
      .replace(/[^\p{L}\p{N}]/gu, "");
  }

  function normalizeCode(value) {
    var code = textOf(value).toUpperCase().replace(/[^A-Z]/g, "");
    return code.length === 3 ? code : "";
  }

  function normalizeCarNumber(value) {
    return textOf(value).toUpperCase().replace(/\s+/g, "").replace(/^0+(?=\d)/, "");
  }

  function addNameKey(set, value) {
    var key = normalizeName(value);
    if (key) set.add(key);
  }

  
  function nameKeysFromParts(lastName, firstName) {
    var set = new Set();
    var last = normalizeName(lastName);
    var first = normalizeName(firstName);
    if (last && first) {
      set.add(last + first);
      set.add(first + last);
    } else if (last) {
      addNameKey(set, last);
    } else if (first) {
      addNameKey(set, first);
    }
    return set;
  }

  function nameKeysFromFullName(fullName) {
    var set = new Set();
    addNameKey(set, fullName);
    return set;
  }

  function intersectionSize(a, b) {
    var count = 0;
    a.forEach(function (value) {
      if (b.has(value)) count += 1;
    });
    return count;
  }

  function orderOf(reg) {
    var order = Number(reg && reg.order);
    return Number.isFinite(order) && order > 0 ? order : Number.POSITIVE_INFINITY;
  }

  function createdStamp(reg) {
    var stamp = Date.parse(textOf(reg && reg.createdAt));
    return Number.isFinite(stamp) ? stamp : Number.POSITIVE_INFINITY;
  }

  function registrationDisplayName(reg) {
    if (!reg) return "未命名车手";
    var name = textOf(reg.lastName) + textOf(reg.firstName);
    return name || "未命名车手";
  }

  function registrationIdOf(reg, index) {
    return textOf(reg && reg.id) || "reg-" + index;
  }

  

  function compareCandidates(a, b, rowView) {
    var aSameNumber = normalizeCarNumber(a.reg.carNumber) &&
      normalizeCarNumber(a.reg.carNumber) === rowView.carNumber;
    var bSameNumber = normalizeCarNumber(b.reg.carNumber) &&
      normalizeCarNumber(b.reg.carNumber) === rowView.carNumber;
    if (aSameNumber !== bSameNumber) return aSameNumber ? -1 : 1;

    var aSameGroup = Boolean(a.group && rowView.group && a.group === rowView.group);
    var bSameGroup = Boolean(b.group && rowView.group && b.group === rowView.group);
    if (aSameGroup !== bSameGroup) return aSameGroup ? -1 : 1;

    var aStatus = STATUS_RANK[textOf(a.reg.status)] === undefined ? 3 : STATUS_RANK[textOf(a.reg.status)];
    var bStatus = STATUS_RANK[textOf(b.reg.status)] === undefined ? 3 : STATUS_RANK[textOf(b.reg.status)];
    if (aStatus !== bStatus) return aStatus - bStatus;

    var aOrder = orderOf(a.reg);
    var bOrder = orderOf(b.reg);
    if (aOrder !== bOrder) return aOrder - bOrder;

    var aCreated = createdStamp(a.reg);
    var bCreated = createdStamp(b.reg);
    if (aCreated !== bCreated) return aCreated - bCreated;

    return a.key.localeCompare(b.key);
  }

  function buildRegistrationViews(registrations) {
    return (Array.isArray(registrations) ? registrations : []).map(function (reg, index) {
      var key = registrationIdOf(reg, index);
      return {
        index: index,
        key: key,
        reg: reg,
        group: inferCarGroup(reg),
        steam: normalizeSteamId(reg && reg.steamId),
        names: nameKeysFromParts(reg && reg.lastName, reg && reg.firstName),
        codes: (function () {
          var set = new Set();
          var fromCode = normalizeCode(reg && reg.driverCode);
          var fromShort = normalizeCode(reg && reg.shortName);
          if (fromCode) set.add(fromCode);
          if (fromShort) set.add(fromShort);
          return set;
        })()
      };
    });
  }

  function buildEntrylistIndex(entrylist) {
    var map = Object.create(null);
    (Array.isArray(entrylist) ? entrylist : []).forEach(function (entry) {
      if (!entry) return;
      var steam = normalizeSteamId(entry.playerID || entry.playerId || entry.steamId);
      if (steam && !map[steam]) map[steam] = entry;
    });
    return map;
  }

  function buildRowView(row, entrylistIndex) {
    var playerId = normalizeSteamId(row && row.playerId);
    var entry = playerId && entrylistIndex ? entrylistIndex[playerId] : null;
    var names = nameKeysFromFullName(row && row.driverName);
    var codes = new Set();
    var carNumber = normalizeCarNumber(row && row.raceNumber);

    if (entry) {
      nameKeysFromParts(entry.lastName, entry.firstName).forEach(function (key) {
        names.add(key);
      });
      var entryCode = normalizeCode(entry.shortName);
      if (entryCode) codes.add(entryCode);
    }
    var rowCode = normalizeCode(row && row.shortName);
    if (rowCode) codes.add(rowCode);

    return {
      row: row,
      playerId: playerId,
      names: names,
      codes: codes,
      carNumber: carNumber,
      group: inferCarGroup(row)
    };
  }

  function findCandidate(view, views, used, predicate) {
    var candidates = views.filter(function (item) {
      return !used[item.index] && predicate(item);
    });
    if (!candidates.length) return null;
    candidates.sort(function (a, b) {
      return compareCandidates(a, b, view);
    });
    return candidates[0];
  }

  






  function matchRegistrations(ranking, registrations, entrylist) {
    var rows = Array.isArray(ranking) ? ranking : [];
    var views = buildRegistrationViews(registrations);
    var entrylistIndex = buildEntrylistIndex(entrylist);
    var used = Object.create(null);
    var hits = new Array(rows.length);
    var rowViews = rows.map(function (row) {
      return buildRowView(row, entrylistIndex);
    });

    function runTier(predicate, method) {
      rowViews.forEach(function (view, index) {
        if (hits[index]) return;
        var candidate = findCandidate(view, views, used, function (item) {
          return predicate(item, view);
        });
        if (!candidate) return;
        used[candidate.index] = true;
        hits[index] = {
          row: view.row,
          index: index,
          registrationId: candidate.key,
          registration: candidate.reg,
          method: method,
          methodLabel: METHOD_LABELS[method] || method
        };
      });
    }

    
    runTier(function (item, view) {
      return Boolean(view.playerId && item.steam && view.playerId === item.steam);
    }, "steam");

    
    runTier(function (item, view) {
      return intersectionSize(view.names, item.names) > 0;
    }, "name");

    
    runTier(function (item, view) {
      return view.codes.size > 0 && intersectionSize(view.codes, item.codes) > 0;
    }, "shortName");

    var matched = [];
    var unmatched = [];
    rows.forEach(function (row, index) {
      if (hits[index]) {
        matched.push(hits[index]);
      } else {
        unmatched.push({ row: row, index: index, reason: "未匹配到报名记录（外卡 / 替跑 / 未报名）" });
      }
    });

    var absent = views.filter(function (item) {
      return !used[item.index];
    }).map(function (item) {
      return item.reg;
    });

    return {
      matched: matched,
      unmatched: unmatched,
      absent: absent,
      counts: {
        ranking: rows.length,
        registrations: views.length,
        matched: matched.length,
        unmatched: unmatched.length,
        absent: absent.length
      }
    };
  }

  



  var GROUP_ORDER = ["GT3", "GT4", "GT2", "TCX", ""];

  var GROUP_KEYWORDS = {
    GT2: /(^|[^A-Z0-9])(?:935|GT2|MC20|X-?BOW)/,
    TCX: /(^|[^A-Z0-9])(?:TCX|TCR)|TOURING|M2 CS|ELANTRA|CIVIC|LEON|RS ?3 LMS/,
    GT4: /(^|[^A-Z0-9])(?:GT4|570S|CAYMAN|M4 GT4|VANTAGE GT4|AMG GT4|R8 LMS GT4)/,
    GT3: /(^|[^A-Z0-9])(?:GT3|R8 LMS|HURACAN|488|296|720S|650S|VANTAGE|RC F|M6|CONTINENTAL|GT-R|NSX|AMG GT3|M4 GT3)/
  };

  function carGroupSource(input) {
    if (typeof input === "string") return input;
    if (!input || typeof input !== "object") return "";
    var parts = [];
    ["carClass", "carGroup", "group", "carModel", "carName", "forcedCarModel"].forEach(function (field) {
      var value = input[field];
      if (value === undefined || value === null || value === "") return;
      parts.push(String(value));
    });
    return parts.join(" ");
  }

  



  function inferCarGroup(input) {
    var raw = carGroupSource(input).toUpperCase().trim();
    if (!raw) return "";

    var explicit = raw.match(/(^|[^A-Z0-9])(GT3|GT4|GT2|TCX)(?![A-Z0-9])/);
    if (explicit) return explicit[2];

    if (GROUP_KEYWORDS.GT2.test(raw)) return "GT2";
    if (GROUP_KEYWORDS.TCX.test(raw)) return "TCX";
    if (GROUP_KEYWORDS.GT4.test(raw)) return "GT4";
    if (GROUP_KEYWORDS.GT3.test(raw)) return "GT3";
    return "";
  }

  function groupDisplayName(key) {
    return key || "未分组";
  }

  
  function groupRegistrationsByCar(registrations) {
    var groups = GROUP_ORDER.map(function (key) {
      return { key: key, label: groupDisplayName(key), items: [], count: 0 };
    });
    var byKey = Object.create(null);
    groups.forEach(function (group) {
      byKey[group.key] = group;
    });

    (Array.isArray(registrations) ? registrations : []).forEach(function (reg) {
      var key = inferCarGroup(reg);
      byKey[Object.prototype.hasOwnProperty.call(byKey, key) ? key : ""].items.push(reg);
    });

    groups.forEach(function (group) {
      group.items.sort(function (a, b) {
        var ao = orderOf(a);
        var bo = orderOf(b);
        if (ao !== bo) return ao - bo;
        var at = createdStamp(a);
        var bt = createdStamp(b);
        if (at !== bt) return at - bt;
        return registrationDisplayName(a).localeCompare(registrationDisplayName(b), "zh-Hans-CN");
      });
      group.count = group.items.length;
    });

    return groups;
  }

  return {
    METHOD_LABELS: METHOD_LABELS,
    GROUP_ORDER: GROUP_ORDER,
    normalizeSteamId: normalizeSteamId,
    normalizeName: normalizeName,
    normalizeCode: normalizeCode,
    registrationDisplayName: registrationDisplayName,
    matchRegistrations: matchRegistrations,
    inferCarGroup: inferCarGroup,
    groupRegistrationsByCar: groupRegistrationsByCar
  };
});
