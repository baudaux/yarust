// wasm.ts — WASM binary module builder.
// Builds a WASM binary from function definitions, imports, exports, etc.

// ── WASM value type constants ───────────────────────────────────────────────

export const WT_I32     : i32 = 0x7F;
export const WT_I64     : i32 = 0x7E;
export const WT_F32     : i32 = 0x7D;
export const WT_F64     : i32 = 0x7C;
export const WT_V128    : i32 = 0x7B;
export const WT_FUNCREF : i32 = 0x70;
export const WT_VOID    : i32 = 0x40;

// ── Section IDs ─────────────────────────────────────────────────────────────

const SEC_TYPE   : i32 = 1;
const SEC_IMPORT : i32 = 2;
const SEC_FUNC   : i32 = 3;
const SEC_TABLE  : i32 = 4;
const SEC_MEMORY : i32 = 5;
const SEC_GLOBAL : i32 = 6;
const SEC_EXPORT : i32 = 7;
const SEC_START  : i32 = 8;
const SEC_ELEM   : i32 = 9;
const SEC_CODE   : i32 = 10;
const SEC_DATA   : i32 = 11;

// ── Binary writer ───────────────────────────────────────────────────────────

class BW {
  b: Array<u8>;
  constructor() { this.b = new Array<u8>(); }

  byte(v: i32): void { this.b.push(v as u8); }

  u32(v: u32): void {
    do {
      let x = v & 0x7F;
      v >>= 7;
      if (v) x |= 0x80;
      this.b.push(x as u8);
    } while (v);
  }

  s32(v: i32): void {
    let more = true;
    while (more) {
      let x = v & 0x7F;
      v >>= 7;
      more = !((v == 0 && (x & 0x40) == 0) || (v == -1 && (x & 0x40) != 0));
      if (more) x |= 0x80;
      this.b.push(x as u8);
    }
  }

  s64(v: i64): void {
    let more = true;
    while (more) {
      let x = i32(v & 0x7F);
      v >>= 7;
      more = !((v == 0 && (x & 0x40) == 0) || (v == -1 && (x & 0x40) != 0));
      if (more) x |= 0x80;
      this.b.push(x as u8);
    }
  }

  f32b(v: f32): void {
    const n = reinterpret<u32>(v);
    this.b.push(n as u8);
    this.b.push((n >> 8) as u8);
    this.b.push((n >> 16) as u8);
    this.b.push((n >> 24) as u8);
  }

  f64b(v: f64): void {
    const n = reinterpret<u64>(v);
    for (let i = 0; i < 8; i++) this.b.push(i32(n >> (i * 8)) as u8);
  }

  name(s: string): void {
    const e = String.UTF8.encode(s);
    this.u32(e.byteLength as u32);
    for (let i = 0; i < e.byteLength; i++) this.b.push(load<u8>(changetype<usize>(e) + i));
  }

  cat(o: BW): void {
    for (let i = 0; i < o.b.length; i++) this.b.push(o.b[i]);
  }

  sec(id: i32, w: BW): void {
    this.byte(id);
    this.u32(w.b.length as u32);
    this.cat(w);
  }
}

// ── Function type signature ─────────────────────────────────────────────────

class FuncType {
  params: Array<i32>;
  ret: i32; // WT_VOID for no return
  constructor(params: Array<i32>, ret: i32) {
    this.params = params;
    this.ret = ret;
  }

  equals(other: FuncType): bool {
    if (this.ret != other.ret) return false;
    if (this.params.length != other.params.length) return false;
    for (let i = 0; i < this.params.length; i++) {
      if (this.params[i] != other.params[i]) return false;
    }
    return true;
  }
}

// ── Import entry ────────────────────────────────────────────────────────────

class ImportEntry {
  module: string;
  name: string;
  typeIdx: i32;
  constructor(module: string, name: string, typeIdx: i32) {
    this.module = module;
    this.name = name;
    this.typeIdx = typeIdx;
  }
}

// ── Export entry ─────────────────────────────────────────────────────────────

