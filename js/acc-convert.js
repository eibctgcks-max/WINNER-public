













(function (global) {
  "use strict";

  
  var CAR_MODELS = {
    0: "Porsche 991 GT3 R",
    1: "Ferrari 488 GT3",
    2: "Mercedes-AMG GT3",
    3: "Audi R8 LMS",
    4: "Nissan GT-R Nismo GT3",
    5: "BMW M6 GT3",
    6: "Bentley Continental GT3",
    7: "Porsche 991II GT3 R",
    8: "Ferrari 488 Challenge Evo",
    10: "Lamborghini Huracan GT3",
    11: "Honda NSX GT3",
    12: "McLaren 650S GT3",
    13: "McLaren 720S GT3",
    14: "Porsche 992 GT3 Cup",
    15: "Porsche 992 GT3 R",
    16: "Ferrari 296 GT3",
    17: "Porsche 935",
    19: "Aston Martin V8 Vantage GT3",
    35: "Lexus RC F GT3",
    50: "Lamborghini Huracan ST EVO2",
    51: "Ferrari 296 GT2",
    52: "Porsche 991II GT2 RS CS Evo",
    53: "KTM X-Bow GT2",
    55: "Mercedes-AMG GT2",
    56: "Maserati MC20 GT2",
    57: "Audi R8 LMS GT2",
    58: "Porsche 935 (2019)",
    61: "Lamborghini Huracan GT3 EVO"
  };

  function userError(message) {
    var error = new Error(message);
    error.userMessage = true;
    return error;
  }

  function toBytes(input) {
    if (!input) return new Uint8Array(0);
    if (input instanceof ArrayBuffer) return new Uint8Array(input);
    if (ArrayBuffer.isView(input)) {
      return new Uint8Array(input.buffer, input.byteOffset, input.byteLength);
    }
    if (Array.isArray(input)) return new Uint8Array(input);
    return new Uint8Array(input);
  }

  
  function detectEncoding(bytes) {
    if (bytes.length >= 3 && bytes[0] === 0xef && bytes[1] === 0xbb && bytes[2] === 0xbf) return "utf-8";
    if (bytes.length >= 2 && bytes[0] === 0xff && bytes[1] === 0xfe) return "utf-16le";
    if (bytes.length >= 2 && bytes[0] === 0xfe && bytes[1] === 0xff) return "utf-16be";
    var sample = Math.min(bytes.length, 4096) & ~1;
    if (sample >= 4) {
      var pairs = sample / 2;
      var evenZeros = 0;
      var oddZeros = 0;
      for (var i = 0; i < pairs; i += 1) {
        if (bytes[i * 2] === 0) evenZeros += 1;
        if (bytes[i * 2 + 2] === 0) oddZeros += 1;
      }
      
      if (bytes[0] !== 0 && bytes[1] === 0) return "utf-16le";
      if (bytes[0] === 0 && bytes[1] !== 0) return "utf-16be";
      if (oddZeros / pairs > 0.55 && evenZeros / pairs < 0.1) return "utf-16le";
      if (evenZeros / pairs > 0.55 && oddZeros / pairs < 0.1) return "utf-16be";
    }
    return "utf-8";
  }

  function decodeBuffer(input) {
    var bytes = toBytes(input);
    var encoding = detectEncoding(bytes);
    var text = new TextDecoder(encoding).decode(bytes);
    if (text.charCodeAt(0) === 0xfeff) text = text.slice(1);
    return { text: text, encoding: encoding };
  }

  

  function readJsonFile(file) {
    return new Promise(function (resolve, reject) {
      if (!file) {
        reject(userError("没有可导入的文件"));
        return;
      }
      if (typeof FileReader === "undefined") {
        reject(userError("当前浏览器不支持文件读取"));
        return;
      }
      var reader = new FileReader();
      reader.onerror = function () {
        reject(userError("文件读取失败"));
      };
      reader.onload = function () {
        var decoded;
        try {
          decoded = decodeBuffer(reader.result);
        } catch (error) {
          reject(error);
          return;
        }
        try {
          resolve({ json: JSON.parse(decoded.text), encoding: decoded.encoding });
        } catch (error) {
          reject(error);
        }
      };
      reader.readAsArrayBuffer(file);
    });
  }

  function isAccSession(obj) {
    return !!obj &&
      typeof obj === "object" &&
      !Array.isArray(obj) &&
      obj.sessionType !== undefined &&
      obj.sessionType !== null &&
      !!obj.sessionResult &&
      typeof obj.sessionResult === "object" &&
      Array.isArray(obj.sessionResult.leaderBoardLines);
  }

  function driverFullName(driver) {
    if (!driver) return "";
    return String((driver.firstName || "") + " " + (driver.lastName || ""));
  }

  function driverDisplayName(driver) {
    if (!driver) return "";
    return driverFullName(driver) || String(driver.shortName || "");
  }

  function carModelName(carModel) {
    var id = Number(carModel);
    if (Number.isFinite(id) && Object.prototype.hasOwnProperty.call(CAR_MODELS, id)) {
      return CAR_MODELS[id];
    }
    return "车型 #" + (carModel === undefined || carModel === null ? "" : carModel);
  }

  function fallbackDriverName(raceNumber) {
    return "车号 #" + (raceNumber === undefined || raceNumber === null ? "" : raceNumber);
  }

  /* YYMMDD_HHMMSS_R.json → { date: "20YY-MM-DD", time: "HH:MM" } */
  function parseFileName(fileName) {
    var base = String(fileName || "").split(/[\\/]/).pop();
    var match = base.match(/(\d{2})(\d{2})(\d{2})_(\d{2})(\d{2})(\d{2})/);
    if (!match) return { date: "", time: "" };
    return {
      date: "20" + match[1] + "-" + match[2] + "-" + match[3],
      time: match[4] + ":" + match[5]
    };
  }

  function toResults(obj, fileName) {
    if (!isAccSession(obj)) throw userError("不是 ACC 原始结果文件");
    if (String(obj.sessionType).toUpperCase() !== "R") {
      throw userError("只支持正赛(R)文件，排位/练习请忽略");
    }

    var sessionResult = obj.sessionResult || {};
    var lines = sessionResult.leaderBoardLines || [];
    var carById = {};
    var i;
    for (i = 0; i < lines.length; i += 1) {
      var line = lines[i] || {};
      var car = line.car || {};
      if (car.carId !== undefined && car.carId !== null) {
        carById[String(car.carId)] = car;
      }
    }

    var leaderTime = 0;
    if (lines.length) {
      var leaderTiming = (lines[0] && lines[0].timing) || {};
      leaderTime = Number(leaderTiming.totalTime) || 0;
    }

    var finalRanking = [];
    for (i = 0; i < lines.length; i += 1) {
      var entry = lines[i] || {};
      var entryCar = entry.car || {};
      var timing = entry.timing || {};
      var drivers = Array.isArray(entryCar.drivers) ? entryCar.drivers : [];
      var currentIndex = Number(entry.currentDriverIndex);
      var driver = (Number.isFinite(currentIndex) && drivers[currentIndex]) || drivers[0] || entry.currentDriver || {};
      var officialTime = Number(timing.totalTime);
      if (!Number.isFinite(officialTime)) officialTime = null;
      
      var ballastKg = Number(entryCar.ballastKg);
      if (!Number.isFinite(ballastKg)) ballastKg = 0;
      var gapToLeader = i === 0 ? 0 : (officialTime === null ? null : officialTime - leaderTime);
      finalRanking.push({
        position: i + 1,
        driverName: driverDisplayName(driver) || fallbackDriverName(entryCar.raceNumber),
        shortName: String(driver.shortName || ""),
        playerId: driver.playerId || "",
        carId: entryCar.carId,
        raceNumber: entryCar.raceNumber,
        carModel: entryCar.carModel,
        carName: carModelName(entryCar.carModel),
        carClass: entryCar.carGroup || "",
        team: entryCar.teamName || "",
        officialTime: officialTime,
        gapToLeaderMs: gapToLeader,
        bestLap: timing.bestLap,
        lapCount: timing.lapCount,
        ballastKg: ballastKg
      });
    }

    var lapsByDriver = [];
    var groupByKey = {};
    var sourceLaps = Array.isArray(obj.laps) ? obj.laps : [];
    var j;
    for (j = 0; j < sourceLaps.length; j += 1) {
      var lap = sourceLaps[j];
      if (!lap) continue;
      var key = String(lap.carId) + "|" + String(lap.driverIndex);
      var group = groupByKey[key];
      if (!group) {
        var lapCar = carById[String(lap.carId)] || {};
        var lapDrivers = Array.isArray(lapCar.drivers) ? lapCar.drivers : [];
        var lapDriverIndex = Number(lap.driverIndex);
        if (!Number.isFinite(lapDriverIndex)) lapDriverIndex = 0;
        var lapDriver = lapDrivers[lapDriverIndex] || null;
        group = {
          carId: lap.carId,
          driverIndex: lapDriverIndex,
          driverName: driverDisplayName(lapDriver) || fallbackDriverName(lapCar.raceNumber === undefined || lapCar.raceNumber === null ? lap.carId : lapCar.raceNumber),
          raceNumber: lapCar.raceNumber,
          carName: lapCar.carModel === undefined || lapCar.carModel === null ? "" : carModelName(lapCar.carModel),
          laps: []
        };
        groupByKey[key] = group;
        lapsByDriver.push(group);
      }
      group.laps.push({
        lapNumber: group.laps.length + 1,
        lapTime: lap.laptime,
        isValidForBest: lap.isValidForBest !== false,
        splits: Array.isArray(lap.splits) ? lap.splits.slice() : []
      });
    }

    var stamp = parseFileName(fileName);
    var session = {
      serverName: obj.serverName || "",
      trackName: obj.trackName || "",
      sessionType: "R",
      isWetSession: sessionResult.isWetSession,
      bestLap: sessionResult.bestlap,
      entries: lines.length,
      date: stamp.date,
      time: stamp.time
    };

    return {
      importedAt: new Date().toISOString(),
      sourceName: fileName || "",
      session: session,
      finalRanking: finalRanking,
      lapsByDriver: lapsByDriver,
      lapsByCar: []
    };
  }

  global.TZCCAccConvert = {
    isAccSession: isAccSession,
    toResults: toResults,
    readJsonFile: readJsonFile,
    decodeBuffer: decodeBuffer
  };
})(typeof window !== "undefined" ? window : this);
