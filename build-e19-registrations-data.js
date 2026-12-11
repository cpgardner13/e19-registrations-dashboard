const fs = require("fs");
const path = require("path");

const EVENTS = [
  {
    key: "whale",
    id: "whale-pass",
    name: "2027 E19 Whale Pass",
    eventId: 1372,
    eventDate: "2027-02-02",
    eventUrl: "https://registration.oa-scouting.org/Event/1372"
  },
  {
    key: "nef",
    id: "nef-2027",
    name: "Section E19 New England Fellowship 2027",
    eventId: 1370,
    eventDate: "2027-06-11",
    eventUrl: "https://registration.oa-scouting.org/Event/1370"
  },
  {
    key: "act",
    id: "act-2027",
    name: "Section E19 ACT Conference 2027",
    eventId: 1371,
    eventDate: "2027-04-03",
    eventUrl: "https://registration.oa-scouting.org/Event/1371"
  }
];

function readArg(flag) {
  const i = process.argv.indexOf(flag);
  if (i < 0 || i + 1 >= process.argv.length) return null;
  return process.argv[i + 1];
}

function parseCsv(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let q = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (q) {
      if (c === '"') {
        if (text[i + 1] === '"') {
          cell += '"';
          i++;
        } else q = false;
      } else cell += c;
    } else {
      if (c === '"') q = true;
      else if (c === ",") {
        row.push(cell);
        cell = "";
      } else if (c === "\n") {
        row.push(cell);
        rows.push(row);
        row = [];
        cell = "";
      } else if (c !== "\r") cell += c;
    }
  }
  if (cell.length || row.length) {
    row.push(cell);
    rows.push(row);
  }
  return rows.filter((r) => r.some((v) => String(v).trim() !== ""));
}

function findHeaderKey(headers, candidates) {
  const map = headers.map((h) => String(h).trim().toLowerCase());
  for (const c of candidates) {
    const idx = map.indexOf(c.toLowerCase());
    if (idx >= 0) return headers[idx];
  }
  for (let i = 0; i < headers.length; i++) {
    const h = String(headers[i]).trim().toLowerCase();
    for (const c of candidates) {
      if (h.includes(c.toLowerCase())) return headers[i];
    }
  }
  return null;
}

function parseEventCsv(filePath) {
  if (!filePath) return [];
  const raw = fs.readFileSync(filePath, "utf8");
  const rows = parseCsv(raw);
  if (!rows.length) return [];
  const headers = rows[0];
  const body = rows.slice(1).map((r) => {
    const out = {};
    for (let i = 0; i < headers.length; i++) out[headers[i]] = r[i] || "";
    return out;
  });

  const nameCol = findHeaderKey(headers, ["name", "registrant", "participant"]);
  const lodgeCol = findHeaderKey(headers, ["lodge"]);
  const dobCol = findHeaderKey(headers, ["date of birth", "birth date", "dob"]);
  const ageCol = findHeaderKey(headers, ["age"]);
  const genderCol = findHeaderKey(headers, ["gender", "sex"]);
  const variantCol = findHeaderKey(headers, ["variant", "registration option", "ticket", "option"]);
  const firstNameCol = findHeaderKey(headers, ["first name", "firstname"]);
  const lastNameCol = findHeaderKey(headers, ["last name", "lastname"]);

  return body.map((r) => {
    let name = "";
    if (nameCol) name = String(r[nameCol] || "").trim();
    if (!name && (firstNameCol || lastNameCol)) {
      name = `${String(r[firstNameCol] || "").trim()} ${String(r[lastNameCol] || "").trim()}`.trim();
    }
    return {
      name,
      lodge: lodgeCol ? String(r[lodgeCol] || "").trim() : "",
      dob: dobCol ? String(r[dobCol] || "").trim() : "",
      age: ageCol ? String(r[ageCol] || "").trim() : "",
      gender: genderCol ? String(r[genderCol] || "").trim() : "",
      variant: variantCol ? String(r[variantCol] || "").trim() : ""
    };
  }).filter((r) => r.name || r.lodge || r.gender || r.variant || r.dob || r.age);
}

function main() {
  const outFile = readArg("--out") || "e19-event-registrations-data.json";
  const byKey = {
    whale: readArg("--whale"),
    nef: readArg("--nef"),
    act: readArg("--act")
  };

  const payload = {
    generatedAt: new Date().toISOString(),
    events: EVENTS.map((ev) => ({
      ...ev,
      attendees: parseEventCsv(byKey[ev.key])
    }))
  };

  fs.writeFileSync(path.resolve(outFile), JSON.stringify(payload, null, 2), "utf8");
  console.log(`Wrote ${path.resolve(outFile)}`);
}

main();