class ExportEntry {
  name: string;
  kind: i32;   // 0=func, 1=table, 2=memory, 3=global
  index: i32;
  constructor(name: string, kind: i32, index: i32) {
    this.name = name;
    this.kind = kind;
    this.index = index;
  }
}

// ── WASM Function builder ───────────────────────────────────────────────────

export class WasmFunc {
  index: i32;          // function index (imports + local funcs)
  typeIdx: i32;
  name: string;
  numParams: i32;      // number of parameters
  locals: Array<i32>;  // local variable types (excluding params)
  code: BW;            // bytecode

  constructor(index: i32, typeIdx: i32, name: string, numParams: i32 = 0) {
    this.index = index;
    this.typeIdx = typeIdx;
    this.name = name;
    this.numParams = numParams;
    this.locals = new Array<i32>();
    this.code = new BW();
  }

  addLocal(ty: i32): i32 {
    const idx = this.numParams + this.locals.length;
    this.locals.push(ty);
    return idx;
  }

  // ── Emit instructions ───────────────────────────────────────────────────

  emitOp(op: i32): void { this.code.byte(op); }

  emitI32Const(v: i32): void {
    this.code.byte(0x41);
    this.code.s32(v);
  }

  emitI64Const(v: i64): void {
    this.code.byte(0x42);
    this.code.s64(v);
  }

  emitF32Const(v: f32): void {
    this.code.byte(0x43);
    this.code.f32b(v);
  }

  emitF64Const(v: f64): void {
    this.code.byte(0x44);
    this.code.f64b(v);
  }

  emitLocalGet(idx: i32): void {
    this.code.byte(0x20);
    this.code.u32(idx as u32);
  }

  emitLocalSet(idx: i32): void {
    this.code.byte(0x21);
    this.code.u32(idx as u32);
  }

  emitLocalTee(idx: i32): void {
    this.code.byte(0x22);
    this.code.u32(idx as u32);
  }

  emitGlobalGet(idx: i32): void {
    this.code.byte(0x23);
    this.code.u32(idx as u32);
  }

  emitGlobalSet(idx: i32): void {
    this.code.byte(0x24);
    this.code.u32(idx as u32);
  }

  emitCall(funcIdx: i32): void {
    this.code.byte(0x10);
    this.code.u32(funcIdx as u32);
  }

  emitCallIndirect(typeIdx: i32, tableIdx: i32 = 0): void {
    this.code.byte(0x11);
    this.code.u32(typeIdx as u32);
    this.code.u32(tableIdx as u32);
  }

  emitDrop(): void { this.code.byte(0x1A); }
  emitReturn(): void { this.code.byte(0x0F); }
  emitUnreachable(): void { this.code.byte(0x00); }
  emitNop(): void { this.code.byte(0x01); }
  emitSelect(): void { this.code.byte(0x1B); }

  // Control flow
  emitBlock(ty: i32): void {
    this.code.byte(0x02);
    this.code.byte(ty);
  }

  emitLoop(ty: i32): void {
    this.code.byte(0x03);
    this.code.byte(ty);
  }

  emitIf(ty: i32): void {
    this.code.byte(0x04);
    this.code.byte(ty);
  }

  emitElse(): void { this.code.byte(0x05); }
  emitEnd(): void { this.code.byte(0x0B); }

  emitBr(depth: i32): void {
    this.code.byte(0x0C);
    this.code.u32(depth as u32);
  }

  emitBrIf(depth: i32): void {
    this.code.byte(0x0D);
    this.code.u32(depth as u32);
  }

  // Memory operations
  emitI32Load(align: i32, offset: i32): void {
    this.code.byte(0x28);
    this.code.u32(align as u32);
    this.code.u32(offset as u32);
  }

  emitI32Store(align: i32, offset: i32): void {
    this.code.byte(0x36);
    this.code.u32(align as u32);
    this.code.u32(offset as u32);
  }

  // memory.copy (dest, src, len already on stack)
  emitMemCopy(): void {
    this.code.byte(0xFC);
    this.code.u32(10); // memory.copy opcode
    this.code.u32(0);  // dst memory index
    this.code.u32(0);  // src memory index
  }

