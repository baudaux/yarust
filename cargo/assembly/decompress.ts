// decompress.ts — gzip/DEFLATE decompression and tar extraction.
// Implements RFC 1951 (DEFLATE) and RFC 1952 (gzip) for .crate files.

// ── Bit reader ──────────────────────────────────────────────────────────────

class BitReader {
  data: Uint8Array;
  pos: i32 = 0;    // byte position
  bit: i32 = 0;    // bit position within current byte (0-7)

  constructor(data: Uint8Array) {
    this.data = data;
  }

  readBits(n: i32): u32 {
    let val: u32 = 0;
    for (let i: i32 = 0; i < n; i++) {
      if (this.pos >= this.data.length) return val;
      val |= ((((this.data[this.pos] as u32) >> this.bit) & 1) as u32) << i;
      this.bit++;
      if (this.bit >= 8) { this.bit = 0; this.pos++; }
    }
    return val;
  }

  readByte(): u8 {
    if (this.pos >= this.data.length) return 0;
    return this.data[this.pos++];
  }

  alignToByte(): void {
    if (this.bit > 0) { this.bit = 0; this.pos++; }
  }

  readU16LE(): u32 {
    const lo = this.readByte();
    const hi = this.readByte();
    return (lo as u32) | ((hi as u32) << 8);
  }
}

// ── Huffman table ───────────────────────────────────────────────────────────

class HuffmanTable {
  // Simple: for each code length, store sorted symbols.
  // Decode by reading bits one at a time and walking the tree.
  counts: Uint16Array;   // number of symbols per code length
  symbols: Uint16Array;  // sorted symbols

  constructor(lengths: Uint8Array, maxSym: i32) {
    const maxBits: i32 = 16;
    this.counts = new Uint16Array(maxBits);
    this.symbols = new Uint16Array(maxSym);

    // Count code lengths
    const blCount = new Uint16Array(maxBits);
    for (let i = 0; i < lengths.length; i++) {
      if (lengths[i] > 0) blCount[lengths[i]]++;
    }

    // Compute first code for each length
    const nextCode = new Uint16Array(maxBits);
    let code: u16 = 0;
    for (let bits = 1; bits < maxBits; bits++) {
      code = (code + blCount[bits - 1]) << 1;
      nextCode[bits] = code;
    }

    // Assign codes to symbols — build ordered list
    // Store in counts+symbols format for decoding
    this.counts = blCount;

    // Build symbol table sorted by (length, code)
    const offsets = new Uint16Array(maxBits);
    let total: u16 = 0;
    for (let bits = 1; bits < maxBits; bits++) {
      offsets[bits] = total;
      total += blCount[bits];
    }
    for (let i = 0; i < lengths.length; i++) {
      if (lengths[i] > 0) {
        this.symbols[offsets[lengths[i]]] = i as u16;
        offsets[lengths[i]]++;
      }
    }
  }
}

function huffDecode(br: BitReader, table: HuffmanTable): i32 {
  let code: i32 = 0;
  let first: i32 = 0;
  let idx: i32 = 0;
  for (let len: i32 = 1; len < 16; len++) {
    code |= br.readBits(1) as i32;
    const count = table.counts[len] as i32;
    if (code < first + count) {
      return table.symbols[idx + code - first] as i32;
    }
    idx += count;
    first = (first + count) << 1;
    code <<= 1;
  }
  return -1; // error
}

// ── DEFLATE fixed tables ────────────────────────────────────────────────────

function buildFixedLitTable(): HuffmanTable {
  const lengths = new Uint8Array(288);
  let i: i32;
  for (i = 0;   i <= 143; i++) lengths[i] = 8;
  for (i = 144; i <= 255; i++) lengths[i] = 9;
  for (i = 256; i <= 279; i++) lengths[i] = 7;
  for (i = 280; i <= 287; i++) lengths[i] = 8;
  return new HuffmanTable(lengths, 288);
}

function buildFixedDistTable(): HuffmanTable {
  const lengths = new Uint8Array(32);
  for (let i = 0; i < 32; i++) lengths[i] = 5;
  return new HuffmanTable(lengths, 32);
}

// ── DEFLATE length/distance tables ──────────────────────────────────────────

