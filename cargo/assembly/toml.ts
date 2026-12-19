// toml.ts — Minimal TOML parser for Cargo.toml files.
// Supports: strings, integers, booleans, arrays, tables, inline tables.

export class TomlValue {
  kind: i32; // 0=string, 1=int, 2=float, 3=bool, 4=array, 5=table
  strVal: string = "";
  intVal: i64 = 0;
  floatVal: f64 = 0.0;
  boolVal: bool = false;
  arrVal: Array<TomlValue> = new Array<TomlValue>();
  tblVal: Map<string, TomlValue> = new Map<string, TomlValue>();

  static str(v: string): TomlValue {
    const t = new TomlValue();
    t.kind = 0; t.strVal = v;
    return t;
  }
  static int(v: i64): TomlValue {
    const t = new TomlValue();
    t.kind = 1; t.intVal = v;
    return t;
  }
  static float(v: f64): TomlValue {
    const t = new TomlValue();
    t.kind = 2; t.floatVal = v;
    return t;
  }
  static bool(v: bool): TomlValue {
    const t = new TomlValue();
    t.kind = 3; t.boolVal = v;
    return t;
  }
  static arr(): TomlValue {
    const t = new TomlValue();
    t.kind = 4;
    return t;
  }
  static tbl(): TomlValue {
    const t = new TomlValue();
    t.kind = 5;
    return t;
  }

  isStr(): bool { return this.kind == 0; }
  isInt(): bool { return this.kind == 1; }
  isFloat(): bool { return this.kind == 2; }
  isBool(): bool { return this.kind == 3; }
  isArr(): bool { return this.kind == 4; }
  isTbl(): bool { return this.kind == 5; }

  get(key: string): TomlValue | null {
    if (this.kind != 5) return null;
    if (!this.tblVal.has(key)) return null;
    return this.tblVal.get(key);
  }

  getString(key: string, def: string = ""): string {
    const v = this.get(key);
    if (v != null && v!.isStr()) return v!.strVal;
    return def;
  }

  getTable(key: string): TomlValue | null {
    const v = this.get(key);
    if (v != null && v!.isTbl()) return v!;
    return null;
  }

  getArray(key: string): TomlValue | null {
    const v = this.get(key);
    if (v != null && v!.isArr()) return v!;
    return null;
  }
}

export function parseToml(src: string): TomlValue {
  const root = TomlValue.tbl();
  let currentTable = root;
  const lines = splitLines(src);

  for (let i = 0; i < lines.length; i++) {
    let line = lines[i].trim();

    // Skip empty lines and comments
    if (line.length == 0 || line.charCodeAt(0) == 35) continue; // #

    // Table header [section] or [[array-of-tables]]
    if (line.charCodeAt(0) == 91) { // [
      if (line.length > 1 && line.charCodeAt(1) == 91) {
        // [[array-of-tables]]
        const end = line.indexOf("]]");
        if (end > 0) {
          const path = line.substring(2, end).trim();
          currentTable = ensureArrayTable(root, path);
        }
      } else {
        // [table]
        const end = line.indexOf("]");
        if (end > 0) {
          const path = line.substring(1, end).trim();
          currentTable = ensureTable(root, path);
        }
      }
      continue;
    }

    // Key = value
    const eqIdx = line.indexOf("=");
    if (eqIdx > 0) {
      const key = line.substring(0, eqIdx).trim();
      const valStr = line.substring(eqIdx + 1).trim();
      const val = parseValue(valStr);
      currentTable.tblVal.set(key, val);
    }
  }

  return root;
}

function splitLines(s: string): Array<string> {
  const result = new Array<string>();
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    if (s.charCodeAt(i) == 10) { // \n
      let end = i;
      if (end > start && s.charCodeAt(end - 1) == 13) end--; // strip \r
      result.push(s.substring(start, end));
      start = i + 1;
    }
  }
  if (start < s.length) {
    result.push(s.substring(start));
  }
  return result;
}

function parseValue(s: string): TomlValue {
  if (s.length == 0) return TomlValue.str("");

  const c0 = s.charCodeAt(0);

  // String: "..." or '...'
  if (c0 == 34) { // "
    // Check for multi-line """..."""
    if (s.length >= 6 && s.charCodeAt(1) == 34 && s.charCodeAt(2) == 34) {
      const end = s.lastIndexOf('"""');
      if (end > 2) return TomlValue.str(s.substring(3, end));
      return TomlValue.str(s.substring(3));
    }
    const end = s.indexOf('"', 1);
    if (end > 0) return TomlValue.str(unescapeTomlString(s.substring(1, end)));
    return TomlValue.str(s.substring(1));
  }
  if (c0 == 39) { // '
    const end = s.indexOf("'", 1);
    if (end > 0) return TomlValue.str(s.substring(1, end));
    return TomlValue.str(s.substring(1));
  }

  // Boolean
  if (s == "true") return TomlValue.bool(true);
  if (s == "false") return TomlValue.bool(false);

  // Array [...]
  if (c0 == 91) { // [
    return parseArray(s);
  }

  // Inline table { key = val, ... }
  if (c0 == 123) { // {
    return parseInlineTable(s);
  }

  // Strip inline comments
  let valEnd = s.length;
  for (let i = 0; i < s.length; i++) {
    if (s.charCodeAt(i) == 35) { // #
      valEnd = i;
      break;
    }
  }
  const cleaned = s.substring(0, valEnd).trim();

  // Number (int or float)
  if (isNumStart(cleaned.charCodeAt(0)) || cleaned.charCodeAt(0) == 43 || cleaned.charCodeAt(0) == 45) {
    if (cleaned.indexOf(".") >= 0 || cleaned.indexOf("e") >= 0 || cleaned.indexOf("E") >= 0) {
      return TomlValue.float(parseFloat(cleaned));
    }
    return TomlValue.int(i64.parse(cleaned));
  }

  // Bare string fallback
  return TomlValue.str(cleaned);
}