  // memory.fill (dest, val, len already on stack)
  emitMemFill(): void {
    this.code.byte(0xFC);
    this.code.u32(11); // memory.fill opcode
    this.code.u32(0);  // memory index
  }

  emitI32Load8U(align: i32, offset: i32): void {
    this.code.byte(0x2D);
    this.code.u32(align as u32);
    this.code.u32(offset as u32);
  }

  emitI32Store8(align: i32, offset: i32): void {
    this.code.byte(0x3A);
    this.code.u32(align as u32);
    this.code.u32(offset as u32);
  }

  emitMemoryGrow(): void {
    this.code.byte(0x40);
    this.code.byte(0x00); // memory index
  }

  emitMemorySize(): void {
    this.code.byte(0x3F);
    this.code.byte(0x00);
  }

  // i32 load/store widths
  emitI32Load16U(align: i32, offset: i32): void {
    this.code.byte(0x2F);
    this.code.u32(align as u32);
    this.code.u32(offset as u32);
  }

  emitI32Store16(align: i32, offset: i32): void {
    this.code.byte(0x3B);
    this.code.u32(align as u32);
    this.code.u32(offset as u32);
  }

  // i64 load/store
  emitI64Load(align: i32, offset: i32): void {
    this.code.byte(0x29);
    this.code.u32(align as u32);
    this.code.u32(offset as u32);
  }

  emitI64Store(align: i32, offset: i32): void {
    this.code.byte(0x37);
    this.code.u32(align as u32);
    this.code.u32(offset as u32);
  }

  // f32 load/store
  emitF32Load(align: i32, offset: i32): void {
    this.code.byte(0x2A);
    this.code.u32(align as u32);
    this.code.u32(offset as u32);
  }

  emitF32Store(align: i32, offset: i32): void {
    this.code.byte(0x38);
    this.code.u32(align as u32);
    this.code.u32(offset as u32);
  }

  // f64 load/store
  emitF64Load(align: i32, offset: i32): void {
    this.code.byte(0x2B);
    this.code.u32(align as u32);
    this.code.u32(offset as u32);
  }

  emitF64Store(align: i32, offset: i32): void {
    this.code.byte(0x39);
    this.code.u32(align as u32);
    this.code.u32(offset as u32);
  }

  // i32 comparison shortcuts
  emitI32Eqz(): void { this.code.byte(0x45); }
  emitI32Eq(): void  { this.code.byte(0x46); }
  emitI32Ne(): void  { this.code.byte(0x47); }

  // i32 arithmetic shortcuts
  emitI32Add(): void { this.code.byte(0x6A); }
  emitI32Sub(): void { this.code.byte(0x6B); }
  emitI32Mul(): void { this.code.byte(0x6C); }
  emitI32And(): void { this.code.byte(0x71); }
  emitI32Or(): void  { this.code.byte(0x72); }
}

// ── Global entry ────────────────────────────────────────────────────────────

class GlobalEntry {
  valType: i32;
  mutable: bool;
  initVal: i32;
  constructor(valType: i32, mutable: bool, initVal: i32) {
    this.valType = valType;
    this.mutable = mutable;
    this.initVal = initVal;
  }
}

// ── WASM Module builder ─────────────────────────────────────────────────────

export class WasmModule {
  types: Array<FuncType>;
  imports: Array<ImportEntry>;
  funcs: Array<WasmFunc>;
  exports: Array<ExportEntry>;
  globals: Array<GlobalEntry>;
  memoryMin: u32;
  memoryMax: u32;
  dataSegment: Array<u8>;

  // Map function names to indices
  funcNames: Map<string, i32>;
  importCount: i32;
  tableElems: Array<i32>;  // function indices in the indirect call table

  constructor() {
    this.types = new Array<FuncType>();
    this.imports = new Array<ImportEntry>();
    this.funcs = new Array<WasmFunc>();
    this.exports = new Array<ExportEntry>();
    this.globals = new Array<GlobalEntry>();
    this.memoryMin = 1;
    this.memoryMax = 256;
    this.dataSegment = new Array<u8>();
    this.funcNames = new Map<string, i32>();
    this.importCount = 0;
    this.tableElems = new Array<i32>();
  }