const LEN_BASE: StaticArray<u16> = [
  3,4,5,6,7,8,9,10,11,13,15,17,19,23,27,31,35,43,51,59,67,83,99,115,131,163,195,227,258
];
const LEN_EXTRA: StaticArray<u8> = [
  0,0,0,0,0,0,0,0,1,1,1,1,2,2,2,2,3,3,3,3,4,4,4,4,5,5,5,5,0
];
const DIST_BASE: StaticArray<u16> = [
  1,2,3,4,5,7,9,13,17,25,33,49,65,97,129,193,257,385,513,769,
  1025,1537,2049,3073,4097,6145,8193,12289,16385,24577
];
const DIST_EXTRA: StaticArray<u8> = [
  0,0,0,0,1,1,2,2,3,3,4,4,5,5,6,6,7,7,8,8,9,9,10,10,11,11,12,12,13,13
];

// Code length code order (RFC 1951)
const CL_ORDER: StaticArray<u8> = [16,17,18,0,8,7,9,6,10,5,11,4,12,3,13,2,14,1,15];

// ── DEFLATE decoder ─────────────────────────────────────────────────────────

// Module-level inflate output buffer (avoids closures)
let _infOut: Uint8Array = new Uint8Array(0);
let _infPos: i32 = 0;

function infEnsure(need: i32): void {
  while (_infPos + need > _infOut.length) {
    const newBuf = new Uint8Array(_infOut.length * 2);
    newBuf.set(_infOut);
    _infOut = newBuf;
  }
}

function inflate(br: BitReader): Uint8Array {
  _infOut = new Uint8Array(65536);
  _infPos = 0;

  let bfinal: u32 = 0;
  while (bfinal == 0) {
    bfinal = br.readBits(1);
    const btype = br.readBits(2);

    if (btype == 0) {
      // Stored block
      br.alignToByte();
      const len = br.readU16LE();
      br.readU16LE(); // nlen (complement, skip)
      infEnsure(len as i32);
      for (let i: u32 = 0; i < len; i++) {
        _infOut[_infPos++] = br.readByte();
      }
    } else {
      // Huffman block
      let litTable: HuffmanTable;
      let distTable: HuffmanTable;

      if (btype == 1) {
        litTable = buildFixedLitTable();
        distTable = buildFixedDistTable();
      } else {
        // Dynamic Huffman tables
        const hlit = br.readBits(5) + 257;
        const hdist = br.readBits(5) + 1;
        const hclen = br.readBits(4) + 4;

        // Read code length code lengths
        const clLengths = new Uint8Array(19);
        for (let i: u32 = 0; i < hclen; i++) {
          clLengths[unchecked(CL_ORDER[i])] = br.readBits(3) as u8;
        }
        const clTable = new HuffmanTable(clLengths, 19);

        // Read literal/length + distance code lengths
        const totalCodes = hlit + hdist;
        const codeLengths = new Uint8Array(totalCodes as i32);
        let ci: u32 = 0;
        while (ci < totalCodes) {
          const sym = huffDecode(br, clTable);
          if (sym < 16) {
            codeLengths[ci++] = sym as u8;
          } else if (sym == 16) {
            const rep = br.readBits(2) + 3;
            const prev: u8 = ci > 0 ? codeLengths[ci - 1] : 0;
            for (let r: u32 = 0; r < rep; r++) codeLengths[ci++] = prev;
          } else if (sym == 17) {
            const rep = br.readBits(3) + 3;
            for (let r: u32 = 0; r < rep; r++) codeLengths[ci++] = 0;
          } else { // 18
            const rep = br.readBits(7) + 11;
            for (let r: u32 = 0; r < rep; r++) codeLengths[ci++] = 0;
          }
        }

        const litLengths = codeLengths.subarray(0, hlit as i32);
        const distLengths = codeLengths.subarray(hlit as i32, totalCodes as i32);
        litTable = new HuffmanTable(litLengths, hlit as i32);
        distTable = new HuffmanTable(distLengths, hdist as i32);
      }

      // Decode symbols
      while (true) {
        const sym = huffDecode(br, litTable);
        if (sym < 0) break;
        if (sym < 256) {
          infEnsure(1);
          _infOut[_infPos++] = sym as u8;
        } else if (sym == 256) {
          break; // end of block
        } else {
          // Length
          const li = sym - 257;
          const length = (unchecked(LEN_BASE[li]) as i32) + (br.readBits(unchecked(LEN_EXTRA[li]) as i32) as i32);
          // Distance
          const di = huffDecode(br, distTable);
          const distance = (unchecked(DIST_BASE[di]) as i32) + (br.readBits(unchecked(DIST_EXTRA[di]) as i32) as i32);
          // Copy
          infEnsure(length);
          let src = _infPos - distance;
          for (let j: i32 = 0; j < length; j++) {
            _infOut[_infPos++] = _infOut[src++];
          }
        }
      }
    }
  }

  return _infOut.subarray(0, _infPos);
}