function isNumStart(c: i32): bool {
  return c >= 48 && c <= 57;
}

function parseArray(s: string): TomlValue {
  const arr = TomlValue.arr();
  // Find matching ]
  let depth = 0;
  let end = s.length;
  for (let i = 0; i < s.length; i++) {
    if (s.charCodeAt(i) == 91) depth++;
    else if (s.charCodeAt(i) == 93) {
      depth--;
      if (depth == 0) { end = i; break; }
    }
  }
  const inner = s.substring(1, end).trim();
  if (inner.length == 0) return arr;

  // Split by commas (respecting nested brackets and strings)
  const items = splitComma(inner);
  for (let i = 0; i < items.length; i++) {
    const item = items[i].trim();
    if (item.length > 0) {
      arr.arrVal.push(parseValue(item));
    }
  }
  return arr;
}

function parseInlineTable(s: string): TomlValue {
  const tbl = TomlValue.tbl();
  let end = s.indexOf("}");
  if (end < 0) end = s.length;
  const inner = s.substring(1, end).trim();
  if (inner.length == 0) return tbl;

  const pairs = splitComma(inner);
  for (let i = 0; i < pairs.length; i++) {
    const pair = pairs[i].trim();
    const eqIdx = pair.indexOf("=");
    if (eqIdx > 0) {
      const key = pair.substring(0, eqIdx).trim();
      const valStr = pair.substring(eqIdx + 1).trim();
      tbl.tblVal.set(key, parseValue(valStr));
    }
  }
  return tbl;
}

function splitComma(s: string): Array<string> {
  const result = new Array<string>();
  let depth = 0;
  let inStr = false;
  let strChar: i32 = 0;
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    const c = s.charCodeAt(i);
    if (inStr) {
      if (c == strChar) inStr = false;
      continue;
    }
    if (c == 34 || c == 39) { inStr = true; strChar = c; continue; }
    if (c == 91 || c == 123) { depth++; continue; }
    if (c == 93 || c == 125) { depth--; continue; }
    if (c == 44 && depth == 0) { // ,
      result.push(s.substring(start, i));
      start = i + 1;
    }
  }
  if (start < s.length) {
    result.push(s.substring(start));
  }
  return result;
}

function ensureTable(root: TomlValue, path: string): TomlValue {
  const parts = splitDot(path);
  let cur = root;
  for (let i = 0; i < parts.length; i++) {
    const key = parts[i].trim();
    if (!cur.tblVal.has(key)) {
      cur.tblVal.set(key, TomlValue.tbl());
    }
    cur = cur.tblVal.get(key);
  }
  return cur;
}

function ensureArrayTable(root: TomlValue, path: string): TomlValue {
  const parts = splitDot(path);
  let cur = root;
  for (let i = 0; i < parts.length - 1; i++) {
    const key = parts[i].trim();
    if (!cur.tblVal.has(key)) {
      cur.tblVal.set(key, TomlValue.tbl());
    }
    cur = cur.tblVal.get(key);
  }
  // Last segment is an array-of-tables
  const lastKey = parts[parts.length - 1].trim();
  if (!cur.tblVal.has(lastKey)) {
    cur.tblVal.set(lastKey, TomlValue.arr());
  }
  const arr = cur.tblVal.get(lastKey);
  const newTbl = TomlValue.tbl();
  arr.arrVal.push(newTbl);
  return newTbl;
}

function splitDot(s: string): Array<string> {
  const result = new Array<string>();
  let start = 0;
  for (let i = 0; i < s.length; i++) {
    if (s.charCodeAt(i) == 46) { // .
      result.push(s.substring(start, i));
      start = i + 1;
    }
  }
  result.push(s.substring(start));
  return result;
}

function unescapeTomlString(s: string): string {
  let result = "";
  let i = 0;
  while (i < s.length) {
    if (s.charCodeAt(i) == 92 && i + 1 < s.length) { // backslash
      const c = s.charCodeAt(i + 1);
      if (c == 110) { result += "\n"; i += 2; continue; }
      if (c == 116) { result += "\t"; i += 2; continue; }
      if (c == 114) { result += "\r"; i += 2; continue; }
      if (c == 92)  { result += "\\"; i += 2; continue; }
      if (c == 34)  { result += "\""; i += 2; continue; }
    }
    result += s.charAt(i);
    i++;
  }
  return result;
}