  // Add a function to the indirect call table, returns its table index
  addTableEntry(funcIdx: i32): i32 {
    const tableIdx = this.tableElems.length;
    this.tableElems.push(funcIdx);
    return tableIdx;
  }

  // Find or add a type index for given params/ret (for call_indirect)
  findTypeIdx(params: Array<i32>, ret: i32): i32 {
    return this.addType(params, ret);
  }

  // Add or find a function type
  private addType(params: Array<i32>, ret: i32): i32 {
    const ft = new FuncType(params, ret);
    for (let i = 0; i < this.types.length; i++) {
      if (this.types[i].equals(ft)) return i;
    }
    const idx = this.types.length;
    this.types.push(ft);
    return idx;
  }

  // Add an import
  addImport(module: string, name: string, params: Array<i32>, ret: i32): i32 {
    const typeIdx = this.addType(params, ret);
    const funcIdx = this.importCount;
    this.imports.push(new ImportEntry(module, name, typeIdx));
    this.funcNames.set(name, funcIdx);
    this.importCount++;
    return funcIdx;
  }

  // Add a local function (returns existing one if already declared)
  addFunc(name: string, params: Array<i32>, ret: i32): WasmFunc {
    // If already declared (forward declaration), return the existing stub
    if (this.funcNames.has(name)) {
      const existingIdx = this.funcNames.get(name);
      return this.funcs[existingIdx - this.importCount];
    }
    const typeIdx = this.addType(params, ret);
    const funcIdx = this.importCount + this.funcs.length;
    const func = new WasmFunc(funcIdx, typeIdx, name, params.length);
    this.funcs.push(func);
    this.funcNames.set(name, funcIdx);
    return func;
  }

  // Add a global variable, returns global index
  addGlobal(valType: i32, mutable: bool, initVal: i32): i32 {
    const idx = this.globals.length;
    this.globals.push(new GlobalEntry(valType, mutable, initVal));
    return idx;
  }

  // Add an export
  addExport(name: string, funcIdx: i32): void {
    this.exports.push(new ExportEntry(name, 0, funcIdx));
  }

  // Find function by name
  findFunc(name: string): i32 {
    if (this.funcNames.has(name)) return this.funcNames.get(name);
    return -1;
  }

  // ── Encode to binary ───────────────────────────────────────────────────