// ── Gzip decoder ────────────────────────────────────────────────────────────

export function gunzip(data: Uint8Array): Uint8Array {
  const br = new BitReader(data);

  // Gzip header: magic, method, flags
  const magic1 = br.readByte();
  const magic2 = br.readByte();
  if (magic1 != 0x1f || magic2 != 0x8b) return new Uint8Array(0);

  const method = br.readByte();
  if (method != 8) return new Uint8Array(0); // only DEFLATE

  const flags = br.readByte();
  // Skip: mtime(4), xfl(1), os(1)
  for (let i = 0; i < 6; i++) br.readByte();

  // Optional fields
  if (flags & 0x04) { // FEXTRA
    const xlen = br.readU16LE();
    for (let i: u32 = 0; i < xlen; i++) br.readByte();
  }
  if (flags & 0x08) { // FNAME
    while (br.readByte() != 0) {}
  }
  if (flags & 0x10) { // FCOMMENT
    while (br.readByte() != 0) {}
  }
  if (flags & 0x02) { // FHCRC
    br.readByte(); br.readByte();
  }

  return inflate(br);
}

// ── Tar extraction ──────────────────────────────────────────────────────────

function readOctal(data: Uint8Array, offset: i32, len: i32): i32 {
  let val: i32 = 0;
  for (let i = 0; i < len; i++) {
    const ch = data[offset + i];
    if (ch == 0 || ch == 0x20) break;
    val = val * 8 + (ch - 0x30);
  }
  return val;
}

export class TarEntry {
  name: string = "";
  data: Uint8Array = new Uint8Array(0);
  isDir: bool = false;
}

export function extractTar(data: Uint8Array): Array<TarEntry> {
  const entries = new Array<TarEntry>();
  let pos: i32 = 0;

  while (pos + 512 <= data.length) {
    // Check for end-of-archive (two zero blocks)
    let allZero = true;
    for (let i = 0; i < 512; i++) {
      if (data[pos + i] != 0) { allZero = false; break; }
    }
    if (allZero) break;

    // Read header
    // name: 0..100, size: 124..136, typeflag: 156, prefix: 345..500
    let name = "";
    for (let i = 0; i < 100; i++) {
      if (data[pos + i] == 0) break;
      name += String.fromCharCode(data[pos + i]);
    }

    // Check for ustar prefix field
    let prefix = "";
    const magic0 = data[pos + 257];
    if (magic0 == 0x75) { // 'u' for "ustar"
      for (let i = 0; i < 155; i++) {
        if (data[pos + 345 + i] == 0) break;
        prefix += String.fromCharCode(data[pos + 345 + i]);
      }
    }
    if (prefix.length > 0) name = prefix + "/" + name;

    const size = readOctal(data, pos + 124, 12);
    const typeflag = data[pos + 156];

    pos += 512; // skip header

    const isDir = typeflag == 0x35; // '5'
    const isFile = typeflag == 0x30 || typeflag == 0; // '0' or null

    if (isFile && size > 0) {
      const entry = new TarEntry();
      entry.name = name;
      entry.data = data.subarray(pos, pos + size);
      entry.isDir = false;
      entries.push(entry);
    } else if (isDir) {
      const entry = new TarEntry();
      entry.name = name;
      entry.data = new Uint8Array(0);
      entry.isDir = true;
      entries.push(entry);
    }

    // Advance past data blocks (rounded up to 512)
    pos += ((size + 511) & ~511);
  }

  return entries;
}