  encode(): Array<u8> {
    const out = new BW();

    // Magic number and version
    out.byte(0x00); out.byte(0x61); out.byte(0x73); out.byte(0x6D); // \0asm
    out.byte(0x01); out.byte(0x00); out.byte(0x00); out.byte(0x00); // version 1

    // Type section
    if (this.types.length > 0) {
      const sec = new BW();
      sec.u32(this.types.length as u32);
      for (let i = 0; i < this.types.length; i++) {
        const ft = this.types[i];
        sec.byte(0x60); // functype
        sec.u32(ft.params.length as u32);
        for (let j = 0; j < ft.params.length; j++) sec.byte(ft.params[j]);
        if (ft.ret == WT_VOID) {
          sec.u32(0);
        } else {
          sec.u32(1);
          sec.byte(ft.ret);
        }
      }
      out.sec(SEC_TYPE, sec);
    }

    // Import section
    if (this.imports.length > 0) {
      const sec = new BW();
      sec.u32(this.imports.length as u32);
      for (let i = 0; i < this.imports.length; i++) {
        const imp = this.imports[i];
        sec.name(imp.module);
        sec.name(imp.name);
        sec.byte(0x00); // func import
        sec.u32(imp.typeIdx as u32);
      }
      out.sec(SEC_IMPORT, sec);
    }

    // Function section (type indices for local functions)
    if (this.funcs.length > 0) {
      const sec = new BW();
      sec.u32(this.funcs.length as u32);
      for (let i = 0; i < this.funcs.length; i++) {
        sec.u32(this.funcs[i].typeIdx as u32);
      }
      out.sec(SEC_FUNC, sec);
    }

    // Table section (for call_indirect)
    if (this.tableElems.length > 0) {
      const sec = new BW();
      sec.u32(1); // 1 table
      sec.byte(0x70); // funcref
      sec.byte(0x00); // no max
      sec.u32(this.tableElems.length as u32); // min = number of entries
      out.sec(SEC_TABLE, sec);
    }

    // Memory section
    {
      const sec = new BW();
      sec.u32(1); // 1 memory
      sec.byte(0x01); // has max
      sec.u32(this.memoryMin);
      sec.u32(this.memoryMax);
      out.sec(SEC_MEMORY, sec);
    }

    // Global section
    if (this.globals.length > 0) {
      const sec = new BW();
      sec.u32(this.globals.length as u32);
      for (let i = 0; i < this.globals.length; i++) {
        const g = this.globals[i];
        sec.byte(g.valType);           // value type
        sec.byte(g.mutable ? 1 : 0);  // mutability
        sec.byte(0x41);                // i32.const
        sec.s32(g.initVal);            // init value
        sec.byte(0x0B);                // end
      }
      out.sec(SEC_GLOBAL, sec);
    }

    // Export section — always export memory
    {
      const sec = new BW();
      sec.u32((this.exports.length + 1) as u32); // +1 for memory
      // Memory export
      sec.name("memory");
      sec.byte(0x02); // memory
      sec.u32(0); // memory index

      for (let i = 0; i < this.exports.length; i++) {
        const exp = this.exports[i];
        sec.name(exp.name);
        sec.byte(exp.kind as u8);
        sec.u32(exp.index as u32);
      }
      out.sec(SEC_EXPORT, sec);
    }

    // Element section (populate function table)
    if (this.tableElems.length > 0) {
      const sec = new BW();
      sec.u32(1); // 1 element segment
      sec.u32(0); // table index 0 (active)
      // Offset expression: i32.const 0
      sec.byte(0x41); sec.s32(0); sec.byte(0x0B);
      sec.u32(this.tableElems.length as u32);
      for (let i = 0; i < this.tableElems.length; i++) {
        sec.u32(this.tableElems[i] as u32);
      }
      out.sec(SEC_ELEM, sec);
    }

    // Code section
    if (this.funcs.length > 0) {
      const sec = new BW();
      sec.u32(this.funcs.length as u32);
      for (let i = 0; i < this.funcs.length; i++) {
        const func = this.funcs[i];
        const body = new BW();

        // Locals: compress consecutive same-type locals
        const compressedLocals = this.compressLocals(func.locals);
        body.u32((compressedLocals.length / 2) as u32);
        for (let j = 0; j < compressedLocals.length; j += 2) {
          body.u32(compressedLocals[j] as u32); // count
          body.byte(compressedLocals[j + 1]);    // type
        }

        // Code body
        body.cat(func.code);
        body.byte(0x0B); // end

        // Write body size + body
        sec.u32(body.b.length as u32);
        sec.cat(body);
      }
      out.sec(SEC_CODE, sec);
    }

    // Data section
    if (this.dataSegment.length > 0) {
      const sec = new BW();
      sec.u32(1); // 1 data segment
      sec.u32(0); // memory index (active)
      // Offset expression: i32.const 0
      sec.byte(0x41); sec.s32(0); sec.byte(0x0B);
      sec.u32(this.dataSegment.length as u32);
      for (let i = 0; i < this.dataSegment.length; i++) {
        sec.byte(this.dataSegment[i] as i32);
      }
      out.sec(SEC_DATA, sec);
    }

    return out.b;
  }

  private compressLocals(locals: Array<i32>): Array<i32> {
    const result = new Array<i32>();
    if (locals.length == 0) return result;
    let curType = locals[0];
    let count: i32 = 1;
    for (let i = 1; i < locals.length; i++) {
      if (locals[i] == curType) {
        count++;
      } else {
        result.push(count);
        result.push(curType);
        curType = locals[i];
        count = 1;
      }
    }
    result.push(count);
    result.push(curType);
    return result;
  }
}
