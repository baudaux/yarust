// codegen.ts — WASM code generation from Rust AST.
// Produces WASM binary via WasmModule builder.

import { Span } from "./token";
import {
  AstNode, Crate,
  FnItem, StructItem, EnumItem, ImplItem, TraitItem, ModItem, Attribute,
  UseItem, UseTree, USE_SIMPLE, USE_GLOB, USE_NESTED,
  TypeAliasItem, ConstItem, StaticItem, ExternBlock,
  ND_FN_ITEM, ND_STRUCT_ITEM, ND_ENUM_ITEM, ND_IMPL_ITEM, ND_TRAIT_ITEM,
  ND_MOD_ITEM, ND_USE_ITEM, ND_TYPE_ALIAS, ND_CONST_ITEM, ND_STATIC_ITEM,
  ND_EXTERN_BLOCK,
  ExprNode, LitExpr, IdentExpr, PathExpr, BinaryExpr, UnaryExpr,
  CallExpr, MethodCallExpr, FieldExpr, IndexExpr, BlockExpr,
  IfExpr, IfLetExpr, MatchExpr, LoopExpr, WhileExpr, ForExpr,
  ReturnExpr, BreakExpr, ContinueExpr,
  AssignExpr, AssignOpExpr, RefExpr, CastExpr,
  ClosureExpr, TupleExpr, ArrayExpr, StructExpr, StructFieldInit, RangeExpr,
  TryExpr, MacroCallExpr, ParenExpr, UnsafeExpr, WhileLetExpr,
  ND_LIT_EXPR, ND_IDENT_EXPR, ND_PATH_EXPR, ND_BINARY_EXPR, ND_UNARY_EXPR,
  ND_CALL_EXPR, ND_METHOD_EXPR, ND_FIELD_EXPR, ND_INDEX_EXPR, ND_BLOCK_EXPR,
  ND_IF_EXPR, ND_IF_LET_EXPR, ND_MATCH_EXPR,
  ND_LOOP_EXPR, ND_WHILE_EXPR, ND_WHILE_LET_EXPR, ND_FOR_EXPR,
  ND_RETURN_EXPR, ND_BREAK_EXPR, ND_CONTINUE_EXPR,
  ND_ASSIGN_EXPR, ND_ASSIGN_OP_EXPR, ND_REF_EXPR, ND_CAST_EXPR,
  ND_CLOSURE_EXPR, ND_TUPLE_EXPR, ND_ARRAY_EXPR, ND_STRUCT_EXPR,
  ND_RANGE_EXPR, ND_TRY_EXPR, ND_MACRO_CALL, ND_PAREN_EXPR, ND_UNSAFE_EXPR,
  LIT_INT, LIT_FLOAT, LIT_STR, LIT_CHAR, LIT_BYTE, LIT_BOOL,
  BOP_ADD, BOP_SUB, BOP_MUL, BOP_DIV, BOP_REM,
  BOP_BITAND, BOP_BITOR, BOP_BITXOR, BOP_SHL, BOP_SHR,
  BOP_AND, BOP_OR, BOP_EQ, BOP_NE, BOP_LT, BOP_GT, BOP_LE, BOP_GE,
  UOP_NEG, UOP_NOT, UOP_DEREF,
  Stmt, LetStmt, ExprStmt, ItemStmt,
  ND_LET_STMT, ND_EXPR_STMT, ND_ITEM_STMT,
  Generics,
  FnParam, PatNode, IdentPat, MatchArm, LitPat, WildcardPat, PathPat, TuplePat, OrPat, RangePat,
  StructPat, StructFieldPat, TupleStructPat, RefPat,
  ND_IDENT_PAT, ND_WILDCARD_PAT, ND_LIT_PAT, ND_PATH_PAT, ND_TUPLE_PAT, ND_OR_PAT, ND_RANGE_PAT,
  ND_STRUCT_PAT, ND_TUPLE_STRUCT_PAT, ND_REF_PAT,
  PathType, RefType, SliceType, ArrayType, TupleType, FnType,
  InferType, NeverType, PtrType, TypeNode, PathSegment, ImplTraitType,
  ND_PATH_TYPE, ND_REF_TYPE, ND_SLICE_TYPE, ND_ARRAY_TYPE,
  ND_TUPLE_TYPE, ND_FN_TYPE, ND_INFER_TYPE, ND_NEVER_TYPE, ND_PTR_TYPE,
  ND_IMPL_TRAIT_TYPE,
} from "./ast";
import {
  Ty, TyCtx, RefTy, SliceTy, ArrayTy, TupleTy, FnTy, StructTy, EnumTy, BoxTy,
  BOOL_TY, I32_TY, I64_TY, U8_TY, U32_TY, USIZE_TY, F32_TY, F64_TY,
  STR_TY, STRING_TY, VEC_TY, HASHMAP_TY, UNIT_TY, NEVER_TY, ERROR_TY,
  TY_BOOL, TY_I8, TY_I16, TY_I32, TY_I64, TY_U8, TY_U16, TY_U32, TY_U64,
  TY_ISIZE, TY_USIZE, TY_F32, TY_F64, TY_REF, TY_PTR, TY_UNIT, TY_NEVER, TY_STRUCT, TY_STR, TY_STRING, TY_VEC, TY_HASHMAP, TY_ENUM, TY_ARRAY, TY_TUPLE, TY_FN, TY_SLICE, TY_BOX,
  FieldDef, StructDef, VariantDef, EnumDef,
} from "./types";
import { WasmModule, WasmFunc, WT_I32, WT_I64, WT_F32, WT_F64, WT_VOID } from "./wasm";
import { Lexer } from "./lexer";
import { Parser, parseSource } from "./parser";

// ── Scope for local variables ───────────────────────────────────────────────

class Local {
  name: string;
  wasmIdx: i32;
  ty: Ty;
  structType: string;  // struct type name (empty if not a struct)
  isFnPtr: bool;       // true if this local holds a plain fn pointer (table index)
  constructor(name: string, wasmIdx: i32, ty: Ty) {
    this.name = name; this.wasmIdx = wasmIdx; this.ty = ty;
    this.structType = "";
    this.isFnPtr = false;
  }
}

class Scope {
  locals: Map<string, Local>;
  closures: Map<string, ClosureExpr>;
  fnAliases: Map<string, string>;
  parent: Scope | null;
  constructor(parent: Scope | null) {
    this.locals = new Map<string, Local>();
    this.closures = new Map<string, ClosureExpr>();
    this.fnAliases = new Map<string, string>();
    this.parent = parent;
  }

  defineClosure(name: string, cl: ClosureExpr): void {
    this.closures.set(name, cl);
  }

  lookupClosure(name: string): ClosureExpr | null {
    if (this.closures.has(name)) return this.closures.get(name);
    if (this.parent != null) return this.parent!.lookupClosure(name);
    return null;
  }

  defineFnAlias(alias: string, fnName: string): void {
    this.fnAliases.set(alias, fnName);
  }

  lookupFnAlias(name: string): string | null {
    if (this.fnAliases.has(name)) return this.fnAliases.get(name);
    if (this.parent != null) return this.parent!.lookupFnAlias(name);
    return null;
  }

  lookup(name: string): Local | null {
    if (this.locals.has(name)) return this.locals.get(name);
    if (this.parent != null) return this.parent!.lookup(name);
    return null;
  }

  define(name: string, wasmIdx: i32, ty: Ty): Local {
    const local = new Local(name, wasmIdx, ty);
    this.locals.set(name, local);
    return local;
  }

  defineWithStructType(name: string, wasmIdx: i32, ty: Ty, structType: string): void {
    const local = new Local(name, wasmIdx, ty);
    local.structType = structType;
    this.locals.set(name, local);
  }

  // Get all locals defined at this scope level (not parent)
  ownLocals(): Array<Local> {
    const result = new Array<Local>();
    const values = this.locals.values();
    for (let i = 0; i < values.length; i++) {
      result.push(values[i]);
    }
    return result;
  }
}

// ── String literal pool ─────────────────────────────────────────────────────

class StringLit {
  offset: i32;
  len: i32;
  constructor(offset: i32, len: i32) { this.offset = offset; this.len = len; }
}

// ── Print format parts ──────────────────────────────────────────────────────

class PrintParts {
  formatStr: string;
  args: Array<string>;
  constructor() {
    this.formatStr = "";
    this.args = new Array<string>();
  }
}

class EnumVariantResult {
  ed: EnumDef;
  vd: VariantDef;
  constructor(ed: EnumDef, vd: VariantDef) { this.ed = ed; this.vd = vd; }
}

// ── Codegen context ─────────────────────────────────────────────────────────

export class Codegen {
  mod: WasmModule;
  tyCtx: TyCtx;
  scope: Scope;
  strings: Map<string, StringLit>;
  dataOffset: i32;             // next free byte in data segment
  dataSegment: Array<u8>;
  errors: Array<string>;

  // Loop label stacks for break/continue (absolute cf depths)
  breakDepths: Array<i32>;
  continueDepths: Array<i32>;
  breakLabels: Array<string>;
  continueLabels: Array<string>;
  forLoopValueVars: Set<string>;
  loopDepth: i32;
  cfDepth: i32;  // current control-flow nesting depth

  // Current function being compiled
  curFunc: WasmFunc | null;
  nextLocal: i32;

  // Track return types: function name -> true if returns a value
  funcReturnsValue: Map<string, bool>;

  // Heap allocator global index
  heapPtrGlobal: i32;

  // Current impl self type name (for resolving Self)
  currentImplType: string;

  // Compile-time constants: name -> i32 value
  constants: Map<string, i32>;

  // Static variables: name -> global index
  statics: Map<string, i32>;

  // Generic functions: name -> AST node (not yet monomorphized)
  genericFns: Map<string, FnItem>;
  monomorphized: Set<string>;  // set of already-generated monomorphized names

  // Type aliases: name -> resolved Ty
  typeAliases: Map<string, Ty>;

  // Current type substitution for monomorphization: T -> i32
  typeSubst: Map<string, Ty>;

  // Counter for generating unique closure function names
  closureCounter: i32;

  // Module support
  sourceDir: string;             // directory of the root source file
  fileReader: ((path: string) => string | null) | null; // callback to read files
  modulePrefix: string;          // current module prefix for name mangling (e.g. "math::")
  useAliases: Map<string, string>; // use aliases: short name -> qualified name

  // Operator trait impls: set of "Type::method" that are valid operator overloads
  opTraitImpls: Set<string>;

  // Drop types: set of struct names that implement Drop
  dropTypes: Set<string>;
  // Copy types: set of struct names that derive/implement Copy
  copyTypes: Set<string>;

  // Locals promoted to memory (for &mut of primitives):
  // variable name -> wasm local holding heap pointer
  promotedLocals: Map<string, i32>;

  // Function table indices: function name -> table index (for call_indirect)
  funcTableIndices: Map<string, i32>;

  // Trait items: trait name -> TraitItem AST node (for default method injection)
  traitItems: Map<string, TraitItem>;

  constructor() {
    this.mod = new WasmModule();
    this.tyCtx = new TyCtx();
    this.scope = new Scope(null);
    this.strings = new Map<string, StringLit>();
    this.dataOffset = 0;
    this.dataSegment = new Array<u8>();
    this.errors = new Array<string>();
    this.breakDepths = new Array<i32>();
    this.continueDepths = new Array<i32>();
    this.breakLabels = new Array<string>();
    this.continueLabels = new Array<string>();
    this.forLoopValueVars = new Set<string>();
    this.loopDepth = 0;
    this.cfDepth = 0;
    this.curFunc = null;
    this.nextLocal = 0;
    this.funcReturnsValue = new Map<string, bool>();
    this.heapPtrGlobal = -1;
    this.currentImplType = "";
    this.constants = new Map<string, i32>();
    this.statics = new Map<string, i32>();
    this.genericFns = new Map<string, FnItem>();
    this.monomorphized = new Set<string>();
    this.typeSubst = new Map<string, Ty>();
    this.typeAliases = new Map<string, Ty>();
    this.closureCounter = 0;
    this.sourceDir = "";
    this.fileReader = null;
    this.modulePrefix = "";
    this.useAliases = new Map<string, string>();
    this.opTraitImpls = new Set<string>();
    this.dropTypes = new Set<string>();
    this.copyTypes = new Set<string>();
    this.promotedLocals = new Map<string, i32>();
    this.funcTableIndices = new Map<string, i32>();
    this.traitItems = new Map<string, TraitItem>();
  }

  // ── Entry point ─────────────────────────────────────────────────────────

  generate(crate: Crate): WasmModule {
    // Pre-register common WASI imports so function indices are stable
    this.registerWasiImports();

    // Emit built-in runtime functions (before user code so indices are available)
    this.emitBuiltinItoa();
    this.emitBuiltinI64toa();
    this.emitBuiltinFtoa();
    this.emitBuiltinAlloc();
    this.emitBuiltinStrOps();

    // Register built-in Option<T> enum: None(tag=0), Some(T)(tag=1)
    // Size = 8: 4 bytes tag + 4 bytes data
    if (this.tyCtx.findEnum("Option") == null) {
      const optEd = this.tyCtx.addEnum("Option");
      const noneVd = new VariantDef("None", 0);
      optEd.variants.push(noneVd);
      const someVd = new VariantDef("Some", 1);
      const someFd = new FieldDef("0", I32_TY);
      someFd.offset = 4;
      someVd.fields.push(someFd);
      optEd.variants.push(someVd);
      optEd.size = 8;
      optEd.align = 4;
    }

    // Register built-in Result<T,E> enum: Ok(tag=0), Err(tag=1)
    // Size = 8: 4 bytes tag + 4 bytes data
    if (this.tyCtx.findEnum("Result") == null) {
      const resEd = this.tyCtx.addEnum("Result");
      const okVd = new VariantDef("Ok", 0);
      const okFd = new FieldDef("0", I32_TY);
      okFd.offset = 4;
      okVd.fields.push(okFd);
      resEd.variants.push(okVd);
      const errVd = new VariantDef("Err", 1);
      const errFd = new FieldDef("0", I32_TY);
      errFd.offset = 4;
      errVd.fields.push(errFd);
      resEd.variants.push(errVd);
      resEd.size = 8;
      resEd.align = 4;
    }

    // First pass: collect all definitions
    this.collectDefs(crate);

    // Generate derive methods (before user code so they are available)
    this.genDerives(crate);

    // Second pass: generate code
    for (let i = 0; i < crate.items.length; i++) {
      this.genItem(crate.items[i]);
    }

    // Set up memory and data; initialize heap pointer global to end of data
    // Align heap start to 16 bytes
    const heapStart = (this.dataOffset + 15) & ~15;
    if (this.heapPtrGlobal >= 0) {
      this.mod.globals[this.heapPtrGlobal].initVal = heapStart;
    }
    this.mod.memoryMin = ((heapStart + 65535) >> 16) as u32;
    if (this.mod.memoryMin < 1) this.mod.memoryMin = 1;
    this.mod.dataSegment = this.dataSegment;

    return this.mod;
  }

  // ── Pre-register WASI imports ───────────────────────────────────────────

  private registerWasiImports(): void {
    const p4 = new Array<i32>();
    p4.push(WT_I32); p4.push(WT_I32); p4.push(WT_I32); p4.push(WT_I32);
    this.mod.addImport("wasi_snapshot_preview1", "fd_write", p4, WT_I32);

    const p1 = new Array<i32>();
    p1.push(WT_I32);
    this.mod.addImport("wasi_snapshot_preview1", "proc_exit", p1, WT_VOID);
  }

  // ── Generate derive methods ─────────────────────────────────────────────

  private genDerives(crate: Crate): void {
    for (let i = 0; i < crate.items.length; i++) {
      if (crate.items[i].nd == ND_STRUCT_ITEM) {
        const s = crate.items[i] as StructItem;
        if (this.hasDeriveAttr(s.attrs, "Clone")) {
          this.genDeriveClone(s);
        }
      }
    }
  }

  // Generate Type::clone(&self) -> Self — allocate + copy fields
  private genDeriveClone(s: StructItem): void {
    const sd = this.tyCtx.findStruct(s.name);
    if (sd == null) return;
    const allocIdx = this.mod.findFunc("__alloc");
    if (allocIdx < 0) return;

    const params = new Array<i32>();
    params.push(WT_I32); // &self (pointer)
    const fn_ = this.mod.addFunc(s.name + "::clone", params, WT_I32);
    // Allocate new struct
    fn_.emitI32Const(sd!.size);
    fn_.emitCall(allocIdx);
    const newPtr = fn_.addLocal(WT_I32);
    fn_.emitLocalSet(newPtr);
    // Copy each field
    for (let fi = 0; fi < sd!.fields.length; fi++) {
      const off = sd!.fields[fi].offset;
      fn_.emitLocalGet(newPtr);
      fn_.emitLocalGet(0); // self ptr
      fn_.emitI32Load(2, off);
      fn_.emitI32Store(2, off);
    }
    fn_.emitLocalGet(newPtr);
    this.funcReturnsValue.set(s.name + "::clone", true);
  }

  // ── First pass: collect definitions ─────────────────────────────────────

  private collectDefs(crate: Crate): void {
    for (let i = 0; i < crate.items.length; i++) {
      this.collectItem(crate.items[i]);
    }
  }

  private collectBlockItems(block: BlockExpr): void {
    for (let i = 0; i < block.stmts.length; i++) {
      const stmt = block.stmts[i];
      if (stmt.nd == ND_ITEM_STMT) {
        this.collectItem((stmt as ItemStmt).item);
      }
    }
  }

  private collectItem(node: AstNode): void {
    switch (node.nd) {
      case ND_FN_ITEM: {
        const fn_ = node as FnItem;
        const qualName = this.modulePrefix + fn_.name;
        // If generic, store for later monomorphization
        if (fn_.generics.hasTypeParams()) {
          this.genericFns.set(qualName, fn_);
          break;
        }
        // Register function signature with qualified name
        const params = new Array<Ty>();
        const paramWasm = new Array<i32>();
        for (let i = 0; i < fn_.params.length; i++) {
          const ty = this.resolveTypeSyntax(fn_.params[i].ty);
          params.push(ty);
          paramWasm.push(this.tyToWasm(ty));
        }
        const ret = fn_.retType != null ? this.resolveTypeSyntax(fn_.retType!) : UNIT_TY;
        this.tyCtx.addFn(qualName, params, ret);
        // Pre-declare WASM function stub for forward references
        const retWasm = ret.kind == TY_UNIT ? WT_VOID : this.tyToWasm(ret);
        this.mod.addFunc(qualName, paramWasm, retWasm);
        this.funcReturnsValue.set(qualName, ret.kind != TY_UNIT);
        // Collect nested items from function body
        if (fn_.body != null) {
          this.collectBlockItems(fn_.body!);
        }
        break;
      }
      case ND_STRUCT_ITEM: {
        const s = node as StructItem;
        const qualStructName = this.modulePrefix + s.name;
        const sd = this.tyCtx.addStruct(qualStructName);
        for (let i = 0; i < s.fields.length; i++) {
          const f = s.fields[i];
          const fTy = this.resolveTypeSyntax(f.ty);
          sd.fields.push(new FieldDef(f.name, fTy));
        }
        this.layoutStruct(sd);
        // Collect derive attributes
        if (this.hasDeriveAttr(s.attrs, "Copy")) this.copyTypes.add(qualStructName);
        break;
      }
      case ND_ENUM_ITEM: {
        const e = node as EnumItem;
        const ed = this.tyCtx.addEnum(e.name);
        let disc: i32 = 0;
        let maxDataSize: i32 = 0;
        for (let i = 0; i < e.variants.length; i++) {
          const v = e.variants[i];
          if (v.discriminant != null) {
            disc = this.evalConstI32(v.discriminant!);
          }
          const vd = new VariantDef(v.name, disc);
          // Collect variant fields (tuple or named) with proper sizes/offsets
          let varDataSize: i32 = 0;
          for (let fi = 0; fi < v.fields.length; fi++) {
            const fTy = this.resolveTypeSyntax(v.fields[fi].ty);
            const fd = new FieldDef(v.fields[fi].name, fTy);
            const fSize = this.tyCtx.sizeOf(fTy);
            const fAlign = this.tyCtx.alignOf(fTy);
            varDataSize = (varDataSize + fAlign - 1) & ~(fAlign - 1);
            fd.offset = 4 + varDataSize; // offset from start of enum (after tag)
            vd.fields.push(fd);
            varDataSize += fSize;
          }
          if (varDataSize > maxDataSize) maxDataSize = varDataSize;
          ed.variants.push(vd);
          disc++;
        }
        // Size: 4 (tag) + max variant data size
        ed.size = 4 + maxDataSize;
        ed.align = 4;
        break;
      }
      case ND_IMPL_ITEM: {
        const impl_ = node as ImplItem;
        const selfName = this.typeNodeName(impl_.selfType);
        const qualSelfName = this.modulePrefix + selfName;
        // Check if this is a trait impl and validate operator traits
        const traitName = impl_.traitRef != null ? this.typeNodeName(impl_.traitRef!) : "";
        // Collect Drop/Copy trait impls
        if (traitName == "Drop" && selfName != "") this.dropTypes.add(qualSelfName);
        if (traitName == "Copy" && selfName != "") this.copyTypes.add(qualSelfName);
        const expectedMethod = this.traitExpectedMethod(traitName);
        const implMethodNames = new Set<string>();
        for (let i = 0; i < impl_.items.length; i++) {
          if (impl_.items[i].nd == ND_FN_ITEM) {
            const fn_ = impl_.items[i] as FnItem;
            implMethodNames.add(fn_.name);
            // Validate: if trait impl, method name must match
            if (expectedMethod != "" && fn_.name != expectedMethod) {
              this.errors.push("impl " + traitName + " for " + selfName + ": expected method `" + expectedMethod + "`, found `" + fn_.name + "`");
            }
            // Register as operator overload if it's a known op trait
            if (expectedMethod != "") {
              this.opTraitImpls.add(selfName + "::" + fn_.name);
            }
            const origName = fn_.name;
            fn_.name = selfName + "::" + origName;
            this.collectItem(fn_);
            fn_.name = origName;
          } else {
            this.collectItem(impl_.items[i]);
          }
        }
        // Pre-declare default trait methods not overridden
        if (traitName != "" && this.traitItems.has(traitName)) {
          const trait_ = this.traitItems.get(traitName);
          for (let ti = 0; ti < trait_.items.length; ti++) {
            if (trait_.items[ti].nd == ND_FN_ITEM) {
              const trFn = trait_.items[ti] as FnItem;
              if (trFn.body != null && !implMethodNames.has(trFn.name)) {
                const origName = trFn.name;
                trFn.name = selfName + "::" + origName;
                this.collectItem(trFn);
                trFn.name = origName;
              }
            }
          }
        }
        break;
      }
      case ND_TRAIT_ITEM: {
        const tr = node as TraitItem;
        this.tyCtx.addTrait(tr.name);
        this.traitItems.set(tr.name, tr);
        break;
      }
      case ND_MOD_ITEM: {
        const m = node as ModItem;
        if (m.items == null) {
          this.loadModFile(m);
        }
        if (m.items != null) {
          const prevPrefix = this.modulePrefix;
          this.modulePrefix = prevPrefix + m.name + "::";
          for (let i = 0; i < m.items!.length; i++) {
            this.collectItem(m.items![i]);
          }
          this.modulePrefix = prevPrefix;
        }
        break;
      }
      case ND_USE_ITEM: {
        this.genUse(node as UseItem);
        break;
      }
      case ND_TYPE_ALIAS: {
        const ta = node as TypeAliasItem;
        if (ta.ty != null) {
          this.typeAliases.set(ta.name, this.resolveTypeSyntax(ta.ty!));
        }
        break;
      }
      case ND_CONST_ITEM: {
        const ci = node as ConstItem;
        if (ci.value != null) {
          const cv = this.constEval(ci.value!);
          if (cv >= -2147483648) this.constants.set(ci.name, cv);
        }
        break;
      }
      case ND_STATIC_ITEM: {
        const si = node as StaticItem;
        let initVal: i32 = 0;
        if (si.value != null && si.value!.nd == ND_LIT_EXPR) {
          initVal = i32((si.value! as LitExpr).intVal);
        }
        const globalIdx = this.mod.addGlobal(WT_I32, true, initVal);
        this.statics.set(si.name, globalIdx);
        break;
      }
      case ND_EXTERN_BLOCK: {
        const eb = node as ExternBlock;
        for (let i = 0; i < eb.items.length; i++) {
          if (eb.items[i].nd == ND_FN_ITEM) {
            const fn_ = eb.items[i] as FnItem;
            // Import external function
            const paramTypes = new Array<i32>();
            for (let j = 0; j < fn_.params.length; j++) {
              paramTypes.push(this.tyToWasm(this.resolveTypeSyntax(fn_.params[j].ty)));
            }
            const retTy = fn_.retType != null ? this.resolveTypeSyntax(fn_.retType!) : UNIT_TY;
            const retWasm = retTy.kind == TY_UNIT ? WT_VOID : this.tyToWasm(retTy);
            this.mod.addImport(eb.abi, fn_.name, paramTypes, retWasm);
          }
        }
        break;
      }
    }
  }

  // Compile-time constant evaluation
  private constEval(expr: ExprNode): i32 {
    if (expr.nd == ND_LIT_EXPR) {
      return i32((expr as LitExpr).intVal);
    }
    if (expr.nd == ND_IDENT_EXPR) {
      const name = (expr as IdentExpr).name;
      if (this.constants.has(name)) return this.constants.get(name);
      return -2147483648; // sentinel: cannot evaluate
    }
    if (expr.nd == ND_BINARY_EXPR) {
      const bin = expr as BinaryExpr;
      const l = this.constEval(bin.lhs);
      const r = this.constEval(bin.rhs);
      if (l < -2147483647 || r < -2147483647) return -2147483648;
      switch (bin.op) {
        case BOP_ADD: return l + r;
        case BOP_SUB: return l - r;
        case BOP_MUL: return l * r;
        case BOP_DIV: return r != 0 ? l / r : 0;
        case BOP_REM: return r != 0 ? l % r : 0;
        case BOP_BITAND: return l & r;
        case BOP_BITOR: return l | r;
        case BOP_BITXOR: return l ^ r;
        case BOP_SHL: return l << r;
        case BOP_SHR: return l >> r;
        default: return -2147483648;
      }
    }
    if (expr.nd == ND_UNARY_EXPR) {
      const un = expr as UnaryExpr;
      const v = this.constEval(un.operand);
      if (v < -2147483647) return -2147483648;
      if (un.op == UOP_NEG) return -v;
      if (un.op == UOP_NOT) return ~v;
      return -2147483648;
    }
    if (expr.nd == ND_PAREN_EXPR) {
      return this.constEval((expr as ParenExpr).inner);
    }
    return -2147483648;
  }

  // Infer struct type name from an initializer expression
  private inferStructType(init: ExprNode | null): string {
    if (init == null) return "";
    if (init!.nd == ND_STRUCT_EXPR) {
      const se = init! as StructExpr;
      if (se.path.length > 0) {
        let name = "";
        for (let i = 0; i < se.path.length; i++) {
          if (i > 0) name += "::";
          name += se.path[i].name;
        }
        return name;
      }
    }
    if (init!.nd == ND_CALL_EXPR) {
      const ce = init! as CallExpr;
      // Tuple struct constructor: Wrapper(1)
      if (ce.callee.nd == ND_IDENT_EXPR) {
        const calleeName = (ce.callee as IdentExpr).name;
        const sd = this.tyCtx.findStruct(calleeName);
        if (sd != null && sd!.fields.length > 0) return calleeName;
      }
      if (ce.callee.nd == ND_PATH_EXPR) {
        const pe = ce.callee as PathExpr;
        if (pe.segments.length >= 2) {
          const methodSeg = pe.segments[pe.segments.length - 1].name;
          if (methodSeg == "new" || methodSeg == "from" || methodSeg == "with_capacity" || methodSeg == "default") {
            return pe.segments[pe.segments.length - 2].name;
          }
        }
      }
    }
    // Method call: clone() returns same struct type as receiver
    if (init!.nd == ND_METHOD_EXPR) {
      const mc = init! as MethodCallExpr;
      if (mc.method == "clone" && mc.receiver.nd == ND_IDENT_EXPR) {
        const recvLocal = this.scope.lookup((mc.receiver as IdentExpr).name);
        if (recvLocal != null && recvLocal!.structType != "") {
          return recvLocal!.structType;
        }
      }
    }
    return "";
  }

  // Check if an attribute list contains #[derive(X)]
  private hasDeriveAttr(attrs: Array<Attribute>, name: string): bool {
    for (let i = 0; i < attrs.length; i++) {
      if (attrs[i].path == "derive") {
        const tokens = attrs[i].tokens;
        const parts = tokens.split(",");
        for (let j = 0; j < parts.length; j++) {
          const trimmed = parts[j].trim();
          if (trimmed == name) return true;
        }
      }
    }
    return false;
  }

  private layoutStruct(sd: StructDef): void {
    let offset: i32 = 0;
    let maxAlign: i32 = 1;
    for (let i = 0; i < sd.fields.length; i++) {
      const f = sd.fields[i];
      // Arrays and tuples are stored as pointers in structs
      let size: i32;
      let align: i32;
      if (f.ty.kind == TY_ARRAY || f.ty.kind == TY_TUPLE) {
        size = 4;  // pointer
        align = 4;
      } else {
        size = this.tyCtx.sizeOf(f.ty);
        align = this.tyCtx.alignOf(f.ty);
      }
      offset = (offset + align - 1) & ~(align - 1);
      f.offset = offset;
      offset += size;
      if (align > maxAlign) maxAlign = align;
    }
    sd.size = (offset + maxAlign - 1) & ~(maxAlign - 1);
    sd.align = maxAlign;
  }

  private resolveSegmentFnTy(seg: PathSegment): FnTy {
    const params = new Array<Ty>();
    for (let i = 0; i < seg.fnParamTypes!.length; i++) {
      params.push(this.resolveTypeSyntax(seg.fnParamTypes![i]));
    }
    const ret = seg.fnRetType != null ? this.resolveTypeSyntax(seg.fnRetType!) : UNIT_TY;
    return new FnTy(params, ret);
  }

  // ── Resolve AST TypeNode → Ty ───────────────────────────────────────────

  resolveTypeSyntax(node: TypeNode): Ty {
    switch (node.nd) {
      case ND_PATH_TYPE: {
        const pt = node as PathType;
        if (pt.segments.length == 1) {
          const seg = pt.segments[0];
          const name = seg.name;
          // Fn(T, U) -> V syntax
          if ((name == "Fn" || name == "FnMut" || name == "FnOnce") && seg.fnParamTypes != null) {
            return this.resolveSegmentFnTy(seg);
          }
          // Resolve Self to current impl type
          if (name == "Self" && this.currentImplType != "") {
            const sd = this.tyCtx.findStruct(this.currentImplType);
            if (sd != null) return new StructTy(sd!.id, this.currentImplType);
            const ed = this.tyCtx.findEnum(this.currentImplType);
            if (ed != null) return new EnumTy(ed!.id, this.currentImplType);
          }
          // Check for generic type parameter substitution
          if (this.typeSubst.has(name)) return this.typeSubst.get(name);
          // Check for type alias
          if (this.typeAliases.has(name)) return this.typeAliases.get(name);
          const prim = this.tyCtx.primitiveTy(name);
          if (prim != null) return prim!;
          // Look up struct/enum
          for (let i = 0; i < this.tyCtx.structs.length; i++) {
            if (this.tyCtx.structs[i].name == name) {
              return new StructTy(i, name);
            }
          }
          for (let i = 0; i < this.tyCtx.enums.length; i++) {
            if (this.tyCtx.enums[i].name == name) {
              return new EnumTy(i, name);
            }
          }
          // Special types
          if (name == "String") return STRING_TY;
          if (name == "Vec") return VEC_TY;
          if (name == "HashMap") return HASHMAP_TY;
          if (name == "Box") {
            const innerTy = seg.typeArgs.length > 0 ? this.resolveTypeSyntax(seg.typeArgs[0]) : I32_TY;
            return new BoxTy(innerTy);
          }
        }
        return ERROR_TY;
      }
      case ND_IMPL_TRAIT_TYPE: {
        const it = node as ImplTraitType;
        // impl Fn(T) -> U → FnTy
        if (it.bounds.length > 0) {
          const bound = it.bounds[0];
          if (bound.nd == ND_PATH_TYPE) {
            const bpt = bound as PathType;
            if (bpt.segments.length == 1) {
              const seg = bpt.segments[0];
              if ((seg.name == "Fn" || seg.name == "FnMut" || seg.name == "FnOnce") && seg.fnParamTypes != null) {
                return this.resolveSegmentFnTy(seg);
              }
            }
          }
        }
        return ERROR_TY;
      }
      case ND_REF_TYPE: {
        const rt = node as RefType;
        const inner = this.resolveTypeSyntax(rt.inner);
        const ref_ = new RefTy(inner, rt.isMut);
        ref_.lifetime = rt.lifetime;
        return ref_;
      }
      case ND_SLICE_TYPE: {
        const st = node as SliceType;
        return new SliceTy(this.resolveTypeSyntax(st.elem));
      }
      case ND_ARRAY_TYPE: {
        const at = node as ArrayType;
        const elemTy = this.resolveTypeSyntax(at.elem);
        let len: i32 = 0;
        if (at.len.nd == ND_LIT_EXPR) {
          len = i32((at.len as LitExpr).intVal);
        }
        return new ArrayTy(elemTy, len);
      }
      case ND_TUPLE_TYPE: {
        const tt = node as TupleType;
        if (tt.elems.length == 0) return UNIT_TY;
        const elems = new Array<Ty>();
        for (let i = 0; i < tt.elems.length; i++) {
          elems.push(this.resolveTypeSyntax(tt.elems[i]));
        }
        return new TupleTy(elems);
      }
      case ND_FN_TYPE: {
        const ft = node as FnType;
        const params = new Array<Ty>();
        for (let i = 0; i < ft.paramTypes.length; i++) {
          params.push(this.resolveTypeSyntax(ft.paramTypes[i]));
        }
        const ret = ft.retType != null ? this.resolveTypeSyntax(ft.retType!) : UNIT_TY;
        return new FnTy(params, ret);
      }
      case ND_PTR_TYPE: {
        const ptNode = node as PtrType;
        const inner = this.resolveTypeSyntax(ptNode.inner);
        return new RefTy(inner, ptNode.isMut); // treat raw pointer as ref for WASM
      }
      case ND_NEVER_TYPE: return NEVER_TY;
      case ND_INFER_TYPE: return I32_TY; // default inference to i32 for now
      default: return ERROR_TY;
    }
  }

  // ── Map Ty → WASM value type ────────────────────────────────────────────

  tyToWasm(ty: Ty): i32 {
    switch (ty.kind) {
      case TY_BOOL: case TY_I8: case TY_I16: case TY_I32:
      case TY_U8: case TY_U16: case TY_U32:
      case TY_ISIZE: case TY_USIZE:
        return WT_I32;
      case TY_I64: case TY_U64:
        return WT_I64;
      case TY_F32:
        return WT_F32;
      case TY_F64:
        return WT_F64;
      case TY_REF: case TY_PTR:
        return WT_I32; // WASM32 pointer
      case TY_UNIT: case TY_NEVER:
        return WT_VOID;
      default:
        return WT_I32;
    }
  }

  private sizeOfTy(ty: Ty): i32 {
    switch (ty.kind) {
      case TY_BOOL: case TY_I8: case TY_U8: return 1;
      case TY_I16: case TY_U16: return 2;
      case TY_I32: case TY_U32: case TY_F32:
      case TY_ISIZE: case TY_USIZE:
        return 4;
      case TY_I64: case TY_U64: case TY_F64: return 8;
      case TY_REF: case TY_PTR: return 4; // WASM32
      case TY_UNIT: return 0;
      case TY_STRUCT: {
        const sd = this.tyCtx.findStruct((ty as StructTy).name);
        if (sd != null) return sd!.size;
        return 0;
      }
      case TY_ENUM: {
        const ed = this.tyCtx.findEnum((ty as EnumTy).name);
        if (ed != null) return ed!.size;
        return 0;
      }
      default: return 4;
    }
  }

  private isUnsignedTy(ty: Ty): bool {
    return ty.kind == TY_U8 || ty.kind == TY_U16 || ty.kind == TY_U32 ||
           ty.kind == TY_U64 || ty.kind == TY_USIZE;
  }

  private isI64Ty(ty: Ty): bool {
    return ty.kind == TY_I64 || ty.kind == TY_U64;
  }

  private isF32Ty(ty: Ty): bool {
    return ty.kind == TY_F32;
  }

  private isF64Ty(ty: Ty): bool {
    return ty.kind == TY_F64;
  }

  private isFloatTy(ty: Ty): bool {
    return ty.kind == TY_F32 || ty.kind == TY_F64;
  }

  // Emit a type-appropriate load from memory
  private emitTypedLoad(f: WasmFunc, ty: Ty, align: i32, offset: i32): void {
    switch (ty.kind) {
      case TY_I8:
        // sign-extend load 8 → i32
        f.emitI32Load8U(0, offset);
        f.emitI32Const(24); f.emitOp(0x74); // shl 24
        f.emitI32Const(24); f.emitOp(0x75); // shr_s 24
        break;
      case TY_U8: case TY_BOOL:
        f.emitI32Load8U(0, offset);
        break;
      case TY_I16:
        f.emitI32Load16U(1, offset);
        f.emitI32Const(16); f.emitOp(0x74); // shl 16
        f.emitI32Const(16); f.emitOp(0x75); // shr_s 16
        break;
      case TY_U16:
        f.emitI32Load16U(1, offset);
        break;
      case TY_I64: case TY_U64:
        f.emitI64Load(3, offset);
        break;
      case TY_F32:
        f.emitF32Load(2, offset);
        break;
      case TY_F64:
        f.emitF64Load(3, offset);
        break;
      default:
        f.emitI32Load(2, offset);
        break;
    }
  }

  // Emit a type-appropriate store to memory
  private emitTypedStore(f: WasmFunc, ty: Ty, align: i32, offset: i32): void {
    switch (ty.kind) {
      case TY_I8: case TY_U8: case TY_BOOL:
        f.emitI32Store8(0, offset);
        break;
      case TY_I16: case TY_U16:
        f.emitI32Store16(1, offset);
        break;
      case TY_I64: case TY_U64:
        f.emitI64Store(3, offset);
        break;
      case TY_F32:
        f.emitF32Store(2, offset);
        break;
      case TY_F64:
        f.emitF64Store(3, offset);
        break;
      default:
        f.emitI32Store(2, offset);
        break;
    }
  }

  // ── Generate items ──────────────────────────────────────────────────────

  private genItem(node: AstNode): void {
    switch (node.nd) {
      case ND_FN_ITEM: {
        const fn_ = node as FnItem;
        if (fn_.generics.hasTypeParams()) break; // monomorphized on demand
        this.genFn(fn_);
        break;
      }
      case ND_IMPL_ITEM:   this.genImpl(node as ImplItem); break;
      case ND_TRAIT_ITEM:  break; // trait declarations are collected, not generated
      case ND_MOD_ITEM:    this.genMod(node as ModItem); break;
      case ND_USE_ITEM:    this.genUse(node as UseItem); break;
      case ND_CONST_ITEM: {
        const ci = node as ConstItem;
        if (ci.value != null) {
          const cv = this.constEval(ci.value!);
          if (cv >= -2147483648) this.constants.set(ci.name, cv);
        }
        break;
      }
      case ND_STATIC_ITEM: break; // handled in collectItem
      default: break;
    }
  }

  private genFn(fn_: FnItem): void {
    if (fn_.body == null) return;

    // Save outer function context (for nested function definitions)
    const outerFunc = this.curFunc;
    const outerNextLocal = this.nextLocal;

    // Build WASM function
    const paramTypes = new Array<i32>();
    for (let i = 0; i < fn_.params.length; i++) {
      const ty = this.resolveTypeSyntax(fn_.params[i].ty);
      paramTypes.push(this.tyToWasm(ty));
    }
    const retTy = fn_.retType != null ? this.resolveTypeSyntax(fn_.retType!) : UNIT_TY;
    const retWasm = retTy.kind == TY_UNIT ? WT_VOID : this.tyToWasm(retTy);

    const qualName = this.modulePrefix + fn_.name;
    const func = this.mod.addFunc(qualName, paramTypes, retWasm);
    this.funcReturnsValue.set(qualName, retTy.kind != TY_UNIT);
    this.curFunc = func;
    this.nextLocal = fn_.params.length;

    // Set up scope with parameters
    const prevScope = this.scope;
    this.scope = new Scope(prevScope);
    for (let i = 0; i < fn_.params.length; i++) {
      const p = fn_.params[i];
      const ty = this.resolveTypeSyntax(p.ty);
      if (p.pat.nd == ND_TUPLE_PAT) {
        // Tuple destructuring in function parameter: (x, y): (i32, i32)
        const tp = p.pat as TuplePat;
        for (let ei = 0; ei < tp.elems.length; ei++) {
          const elemName = this.patName(tp.elems[ei]);
          if (elemName != "_") {
            const elemLocal = func.addLocal(WT_I32);
            this.scope.define(elemName, elemLocal, I32_TY);
            func.emitLocalGet(i); // param is tuple pointer
            func.emitI32Load(2, ei * 4);
            func.emitLocalSet(elemLocal);
          }
        }
      } else {
        // Extract name from pattern — simple ident only for now
        const name = this.patName(p.pat);
        const local = this.scope.define(name, i, ty);
        if (ty.kind == TY_FN && p.ty.nd == ND_FN_TYPE) local.isFnPtr = true;
      }
    }

    // Generate body
    this.genBlock(fn_.body!, retTy.kind != TY_UNIT);

    // Export main and _start
    if (fn_.name == "main") {
      // Create _start wrapper that calls main
      const start = this.mod.addFunc("_start", new Array<i32>(), WT_VOID);
      start.emitCall(func.index);
      if (retTy.kind != TY_UNIT) start.emitDrop();
      this.mod.addExport("_start", start.index);
    }

    this.scope = prevScope;

    // Restore outer function context
    this.curFunc = outerFunc;
    this.nextLocal = outerNextLocal;
  }

  private genImpl(impl_: ImplItem): void {
    const selfName = this.typeNodeName(impl_.selfType);
    const qualSelfName = this.modulePrefix + selfName;
    const prevImplType = this.currentImplType;
    this.currentImplType = qualSelfName;

    // Collect names of methods explicitly provided by this impl
    const implMethodNames = new Set<string>();
    for (let i = 0; i < impl_.items.length; i++) {
      if (impl_.items[i].nd == ND_FN_ITEM) {
        implMethodNames.add((impl_.items[i] as FnItem).name);
      }
    }

    // Generate explicitly provided methods
    for (let i = 0; i < impl_.items.length; i++) {
      if (impl_.items[i].nd == ND_FN_ITEM) {
        const fn_ = impl_.items[i] as FnItem;
        // Mangle name: Type::method
        const origName = fn_.name;
        fn_.name = selfName + "::" + origName;
        this.genFn(fn_);
        fn_.name = origName; // restore
      }
    }

    // Inject default trait methods not overridden by this impl
    const traitName = impl_.traitRef != null ? this.typeNodeName(impl_.traitRef!) : "";
    if (traitName != "" && this.traitItems.has(traitName)) {
      const trait_ = this.traitItems.get(traitName);
      for (let i = 0; i < trait_.items.length; i++) {
        if (trait_.items[i].nd == ND_FN_ITEM) {
          const trFn = trait_.items[i] as FnItem;
          // Only inject if has a body (default) and not overridden
          if (trFn.body != null && !implMethodNames.has(trFn.name)) {
            const origName = trFn.name;
            trFn.name = selfName + "::" + origName;
            this.genFn(trFn);
            trFn.name = origName;
          }
        }
      }
    }

    this.currentImplType = prevImplType;
  }

  private genMod(mod_: ModItem): void {
    // If items is null, this is a `mod foo;` declaration — load the file
    if (mod_.items == null) {
      this.loadModFile(mod_);
    }
    if (mod_.items != null) {
      const prevPrefix = this.modulePrefix;
      this.modulePrefix = prevPrefix + mod_.name + "::";
      for (let i = 0; i < mod_.items!.length; i++) {
        this.genItem(mod_.items![i]);
      }
      this.modulePrefix = prevPrefix;
    }
  }

  private loadModFile(mod_: ModItem): void {
    if (this.fileReader == null) {
      this.errors.push("mod " + mod_.name + "; requires file reader (multi-file not supported)");
      return;
    }
    // Try mod_name.rs first, then mod_name/mod.rs
    const basePath = this.sourceDir;
    let filePath = basePath + mod_.name + ".rs";
    let source = this.fileReader!(filePath);
    if (source == null) {
      filePath = basePath + mod_.name + "/mod.rs";
      source = this.fileReader!(filePath);
    }
    if (source == null) {
      this.errors.push("cannot find module file for `mod " + mod_.name + ";` (tried " + basePath + mod_.name + ".rs)");
      return;
    }
    // Parse the module file
    const modCrate = parseSource(source!, filePath);
    mod_.items = modCrate.items;
  }

  private genUse(use_: UseItem): void {
    // Resolve use tree and register aliases
    this.resolveUseTree(use_.tree, "");
  }

  private resolveUseTree(tree: UseTree, prefix: string): void {
    // Build the full path from prefix segments
    let path = prefix;
    for (let i = 0; i < tree.prefix.length; i++) {
      if (tree.prefix[i] == "crate") continue; // skip crate:: prefix
      if (path != "") path += "::";
      path += tree.prefix[i];
    }

    if (tree.kind == USE_NESTED) {
      // use foo::{bar, baz}
      for (let i = 0; i < tree.nested.length; i++) {
        this.resolveUseTree(tree.nested[i], path);
      }
      return;
    }

    if (tree.kind == USE_GLOB) {
      // use foo::* — not yet supported
      return;
    }

    // USE_SIMPLE: use foo::bar or use foo::bar as baz
    if (tree.prefix.length > 0) {
      const lastName = tree.prefix[tree.prefix.length - 1];
      const alias = tree.alias != "" ? tree.alias : lastName;
      if (alias != "crate") {
        this.useAliases.set(alias, path);
      }
    }
  }

  private typeNodeName(ty: TypeNode): string {
    if (ty.nd == ND_PATH_TYPE) {
      const pt = ty as PathType;
      if (pt.segments.length > 0) return pt.segments[pt.segments.length - 1].name;
    }
    return "Unknown";
  }

  private patName(pat: PatNode): string {
    if (pat.nd == ND_IDENT_PAT) {
      return (pat as IdentPat).name;
    }
    if (pat.nd == ND_REF_PAT) {
      return this.patName((pat as RefPat).inner);
    }
    return "_";
  }

  // ── Generate block ──────────────────────────────────────────────────────

  private genBlock(block: BlockExpr, needsValue: bool): void {
    const f = this.curFunc!;
    const prevScope = this.scope;
    this.scope = new Scope(prevScope);

    for (let i = 0; i < block.stmts.length; i++) {
      this.genStmt(block.stmts[i]);
    }

    if (block.tailExpr != null) {
      this.genExpr(block.tailExpr!);
      // Emit drop calls for Drop locals before leaving scope
      this.emitScopeDrops();
      if (!needsValue) f.emitDrop();
    } else {
      // Emit drop calls for Drop locals before leaving scope
      this.emitScopeDrops();
      if (needsValue) {
        // No tail expression — push unit (nop)
        f.emitI32Const(0);
      }
    }

    this.scope = prevScope;
  }

  // Emit destructor calls for Drop-type locals in the current scope (reverse order)
  private emitScopeDrops(): void {
    const f = this.curFunc!;
    const locals = this.scope.ownLocals();
    for (let i = locals.length - 1; i >= 0; i--) {
      const loc = locals[i];
      if (loc.structType != "" && this.dropTypes.has(loc.structType)) {
        // Call Type::drop(&mut self) — pass the local's pointer
        const dropFn = this.mod.findFunc(loc.structType + "::drop");
        if (dropFn >= 0) {
          f.emitLocalGet(loc.wasmIdx);
          f.emitCall(dropFn);
        }
      }
    }
  }

  // ── Generate statements ─────────────────────────────────────────────────

  private genStmt(stmt: Stmt): void {
    switch (stmt.nd) {
      case ND_LET_STMT: {
        const ls = stmt as LetStmt;
        if (ls.pat.nd == ND_TUPLE_PAT && ls.init != null) {
          // Tuple destructuring: let (a, b, c) = expr;
          const tp = ls.pat as TuplePat;
          const f = this.curFunc!;
          // Evaluate the tuple expression (returns heap pointer)
          this.genExpr(ls.init!);
          const tmpLocal = f.addLocal(WT_I32);
          f.emitLocalSet(tmpLocal);
          // Bind each element
          for (let ei = 0; ei < tp.elems.length; ei++) {
            const elemName = this.patName(tp.elems[ei]);
            const elemIdx = f.addLocal(WT_I32);
            this.scope.define(elemName, elemIdx, I32_TY);
            f.emitLocalGet(tmpLocal);
            f.emitI32Load(2, ei * 4);
            if (tp.elems[ei].nd == ND_REF_PAT) {
              f.emitI32Load(2, 0); // dereference the pointer
            }
            f.emitLocalSet(elemIdx);
          }
        } else if (ls.pat.nd == ND_STRUCT_PAT && ls.init != null) {
          // Struct destructuring: let Point { x, y } = expr;
          const sp = ls.pat as StructPat;
          const f = this.curFunc!;
          let structName = "";
          for (let si = 0; si < sp.path.length; si++) {
            if (si > 0) structName += "::";
            structName += sp.path[si].name;
          }
          const sd = this.tyCtx.findStruct(structName);
          if (sd != null) {
            this.genExpr(ls.init!);
            const tmpLocal = f.addLocal(WT_I32);
            f.emitLocalSet(tmpLocal);
            for (let fi = 0; fi < sp.fields.length; fi++) {
              const fp = sp.fields[fi];
              for (let di = 0; di < sd!.fields.length; di++) {
                if (sd!.fields[di].name == fp.name) {
                  const off = sd!.fields[di].offset;
                  const bindName = this.patName(fp.pat);
                  const local = f.addLocal(WT_I32);
                  this.scope.define(bindName, local, sd!.fields[di].ty);
                  f.emitLocalGet(tmpLocal);
                  f.emitI32Load(2, off);
                  f.emitLocalSet(local);
                  break;
                }
              }
            }
          }
        } else if (ls.pat.nd == ND_TUPLE_STRUCT_PAT && ls.init != null) {
          // Tuple struct destructuring: let Counter(n) = expr;
          const tsp = ls.pat as TupleStructPat;
          const f = this.curFunc!;
          let tsName = "";
          if (tsp.path.length >= 1) tsName = tsp.path[tsp.path.length - 1].name;
          const sd = this.tyCtx.findStruct(tsName);
          if (sd != null) {
            this.genExpr(ls.init!);
            const tmpLocal = f.addLocal(WT_I32);
            f.emitLocalSet(tmpLocal);
            for (let fi = 0; fi < tsp.elems.length && fi < sd!.fields.length; fi++) {
              const ep = tsp.elems[fi];
              if (ep.nd == ND_IDENT_PAT) {
                const bindName = (ep as IdentPat).name;
                if (bindName != "_") {
                  const local = f.addLocal(WT_I32);
                  f.emitLocalGet(tmpLocal);
                  this.emitTypedLoad(f, sd!.fields[fi].ty, 2, sd!.fields[fi].offset);
                  f.emitLocalSet(local);
                  this.scope.define(bindName, local, sd!.fields[fi].ty);
                }
              }
            }
          }
        } else if (ls.pat.nd == ND_IDENT_PAT && (ls.pat as IdentPat).isRef && ls.init != null) {
          // let ref y = x — bind y to address of x's value
          const ip = ls.pat as IdentPat;
          const f = this.curFunc!;
          const valTy = this.inferExprType(ls.init!);
          const valSize = this.tyCtx.sizeOf(valTy);
          const allocIdx = this.mod.findFunc("__alloc");
          // Allocate memory for the value
          f.emitI32Const(valSize > 0 ? valSize : 4);
          f.emitCall(allocIdx);
          const refPtrLocal = f.addLocal(WT_I32);
          f.emitLocalSet(refPtrLocal);
          // Store the value
          f.emitLocalGet(refPtrLocal);
          this.genExpr(ls.init!);
          this.emitTypedStore(f, valTy, 2, 0);
          this.scope.define(ip.name, refPtrLocal, new RefTy(valTy, ip.isMut));
        } else if (ls.init != null && ls.init!.nd == ND_CLOSURE_EXPR) {
          // Store closure for inline expansion when called
          const name = this.patName(ls.pat);
          this.scope.defineClosure(name, ls.init! as ClosureExpr);
        } else if (ls.init != null && ls.init!.nd == ND_IDENT_EXPR) {
          // Check if RHS is a function name: let f = ten;
          const rhsName = (ls.init! as IdentExpr).name;
          const rhsFnIdx = this.mod.findFunc(rhsName);
          if (rhsFnIdx >= 0) {
            const lhsName = this.patName(ls.pat);
            this.scope.defineFnAlias(lhsName, rhsName);
          } else if (this.genericFns.has(rhsName)) {
            const lhsName = this.patName(ls.pat);
            this.scope.defineFnAlias(lhsName, rhsName);
          } else {
            // Not a function, treat as normal variable
            const ty = this.inferExprType(ls.init!);
            let wasmTy = this.tyToWasm(ty);
            if (wasmTy == WT_VOID) wasmTy = WT_I32;
            const idx = this.curFunc!.addLocal(wasmTy);
            // Generate init BEFORE defining name (for shadowing: let x = x + 1)
            this.genExpr(ls.init!);
            this.curFunc!.emitLocalSet(idx);
            const name = this.patName(ls.pat);
            this.scope.define(name, idx, ty);
          }
        } else {
          let ty: Ty;
          if (ls.ty != null) {
            ty = this.resolveTypeSyntax(ls.ty!);
          } else if (ls.init != null) {
            ty = this.inferExprType(ls.init!);
          } else {
            ty = I32_TY;
          }
          let wasmTy = this.tyToWasm(ty);
          if (wasmTy == WT_VOID) wasmTy = WT_I32; // locals cannot be void
          const idx = this.curFunc!.addLocal(wasmTy);
          const name = this.patName(ls.pat);
          // Generate init BEFORE defining name (for shadowing: let x = x + 1)
          if (ls.init != null) {
            this.genExpr(ls.init!);
            this.curFunc!.emitLocalSet(idx);
          }
          // Detect struct type for Drop support
          const sType = this.inferStructType(ls.init);
          if (sType != "") {
            this.scope.defineWithStructType(name, idx, ty, sType);
          } else {
            this.scope.define(name, idx, ty);
          }
        }
        break;
      }
      case ND_EXPR_STMT: {
        const es = stmt as ExprStmt;
        this.genExpr(es.expr);
        this.curFunc!.emitDrop();
        break;
      }
      case ND_ITEM_STMT: {
        const is_ = stmt as ItemStmt;
        this.genItem(is_.item);
        break;
      }
    }
  }

  // ── Generate expressions ────────────────────────────────────────────────

  private genExpr(expr: ExprNode): void {
    const f = this.curFunc!;

    switch (expr.nd) {
      case ND_LIT_EXPR:      this.genLit(expr as LitExpr); break;
      case ND_IDENT_EXPR:    this.genIdent(expr as IdentExpr); break;
      case ND_PATH_EXPR:     this.genPath(expr as PathExpr); break;
      case ND_BINARY_EXPR:   this.genBinary(expr as BinaryExpr); break;
      case ND_UNARY_EXPR:    this.genUnary(expr as UnaryExpr); break;
      case ND_CALL_EXPR:     this.genCall(expr as CallExpr); break;
      case ND_METHOD_EXPR:   this.genMethodCall(expr as MethodCallExpr); break;
      case ND_FIELD_EXPR:    this.genField(expr as FieldExpr); break;
      case ND_INDEX_EXPR:    this.genIndex(expr as IndexExpr); break;
      case ND_BLOCK_EXPR:    this.genBlock(expr as BlockExpr, true); break;
      case ND_IF_EXPR:       this.genIf(expr as IfExpr); break;
      case ND_IF_LET_EXPR:   this.genIfLet(expr as IfLetExpr); break;
      case ND_LOOP_EXPR:     this.genLoop(expr as LoopExpr); break;
      case ND_WHILE_EXPR:    this.genWhile(expr as WhileExpr); break;
      case ND_WHILE_LET_EXPR: this.genWhileLet(expr as WhileLetExpr); break;
      case ND_FOR_EXPR:      this.genFor(expr as ForExpr); break;
      case ND_RETURN_EXPR:   this.genReturn(expr as ReturnExpr); break;
      case ND_BREAK_EXPR:    this.genBreak(expr as BreakExpr); break;
      case ND_CONTINUE_EXPR: this.genContinue(expr as ContinueExpr); break;
      case ND_ASSIGN_EXPR:   this.genAssign(expr as AssignExpr); break;
      case ND_ASSIGN_OP_EXPR: this.genAssignOp(expr as AssignOpExpr); break;
      case ND_REF_EXPR:      this.genRef(expr as RefExpr); break;
      case ND_CAST_EXPR:     this.genCast(expr as CastExpr); break;
      case ND_PAREN_EXPR:    this.genExpr((expr as ParenExpr).inner); break;
      case ND_TUPLE_EXPR:    this.genTuple(expr as TupleExpr); break;
      case ND_ARRAY_EXPR:    this.genArray(expr as ArrayExpr); break;
      case ND_STRUCT_EXPR:   this.genStructLit(expr as StructExpr); break;
      case ND_MACRO_CALL:    this.genMacroCall(expr as MacroCallExpr); break;
      case ND_MATCH_EXPR:   this.genMatch(expr as MatchExpr); break;
      case ND_UNSAFE_EXPR: {
        this.genBlock((expr as UnsafeExpr).body, true);
        break;
      }
      case ND_TRY_EXPR: {
        this.genTryExpr(expr as TryExpr);
        break;
      }
      case ND_CLOSURE_EXPR: {
        // Compile closure to a WASM function; value = heap ptr to [table_idx, caps...]
        const cl = expr as ClosureExpr;
        const captures = this.findClosureCaptures(cl);
        const tableIdx = this.compileClosure(cl, captures);
        // Allocate env: [table_idx, cap0, cap1, ...]
        const envSize = 4 + captures.length * 4;
        const allocIdx = this.mod.findFunc("__alloc");
        f.emitI32Const(envSize);
        f.emitCall(allocIdx);
        const envPtr = f.addLocal(WT_I32);
        f.emitLocalSet(envPtr);
        // Store table index at offset 0
        f.emitLocalGet(envPtr);
        f.emitI32Const(tableIdx);
        f.emitI32Store(2, 0);
        // Store captured values
        for (let ci = 0; ci < captures.length; ci++) {
          f.emitLocalGet(envPtr);
          const capLocal = this.scope.lookup(captures[ci]);
          if (capLocal != null) f.emitLocalGet(capLocal!.wasmIdx);
          else f.emitI32Const(0);
          f.emitI32Store(2, 4 + ci * 4);
        }
        f.emitLocalGet(envPtr);
        break;
      }
      default:
        this.errors.push("unsupported expression kind: " + expr.nd.toString());
        f.emitI32Const(0);
        break;
    }
  }

  // ── Literals ────────────────────────────────────────────────────────────

  private genLit(lit: LitExpr): void {
    const f = this.curFunc!;
    switch (lit.litKind) {
      case LIT_INT:
        if (lit.suffix == "i64" || lit.suffix == "u64") {
          f.emitI64Const(lit.intVal);
        } else {
          f.emitI32Const(i32(lit.intVal));
        }
        break;
      case LIT_FLOAT:
        if (lit.suffix == "f32") {
          f.emitF32Const(f32(lit.floatVal));
        } else {
          f.emitF64Const(lit.floatVal);
        }
        break;
      case LIT_STR: {
        // Store string in data segment, allocate fat pointer (ptr, len)
        const sl = this.internString(lit.strVal);
        const allocIdx = this.mod.findFunc("__alloc");
        f.emitI32Const(8); // 8 bytes for (ptr, len)
        if (allocIdx >= 0) f.emitCall(allocIdx);
        const fatLocal = f.addLocal(WT_I32);
        f.emitLocalSet(fatLocal);
        // Store ptr
        f.emitLocalGet(fatLocal);
        f.emitI32Const(sl.offset);
        f.emitI32Store(2, 0);
        // Store len
        f.emitLocalGet(fatLocal);
        f.emitI32Const(sl.len);
        f.emitI32Store(2, 4);
        // Push fat pointer
        f.emitLocalGet(fatLocal);
        break;
      }
      case LIT_BOOL:
        f.emitI32Const(lit.intVal == 1 ? 1 : 0);
        break;
      case LIT_CHAR:
        f.emitI32Const(i32(lit.intVal));
        break;
      case LIT_BYTE:
        f.emitI32Const(0); // TODO: proper byte conversion
        break;
    }
  }

  private internString(raw: string): StringLit {
    // Strip quotes from string literal
    let content = raw;
    // Strip b"..." byte string prefix
    if (content.length >= 3 && content.charCodeAt(0) == 98 && content.charCodeAt(1) == 34) {
      content = content.substring(2, content.length - 1);
    } else if (content.length >= 2 && content.charCodeAt(0) == 34) {
      content = content.substring(1, content.length - 1);
    }
    // Process escape sequences
    content = this.unescapeString(content);

    if (this.strings.has(raw)) return this.strings.get(raw);

    const encoded = String.UTF8.encode(content);
    const offset = this.dataOffset;
    const len = encoded.byteLength;

    for (let i = 0; i < len; i++) {
      this.dataSegment.push(load<u8>(changetype<usize>(encoded) + i));
    }
    this.dataOffset += len;

    const sl = new StringLit(offset, len);
    this.strings.set(raw, sl);
    return sl;
  }

  private unescapeString(s: string): string {
    let result = "";
    let i = 0;
    while (i < s.length) {
      if (s.charCodeAt(i) == 92 && i + 1 < s.length) { // backslash
        const c = s.charCodeAt(i + 1);
        if (c == 110) { result += "\n"; i += 2; continue; }      // \n
        if (c == 116) { result += "\t"; i += 2; continue; }      // \t
        if (c == 114) { result += "\r"; i += 2; continue; }      // \r
        if (c == 48)  { result += "\0"; i += 2; continue; }      // \0
        if (c == 92)  { result += "\\"; i += 2; continue; }      // \\
        if (c == 34)  { result += "\""; i += 2; continue; }      // \"
        if (c == 39)  { result += "'";  i += 2; continue; }      // \'
        if (c == 120 && i + 3 < s.length) {                      // \xNN
          const hi = this.hexVal(s.charCodeAt(i + 2));
          const lo = this.hexVal(s.charCodeAt(i + 3));
          if (hi >= 0 && lo >= 0) {
            result += String.fromCharCode(hi * 16 + lo);
            i += 4; continue;
          }
        }
        if (c == 117 && i + 2 < s.length && s.charCodeAt(i + 2) == 123) { // \u{...}
          let j = i + 3;
          let cp: i32 = 0;
          while (j < s.length && s.charCodeAt(j) != 125) {
            cp = cp * 16 + this.hexVal(s.charCodeAt(j));
            j++;
          }
          result += String.fromCodePoint(cp);
          i = j + 1; continue;
        }
      }
      result += s.charAt(i);
      i++;
    }
    return result;
  }

  private hexVal(c: i32): i32 {
    if (c >= 48 && c <= 57) return c - 48;        // 0-9
    if (c >= 65 && c <= 70) return c - 55;         // A-F
    if (c >= 97 && c <= 102) return c - 87;        // a-f
    return -1;
  }

  // ── Identifier ──────────────────────────────────────────────────────────

  private genIdent(ident: IdentExpr): void {
    // If this local was promoted to memory (via &mut), load from heap
    if (this.promotedLocals.has(ident.name)) {
      this.curFunc!.emitLocalGet(this.promotedLocals.get(ident.name));
      this.curFunc!.emitI32Load(2, 0);
      return;
    }
    const local = this.scope.lookup(ident.name);
    if (local != null) {
      this.curFunc!.emitLocalGet(local!.wasmIdx);
    } else if (this.constants.has(ident.name)) {
      this.curFunc!.emitI32Const(this.constants.get(ident.name));
    } else if (this.statics.has(ident.name)) {
      this.curFunc!.emitGlobalGet(this.statics.get(ident.name));
    } else {
      // Check for unqualified enum variant name (e.g., None)
      const evr = this.findUnitVariantByName(ident.name);
      if (evr != null) {
        if (evr!.ed.size > 4) {
          this.genEnumVariantAlloc(evr!.ed, evr!.vd, new Array<ExprNode>());
        } else {
          this.curFunc!.emitI32Const(evr!.vd.tag);
        }
      } else {
        // Check for unit struct value (struct A;)
        const usd = this.tyCtx.findStruct(ident.name);
        if (usd != null && usd!.fields.length == 0) {
          this.curFunc!.emitI32Const(0); // unit struct value
        } else {
          // Check for function name used as a value (fn pointer)
          const fnIdx = this.mod.findFunc(ident.name);
          const fnIdx2 = fnIdx < 0 ? this.mod.findFunc(this.modulePrefix + ident.name) : fnIdx;
          if (fnIdx2 >= 0) {
            const fnName = fnIdx >= 0 ? ident.name : this.modulePrefix + ident.name;
            const tableIdx = this.getOrAddTableIndex(fnName);
            this.curFunc!.emitI32Const(tableIdx);
          } else {
            this.errors.push("undefined variable: " + ident.name);
            this.curFunc!.emitI32Const(0);
          }
        }
      }
    }
  }

  private genPath(path: PathExpr): void {
    // For simple paths, treat as function reference or constant
    if (path.segments.length == 1) {
      this.genIdent(new IdentExpr(path.segments[0].name, path.span));
      return;
    }
    // Multi-segment path — look up as enum variant
    if (path.segments.length == 2) {
      const enumName = path.segments[0].name;
      const variantName = path.segments[1].name;
      const ed = this.tyCtx.findEnum(enumName);
      if (ed != null) {
        for (let i = 0; i < ed!.variants.length; i++) {
          if (ed!.variants[i].name == variantName) {
            if (ed!.size > 4) {
              // Data-carrying enum: allocate [tag, field0, field1, ...]
              this.genEnumVariantAlloc(ed!, ed!.variants[i], new Array<ExprNode>());
            } else {
              this.curFunc!.emitI32Const(ed!.variants[i].tag);
            }
            return;
          }
        }
      }
    }
    this.curFunc!.emitI32Const(0); // fallback
  }

  // ── Binary operators ────────────────────────────────────────────────────

  private genBinary(bin: BinaryExpr): void {
    const f = this.curFunc!;

    // Short-circuit for && and ||
    if (bin.op == BOP_AND) {
      this.genExpr(bin.lhs);
      f.emitIf(WT_I32);
      this.genExpr(bin.rhs);
      f.emitElse();
      f.emitI32Const(0);
      f.emitEnd();
      return;
    }
    if (bin.op == BOP_OR) {
      this.genExpr(bin.lhs);
      f.emitIf(WT_I32);
      f.emitI32Const(1);
      f.emitElse();
      this.genExpr(bin.rhs);
      f.emitEnd();
      return;
    }

    // String equality: == and != on &str or String
    if (bin.op == BOP_EQ || bin.op == BOP_NE) {
      const lhsTy = this.inferExprType(bin.lhs);
      const isStrLhs = lhsTy.kind == TY_STR || lhsTy.kind == TY_STRING ||
        (lhsTy.kind == TY_REF && (lhsTy as RefTy).inner.kind == TY_STR);
      if (isStrLhs) {
        const lpl = this.loadStrPtrLen(bin.lhs, lhsTy);
        const rhsTy = this.inferExprType(bin.rhs);
        const rpl = this.loadStrPtrLen(bin.rhs, rhsTy);
        f.emitLocalGet(lpl[0]);
        f.emitLocalGet(lpl[1]);
        f.emitLocalGet(rpl[0]);
        f.emitLocalGet(rpl[1]);
        f.emitCall(this.mod.findFunc("__str_eq"));
        if (bin.op == BOP_NE) {
          f.emitI32Const(0);
          f.emitI32Eq(); // negate
        }
        return;
      }
    }

    // Check for operator overloading on struct types (only if registered via trait impl)
    let lhsTy2 = this.inferExprType(bin.lhs);
    if (lhsTy2.kind == TY_REF) lhsTy2 = (lhsTy2 as RefTy).inner;
    if (lhsTy2.kind == TY_STRUCT) {
      const structName = (lhsTy2 as StructTy).name;
      const opMethod = this.binOpMethodName(bin.op);
      if (opMethod != "") {
        const qualName = structName + "::" + opMethod;
        const funcIdx = this.mod.findFunc(qualName);
        if (funcIdx >= 0 && this.opTraitImpls.has(qualName)) {
          this.genExpr(bin.lhs);
          this.genExpr(bin.rhs);
          f.emitCall(funcIdx);
          // For != with eq method: negate result
          if (bin.op == BOP_NE && opMethod == "eq") {
            f.emitI32Const(0);
            f.emitI32Eq();
          }
          return;
        }
      }
    }

    this.genExpr(bin.lhs);
    this.genExpr(bin.rhs);

    // Infer operand type to select correct WASM ops
    const opTy = this.inferExprType(bin.lhs);

    if (this.isF64Ty(opTy)) {
      switch (bin.op) {
        case BOP_ADD:  f.emitOp(0xA0); break; // f64.add
        case BOP_SUB:  f.emitOp(0xA1); break; // f64.sub
        case BOP_MUL:  f.emitOp(0xA2); break; // f64.mul
        case BOP_DIV:  f.emitOp(0xA3); break; // f64.div
        case BOP_EQ:   f.emitOp(0x61); break; // f64.eq
        case BOP_NE:   f.emitOp(0x62); break; // f64.ne
        case BOP_LT:   f.emitOp(0x63); break; // f64.lt
        case BOP_GT:   f.emitOp(0x64); break; // f64.gt
        case BOP_LE:   f.emitOp(0x65); break; // f64.le
        case BOP_GE:   f.emitOp(0x66); break; // f64.ge
        default: break;
      }
    } else if (this.isF32Ty(opTy)) {
      switch (bin.op) {
        case BOP_ADD:  f.emitOp(0x92); break; // f32.add
        case BOP_SUB:  f.emitOp(0x93); break; // f32.sub
        case BOP_MUL:  f.emitOp(0x94); break; // f32.mul
        case BOP_DIV:  f.emitOp(0x95); break; // f32.div
        case BOP_EQ:   f.emitOp(0x5B); break; // f32.eq
        case BOP_NE:   f.emitOp(0x5C); break; // f32.ne
        case BOP_LT:   f.emitOp(0x5D); break; // f32.lt
        case BOP_GT:   f.emitOp(0x5E); break; // f32.gt
        case BOP_LE:   f.emitOp(0x5F); break; // f32.le
        case BOP_GE:   f.emitOp(0x60); break; // f32.ge
        default: break;
      }
    } else if (this.isI64Ty(opTy)) {
      const uns = this.isUnsignedTy(opTy);
      switch (bin.op) {
        case BOP_ADD:    f.emitOp(0x7C); break; // i64.add
        case BOP_SUB:    f.emitOp(0x7D); break; // i64.sub
        case BOP_MUL:    f.emitOp(0x7E); break; // i64.mul
        case BOP_DIV:    f.emitOp(uns ? 0x80 : 0x7F); break; // i64.div_u / i64.div_s
        case BOP_REM:    f.emitOp(uns ? 0x82 : 0x81); break; // i64.rem_u / i64.rem_s
        case BOP_BITAND: f.emitOp(0x83); break; // i64.and
        case BOP_BITOR:  f.emitOp(0x84); break; // i64.or
        case BOP_BITXOR: f.emitOp(0x85); break; // i64.xor
        case BOP_SHL:    f.emitOp(0x86); break; // i64.shl
        case BOP_SHR:    f.emitOp(uns ? 0x88 : 0x87); break; // i64.shr_u / i64.shr_s
        case BOP_EQ:     f.emitOp(0x51); break; // i64.eq
        case BOP_NE:     f.emitOp(0x52); break; // i64.ne
        case BOP_LT:     f.emitOp(uns ? 0x54 : 0x53); break; // i64.lt_u / i64.lt_s
        case BOP_GT:     f.emitOp(uns ? 0x56 : 0x55); break; // i64.gt_u / i64.gt_s
        case BOP_LE:     f.emitOp(uns ? 0x58 : 0x57); break; // i64.le_u / i64.le_s
        case BOP_GE:     f.emitOp(uns ? 0x5A : 0x59); break; // i64.ge_u / i64.ge_s
        default: break;
      }
    } else {
      // i32 / u32 / smaller integer types
      const uns = this.isUnsignedTy(opTy);
      switch (bin.op) {
        case BOP_ADD:    f.emitOp(0x6A); break; // i32.add
        case BOP_SUB:    f.emitOp(0x6B); break; // i32.sub
        case BOP_MUL:    f.emitOp(0x6C); break; // i32.mul
        case BOP_DIV:    f.emitOp(uns ? 0x6E : 0x6D); break; // i32.div_u / i32.div_s
        case BOP_REM:    f.emitOp(uns ? 0x70 : 0x6F); break; // i32.rem_u / i32.rem_s
        case BOP_BITAND: f.emitOp(0x71); break; // i32.and
        case BOP_BITOR:  f.emitOp(0x72); break; // i32.or
        case BOP_BITXOR: f.emitOp(0x73); break; // i32.xor
        case BOP_SHL:    f.emitOp(0x74); break; // i32.shl
        case BOP_SHR:    f.emitOp(uns ? 0x76 : 0x75); break; // i32.shr_u / i32.shr_s
        case BOP_EQ:     f.emitOp(0x46); break; // i32.eq
        case BOP_NE:     f.emitOp(0x47); break; // i32.ne
        case BOP_LT:     f.emitOp(uns ? 0x49 : 0x48); break; // i32.lt_u / i32.lt_s
        case BOP_GT:     f.emitOp(uns ? 0x4B : 0x4A); break; // i32.gt_u / i32.gt_s
        case BOP_LE:     f.emitOp(uns ? 0x4D : 0x4C); break; // i32.le_u / i32.le_s
        case BOP_GE:     f.emitOp(uns ? 0x4F : 0x4E); break; // i32.ge_u / i32.ge_s
        default: break;
      }
    }
  }

  private traitExpectedMethod(traitName: string): string {
    if (traitName == "Add") return "add";
    if (traitName == "Sub") return "sub";
    if (traitName == "Mul") return "mul";
    if (traitName == "Div") return "div";
    if (traitName == "Rem") return "rem";
    if (traitName == "Neg") return "neg";
    if (traitName == "Not") return "not";
    if (traitName == "BitAnd") return "bitand";
    if (traitName == "BitOr") return "bitor";
    if (traitName == "BitXor") return "bitxor";
    if (traitName == "Shl") return "shl";
    if (traitName == "Shr") return "shr";
    if (traitName == "PartialEq") return "eq";
    if (traitName == "PartialOrd") return "partial_cmp";
    return "";
  }

  private binOpMethodName(op: i32): string {
    switch (op) {
      case BOP_ADD: return "add";
      case BOP_SUB: return "sub";
      case BOP_MUL: return "mul";
      case BOP_DIV: return "div";
      case BOP_REM: return "rem";
      case BOP_BITAND: return "bitand";
      case BOP_BITOR: return "bitor";
      case BOP_BITXOR: return "bitxor";
      case BOP_SHL: return "shl";
      case BOP_SHR: return "shr";
      case BOP_EQ: return "eq";
      case BOP_NE: return "eq"; // !=  calls eq then negates
      case BOP_LT: return "lt";
      case BOP_GT: return "gt";
      case BOP_LE: return "le";
      case BOP_GE: return "ge";
      default: return "";
    }
  }

  // ── Unary operators ─────────────────────────────────────────────────────

  private genUnary(un: UnaryExpr): void {
    const f = this.curFunc!;
    if (un.op == UOP_DEREF) {
      // Dereference: *ptr → load value from pointer address
      const innerTy = this.inferExprType(un.operand);
      // Box<HeapType>: the box stores a heap pointer, deref returns that pointer
      if (innerTy.kind == TY_BOX) {
        const boxInner = (innerTy as BoxTy).inner;
        if (boxInner.kind == TY_STRUCT || boxInner.kind == TY_ARRAY ||
            boxInner.kind == TY_TUPLE || boxInner.kind == TY_ENUM ||
            boxInner.kind == TY_VEC || boxInner.kind == TY_STRING ||
            boxInner.kind == TY_HASHMAP) {
          // Struct-like: box IS the struct pointer, *box is identity
          this.genExpr(un.operand);
          return;
        }
      }
      if (innerTy.kind == TY_REF) {
        const refInner = (innerTy as RefTy).inner;
        // For struct/array/tuple refs, the pointer IS the value (another pointer)
        if (refInner.kind == TY_STRUCT || refInner.kind == TY_ARRAY ||
            refInner.kind == TY_TUPLE || refInner.kind == TY_ENUM ||
            refInner.kind == TY_VEC || refInner.kind == TY_STRING ||
            refInner.kind == TY_HASHMAP) {
          this.genExpr(un.operand);
          f.emitI32Load(2, 0);
          return;
        }
      }
      // Check if operand is a for-loop variable holding a value directly (not a pointer)
      if (un.operand.nd == ND_IDENT_EXPR) {
        const identName = (un.operand as IdentExpr).name;
        if (this.forLoopValueVars.has(identName)) {
          this.genExpr(un.operand);
          return;
        }
      }
      // For primitives and Box<primitive>: load i32 from the pointer
      this.genExpr(un.operand);
      f.emitI32Load(2, 0);
      return;
    }
    this.genExpr(un.operand);
    switch (un.op) {
      case UOP_NEG: {
        const negTy = this.inferExprType(un.operand);
        if (this.isF64Ty(negTy)) {
          f.emitOp(0x9A); // f64.neg
        } else if (this.isF32Ty(negTy)) {
          f.emitOp(0x8C); // f32.neg
        } else if (this.isI64Ty(negTy)) {
          const tmpIdx = f.addLocal(WT_I64);
          f.emitLocalSet(tmpIdx);
          f.emitI64Const(0);
          f.emitLocalGet(tmpIdx);
          f.emitOp(0x7D); // i64.sub
        } else {
          const tmpIdx = f.addLocal(WT_I32);
          f.emitLocalSet(tmpIdx);
          f.emitI32Const(0);
          f.emitLocalGet(tmpIdx);
          f.emitI32Sub();
        }
        break;
      }
      case UOP_NOT: {
        const notTy = this.inferExprType(un.operand);
        if (notTy.kind == TY_BOOL) {
          f.emitOp(0x45); // i32.eqz — logical NOT for booleans
        } else if (this.isI64Ty(notTy)) {
          f.emitI64Const(-1);
          f.emitOp(0x83); // i64.xor — bitwise NOT for i64
        } else {
          f.emitI32Const(-1);
          f.emitOp(0x73); // i32.xor — bitwise NOT for integers
        }
        break;
      }
    }
  }

  // ── Function call ───────────────────────────────────────────────────────

  private genCall(call: CallExpr): void {
    const f = this.curFunc!;

    // Built-in std::mem::size_of::<T>() and mem::size_of::<T>()
    if (call.callee.nd == ND_PATH_EXPR) {
      const peSz = call.callee as PathExpr;
      const szLen = peSz.segments.length;
      let isSizeOf = false;
      if (szLen == 3 && peSz.segments[0].name == "std" &&
          peSz.segments[1].name == "mem" && peSz.segments[2].name == "size_of") {
        isSizeOf = true;
      } else if (szLen == 2 && peSz.segments[0].name == "mem" &&
                 peSz.segments[1].name == "size_of") {
        isSizeOf = true;
      }
      if (isSizeOf && call.args.length == 0) {
        const lastSeg = peSz.segments[szLen - 1];
        if (lastSeg.typeArgs.length > 0) {
          const ty = this.resolveTypeSyntax(lastSeg.typeArgs[0]);
          f.emitI32Const(this.sizeOfTy(ty));
        } else {
          f.emitI32Const(0);
        }
        return;
      }
    }

    // Built-in std::mem::transmute — identity for same-size types
    if (call.callee.nd == ND_PATH_EXPR) {
      const peTm = call.callee as PathExpr;
      const tmLen = peTm.segments.length;
      if (tmLen >= 2 && call.args.length == 1) {
        const tmMod = tmLen == 3 ? peTm.segments[0].name : "";
        const tmNs = peTm.segments[tmLen - 2].name;
        const tmFn = peTm.segments[tmLen - 1].name;
        if (tmFn == "transmute" && (tmNs == "mem" || (tmMod == "std" && tmNs == "mem"))) {
          this.genExpr(call.args[0]);
          return;
        }
      }
    }

    // Built-in String::from("literal") and String::new()
    if (call.callee.nd == ND_PATH_EXPR) {
      const pe = call.callee as PathExpr;
      if (pe.segments.length == 2 && pe.segments[0].name == "String") {
        const method = pe.segments[1].name;
        if (method == "from" && call.args.length == 1) {
          this.genStringFrom(call.args[0]);
          return;
        }
        if (method == "new" && call.args.length == 0) {
          this.genStringNew();
          return;
        }
      }
    }

    // Built-in Box::new(expr)
    if (call.callee.nd == ND_PATH_EXPR) {
      const peBox = call.callee as PathExpr;
      if (peBox.segments.length == 2 && peBox.segments[0].name == "Box" && peBox.segments[1].name == "new" && call.args.length == 1) {
        this.genBoxNew(call.args[0]);
        return;
      }
    }

    // Built-in Vec::new() / HashMap::new()
    if (call.callee.nd == ND_PATH_EXPR) {
      const pe3 = call.callee as PathExpr;
      if (pe3.segments.length == 2) {
        if (pe3.segments[0].name == "Vec" && pe3.segments[1].name == "new" && call.args.length == 0) {
          this.genVecNew();
          return;
        }
        if (pe3.segments[0].name == "HashMap" && pe3.segments[1].name == "new" && call.args.length == 0) {
          this.genHashMapNew();
          return;
        }
      }
    }

    // Check for enum variant constructor: Some(42), Ok(v), Err(e)
    if (call.callee.nd == ND_PATH_EXPR) {
      const pe2 = call.callee as PathExpr;
      if (pe2.segments.length == 2) {
        const enumName2 = pe2.segments[0].name;
        const varName2 = pe2.segments[1].name;
        const ed2 = this.tyCtx.findEnum(enumName2);
        if (ed2 != null && ed2!.size > 4) {
          for (let vi = 0; vi < ed2!.variants.length; vi++) {
            if (ed2!.variants[vi].name == varName2 && ed2!.variants[vi].fields.length > 0) {
              this.genEnumVariantAlloc(ed2!, ed2!.variants[vi], call.args);
              return;
            }
          }
        }
      }
    }
    // Check for unqualified variant constructor: Some(42)
    if (call.callee.nd == ND_IDENT_EXPR) {
      const vName = (call.callee as IdentExpr).name;
      const evResult = this.findVariantByName(vName);
      if (evResult != null) {
        this.genEnumVariantAlloc(evResult!.ed, evResult!.vd, call.args);
        return;
      }
    }

    // Check for qualified variant constructor: Either::Left(x), Foo::Foo(1)
    if (call.callee.nd == ND_PATH_EXPR) {
      const pe = call.callee as PathExpr;
      if (pe.segments.length == 2) {
        const enumName = pe.segments[0].name;
        const varName = pe.segments[1].name;
        const ed = this.tyCtx.findEnum(enumName);
        if (ed != null) {
          for (let vi = 0; vi < ed!.variants.length; vi++) {
            if (ed!.variants[vi].name == varName) {
              this.genEnumVariantAlloc(ed!, ed!.variants[vi], call.args);
              return;
            }
          }
        }
      }
    }

    // Check for tuple struct constructor: Counter(42)
    if (call.callee.nd == ND_IDENT_EXPR) {
      const tsName = (call.callee as IdentExpr).name;
      const sd = this.tyCtx.findStruct(tsName);
      if (sd != null && sd!.fields.length > 0) {
        this.genTupleStructAlloc(sd!, call.args);
        return;
      }
    }

    // Check if callee is a closure variable or function alias
    if (call.callee.nd == ND_IDENT_EXPR) {
      const clName = (call.callee as IdentExpr).name;
      const cl = this.scope.lookupClosure(clName);
      if (cl != null) {
        this.genClosureCall(cl!, call.args);
        return;
      }
      // Check if callee is a function alias: let f = ten; f()
      const fnAlias = this.scope.lookupFnAlias(clName);
      if (fnAlias != null) {
        // Rewrite callee to the aliased function name and recurse
        const aliasedCall = new CallExpr(
          new IdentExpr(fnAlias!, call.callee.span),
          call.span
        );
        for (let ai = 0; ai < call.args.length; ai++) {
          aliasedCall.args.push(call.args[ai]);
        }
        this.genCall(aliasedCall);
        return;
      }
      // Check if callee is a FnTy-typed local → call_indirect
      const local = this.scope.lookup(clName);
      if (local != null && local!.ty.kind == TY_FN) {
        if (local!.isFnPtr) {
          this.genFnPtrCall(local!, call.args, local!.ty as FnTy);
        } else {
          this.genIndirectCall(local!, call.args, local!.ty as FnTy);
        }
        return;
      }
    }

    // Built-in trait qualified calls: Add::add(&x, &y) → x + y
    if (call.callee.nd == ND_PATH_EXPR) {
      const tpe = call.callee as PathExpr;
      const tLen = tpe.segments.length;
      if (tLen >= 2 && call.args.length == 2) {
        const traitName = tpe.segments[tLen - 2].name;
        const methodName = tpe.segments[tLen - 1].name;
        let handled = false;
        if ((traitName == "Add" && methodName == "add") ||
            (traitName == "Sub" && methodName == "sub") ||
            (traitName == "Mul" && methodName == "mul") ||
            (traitName == "Div" && methodName == "div") ||
            (traitName == "Rem" && methodName == "rem")) {
          // Evaluate both args, auto-deref & references
          for (let ai = 0; ai < 2; ai++) {
            const a = call.args[ai];
            if (a.nd == ND_REF_EXPR) {
              this.genExpr((a as RefExpr).operand);
            } else {
              this.genExpr(a);
              const aTy = this.inferExprType(a);
              if (aTy.kind == TY_REF) f.emitI32Load(2, 0);
            }
          }
          if (traitName == "Add") f.emitI32Add();
          else if (traitName == "Sub") f.emitI32Sub();
          else if (traitName == "Mul") f.emitI32Mul();
          else if (traitName == "Div") f.emitOp(0x6D); // i32.div_s
          else if (traitName == "Rem") f.emitOp(0x6F); // i32.rem_s
          handled = true;
        }
        if (handled) return;
      }
    }

    // Evaluate arguments, tracking &mut locals for writeback
    const writebackPairs = new Array<i32>(); // [ptrLocal, wasmIdx] pairs, flattened
    for (let i = 0; i < call.args.length; i++) {
      const arg = call.args[i];
      // Detect &mut ident — save the heap pointer for writeback after the call
      if (arg.nd == ND_REF_EXPR && (arg as RefExpr).isMut &&
          (arg as RefExpr).operand.nd == ND_IDENT_EXPR) {
        const refArg = arg as RefExpr;
        const argName = ((refArg).operand as IdentExpr).name;
        const argLocal = this.scope.lookup(argName);
        if (argLocal != null) {
          this.genExpr(arg); // pushes heap pointer
          const ptrTmp = this.curFunc!.addLocal(WT_I32);
          this.curFunc!.emitLocalTee(ptrTmp);
          writebackPairs.push(ptrTmp);
          writebackPairs.push(argLocal!.wasmIdx);
          continue;
        }
      }
      this.genExpr(call.args[i]);
    }

    // Find function by name
    let calledName = "";
    if (call.callee.nd == ND_IDENT_EXPR) {
      calledName = (call.callee as IdentExpr).name;
    } else if (call.callee.nd == ND_PATH_EXPR) {
      const pe = call.callee as PathExpr;
      for (let i = 0; i < pe.segments.length; i++) {
        if (i > 0) calledName += "::";
        calledName += pe.segments[i].name;
      }
    } else {
      // Indirect call or closure — not yet supported
      this.genExpr(call.callee);
      this.errors.push("indirect calls not yet supported");
      return;
    }

    let funcIdx = this.mod.findFunc(calledName);

    // If not found, try use alias resolution
    if (funcIdx < 0 && this.useAliases.has(calledName)) {
      calledName = this.useAliases.get(calledName);
      funcIdx = this.mod.findFunc(calledName);
    }

    // If not found, try with current module prefix
    if (funcIdx < 0 && this.modulePrefix != "") {
      const prefixed = this.modulePrefix + calledName;
      const pIdx = this.mod.findFunc(prefixed);
      if (pIdx >= 0) {
        calledName = prefixed;
        funcIdx = pIdx;
      }
    }

    // If not found, check for generic function and monomorphize
    if (funcIdx < 0 && this.genericFns.has(calledName)) {
      const typeArgs = this.extractCallTypeArgs(call);
      if (typeArgs.length == 0) {
        // Infer type args from actual arguments
        const inferred = new Array<Ty>();
        for (let ai = 0; ai < call.args.length; ai++) {
          inferred.push(this.inferExprType(call.args[ai]));
        }
        const mangledName = this.monomorphize(calledName, inferred);
        funcIdx = this.mod.findFunc(mangledName);
        calledName = mangledName;
      } else {
        const resolved = new Array<Ty>();
        for (let ti = 0; ti < typeArgs.length; ti++) {
          resolved.push(this.resolveTypeSyntax(typeArgs[ti]));
        }
        const mangledName = this.monomorphize(calledName, resolved);
        funcIdx = this.mod.findFunc(mangledName);
        calledName = mangledName;
      }
    }

    if (funcIdx >= 0) {
      this.curFunc!.emitCall(funcIdx);
      // Writeback: load modified values from heap pointers back into caller locals
      if (writebackPairs.length > 0) {
        // If function returned a value, save it temporarily
        const hasRet = this.funcReturnsValue.has(calledName) && this.funcReturnsValue.get(calledName);
        let retTmp: i32 = -1;
        if (hasRet) {
          retTmp = this.curFunc!.addLocal(WT_I32);
          this.curFunc!.emitLocalSet(retTmp);
        }
        for (let wi = 0; wi < writebackPairs.length; wi += 2) {
          const ptrLocal = writebackPairs[wi];
          const varLocal = writebackPairs[wi + 1];
          this.curFunc!.emitLocalGet(ptrLocal);
          this.curFunc!.emitI32Load(2, 0);
          this.curFunc!.emitLocalSet(varLocal);
        }
        if (hasRet) {
          this.curFunc!.emitLocalGet(retTmp);
        } else {
          this.curFunc!.emitI32Const(0);
        }
      } else {
        // If function returns void, push unit for genExpr contract
        if (!this.funcReturnsValue.has(calledName) || !this.funcReturnsValue.get(calledName)) {
          this.curFunc!.emitI32Const(0);
        }
      }
    } else {
      this.errors.push("undefined function: " + calledName);
      this.curFunc!.emitI32Const(0);
    }
  }

  private genClosureCall(cl: ClosureExpr, args: Array<ExprNode>): void {
    const f = this.curFunc!;
    // Create a new scope with closure params bound to arg values
    const prevScope = this.scope;
    this.scope = new Scope(prevScope);
    // Evaluate args and bind to closure params
    for (let i = 0; i < cl.params.length && i < args.length; i++) {
      this.genExpr(args[i]);
      if (cl.params[i].pat.nd == ND_TUPLE_PAT) {
        // Tuple destructuring in closure parameter
        const tp = cl.params[i].pat as TuplePat;
        const tmpLocal = f.addLocal(WT_I32);
        f.emitLocalSet(tmpLocal);
        for (let ei = 0; ei < tp.elems.length; ei++) {
          const elemName = this.patName(tp.elems[ei]);
          if (elemName != "_") {
            const elemLocal = f.addLocal(WT_I32);
            this.scope.define(elemName, elemLocal, I32_TY);
            f.emitLocalGet(tmpLocal);
            f.emitI32Load(2, ei * 4);
            f.emitLocalSet(elemLocal);
          }
        }
      } else {
        const paramName = this.patName(cl.params[i].pat);
        const local = f.addLocal(WT_I32);
        this.scope.define(paramName, local, I32_TY);
        f.emitLocalSet(local);
      }
    }
    // Generate closure body
    this.genExpr(cl.body);
    this.scope = prevScope;
  }

  private findClosureCaptures(cl: ClosureExpr): Array<string> {
    const paramNames = new Set<string>();
    for (let i = 0; i < cl.params.length; i++) {
      paramNames.add(this.patName(cl.params[i].pat));
    }
    const captures = new Array<string>();
    const seen = new Set<string>();
    this.collectCaptures(cl.body, paramNames, seen, captures);
    return captures;
  }

  private collectCaptures(expr: ExprNode, params: Set<string>, seen: Set<string>, out: Array<string>): void {
    if (expr.nd == ND_IDENT_EXPR) {
      const name = (expr as IdentExpr).name;
      if (!params.has(name) && !seen.has(name)) {
        // Check if it's an actual local in scope (not a function name or constant)
        const local = this.scope.lookup(name);
        if (local != null) {
          seen.add(name);
          out.push(name);
        }
      }
      return;
    }
    if (expr.nd == ND_BINARY_EXPR) {
      const bin = expr as BinaryExpr;
      this.collectCaptures(bin.lhs, params, seen, out);
      this.collectCaptures(bin.rhs, params, seen, out);
      return;
    }
    if (expr.nd == ND_UNARY_EXPR) {
      this.collectCaptures((expr as UnaryExpr).operand, params, seen, out);
      return;
    }
    if (expr.nd == ND_CALL_EXPR) {
      const call = expr as CallExpr;
      for (let i = 0; i < call.args.length; i++) {
        this.collectCaptures(call.args[i], params, seen, out);
      }
      return;
    }
    if (expr.nd == ND_BLOCK_EXPR) {
      const blk = expr as BlockExpr;
      for (let i = 0; i < blk.stmts.length; i++) {
        const st = blk.stmts[i];
        if (st.nd == ND_EXPR_STMT) {
          this.collectCaptures((st as ExprStmt).expr, params, seen, out);
        }
      }
      if (blk.tailExpr != null) this.collectCaptures(blk.tailExpr!, params, seen, out);
      return;
    }
    if (expr.nd == ND_IF_EXPR) {
      const ifE = expr as IfExpr;
      this.collectCaptures(ifE.cond, params, seen, out);
      this.collectCaptures(ifE.thenBlock, params, seen, out);
      if (ifE.elseExpr != null) this.collectCaptures(ifE.elseExpr!, params, seen, out);
      return;
    }
    if (expr.nd == ND_PAREN_EXPR) {
      this.collectCaptures((expr as ParenExpr).inner, params, seen, out);
      return;
    }
    if (expr.nd == ND_METHOD_EXPR) {
      const mc = expr as MethodCallExpr;
      this.collectCaptures(mc.receiver, params, seen, out);
      for (let i = 0; i < mc.args.length; i++) {
        this.collectCaptures(mc.args[i], params, seen, out);
      }
      return;
    }
  }

  // Get or create a table index for a named function
  private getOrAddTableIndex(funcName: string): i32 {
    if (this.funcTableIndices.has(funcName)) return this.funcTableIndices.get(funcName);
    const funcIdx = this.mod.findFunc(funcName);
    if (funcIdx < 0) return -1;
    const tableIdx = this.mod.addTableEntry(funcIdx);
    this.funcTableIndices.set(funcName, tableIdx);
    return tableIdx;
  }

  // Plain function-pointer call (no closure env)
  private genFnPtrCall(local: Local, args: Array<ExprNode>, fnTy: FnTy): void {
    const f = this.curFunc!;
    // Push arguments
    for (let i = 0; i < args.length; i++) {
      this.genExpr(args[i]);
    }
    // Push table index from local
    f.emitLocalGet(local.wasmIdx);
    // Build WASM type: params → ret
    const wasmParams = new Array<i32>();
    for (let i = 0; i < fnTy.params.length; i++) {
      wasmParams.push(this.tyToWasm(fnTy.params[i]));
    }
    const wasmRet = fnTy.ret.kind == TY_UNIT ? WT_VOID : this.tyToWasm(fnTy.ret);
    const typeIdx = this.mod.findTypeIdx(wasmParams, wasmRet);
    f.emitCallIndirect(typeIdx);
    if (fnTy.ret.kind == TY_UNIT) {
      f.emitI32Const(0);
    }
  }

  private genIndirectCall(local: Local, args: Array<ExprNode>, fnTy: FnTy): void {
    const f = this.curFunc!;
    // Closure value is env_ptr → [table_idx, caps...]
    // Load env_ptr into a temp
    const envPtr = f.addLocal(WT_I32);
    f.emitLocalGet(local.wasmIdx);
    f.emitLocalSet(envPtr);
    // Push user arguments
    for (let i = 0; i < args.length; i++) {
      this.genExpr(args[i]);
    }
    // Push env_ptr as hidden last argument
    f.emitLocalGet(envPtr);
    // Load table_idx from env_ptr offset 0
    f.emitLocalGet(envPtr);
    f.emitI32Load(2, 0);
    // Build WASM type: user params + env_ptr → ret
    const wasmParams = new Array<i32>();
    for (let i = 0; i < fnTy.params.length; i++) {
      wasmParams.push(this.tyToWasm(fnTy.params[i]));
    }
    wasmParams.push(WT_I32); // hidden env_ptr param
    const wasmRet = fnTy.ret.kind == TY_UNIT ? WT_VOID : this.tyToWasm(fnTy.ret);
    const typeIdx = this.mod.findTypeIdx(wasmParams, wasmRet);
    f.emitCallIndirect(typeIdx);
    // If void return, push unit placeholder (genExpr contract: always push one value)
    if (fnTy.ret.kind == TY_UNIT) {
      f.emitI32Const(0);
    }
  }

  private compileClosure(cl: ClosureExpr, captures: Array<string>): i32 {
    // Compile a closure expression into a real WASM function
    // Returns the table index for call_indirect
    // Signature: (user_params..., env_ptr: i32) -> ret
    const prevFunc = this.curFunc;
    const prevScope = this.scope;

    // Build WASM params: user params + hidden env_ptr
    const wasmParams = new Array<i32>();
    const paramTys = new Array<Ty>();
    for (let i = 0; i < cl.params.length; i++) {
      wasmParams.push(WT_I32);
      paramTys.push(I32_TY);
    }
    wasmParams.push(WT_I32); // hidden env_ptr (always present)
    const envParamIdx = cl.params.length; // index of env_ptr param

    // Infer return type from body
    const retTy = this.inferExprType(cl.body);
    const retWasm = retTy.kind == TY_UNIT ? WT_VOID : this.tyToWasm(retTy);

    // Create a unique name for the closure function
    const closureName = "__closure_" + this.closureCounter.toString();
    this.closureCounter++;

    const fn_ = this.mod.addFunc(closureName, wasmParams, retWasm);
    this.funcReturnsValue.set(closureName, retTy.kind != TY_UNIT);
    this.curFunc = fn_;

    // Set up scope with closure params
    this.scope = new Scope(null);
    for (let i = 0; i < cl.params.length; i++) {
      const paramName = this.patName(cl.params[i].pat);
      this.scope.define(paramName, i, paramTys[i]);
    }
    // Load captures from env_ptr: env_ptr is at param index envParamIdx
    // env layout: [table_idx(4), cap0(4), cap1(4), ...]
    for (let i = 0; i < captures.length; i++) {
      const capLocal = prevScope.lookup(captures[i]);
      const capTy = capLocal != null ? capLocal!.ty : I32_TY;
      const localIdx = fn_.addLocal(WT_I32);
      fn_.emitLocalGet(envParamIdx); // env_ptr
      fn_.emitI32Load(2, 4 + i * 4); // skip table_idx (4 bytes)
      fn_.emitLocalSet(localIdx);
      this.scope.define(captures[i], localIdx, capTy);
    }

    // Generate body
    const producesValue = retTy.kind != TY_UNIT;
    if (cl.body.nd == ND_BLOCK_EXPR) {
      this.genBlock(cl.body as BlockExpr, producesValue);
    } else {
      this.genExpr(cl.body);
    }
    if (producesValue) {
      fn_.emitReturn();
    }

    // Add to function table
    const tableIdx = this.mod.addTableEntry(fn_.index);

    // Restore
    this.curFunc = prevFunc;
    this.scope = prevScope;

    return tableIdx;
  }

  private genMethodCall(mc: MethodCallExpr): void {
    // Infer receiver type for built-in method dispatch
    let recvTy = this.inferExprType(mc.receiver);
    if (recvTy.kind == TY_REF) recvTy = (recvTy as RefTy).inner;

    // Built-in integer methods
    if (recvTy.kind == TY_I32 || recvTy.kind == TY_ISIZE) {
      const f = this.curFunc!;
      if (mc.method == "abs" && mc.args.length == 0) {
        // abs: if x < 0 { -x } else { x }
        this.genExpr(mc.receiver);
        const val = f.addLocal(WT_I32);
        f.emitLocalSet(val);
        f.emitLocalGet(val);
        f.emitI32Const(0);
        f.emitOp(0x48); // i32.lt_s
        f.emitIf(WT_I32);
        f.emitI32Const(0);
        f.emitLocalGet(val);
        f.emitI32Sub();
        f.emitElse();
        f.emitLocalGet(val);
        f.emitEnd();
        return;
      }
      if (mc.method == "min" && mc.args.length == 1) {
        this.genExpr(mc.receiver);
        const a = f.addLocal(WT_I32);
        f.emitLocalSet(a);
        this.genExpr(mc.args[0]);
        const b = f.addLocal(WT_I32);
        f.emitLocalSet(b);
        f.emitLocalGet(a);
        f.emitLocalGet(b);
        f.emitOp(0x4C); // i32.le_s
        f.emitIf(WT_I32);
        f.emitLocalGet(a);
        f.emitElse();
        f.emitLocalGet(b);
        f.emitEnd();
        return;
      }
      if (mc.method == "max" && mc.args.length == 1) {
        this.genExpr(mc.receiver);
        const a = f.addLocal(WT_I32);
        f.emitLocalSet(a);
        this.genExpr(mc.args[0]);
        const b = f.addLocal(WT_I32);
        f.emitLocalSet(b);
        f.emitLocalGet(a);
        f.emitLocalGet(b);
        f.emitOp(0x4E); // i32.ge_s
        f.emitIf(WT_I32);
        f.emitLocalGet(a);
        f.emitElse();
        f.emitLocalGet(b);
        f.emitEnd();
        return;
      }
      if (mc.method == "pow" && mc.args.length == 1) {
        this.genExpr(mc.receiver);
        const base = f.addLocal(WT_I32);
        f.emitLocalSet(base);
        this.genExpr(mc.args[0]);
        const exp = f.addLocal(WT_I32);
        f.emitLocalSet(exp);
        const result = f.addLocal(WT_I32);
        f.emitI32Const(1);
        f.emitLocalSet(result);
        f.emitBlock(WT_VOID);
        f.emitLoop(WT_VOID);
        f.emitLocalGet(exp);
        f.emitI32Const(0);
        f.emitOp(0x4C); // i32.le_s
        f.emitBrIf(1);
        f.emitLocalGet(result);
        f.emitLocalGet(base);
        f.emitI32Mul();
        f.emitLocalSet(result);
        f.emitLocalGet(exp);
        f.emitI32Const(1);
        f.emitI32Sub();
        f.emitLocalSet(exp);
        f.emitBr(0);
        f.emitEnd();
        f.emitEnd();
        f.emitLocalGet(result);
        return;
      }
    }

    // Built-in .to_string() — integer/bool to heap String
    if (mc.method == "to_string" && mc.args.length == 0) {
      const f = this.curFunc!;
      const allocIdx = this.mod.findFunc("__alloc");
      const itoaIdx = this.mod.findFunc("__itoa");
      if (allocIdx >= 0 && itoaIdx >= 0) {
        // Evaluate receiver value
        this.genExpr(mc.receiver);
        const val = f.addLocal(WT_I32);
        f.emitLocalSet(val);
        // Allocate itoa buffer (20 bytes is enough for any i32/i64)
        f.emitI32Const(20);
        f.emitCall(allocIdx);
        const buf = f.addLocal(WT_I32);
        f.emitLocalSet(buf);
        // Call __itoa(value, buf) -> len
        f.emitLocalGet(val);
        f.emitLocalGet(buf);
        f.emitCall(itoaIdx);
        const len = f.addLocal(WT_I32);
        f.emitLocalSet(len);
        // Allocate 12-byte String header [data_ptr, len, cap]
        f.emitI32Const(12);
        f.emitCall(allocIdx);
        const hdr = f.addLocal(WT_I32);
        f.emitLocalSet(hdr);
        // Store data_ptr
        f.emitLocalGet(hdr);
        f.emitLocalGet(buf);
        f.emitI32Store(2, 0);
        // Store len
        f.emitLocalGet(hdr);
        f.emitLocalGet(len);
        f.emitI32Store(2, 4);
        // Store cap
        f.emitLocalGet(hdr);
        f.emitI32Const(20);
        f.emitI32Store(2, 8);
        // Push string header pointer
        f.emitLocalGet(hdr);
        return;
      }
    }

    // Built-in .len() for arrays, strings, and vecs
    if (mc.method == "len" && mc.args.length == 0) {
      if (recvTy.kind == TY_ARRAY) {
        this.curFunc!.emitI32Const((recvTy as ArrayTy).len);
        return;
      }
      if (recvTy.kind == TY_STR) {
        this.genExpr(mc.receiver);
        this.curFunc!.emitI32Load(2, 4);
        return;
      }
      if (recvTy.kind == TY_STRING) {
        this.genExpr(mc.receiver);
        this.curFunc!.emitI32Load(2, 4);
        return;
      }
      if (recvTy.kind == TY_VEC) {
        this.genExpr(mc.receiver);
        this.curFunc!.emitI32Load(2, 4);
        return;
      }
      if (recvTy.kind == TY_SLICE) {
        // Slice fat pointer: [data_ptr, len]
        this.genExpr(mc.receiver);
        this.curFunc!.emitI32Load(2, 4);
        return;
      }
    }

    // Built-in enum methods: unwrap, is_some, is_none, is_ok, is_err
    if (recvTy.kind == TY_ENUM) {
      const eTy = recvTy as EnumTy;
      if (eTy.defId >= 0 && eTy.defId < this.tyCtx.enums.length) {
        const ed = this.tyCtx.enums[eTy.defId];
        if (ed.size > 4) {
          const f = this.curFunc!;
          if (mc.method == "unwrap") {
            // Load field at offset 4 (first data field)
            this.genExpr(mc.receiver);
            f.emitI32Load(2, 4);
            return;
          }
          if (mc.method == "is_some" || mc.method == "is_ok") {
            // Check tag != 0 for Some, tag == 0 for Ok
            this.genExpr(mc.receiver);
            f.emitI32Load(2, 0);
            // Find the target variant
            let targetTag: i32 = 0;
            for (let vi = 0; vi < ed.variants.length; vi++) {
              if (ed.variants[vi].name == "Some" || ed.variants[vi].name == "Ok") {
                targetTag = ed.variants[vi].tag;
                break;
              }
            }
            f.emitI32Const(targetTag);
            f.emitI32Eq();
            return;
          }
          if (mc.method == "is_none" || mc.method == "is_err") {
            this.genExpr(mc.receiver);
            f.emitI32Load(2, 0);
            let targetTag: i32 = 0;
            for (let vi = 0; vi < ed.variants.length; vi++) {
              if (ed.variants[vi].name == "None" || ed.variants[vi].name == "Err") {
                targetTag = ed.variants[vi].tag;
                break;
              }
            }
            f.emitI32Const(targetTag);
            f.emitI32Eq();
            return;
          }
          if (mc.method == "unwrap_or") {
            // If tag matches Some/Ok, return field; else return default
            this.genExpr(mc.receiver);
            const ptr = f.addLocal(WT_I32);
            f.emitLocalSet(ptr);
            f.emitLocalGet(ptr);
            f.emitI32Load(2, 0);
            let someTag: i32 = 0;
            for (let vi = 0; vi < ed.variants.length; vi++) {
              if (ed.variants[vi].name == "Some" || ed.variants[vi].name == "Ok") {
                someTag = ed.variants[vi].tag;
                break;
              }
            }
            f.emitI32Const(someTag);
            f.emitI32Eq();
            f.emitIf(WT_I32);
            f.emitLocalGet(ptr);
            f.emitI32Load(2, 4);
            f.emitElse();
            this.genExpr(mc.args[0]);
            f.emitEnd();
            return;
          }
        }
      }
    }

    // Built-in Vec methods
    if (recvTy.kind == TY_VEC) {
      if (mc.method == "push" && mc.args.length == 1) {
        this.genVecPush(mc.receiver, mc.args[0]);
        return;
      }
      if (mc.method == "pop" && mc.args.length == 0) {
        this.genVecPop(mc.receiver);
        return;
      }
      if (mc.method == "is_empty" && mc.args.length == 0) {
        this.genExpr(mc.receiver);
        this.curFunc!.emitI32Load(2, 4);
        this.curFunc!.emitI32Const(0);
        this.curFunc!.emitI32Eq();
        return;
      }
      if (mc.method == "as_slice" && mc.args.length == 0) {
        // Create a slice fat pointer from Vec: [data_ptr, len]
        const ff = this.curFunc!;
        this.genExpr(mc.receiver);
        const vecHdr = ff.addLocal(WT_I32);
        ff.emitLocalSet(vecHdr);
        const sliceAlloc = this.mod.findFunc("__alloc");
        ff.emitI32Const(8);
        ff.emitCall(sliceAlloc);
        const fatPtr = ff.addLocal(WT_I32);
        ff.emitLocalSet(fatPtr);
        ff.emitLocalGet(fatPtr);
        ff.emitLocalGet(vecHdr);
        ff.emitI32Load(2, 0); // data_ptr
        ff.emitI32Store(2, 0);
        ff.emitLocalGet(fatPtr);
        ff.emitLocalGet(vecHdr);
        ff.emitI32Load(2, 4); // len
        ff.emitI32Store(2, 4);
        ff.emitLocalGet(fatPtr);
        return;
      }
      if (mc.method == "clear" && mc.args.length == 0) {
        // Set len = 0 (doesn't free memory)
        this.genExpr(mc.receiver);
        this.curFunc!.emitI32Const(0);
        this.curFunc!.emitI32Store(2, 4);
        this.curFunc!.emitI32Const(0); // unit
        return;
      }
    }

    // Vec iterator chains: vec.iter().for_each/map/filter/fold
    if (this.isVecIterChain(mc)) {
      this.genVecIterChain(mc);
      return;
    }

    // Collect on iterator chain: vec.iter().map(...).collect() or .filter(...).collect()
    if (mc.method == "collect" && mc.args.length == 0 && mc.receiver.nd == ND_METHOD_EXPR) {
      const inner = mc.receiver as MethodCallExpr;
      if (this.isVecIterChain(inner)) {
        this.genVecIterCollect(inner);
        return;
      }
    }

    // Built-in HashMap methods
    if (recvTy.kind == TY_HASHMAP) {
      if (mc.method == "insert" && mc.args.length == 2) {
        this.genHashMapInsert(mc.receiver, mc.args[0], mc.args[1]);
        return;
      }
      if (mc.method == "get" && mc.args.length == 1) {
        this.genHashMapGet(mc.receiver, mc.args[0]);
        return;
      }
      if (mc.method == "contains_key" && mc.args.length == 1) {
        this.genHashMapContainsKey(mc.receiver, mc.args[0]);
        return;
      }
      if (mc.method == "remove" && mc.args.length == 1) {
        this.genHashMapRemove(mc.receiver, mc.args[0]);
        return;
      }
      if (mc.method == "len" && mc.args.length == 0) {
        this.genExpr(mc.receiver);
        this.curFunc!.emitI32Load(2, 4); // len at offset 4
        return;
      }
      if (mc.method == "is_empty" && mc.args.length == 0) {
        this.genExpr(mc.receiver);
        this.curFunc!.emitI32Load(2, 4);
        this.curFunc!.emitI32Const(0);
        this.curFunc!.emitI32Eq();
        return;
      }
      if (mc.method == "clear" && mc.args.length == 0) {
        const f = this.curFunc!;
        this.genExpr(mc.receiver);
        const hdr = f.addLocal(WT_I32);
        f.emitLocalSet(hdr);
        // Zero all buckets
        f.emitLocalGet(hdr);
        f.emitI32Load(2, 0); // buckets_ptr
        f.emitI32Const(0);   // fill value
        f.emitLocalGet(hdr);
        f.emitI32Load(2, 8); // cap
        f.emitI32Const(12);
        f.emitI32Mul();      // cap * 12 bytes
        f.emitMemFill();
        // Set len = 0
        f.emitLocalGet(hdr);
        f.emitI32Const(0);
        f.emitI32Store(2, 4);
        f.emitI32Const(0); // unit
        return;
      }
    }

    // Built-in String methods
    if (recvTy.kind == TY_STRING) {
      if (mc.method == "push_str" && mc.args.length == 1) {
        this.genStringPushStr(mc.receiver, mc.args[0]);
        return;
      }
      if (mc.method == "is_empty" && mc.args.length == 0) {
        this.genExpr(mc.receiver);
        this.curFunc!.emitI32Load(2, 4); // len
        this.curFunc!.emitI32Const(0);
        this.curFunc!.emitI32Eq();
        return;
      }
    }

    // String/&str comparison methods
    if (recvTy.kind == TY_STRING || recvTy.kind == TY_STR || (recvTy.kind == TY_REF && (recvTy as RefTy).inner.kind == TY_STR)) {
      if (mc.method == "starts_with" && mc.args.length == 1) {
        this.genStrStartsWith(mc.receiver, mc.args[0], recvTy);
        return;
      }
      if (mc.method == "ends_with" && mc.args.length == 1) {
        this.genStrEndsWith(mc.receiver, mc.args[0], recvTy);
        return;
      }
      if (mc.method == "contains" && mc.args.length == 1) {
        this.genStrContains(mc.receiver, mc.args[0], recvTy);
        return;
      }
    }
    if (mc.receiver.nd == ND_IDENT_EXPR) {
      const rName2 = (mc.receiver as IdentExpr).name;
      const rLocal2 = this.scope.lookup(rName2);
      if (rLocal2 != null && rLocal2!.ty.kind == TY_STRING) {
        const f = this.curFunc!;
        if (mc.method == "as_str") {
          // Convert String to &str fat pointer — allocate 8 bytes for (ptr, len)
          this.genExpr(mc.receiver);
          const strPtr = f.addLocal(WT_I32);
          f.emitLocalSet(strPtr);
          // Allocate fat pointer
          f.emitI32Const(8);
          const allocIdx = this.mod.findFunc("__alloc");
          f.emitCall(allocIdx);
          const fatPtr = f.addLocal(WT_I32);
          f.emitLocalSet(fatPtr);
          // Store data ptr
          f.emitLocalGet(fatPtr);
          f.emitLocalGet(strPtr);
          f.emitI32Load(2, 0); // data ptr
          f.emitI32Store(2, 0);
          // Store len
          f.emitLocalGet(fatPtr);
          f.emitLocalGet(strPtr);
          f.emitI32Load(2, 4); // len
          f.emitI32Store(2, 4);
          f.emitLocalGet(fatPtr);
          return;
        }
      }
    }

    // Push receiver as first arg
    this.genExpr(mc.receiver);
    // Push remaining args
    for (let i = 0; i < mc.args.length; i++) {
      this.genExpr(mc.args[i]);
    }
    // Resolve receiver type to find Type::method
    let typeName = "";
    if (mc.receiver.nd == ND_IDENT_EXPR) {
      const name = (mc.receiver as IdentExpr).name;
      const local = this.scope.lookup(name);
      if (local != null) {
        const sd = this.resolveStructFromTy(local!.ty);
        if (sd != null) {
          typeName = sd!.name;
        } else if (local!.structType != "") {
          typeName = local!.structType;
        } else {
          let ty = local!.ty;
          if (ty.kind == TY_REF) ty = (ty as RefTy).inner;
          if (ty.kind == TY_ENUM) typeName = (ty as EnumTy).name;
        }
      }
    } else if (mc.receiver.nd == ND_FIELD_EXPR) {
      // Chained field access: resolve through field types
      const sd = this.resolveFieldStructDef(mc.receiver);
      if (sd != null) typeName = sd!.name;
    } else if (mc.receiver.nd == ND_CALL_EXPR || mc.receiver.nd == ND_METHOD_EXPR) {
      // Chained calls: Builder::new().set_x(10) — infer return type
      let recvTy = this.inferExprType(mc.receiver);
      if (recvTy.kind == TY_REF) recvTy = (recvTy as RefTy).inner;
      if (recvTy.kind == TY_STRUCT) {
        const sd = this.tyCtx.findStruct((recvTy as StructTy).name);
        if (sd != null) typeName = sd!.name;
      } else if (recvTy.kind == TY_ENUM) {
        typeName = (recvTy as EnumTy).name;
      }
    }
    // Try Type::method first, then bare method name
    let funcIdx: i32 = -1;
    let calledName = "";
    if (typeName != "") {
      calledName = typeName + "::" + mc.method;
      funcIdx = this.mod.findFunc(calledName);
    }
    if (funcIdx < 0) {
      calledName = mc.method;
      funcIdx = this.mod.findFunc(calledName);
    }
    if (funcIdx >= 0) {
      this.curFunc!.emitCall(funcIdx);
      if (!this.funcReturnsValue.has(calledName) || !this.funcReturnsValue.get(calledName)) {
        this.curFunc!.emitI32Const(0);
      }
    } else {
      this.errors.push("undefined method: " + mc.method);
      this.curFunc!.emitI32Const(0);
    }
  }

  // ── Field access ────────────────────────────────────────────────────────

  private resolveStructFromTy(ty: Ty): StructDef | null {
    let t = ty;
    // Unwrap references and Box
    if (t.kind == TY_REF) t = (t as RefTy).inner;
    if (t.kind == TY_BOX) t = (t as BoxTy).inner;
    if (t.kind == TY_STRUCT) {
      return this.tyCtx.findStruct((t as StructTy).name);
    }
    return null;
  }

  private resolveFieldStructDef(expr: ExprNode): StructDef | null {
    if (expr.nd == ND_IDENT_EXPR) {
      const name = (expr as IdentExpr).name;
      const local = this.scope.lookup(name);
      if (local != null) {
        const sd = this.resolveStructFromTy(local!.ty);
        if (sd != null) return sd;
        if (local!.structType != "") return this.tyCtx.findStruct(local!.structType);
      }
    } else if (expr.nd == ND_FIELD_EXPR) {
      // Chained field access: resolve the parent struct, find the field's type
      const fe = expr as FieldExpr;
      const parentSd = this.resolveFieldStructDef(fe.object);
      if (parentSd != null) {
        for (let i = 0; i < parentSd!.fields.length; i++) {
          if (parentSd!.fields[i].name == fe.field) {
            const fTy = parentSd!.fields[i].ty;
            if (fTy.kind == TY_STRUCT) {
              return this.tyCtx.findStruct((fTy as StructTy).name);
            }
            break;
          }
        }
      }
    }
    return null;
  }

  private genField(field: FieldExpr): void {
    const f = this.curFunc!;
    // Determine the struct type of the object
    const sd = this.resolveFieldStructDef(field.object);
    // Load base address
    this.genExpr(field.object);
    if (sd != null) {
      // Find the field
      for (let i = 0; i < sd!.fields.length; i++) {
        if (sd!.fields[i].name == field.field) {
          if (sd!.fields[i].ty.kind == TY_STRUCT) {
            // Struct-typed field: compute address (base + offset), don't load
            if (sd!.fields[i].offset != 0) {
              f.emitI32Const(sd!.fields[i].offset);
              f.emitI32Add();
            }
          } else {
            this.emitTypedLoad(f, sd!.fields[i].ty, 2, sd!.fields[i].offset);
          }
          return;
        }
      }
    }
    // Check if this is a tuple field access (e.g., t.0, t.1)
    if (field.field.length > 0 && field.field.charCodeAt(0) >= 48 && field.field.charCodeAt(0) <= 57) {
      let idx: i32 = 0;
      for (let c = 0; c < field.field.length; c++) {
        idx = idx * 10 + (field.field.charCodeAt(c) - 48);
      }
      f.emitI32Load(2, idx * 4);
      return;
    }
    // Fallback: unknown struct or field, leave the base pointer
  }

  // ── Index access ────────────────────────────────────────────────────────

  private genIndex(idx: IndexExpr): void {
    const f = this.curFunc!;
    // Check if object is a Vec (using type inference for general expressions)
    let objTy = this.inferExprType(idx.object);
    if (objTy.kind == TY_REF) objTy = (objTy as RefTy).inner;
    if (objTy.kind == TY_VEC) {
      // Vec: load data_ptr from header, then index
      this.genExpr(idx.object);
      f.emitI32Load(2, 0); // data_ptr
      this.genExpr(idx.index);
      f.emitI32Const(4);
      f.emitI32Mul();
      f.emitI32Add();
      f.emitI32Load(2, 0);
      return;
    }
    // Check if object is a slice &[T]
    if (objTy.kind == TY_SLICE || (objTy.kind == TY_REF && (objTy as RefTy).inner.kind == TY_SLICE)) {
      // Slice: fat pointer at [data_ptr, len]
      this.genExpr(idx.object);
      f.emitI32Load(2, 0); // data_ptr
      this.genExpr(idx.index);
      f.emitI32Const(4);
      f.emitI32Mul();
      f.emitI32Add();
      f.emitI32Load(2, 0);
      return;
    }
    // Check if object is a &str or byte string — index loads single byte
    if (objTy.kind == TY_STR ||
        (objTy.kind == TY_REF && (objTy as RefTy).inner.kind == TY_STR)) {
      // Fat pointer at [data_ptr, len]; load byte at data_ptr + index
      this.genExpr(idx.object);
      f.emitI32Load(2, 0); // data_ptr
      this.genExpr(idx.index);
      f.emitI32Add();
      f.emitI32Load8U(0, 0); // load single byte
      return;
    }
    // Array: base + index * 4
    this.genExpr(idx.object); // base pointer
    this.genExpr(idx.index);  // index
    f.emitI32Const(4);
    f.emitI32Mul();
    f.emitI32Add();
    f.emitI32Load(2, 0); // load element
  }

  // ── If expression ───────────────────────────────────────────────────────

  private genIf(ifExpr: IfExpr): void {
    const f = this.curFunc!;
    this.genExpr(ifExpr.cond);
    f.emitIf(WT_I32); // TODO: use actual result type
    this.cfDepth++;
    this.genBlock(ifExpr.thenBlock, true);
    if (ifExpr.elseExpr != null) {
      f.emitElse();
      if (ifExpr.elseExpr! instanceof BlockExpr) {
        this.genBlock(ifExpr.elseExpr! as BlockExpr, true);
      } else {
        this.genExpr(ifExpr.elseExpr!);
      }
    } else {
      f.emitElse();
      f.emitI32Const(0); // unit/default
    }
    f.emitEnd();
    this.cfDepth--;
  }

  // ── If let expression ──────────────────────────────────────────────────

  private genIfLet(il: IfLetExpr): void {
    const f = this.curFunc!;
    // Evaluate scrutinee
    this.genExpr(il.scrutinee);
    const scrLocal = f.addLocal(WT_I32);
    f.emitLocalSet(scrLocal);

    const pat = il.pat;

    if (pat.nd == ND_WILDCARD_PAT) {
      // if let _ = expr { then } — always matches
      this.genBlock(il.thenBlock, true);
      return;
    }

    if (pat.nd == ND_IDENT_PAT) {
      const name = (pat as IdentPat).name;
      // Check if the ident is a known unit enum variant (e.g., None)
      const unitEvr = this.findUnitVariantByName(name);
      if (unitEvr != null && unitEvr!.vd.fields.length == 0) {
        // Compare tag for unit variant
        f.emitLocalGet(scrLocal);
        if (unitEvr!.ed.size > 4) f.emitI32Load(2, 0);
        f.emitI32Const(unitEvr!.vd.tag);
        f.emitI32Eq();
        f.emitIf(WT_I32);
        this.cfDepth++;
        this.genBlock(il.thenBlock, true);
        if (il.elseExpr != null) {
          f.emitElse();
          if (il.elseExpr! instanceof BlockExpr) {
            this.genBlock(il.elseExpr! as BlockExpr, true);
          } else {
            this.genExpr(il.elseExpr!);
          }
        } else {
          f.emitElse();
          f.emitI32Const(0);
        }
        f.emitEnd();
        this.cfDepth--;
        return;
      }
      // if let x = expr { then } — always matches, binds x
      const prevScope = this.scope;
      this.scope = new Scope(prevScope);
      const local = f.addLocal(WT_I32);
      this.scope.define(name, local, I32_TY);
      f.emitLocalGet(scrLocal);
      f.emitLocalSet(local);
      this.genBlock(il.thenBlock, true);
      this.scope = prevScope;
      return;
    }

    // Generate condition for the pattern
    let emittedCond = false;

    if (pat.nd == ND_LIT_PAT) {
      const lp = pat as LitPat;
      if (lp.expr.nd == ND_LIT_EXPR) {
        f.emitLocalGet(scrLocal);
        let val = i32((lp.expr as LitExpr).intVal);
        if (lp.isNeg) val = -val;
        f.emitI32Const(val);
        f.emitI32Eq();
        emittedCond = true;
      }
    } else if (pat.nd == ND_RANGE_PAT) {
      const rp = pat as RangePat;
      if (rp.lo != null && rp.hi != null) {
        let isUnsigned = false;
        if (rp.lo!.nd == ND_LIT_PAT && (rp.lo! as LitPat).expr.nd == ND_LIT_EXPR) {
          const loLit = (rp.lo! as LitPat).expr as LitExpr;
          if (loLit.litKind == LIT_CHAR) isUnsigned = true;
          if (loLit.suffix == "u8" || loLit.suffix == "u16" || loLit.suffix == "u32" || loLit.suffix == "usize") isUnsigned = true;
        }
        let loVal: i32 = 0;
        let hiVal: i32 = 0;
        if (rp.lo!.nd == ND_LIT_PAT && (rp.lo! as LitPat).expr.nd == ND_LIT_EXPR) {
          loVal = i32(((rp.lo! as LitPat).expr as LitExpr).intVal);
          if ((rp.lo! as LitPat).isNeg) loVal = -loVal;
        }
        if (rp.hi!.nd == ND_LIT_PAT && (rp.hi! as LitPat).expr.nd == ND_LIT_EXPR) {
          hiVal = i32(((rp.hi! as LitPat).expr as LitExpr).intVal);
          if ((rp.hi! as LitPat).isNeg) hiVal = -hiVal;
        }
        f.emitLocalGet(scrLocal);
        f.emitI32Const(loVal);
        f.emitOp(isUnsigned ? 0x4F : 0x4E); // i32.ge_u / i32.ge_s
        f.emitLocalGet(scrLocal);
        f.emitI32Const(hiVal);
        if (rp.inclusive) {
          f.emitOp(isUnsigned ? 0x4D : 0x4C); // i32.le_u / i32.le_s
        } else {
          f.emitOp(isUnsigned ? 0x49 : 0x48); // i32.lt_u / i32.lt_s
        }
        f.emitOp(0x71); // i32.and
        emittedCond = true;
      }
    } else if (pat.nd == ND_PATH_PAT) {
      const pp = pat as PathPat;
      let ppEnumName = "";
      let ppVarName = "";
      if (pp.segments.length == 2) {
        ppEnumName = pp.segments[0].name;
        ppVarName = pp.segments[1].name;
      } else if (pp.segments.length == 1) {
        ppVarName = pp.segments[0].name;
        const evr = this.findUnitVariantByName(ppVarName);
        if (evr != null) ppEnumName = evr!.ed.name;
      }
      if (ppEnumName != "") {
        const ed = this.tyCtx.findEnum(ppEnumName);
        if (ed != null) {
          for (let i = 0; i < ed!.variants.length; i++) {
            if (ed!.variants[i].name == ppVarName) {
              f.emitLocalGet(scrLocal);
              if (ed!.size > 4) f.emitI32Load(2, 0);
              f.emitI32Const(ed!.variants[i].tag);
              f.emitI32Eq();
              emittedCond = true;
              break;
            }
          }
        }
      }
    } else if (pat.nd == ND_TUPLE_STRUCT_PAT) {
      const tsp = pat as TupleStructPat;
      let tspEnumName = "";
      let tspVarName = "";
      if (tsp.path.length == 2) {
        tspEnumName = tsp.path[0].name;
        tspVarName = tsp.path[1].name;
      } else if (tsp.path.length == 1) {
        tspVarName = tsp.path[0].name;
        const evr = this.findUnitVariantByName(tspVarName);
        if (evr != null) tspEnumName = evr!.ed.name;
      }
      if (tspEnumName != "") {
        const ed = this.tyCtx.findEnum(tspEnumName);
        if (ed != null) {
          let vd: VariantDef | null = null;
          for (let i = 0; i < ed!.variants.length; i++) {
            if (ed!.variants[i].name == tspVarName) {
              vd = ed!.variants[i];
              break;
            }
          }
          if (vd != null) {
            f.emitLocalGet(scrLocal);
            if (ed!.size > 4) f.emitI32Load(2, 0);
            f.emitI32Const(vd!.tag);
            f.emitI32Eq();
            f.emitIf(WT_I32);
            this.cfDepth++;
            const prevScope2 = this.scope;
            this.scope = new Scope(prevScope2);
            for (let fi = 0; fi < tsp.elems.length && fi < vd!.fields.length; fi++) {
              const ep = tsp.elems[fi];
              if (ep.nd == ND_IDENT_PAT) {
                const bindName = (ep as IdentPat).name;
                if (bindName != "_") {
                  const fld = vd!.fields[fi];
                  const wt = this.tyToWasm(fld.ty);
                  const local2 = f.addLocal(wt != WT_VOID ? wt : WT_I32);
                  f.emitLocalGet(scrLocal);
                  this.emitTypedLoad(f, fld.ty, 2, fld.offset);
                  f.emitLocalSet(local2);
                  this.scope.define(bindName, local2, fld.ty);
                }
              }
            }
            this.genBlock(il.thenBlock, true);
            this.scope = prevScope2;
            if (il.elseExpr != null) {
              f.emitElse();
              if (il.elseExpr! instanceof BlockExpr) {
                this.genBlock(il.elseExpr! as BlockExpr, true);
              } else {
                this.genExpr(il.elseExpr!);
              }
            } else {
              f.emitElse();
              f.emitI32Const(0);
            }
            f.emitEnd();
            this.cfDepth--;
            return;
          }
        }
      }
    }

    if (emittedCond) {
      f.emitIf(WT_I32);
      this.cfDepth++;
      this.genBlock(il.thenBlock, true);
      if (il.elseExpr != null) {
        f.emitElse();
        if (il.elseExpr! instanceof BlockExpr) {
          this.genBlock(il.elseExpr! as BlockExpr, true);
        } else {
          this.genExpr(il.elseExpr!);
        }
      } else {
        f.emitElse();
        f.emitI32Const(0);
      }
      f.emitEnd();
      this.cfDepth--;
    } else {
      // Unsupported pattern — just run then block
      this.genBlock(il.thenBlock, true);
    }
  }

  // ── Match expression ────────────────────────────────────────────────────

  private genMatch(m: MatchExpr): void {
    const f = this.curFunc!;
    // Evaluate scrutinee and save to temp local
    this.genExpr(m.scrutinee);
    const scrLocal = f.addLocal(WT_I32);
    f.emitLocalSet(scrLocal);

    // Generate nested if/else chain
    // Each arm: if (scrutinee == pattern) { body } else { next arm }
    // Wildcard/ident catch-all is the final else
    this.genMatchArms(m.arms, 0, scrLocal);
  }

  private genMatchArms(arms: Array<MatchArm>, idx: i32, scrLocal: i32): void {
    const f = this.curFunc!;

    if (idx >= arms.length) {
      // No arms matched — push unreachable/default
      f.emitI32Const(0);
      return;
    }

    const arm = arms[idx];
    const pat = arm.pat;

    if (pat.nd == ND_WILDCARD_PAT || pat.nd == ND_IDENT_PAT) {
      if (pat.nd == ND_IDENT_PAT) {
        const name = (pat as IdentPat).name;
        // Check if the ident is actually a unit enum variant (e.g., None)
        const unitEvr = this.findUnitVariantByName(name);
        if (unitEvr != null && unitEvr!.vd.fields.length == 0) {
          // Treat as enum variant discriminant comparison
          f.emitLocalGet(scrLocal);
          if (unitEvr!.ed.size > 4) {
            f.emitI32Load(2, 0);
          }
          f.emitI32Const(unitEvr!.vd.tag);
          f.emitI32Eq();
          f.emitIf(WT_I32);
          this.cfDepth++;
          this.genExpr(arm.body);
          f.emitElse();
          this.genMatchArms(arms, idx + 1, scrLocal);
          f.emitEnd();
          this.cfDepth--;
          return;
        }
        // Catch-all: bind variable if ident
        if (name != "_") {
          // Bind scrutinee to variable
          const local = f.addLocal(WT_I32);
          f.emitLocalGet(scrLocal);
          f.emitLocalSet(local);
          const prevScope = this.scope;
          this.scope = new Scope(prevScope);
          this.scope.define(name, local, I32_TY);
          if (arm.guard != null) {
            // Guard: if guard { body } else { next arms }
            this.genExpr(arm.guard!);
            f.emitIf(WT_I32);
            this.cfDepth++;
            this.genExpr(arm.body);
            f.emitElse();
            this.scope = prevScope;
            this.genMatchArms(arms, idx + 1, scrLocal);
            f.emitEnd();
            this.cfDepth--;
            return;
          }
          this.genExpr(arm.body);
          this.scope = prevScope;
          return;
        }
      }
      // Wildcard _
      this.genExpr(arm.body);
      return;
    }

    if (pat.nd == ND_LIT_PAT) {
      const lp = pat as LitPat;
      // Compare scrutinee with literal
      f.emitLocalGet(scrLocal);
      this.genExpr(lp.expr);
      if (lp.isNeg) {
        // Negate the literal value
        const tmpNeg = f.addLocal(WT_I32);
        f.emitLocalSet(tmpNeg);
        f.emitI32Const(0);
        f.emitLocalGet(tmpNeg);
        f.emitI32Sub();
      }
      f.emitI32Eq();
      if (arm.guard != null) {
        this.genExpr(arm.guard!);
        f.emitOp(0x71); // i32.and
      }
      f.emitIf(WT_I32);
      this.cfDepth++;
      this.genExpr(arm.body);
      f.emitElse();
      this.genMatchArms(arms, idx + 1, scrLocal);
      f.emitEnd();
      this.cfDepth--;
      return;
    }

    if (pat.nd == ND_PATH_PAT) {
      const pp = pat as PathPat;
      // Look up enum variant discriminant
      if (pp.segments.length >= 1) {
        let enumName = "";
        let variantName = "";
        if (pp.segments.length == 2) {
          enumName = pp.segments[0].name;
          variantName = pp.segments[1].name;
        } else {
          variantName = pp.segments[0].name;
          // Find enum by variant name
          const evr = this.findUnitVariantByName(variantName);
          if (evr != null) enumName = evr!.ed.name;
        }
        const ed = enumName != "" ? this.tyCtx.findEnum(enumName) : null;
        if (ed != null) {
          let disc: i32 = 0;
          let found = false;
          for (let i = 0; i < ed!.variants.length; i++) {
            if (ed!.variants[i].name == variantName) {
              disc = ed!.variants[i].tag;
              found = true;
              break;
            }
          }
          if (found) {
            f.emitLocalGet(scrLocal);
            if (ed!.size > 4) {
              // Data-carrying enum: compare tag at offset 0
              f.emitI32Load(2, 0);
            }
            f.emitI32Const(disc);
            f.emitI32Eq();
            f.emitIf(WT_I32);
            this.cfDepth++;
            this.genExpr(arm.body);
            f.emitElse();
            this.genMatchArms(arms, idx + 1, scrLocal);
            f.emitEnd();
            this.cfDepth--;
            return;
          }
        }
      }
    }

    if (pat.nd == ND_TUPLE_STRUCT_PAT) {
      const tsp = pat as TupleStructPat;
      // E.g., Some(x) or Option::Some(x)
      let enumName = "";
      let variantName = "";
      if (tsp.path.length == 2) {
        enumName = tsp.path[0].name;
        variantName = tsp.path[1].name;
      } else if (tsp.path.length == 1) {
        variantName = tsp.path[0].name;
        const evr = this.findUnitVariantByName(variantName);
        if (evr != null) enumName = evr!.ed.name;
      }
      const ed = enumName != "" ? this.tyCtx.findEnum(enumName) : null;
      if (ed != null) {
        let disc: i32 = 0;
        let vd: VariantDef | null = null;
        for (let i = 0; i < ed!.variants.length; i++) {
          if (ed!.variants[i].name == variantName) {
            disc = ed!.variants[i].tag;
            vd = ed!.variants[i];
            break;
          }
        }
        if (vd != null) {
          // Compare tag
          f.emitLocalGet(scrLocal);
          if (ed!.size > 4) {
            f.emitI32Load(2, 0);
          }
          f.emitI32Const(disc);
          f.emitI32Eq();
          f.emitIf(WT_I32);
          this.cfDepth++;
          // Bind pattern fields
          const prevScope = this.scope;
          this.scope = new Scope(prevScope);
          for (let fi = 0; fi < tsp.elems.length && fi < vd!.fields.length; fi++) {
            const ep = tsp.elems[fi];
            const fld = vd!.fields[fi];
            if (ep.nd == ND_IDENT_PAT) {
              const ip = ep as IdentPat;
              if (ip.name != "_") {
                const wt = this.tyToWasm(fld.ty);
                const local = f.addLocal(wt != WT_VOID ? wt : WT_I32);
                if (ip.isRef) {
                  // ref binding: bind to field address
                  f.emitLocalGet(scrLocal);
                  f.emitI32Const(fld.offset);
                  f.emitI32Add();
                  f.emitLocalSet(local);
                  this.scope.define(ip.name, local, new RefTy(fld.ty, false));
                } else {
                  f.emitLocalGet(scrLocal);
                  this.emitTypedLoad(f, fld.ty, 2, fld.offset);
                  f.emitLocalSet(local);
                  this.scope.define(ip.name, local, fld.ty);
                }
              }
            } else if (ep.nd == ND_WILDCARD_PAT) {
              // _ — skip field
            }
          }
          this.genExpr(arm.body);
          this.scope = prevScope;
          f.emitElse();
          this.genMatchArms(arms, idx + 1, scrLocal);
          f.emitEnd();
          this.cfDepth--;
          return;
        }
      }
      // Non-enum tuple struct: S(a, b, c) where S is a struct
      if (tsp.path.length >= 1) {
        const structName = tsp.path.map<string>((s: PathSegment) => s.name).join("::");
        const sd = this.tyCtx.findStruct(structName);
        if (sd != null) {
          const prevScope = this.scope;
          this.scope = new Scope(prevScope);
          for (let fi = 0; fi < tsp.elems.length && fi < sd!.fields.length; fi++) {
            const ep = tsp.elems[fi];
            if (ep.nd == ND_IDENT_PAT) {
              const ip = ep as IdentPat;
              if (ip.name != "_") {
                const fld = sd!.fields[fi];
                const wt = this.tyToWasm(fld.ty);
                const local = f.addLocal(wt != WT_VOID ? wt : WT_I32);
                f.emitLocalGet(scrLocal);
                this.emitTypedLoad(f, fld.ty, 2, fld.offset);
                f.emitLocalSet(local);
                this.scope.define(ip.name, local, fld.ty);
              }
            }
          }
          this.genExpr(arm.body);
          this.scope = prevScope;
          return;
        }
      }
    }

    if (pat.nd == ND_OR_PAT) {
      const op = pat as OrPat;
      // OR pattern: check if scrutinee matches any sub-pattern
      // Build: (scr == p0) || (scr == p1) || ...
      // For simplicity, generate each sub-pattern as a literal/path check
      let emittedCheck = false;
      for (let pi = 0; pi < op.pats.length; pi++) {
        const sp = op.pats[pi];
        if (sp.nd == ND_LIT_PAT) {
          const lp = sp as LitPat;
          if (lp.expr.nd == ND_LIT_EXPR) {
            f.emitLocalGet(scrLocal);
            let val = i32((lp.expr as LitExpr).intVal);
            if (lp.isNeg) val = -val;
            f.emitI32Const(val);
            f.emitI32Eq();
            if (emittedCheck) f.emitOp(0x72); // i32.or
            emittedCheck = true;
          }
        } else if (sp.nd == ND_PATH_PAT) {
          const pp = sp as PathPat;
          if (pp.segments.length == 2) {
            const ed = this.tyCtx.findEnum(pp.segments[0].name);
            if (ed != null) {
              for (let vi = 0; vi < ed!.variants.length; vi++) {
                if (ed!.variants[vi].name == pp.segments[1].name) {
                  f.emitLocalGet(scrLocal);
                  if (ed!.size > 4) f.emitI32Load(2, 0);
                  f.emitI32Const(ed!.variants[vi].tag);
                  f.emitI32Eq();
                  if (emittedCheck) f.emitOp(0x72); // i32.or
                  emittedCheck = true;
                  break;
                }
              }
            }
          } else if (pp.segments.length == 1) {
            // Unqualified unit variant: None, Err, etc.
            const evr = this.findUnitVariantByName(pp.segments[0].name);
            if (evr != null) {
              f.emitLocalGet(scrLocal);
              if (evr!.ed.size > 4) f.emitI32Load(2, 0);
              f.emitI32Const(evr!.vd.tag);
              f.emitI32Eq();
              if (emittedCheck) f.emitOp(0x72); // i32.or
              emittedCheck = true;
            }
          }
        } else if (sp.nd == ND_WILDCARD_PAT) {
          // Wildcard in OR: always matches
          f.emitI32Const(1);
          if (emittedCheck) f.emitOp(0x72); // i32.or
          emittedCheck = true;
        } else if (sp.nd == ND_IDENT_PAT) {
          // Ident in OR without binding: treat as wildcard
          f.emitI32Const(1);
          if (emittedCheck) f.emitOp(0x72); // i32.or
          emittedCheck = true;
        } else if (sp.nd == ND_RANGE_PAT) {
          const rp = sp as RangePat;
          let loVal: i32 = 0;
          let hiVal: i32 = 0;
          if (rp.lo != null && rp.lo!.nd == ND_LIT_PAT) {
            const ll = rp.lo! as LitPat;
            if (ll.expr.nd == ND_LIT_EXPR) {
              loVal = i32((ll.expr as LitExpr).intVal);
              if (ll.isNeg) loVal = -loVal;
            }
          }
          if (rp.hi != null && rp.hi!.nd == ND_LIT_PAT) {
            const hl = rp.hi! as LitPat;
            if (hl.expr.nd == ND_LIT_EXPR) {
              hiVal = i32((hl.expr as LitExpr).intVal);
              if (hl.isNeg) hiVal = -hiVal;
            }
          }
          const isChar = rp.lo != null && rp.lo!.nd == ND_LIT_PAT &&
                         (rp.lo! as LitPat).expr.nd == ND_LIT_EXPR &&
                         ((rp.lo! as LitPat).expr as LitExpr).litKind == LIT_CHAR;
          const isUnsigned = isChar;
          f.emitLocalGet(scrLocal);
          f.emitI32Const(loVal);
          f.emitOp(isUnsigned ? 0x4F : 0x4E); // i32.ge_u / i32.ge_s
          f.emitLocalGet(scrLocal);
          f.emitI32Const(hiVal);
          if (rp.inclusive) {
            f.emitOp(isUnsigned ? 0x4D : 0x4C); // i32.le_u / i32.le_s
          } else {
            f.emitOp(isUnsigned ? 0x49 : 0x48); // i32.lt_u / i32.lt_s
          }
          f.emitOp(0x71); // i32.and (lo && hi)
          if (emittedCheck) f.emitOp(0x72); // i32.or
          emittedCheck = true;
        }
      }
      if (emittedCheck) {
        f.emitIf(WT_I32);
        this.cfDepth++;
        this.genExpr(arm.body);
        f.emitElse();
        this.genMatchArms(arms, idx + 1, scrLocal);
        f.emitEnd();
        this.cfDepth--;
        return;
      }
    }

    if (pat.nd == ND_RANGE_PAT) {
      const rp = pat as RangePat;
      // Range pattern: lo..=hi → scr >= lo && scr <= hi
      if (rp.lo != null && rp.hi != null) {
        // Determine if unsigned (char or unsigned int suffix)
        let isUnsigned = false;
        if (rp.lo!.nd == ND_LIT_PAT && (rp.lo! as LitPat).expr.nd == ND_LIT_EXPR) {
          const loLit = (rp.lo! as LitPat).expr as LitExpr;
          if (loLit.litKind == LIT_CHAR) isUnsigned = true;
          if (loLit.suffix == "u8" || loLit.suffix == "u16" || loLit.suffix == "u32" || loLit.suffix == "usize") isUnsigned = true;
        }
        {
          // Integer or char range
          let loVal: i32 = 0;
          let hiVal: i32 = 0;
          if (rp.lo!.nd == ND_LIT_PAT && (rp.lo! as LitPat).expr.nd == ND_LIT_EXPR) {
            loVal = i32(((rp.lo! as LitPat).expr as LitExpr).intVal);
            if ((rp.lo! as LitPat).isNeg) loVal = -loVal;
          }
          if (rp.hi!.nd == ND_LIT_PAT && (rp.hi! as LitPat).expr.nd == ND_LIT_EXPR) {
            hiVal = i32(((rp.hi! as LitPat).expr as LitExpr).intVal);
            if ((rp.hi! as LitPat).isNeg) hiVal = -hiVal;
          }
          f.emitLocalGet(scrLocal);
          f.emitI32Const(loVal);
          if (isUnsigned) {
            f.emitOp(0x4F); // i32.ge_u
          } else {
            f.emitOp(0x4E); // i32.ge_s
          }
          f.emitLocalGet(scrLocal);
          f.emitI32Const(hiVal);
          if (rp.inclusive) {
            if (isUnsigned) {
              f.emitOp(0x4D); // i32.le_u
            } else {
              f.emitOp(0x4C); // i32.le_s
            }
          } else {
            if (isUnsigned) {
              f.emitOp(0x49); // i32.lt_u
            } else {
              f.emitOp(0x48); // i32.lt_s
            }
          }
          f.emitOp(0x71); // i32.and
        }
        // Add guard support
        if (arm.guard != null) {
          this.genExpr(arm.guard!);
          f.emitOp(0x71); // i32.and (range_check && guard)
        }
        f.emitIf(WT_I32);
        this.cfDepth++;
        this.genExpr(arm.body);
        f.emitElse();
        this.genMatchArms(arms, idx + 1, scrLocal);
        f.emitEnd();
        this.cfDepth--;
        return;
      }
    }

    if (pat.nd == ND_STRUCT_PAT) {
      // Struct destructuring: Point { x, y } => ...
      // Scrutinee is a struct pointer — bind fields to locals
      const sp = pat as StructPat;
      let structName = "";
      for (let si = 0; si < sp.path.length; si++) {
        if (si > 0) structName += "::";
        structName += sp.path[si].name;
      }
      const sd = this.tyCtx.findStruct(structName);
      if (sd != null) {
        // Check if any field has a literal pattern requiring comparison
        let hasLitFields = false;
        for (let fi = 0; fi < sp.fields.length; fi++) {
          if (sp.fields[fi].pat.nd == ND_LIT_PAT) { hasLitFields = true; break; }
        }

        if (hasLitFields) {
          // Build combined condition: field0 == lit0 && field1 == lit1 ...
          let condCount: i32 = 0;
          for (let fi = 0; fi < sp.fields.length; fi++) {
            const fp = sp.fields[fi];
            if (fp.pat.nd != ND_LIT_PAT) continue;
            for (let di = 0; di < sd!.fields.length; di++) {
              if (sd!.fields[di].name == fp.name) {
                f.emitLocalGet(scrLocal);
                f.emitI32Load(2, sd!.fields[di].offset);
                const lp = fp.pat as LitPat;
                if (lp.expr.nd == ND_LIT_EXPR) {
                  f.emitI32Const(i32((lp.expr as LitExpr).intVal));
                } else {
                  this.genExpr(lp.expr);
                }
                f.emitI32Eq();
                if (condCount > 0) f.emitI32And();
                condCount++;
                break;
              }
            }
          }
          f.emitIf(WT_I32);
          this.cfDepth++;
          const prevScope = this.scope;
          this.scope = new Scope(prevScope);
          // Bind non-literal fields
          for (let fi = 0; fi < sp.fields.length; fi++) {
            const fp = sp.fields[fi];
            if (fp.pat.nd == ND_IDENT_PAT) {
              for (let di = 0; di < sd!.fields.length; di++) {
                if (sd!.fields[di].name == fp.name) {
                  const ip = fp.pat as IdentPat;
                  const local = f.addLocal(WT_I32);
                  if (ip.isRef) {
                    f.emitLocalGet(scrLocal);
                    f.emitI32Const(sd!.fields[di].offset);
                    f.emitI32Add();
                    f.emitLocalSet(local);
                  } else {
                    f.emitLocalGet(scrLocal);
                    f.emitI32Load(2, sd!.fields[di].offset);
                    f.emitLocalSet(local);
                  }
                  this.scope.define(ip.name, local, sd!.fields[di].ty);
                  break;
                }
              }
            }
          }
          this.genExpr(arm.body);
          this.scope = prevScope;
          f.emitElse();
          this.genMatchArms(arms, idx + 1, scrLocal);
          f.emitEnd();
          this.cfDepth--;
          return;
        }

        // No literal fields — unconditional struct destructuring (Foo{x, y} or Foo{..})
        const prevScope = this.scope;
        this.scope = new Scope(prevScope);
        for (let fi = 0; fi < sp.fields.length; fi++) {
          const fp = sp.fields[fi];
          // Find field offset
          for (let di = 0; di < sd!.fields.length; di++) {
            if (sd!.fields[di].name == fp.name) {
              const off = sd!.fields[di].offset;
              if (fp.pat.nd == ND_IDENT_PAT) {
                const ip = fp.pat as IdentPat;
                const bindName = ip.name;
                const local = f.addLocal(WT_I32);
                if (ip.isRef) {
                  // ref / ref mut: bind to field address
                  f.emitLocalGet(scrLocal);
                  f.emitI32Const(off);
                  f.emitI32Add();
                  f.emitLocalSet(local);
                } else {
                  f.emitLocalGet(scrLocal);
                  f.emitI32Load(2, off);
                  f.emitLocalSet(local);
                }
                this.scope.define(bindName, local, sd!.fields[di].ty);
              }
              break;
            }
          }
        }
        this.genExpr(arm.body);
        this.scope = prevScope;
        return;
      }
      // Check if it's a struct-like enum variant pattern: Shape::Circle { radius: r }
      if (sp.path.length >= 2) {
        const enumName2 = sp.path[0].name;
        const variantName2 = sp.path[sp.path.length - 1].name;
        const ed2 = this.tyCtx.findEnum(enumName2);
        if (ed2 != null) {
          let vd2: VariantDef | null = null;
          for (let vi = 0; vi < ed2!.variants.length; vi++) {
            if (ed2!.variants[vi].name == variantName2) {
              vd2 = ed2!.variants[vi];
              break;
            }
          }
          if (vd2 != null) {
            // Check tag matches
            f.emitLocalGet(scrLocal);
            f.emitI32Load(2, 0); // tag
            f.emitI32Const(vd2!.tag);
            f.emitI32Eq();
            f.emitIf(WT_I32);
            this.cfDepth++;
            const prevScope2 = this.scope;
            this.scope = new Scope(prevScope2);
            // Bind named fields
            for (let fi = 0; fi < sp.fields.length; fi++) {
              const fp = sp.fields[fi];
              const bindName = fp.pat.nd == ND_IDENT_PAT ? (fp.pat as IdentPat).name : fp.name;
              // Find field def by name
              let fd: FieldDef | null = null;
              for (let j = 0; j < vd2!.fields.length; j++) {
                if (vd2!.fields[j].name == fp.name) {
                  fd = vd2!.fields[j];
                  break;
                }
              }
              if (fd == null && fi < vd2!.fields.length) fd = vd2!.fields[fi];
              const fTy = fd != null ? fd!.ty : I32_TY;
              const fOff = fd != null ? fd!.offset : 4 + fi * 4;
              const wt = this.tyToWasm(fTy);
              const local = f.addLocal(wt != WT_VOID ? wt : WT_I32);
              f.emitLocalGet(scrLocal);
              this.emitTypedLoad(f, fTy, 2, fOff);
              f.emitLocalSet(local);
              this.scope.define(bindName, local, fTy);
            }
            this.genExpr(arm.body);
            this.scope = prevScope2;
            f.emitElse();
            this.genMatchArms(arms, idx + 1, scrLocal);
            f.emitEnd();
            this.cfDepth--;
            return;
          }
        }
      }
    }

    if (pat.nd == ND_TUPLE_PAT) {
      const tp = pat as TuplePat;
      // Single-element parenthesized pattern (pat) — treat as inner pattern
      if (tp.elems.length == 1) {
        const innerArm = new MatchArm(tp.elems[0], arm.body, arm.span);
        innerArm.guard = arm.guard;
        const singleArms = new Array<MatchArm>();
        singleArms.push(innerArm);
        for (let ai = idx + 1; ai < arms.length; ai++) singleArms.push(arms[ai]);
        this.genMatchArms(singleArms, 0, scrLocal);
        return;
      }
      // Check if any element is a literal/range or needs conditional matching
      let hasCondition = false;
      for (let ti = 0; ti < tp.elems.length; ti++) {
        const ek = tp.elems[ti].nd;
        if (ek == ND_LIT_PAT || ek == ND_RANGE_PAT) hasCondition = true;
      }
      if (hasCondition) {
        // Conditional tuple match: check each literal/range element
        let condCount: i32 = 0;
        for (let ti = 0; ti < tp.elems.length; ti++) {
          const ep = tp.elems[ti];
          if (ep.nd == ND_LIT_PAT) {
            const lp = ep as LitPat;
            if (lp.expr.nd == ND_LIT_EXPR) {
              f.emitLocalGet(scrLocal);
              f.emitI32Load(2, ti * 4);
              let val = i32((lp.expr as LitExpr).intVal);
              if (lp.isNeg) val = -val;
              f.emitI32Const(val);
              f.emitI32Eq();
              if (condCount > 0) f.emitOp(0x71); // i32.and
              condCount++;
            }
          } else if (ep.nd == ND_RANGE_PAT) {
            const rp2 = ep as RangePat;
            if (rp2.lo != null && rp2.hi != null) {
              let loVal: i32 = 0;
              let hiVal: i32 = 0;
              if (rp2.lo!.nd == ND_LIT_PAT && (rp2.lo! as LitPat).expr.nd == ND_LIT_EXPR) {
                loVal = i32(((rp2.lo! as LitPat).expr as LitExpr).intVal);
                if ((rp2.lo! as LitPat).isNeg) loVal = -loVal;
              }
              if (rp2.hi!.nd == ND_LIT_PAT && (rp2.hi! as LitPat).expr.nd == ND_LIT_EXPR) {
                hiVal = i32(((rp2.hi! as LitPat).expr as LitExpr).intVal);
                if ((rp2.hi! as LitPat).isNeg) hiVal = -hiVal;
              }
              f.emitLocalGet(scrLocal);
              f.emitI32Load(2, ti * 4);
              f.emitI32Const(loVal);
              f.emitOp(0x4E); // i32.ge_s
              f.emitLocalGet(scrLocal);
              f.emitI32Load(2, ti * 4);
              f.emitI32Const(hiVal);
              f.emitOp(rp2.inclusive ? 0x4C : 0x48); // i32.le_s / i32.lt_s
              f.emitOp(0x71); // i32.and (lo && hi)
              if (condCount > 0) f.emitOp(0x71); // i32.and (with prev conds)
              condCount++;
            }
          }
        }
        if (condCount == 0) f.emitI32Const(1); // all wildcards — always true
        f.emitIf(WT_I32);
        this.cfDepth++;
        const prevScope = this.scope;
        this.scope = new Scope(prevScope);
        // Bind ident elements
        for (let ti = 0; ti < tp.elems.length; ti++) {
          const ep = tp.elems[ti];
          if (ep.nd == ND_IDENT_PAT) {
            const bindName = (ep as IdentPat).name;
            if (bindName != "_") {
              const local = f.addLocal(WT_I32);
              f.emitLocalGet(scrLocal);
              f.emitI32Load(2, ti * 4);
              f.emitLocalSet(local);
              this.scope.define(bindName, local, I32_TY);
            }
          }
        }
        this.genExpr(arm.body);
        this.scope = prevScope;
        f.emitElse();
        this.genMatchArms(arms, idx + 1, scrLocal);
        f.emitEnd();
        this.cfDepth--;
        return;
      }
      // Unconditional tuple destructuring: (a, b) => ...
      const prevScope = this.scope;
      this.scope = new Scope(prevScope);
      for (let ti = 0; ti < tp.elems.length; ti++) {
        const ep = tp.elems[ti];
        if (ep.nd == ND_IDENT_PAT) {
          const bindName = (ep as IdentPat).name;
          if (bindName != "_") {
            const local = f.addLocal(WT_I32);
            f.emitLocalGet(scrLocal);
            f.emitI32Load(2, ti * 4);
            f.emitLocalSet(local);
            this.scope.define(bindName, local, I32_TY);
          }
        } else if (ep.nd == ND_WILDCARD_PAT) {
          // skip
        }
      }
      this.genExpr(arm.body);
      this.scope = prevScope;
      return;
    }

    if (pat.nd == ND_REF_PAT) {
      // Reference pattern: &inner — dereference scrutinee, match inner
      const rp = pat as RefPat;
      const inner = rp.inner;
      // Dereference the scrutinee into a new local
      const derefLocal = f.addLocal(WT_I32);
      f.emitLocalGet(scrLocal);
      f.emitI32Load(2, 0);
      f.emitLocalSet(derefLocal);

      if (inner.nd == ND_LIT_PAT) {
        // &lit — compare dereferenced value to literal
        const lp = inner as LitPat;
        if (lp.expr.nd == ND_LIT_EXPR) {
          let val = i32((lp.expr as LitExpr).intVal);
          if (lp.isNeg) val = -val;
          f.emitLocalGet(derefLocal);
          f.emitI32Const(val);
          f.emitI32Eq();
          f.emitIf(WT_I32);
          this.cfDepth++;
          this.genExpr(arm.body);
          f.emitElse();
          this.genMatchArms(arms, idx + 1, scrLocal);
          f.emitEnd();
          this.cfDepth--;
          return;
        }
      }
      if (inner.nd == ND_IDENT_PAT) {
        // &x — bind dereferenced value
        const bindName = (inner as IdentPat).name;
        const prevScope = this.scope;
        this.scope = new Scope(prevScope);
        this.scope.define(bindName, derefLocal, I32_TY);
        this.genExpr(arm.body);
        this.scope = prevScope;
        return;
      }
      if (inner.nd == ND_WILDCARD_PAT) {
        // &_ — matches anything, just execute arm body
        this.genExpr(arm.body);
        return;
      }
    }

    // Unsupported pattern — report and skip to next
    this.errors.push("unsupported match pattern kind: " + pat.nd.toString());
    this.genMatchArms(arms, idx + 1, scrLocal);
  }

  // ── Loop ────────────────────────────────────────────────────────────────

  private genLoop(loop_: LoopExpr): void {
    const f = this.curFunc!;
    f.emitBlock(WT_I32);     // outer block for break — produces i32
    this.cfDepth++;
    const breakDepth = this.cfDepth;
    f.emitLoop(WT_VOID);     // inner loop for continue
    this.cfDepth++;
    const continueDepth = this.cfDepth;
    this.loopDepth++;
    this.breakDepths.push(breakDepth);
    this.continueDepths.push(continueDepth);
    this.breakLabels.push(loop_.label);
    this.continueLabels.push(loop_.label);

    this.genBlock(loop_.body, false);

    f.emitBr(this.cfDepth - continueDepth); // jump back to loop start
    f.emitEnd(); // end loop
    this.cfDepth--;
    // Default value if loop exits without break (unreachable in practice)
    f.emitI32Const(0);
    f.emitEnd(); // end block
    this.cfDepth--;

    this.breakDepths.pop();
    this.continueDepths.pop();
    this.breakLabels.pop();
    this.continueLabels.pop();
    this.loopDepth--;
  }

  // ── While ───────────────────────────────────────────────────────────────

  private genWhile(while_: WhileExpr): void {
    const f = this.curFunc!;
    f.emitBlock(WT_VOID);
    this.cfDepth++;
    const breakDepth = this.cfDepth;
    f.emitLoop(WT_VOID);
    this.cfDepth++;
    const continueDepth = this.cfDepth;
    this.loopDepth++;
    this.breakDepths.push(breakDepth);
    this.continueDepths.push(continueDepth);
    this.breakLabels.push(while_.label);
    this.continueLabels.push(while_.label);

    this.genExpr(while_.cond);
    f.emitI32Eqz();
    f.emitBrIf(this.cfDepth - breakDepth); // break out if condition false

    this.genBlock(while_.body, false);

    f.emitBr(this.cfDepth - continueDepth); // continue
    f.emitEnd(); // end loop
    this.cfDepth--;
    f.emitEnd(); // end block
    this.cfDepth--;

    this.breakDepths.pop();
    this.continueDepths.pop();
    this.breakLabels.pop();
    this.continueLabels.pop();
    this.loopDepth--;
    // While produces unit
    f.emitI32Const(0);
  }

  // ── While let ──────────────────────────────────────────────────────────

  private genWhileLet(wl: WhileLetExpr): void {
    const f = this.curFunc!;
    f.emitBlock(WT_VOID);
    this.cfDepth++;
    const breakDepth = this.cfDepth;
    f.emitLoop(WT_VOID);
    this.cfDepth++;
    const continueDepth = this.cfDepth;
    this.loopDepth++;
    this.breakDepths.push(breakDepth);
    this.continueDepths.push(continueDepth);
    this.breakLabels.push(wl.label);
    this.continueLabels.push(wl.label);

    // Evaluate scrutinee each iteration
    this.genExpr(wl.scrutinee);
    const scrLocal = f.addLocal(WT_I32);
    f.emitLocalSet(scrLocal);

    // Check pattern — emit condition
    let emittedCond = false;
    const pat = wl.pat;

    if (pat.nd == ND_LIT_PAT) {
      const lp = pat as LitPat;
      if (lp.expr.nd == ND_LIT_EXPR) {
        f.emitLocalGet(scrLocal);
        let val = i32((lp.expr as LitExpr).intVal);
        if (lp.isNeg) val = -val;
        f.emitI32Const(val);
        f.emitI32Eq();
        emittedCond = true;
      }
    } else if (pat.nd == ND_PATH_PAT) {
      const pp = pat as PathPat;
      if (pp.segments.length == 2) {
        const ed = this.tyCtx.findEnum(pp.segments[0].name);
        if (ed != null) {
          for (let i = 0; i < ed!.variants.length; i++) {
            if (ed!.variants[i].name == pp.segments[1].name) {
              f.emitLocalGet(scrLocal);
              f.emitI32Const(ed!.variants[i].tag);
              f.emitI32Eq();
              emittedCond = true;
              break;
            }
          }
        }
      }
    } else if (pat.nd == ND_TUPLE_STRUCT_PAT) {
      // while let Some(x) = expr — match enum variant
      const tsp = pat as TupleStructPat;
      let variantName = "";
      let enumName = "";
      if (tsp.path.length == 2) {
        enumName = tsp.path[0].name;
        variantName = tsp.path[1].name;
      } else if (tsp.path.length == 1) {
        variantName = tsp.path[0].name;
        // Look up enum by variant name
        const evr = this.findUnitVariantByName(variantName);
        if (evr != null) enumName = evr!.ed.name;
        // For Some/None, hardcode Option
        if (variantName == "Some" || variantName == "None") enumName = "Option";
      }
      const ed = enumName != "" ? this.tyCtx.findEnum(enumName) : null;
      if (ed != null) {
        let disc: i32 = 0;
        let vd: VariantDef | null = null;
        for (let i = 0; i < ed!.variants.length; i++) {
          if (ed!.variants[i].name == variantName) {
            disc = ed!.variants[i].tag;
            vd = ed!.variants[i];
            break;
          }
        }
        // Check tag at offset 0
        f.emitLocalGet(scrLocal);
        f.emitI32Load(2, 0); // tag
        f.emitI32Const(disc);
        f.emitI32Ne();
        f.emitBrIf(this.cfDepth - breakDepth); // break if no match

        // Bind payload fields
        const prevScope = this.scope;
        this.scope = new Scope(prevScope);
        for (let fi = 0; fi < tsp.elems.length; fi++) {
          const ep = tsp.elems[fi];
          if (ep.nd == ND_IDENT_PAT) {
            const bindName = (ep as IdentPat).name;
            if (bindName != "_") {
              const fld = (vd != null && fi < vd!.fields.length) ? vd!.fields[fi] : null;
              const fieldTy = fld != null ? fld!.ty : I32_TY;
              const fOff = fld != null ? fld!.offset : 4 + fi * 4;
              const wt = this.tyToWasm(fieldTy);
              const local = f.addLocal(wt != WT_VOID ? wt : WT_I32);
              f.emitLocalGet(scrLocal);
              this.emitTypedLoad(f, fieldTy, 2, fOff);
              f.emitLocalSet(local);
              this.scope.define(bindName, local, fieldTy);
            }
          }
        }
        this.genBlock(wl.body, false);
        this.scope = prevScope;
        // Loop back
        f.emitBr(this.cfDepth - continueDepth);
        f.emitEnd(); // loop
        this.cfDepth--;
        f.emitEnd(); // block
        this.cfDepth--;
        this.breakDepths.pop();
        this.continueDepths.pop();
        this.loopDepth--;
        f.emitI32Const(0);
        return;
      }
    } else if (pat.nd == ND_IDENT_PAT) {
      // while let x = expr — always true, bind x in body scope
      const prevScope = this.scope;
      this.scope = new Scope(prevScope);
      const name = (pat as IdentPat).name;
      const local = f.addLocal(WT_I32);
      this.scope.define(name, local, I32_TY);
      f.emitLocalGet(scrLocal);
      f.emitLocalSet(local);
      this.genBlock(wl.body, false);
      this.scope = prevScope;
      f.emitBr(this.cfDepth - continueDepth);
      f.emitEnd();
      this.cfDepth--;
      f.emitEnd();
      this.cfDepth--;
      this.breakDepths.pop();
      this.continueDepths.pop();
      this.loopDepth--;
      f.emitI32Const(0);
      return;
    }

    if (emittedCond) {
      f.emitI32Eqz();
      f.emitBrIf(this.cfDepth - breakDepth); // break if pattern doesn't match
    } else {
      // No condition was emitted — break to avoid infinite loop
      f.emitBr(this.cfDepth - breakDepth);
    }

    this.genBlock(wl.body, false);

    f.emitBr(this.cfDepth - continueDepth);
    f.emitEnd();
    this.cfDepth--;
    f.emitEnd();
    this.cfDepth--;

    this.breakDepths.pop();
    this.continueDepths.pop();
    this.breakLabels.pop();
    this.continueLabels.pop();
    this.loopDepth--;
    f.emitI32Const(0);
  }

  // ── For ─────────────────────────────────────────────────────────────────

  private genFor(_for: ForExpr): void {
    const f = this.curFunc!;

    // Check for collection iteration: for x in vec_or_array
    if (_for.iter.nd != ND_RANGE_EXPR) {
      // Handle vec.iter() — desugar to by-reference iteration over the vec
      if (_for.iter.nd == ND_METHOD_EXPR) {
        const iterMc = _for.iter as MethodCallExpr;
        if (iterMc.method == "iter" && iterMc.args.length == 0) {
          let vecTy = this.inferExprType(iterMc.receiver);
          if (vecTy.kind == TY_REF) vecTy = (vecTy as RefTy).inner;
          if (vecTy.kind == TY_VEC || vecTy.kind == TY_ARRAY || vecTy.kind == TY_SLICE) {
            // Rewrite: evaluate the receiver as the collection, iterate by-ref
            const saved = _for.iter;
            _for.iter = iterMc.receiver;
            this.genForCollection(_for, vecTy, true);
            _for.iter = saved;
            return;
          }
        }
      }
      let collTy = this.inferExprType(_for.iter);
      let iterByRef = false;
      if (collTy.kind == TY_REF) {
        const inner = (collTy as RefTy).inner;
        if (inner.kind == TY_VEC) {
          iterByRef = true;
        }
        collTy = inner;
      }
      if (collTy.kind == TY_VEC || collTy.kind == TY_ARRAY || collTy.kind == TY_SLICE) {
        this.genForCollection(_for, collTy, iterByRef);
        return;
      }
      this.errors.push("for loops only support range and collection iterators");
      f.emitI32Const(0);
      return;
    }

    const range = _for.iter as RangeExpr;
    // Get loop variable name from pattern
    let varName = "_";
    if (_for.pat.nd == ND_IDENT_PAT) {
      varName = (_for.pat as IdentPat).name;
    }

    // Evaluate lo and hi, store in locals
    const loLocal = f.addLocal(WT_I32);
    const hiLocal = f.addLocal(WT_I32);
    const iterLocal = f.addLocal(WT_I32);

    if (range.lo != null) {
      this.genExpr(range.lo!);
    } else {
      f.emitI32Const(0);
    }
    f.emitLocalSet(loLocal);
    f.emitLocalGet(loLocal);
    f.emitLocalSet(iterLocal);

    if (range.hi != null) {
      this.genExpr(range.hi!);
    } else {
      f.emitI32Const(0);
    }
    f.emitLocalSet(hiLocal);

    // block { loop { if iter >= hi break; body; iter += 1; br loop } }
    f.emitBlock(WT_VOID);
    this.cfDepth++;
    const breakDepth = this.cfDepth;
    f.emitLoop(WT_VOID);
    this.cfDepth++;
    const continueDepth = this.cfDepth;
    this.loopDepth++;
    this.breakDepths.push(breakDepth);
    this.continueDepths.push(continueDepth);
    this.breakLabels.push(_for.label);
    this.continueLabels.push(_for.label);

    // Check: iter < hi (or iter <= hi for inclusive)
    f.emitLocalGet(iterLocal);
    f.emitLocalGet(hiLocal);
    if (range.inclusive) {
      f.emitOp(0x4A); // i32.gt_s — if iter > hi, break
    } else {
      f.emitOp(0x4E); // i32.ge_s — if iter >= hi, break
    }
    f.emitBrIf(this.cfDepth - breakDepth);

    // Bind loop variable in a new scope
    const prevScope = this.scope;
    this.scope = new Scope(prevScope);
    this.scope.define(varName, iterLocal, I32_TY);

    // Generate body
    this.genBlock(_for.body, false);

    this.scope = prevScope;

    // Increment iterator
    f.emitLocalGet(iterLocal);
    f.emitI32Const(1);
    f.emitI32Add();
    f.emitLocalSet(iterLocal);

    f.emitBr(this.cfDepth - continueDepth); // loop back
    f.emitEnd(); // end loop
    this.cfDepth--;
    f.emitEnd(); // end block
    this.cfDepth--;

    this.breakDepths.pop();
    this.continueDepths.pop();
    this.breakLabels.pop();
    this.continueLabels.pop();
    this.loopDepth--;

    // For produces unit
    f.emitI32Const(0);
  }

  private genForCollection(_for: ForExpr, collTy: Ty, iterByRef: bool = false): void {
    const f = this.curFunc!;

    let varName = "_";
    if (_for.pat.nd == ND_IDENT_PAT) {
      varName = (_for.pat as IdentPat).name;
    }

    // Evaluate collection once
    this.genExpr(_for.iter);
    const collLocal = f.addLocal(WT_I32);
    f.emitLocalSet(collLocal);

    // Get length
    const lenLocal = f.addLocal(WT_I32);
    if (collTy.kind == TY_VEC) {
      f.emitLocalGet(collLocal);
      f.emitI32Load(2, 4); // Vec header: len at offset 4
    } else if (collTy.kind == TY_SLICE) {
      f.emitLocalGet(collLocal);
      f.emitI32Load(2, 4); // Slice fat ptr: len at offset 4
    } else {
      // Array: compile-time length
      const at = collTy as ArrayTy;
      f.emitI32Const(at.len);
    }
    f.emitLocalSet(lenLocal);

    // Index variable
    const idxLocal = f.addLocal(WT_I32);
    f.emitI32Const(0);
    f.emitLocalSet(idxLocal);

    // block { loop { if idx >= len break; elem = coll[idx]; body; idx += 1; br loop } }
    f.emitBlock(WT_VOID);
    this.cfDepth++;
    const breakDepth = this.cfDepth;
    f.emitLoop(WT_VOID);
    this.cfDepth++;
    const continueDepth = this.cfDepth;
    this.loopDepth++;
    this.breakDepths.push(breakDepth);
    this.continueDepths.push(continueDepth);
    this.breakLabels.push(_for.label);
    this.continueLabels.push(_for.label);

    // Check: idx >= len → break
    f.emitLocalGet(idxLocal);
    f.emitLocalGet(lenLocal);
    f.emitOp(0x4E); // i32.ge_s
    f.emitBrIf(this.cfDepth - breakDepth);

    // Load element (or element address if iterating by reference)
    const elemLocal = f.addLocal(WT_I32);
    if (collTy.kind == TY_VEC || collTy.kind == TY_SLICE) {
      // data_ptr + idx * 4 (both Vec and Slice have data_ptr at offset 0)
      f.emitLocalGet(collLocal);
      f.emitI32Load(2, 0); // data_ptr
      f.emitLocalGet(idxLocal);
      f.emitI32Const(4);
      f.emitI32Mul();
      f.emitI32Add();
      if (!iterByRef) f.emitI32Load(2, 0);
    } else {
      // Array base + idx * 4
      f.emitLocalGet(collLocal);
      f.emitLocalGet(idxLocal);
      f.emitI32Const(4);
      f.emitI32Mul();
      f.emitI32Add();
      if (!iterByRef) f.emitI32Load(2, 0);
    }
    f.emitLocalSet(elemLocal);

    // Bind loop variable
    const prevScope = this.scope;
    this.scope = new Scope(prevScope);
    const elemTy: Ty = iterByRef ? new RefTy(I32_TY, false) : I32_TY;
    this.scope.define(varName, elemLocal, elemTy);
    // Mark value-vars so *i is a no-op when iterator yields values (e.g., for i in &array)
    if (!iterByRef && _for.iter.nd == ND_REF_EXPR && varName != "_") {
      this.forLoopValueVars.add(varName);
    }

    // Generate body
    this.genBlock(_for.body, false);

    this.scope = prevScope;
    if (varName != "_") this.forLoopValueVars.delete(varName);

    // Increment index
    f.emitLocalGet(idxLocal);
    f.emitI32Const(1);
    f.emitI32Add();
    f.emitLocalSet(idxLocal);

    f.emitBr(this.cfDepth - continueDepth);
    f.emitEnd(); // end loop
    this.cfDepth--;
    f.emitEnd(); // end block
    this.cfDepth--;

    this.breakDepths.pop();
    this.continueDepths.pop();
    this.breakLabels.pop();
    this.continueLabels.pop();
    this.loopDepth--;

    f.emitI32Const(0);
  }

  // ── Return ──────────────────────────────────────────────────────────────

  private genReturn(ret: ReturnExpr): void {
    if (ret.value != null) {
      this.genExpr(ret.value!);
    }
    this.curFunc!.emitReturn();
    // After return, stack is polymorphic; push unit for dead-code safety
    this.curFunc!.emitI32Const(0);
  }

  // ── Break / Continue ────────────────────────────────────────────────────

  private genBreak(brk: BreakExpr): void {
    if (this.breakDepths.length > 0) {
      if (brk.value != null) {
        this.genExpr(brk.value!);
      } else {
        this.curFunc!.emitI32Const(0);
      }
      let targetIdx = this.breakDepths.length - 1;
      if (brk.label != "") {
        // Find the loop with matching label
        for (let i = this.breakLabels.length - 1; i >= 0; i--) {
          if (this.breakLabels[i] == brk.label) {
            targetIdx = i;
            break;
          }
        }
      }
      const target = this.breakDepths[targetIdx];
      this.curFunc!.emitBr(this.cfDepth - target);
    }
    this.curFunc!.emitI32Const(0);
  }

  private genContinue(cont: ContinueExpr): void {
    if (this.continueDepths.length > 0) {
      let targetIdx = this.continueDepths.length - 1;
      if (cont.label != "") {
        // Find the loop with matching label
        for (let i = this.continueLabels.length - 1; i >= 0; i--) {
          if (this.continueLabels[i] == cont.label) {
            targetIdx = i;
            break;
          }
        }
      }
      const target = this.continueDepths[targetIdx];
      this.curFunc!.emitBr(this.cfDepth - target);
    }
    this.curFunc!.emitI32Const(0);
  }

  // ── Assignment ──────────────────────────────────────────────────────────

  private genAssign(assign: AssignExpr): void {
    // *ptr = val → store through reference
    if (assign.lhs.nd == ND_UNARY_EXPR) {
      const un = assign.lhs as UnaryExpr;
      if (un.op == UOP_DEREF) {
        this.genExpr(un.operand);  // pointer address
        this.genExpr(assign.rhs);  // value
        this.curFunc!.emitI32Store(2, 0);
        this.curFunc!.emitI32Const(0);
        return;
      }
    }
    if (assign.lhs.nd == ND_IDENT_EXPR) {
      const name = (assign.lhs as IdentExpr).name;
      if (this.promotedLocals.has(name)) {
        // Variable promoted to memory — store through heap pointer
        this.curFunc!.emitLocalGet(this.promotedLocals.get(name));
        this.genExpr(assign.rhs);
        this.curFunc!.emitI32Store(2, 0);
      } else {
        this.genExpr(assign.rhs);
        const local = this.scope.lookup(name);
        if (local != null) {
          this.curFunc!.emitLocalSet(local!.wasmIdx);
        } else if (this.statics.has(name)) {
          this.curFunc!.emitGlobalSet(this.statics.get(name));
        }
      }
    } else if (assign.lhs.nd == ND_FIELD_EXPR) {
      const fe = assign.lhs as FieldExpr;
      const sd = this.resolveFieldStructDef(fe.object);
      // Emit: mem[base + offset] = rhs
      this.genExpr(fe.object); // base pointer
      this.genExpr(assign.rhs); // value
      if (sd != null) {
        for (let i = 0; i < sd!.fields.length; i++) {
          if (sd!.fields[i].name == fe.field) {
            this.emitTypedStore(this.curFunc!, sd!.fields[i].ty, 2, sd!.fields[i].offset);
            break;
          }
        }
      }
    } else if (assign.lhs.nd == ND_INDEX_EXPR) {
      const ie = assign.lhs as IndexExpr;
      // arr[i] = val → store at base + index * 4
      this.genExpr(ie.object); // base pointer
      this.genExpr(ie.index);  // index
      this.curFunc!.emitI32Const(4);
      this.curFunc!.emitI32Mul();
      this.curFunc!.emitI32Add(); // address = base + index * 4
      this.genExpr(assign.rhs); // value
      this.curFunc!.emitI32Store(2, 0);
    } else {
      this.genExpr(assign.rhs);
    }
    // Assignment produces unit
    this.curFunc!.emitI32Const(0);
  }

  private genAssignOp(aop: AssignOpExpr): void {
    const f = this.curFunc!;
    // *ptr += val → read-modify-write through pointer
    if (aop.lhs.nd == ND_UNARY_EXPR) {
      const un = aop.lhs as UnaryExpr;
      if (un.op == UOP_DEREF) {
        this.genExpr(un.operand); // pointer address
        const addrLocal = f.addLocal(WT_I32);
        f.emitLocalSet(addrLocal);
        f.emitLocalGet(addrLocal);
        f.emitLocalGet(addrLocal);
        f.emitI32Load(2, 0);     // current value
        this.genExpr(aop.rhs);   // rhs
        this.genBinOp(aop.op);
        f.emitI32Store(2, 0);
        f.emitI32Const(0);
        return;
      }
    }
    if (aop.lhs.nd == ND_IDENT_EXPR) {
      const name = (aop.lhs as IdentExpr).name;
      if (this.promotedLocals.has(name)) {
        // Variable promoted to memory — read-modify-write through heap pointer
        const ptrLocal = this.promotedLocals.get(name);
        f.emitLocalGet(ptrLocal);
        f.emitLocalGet(ptrLocal);
        f.emitI32Load(2, 0);
        this.genExpr(aop.rhs);
        this.genBinOp(aop.op);
        f.emitI32Store(2, 0);
      } else {
        const local = this.scope.lookup(name);
        if (local != null) {
          f.emitLocalGet(local!.wasmIdx);
          this.genExpr(aop.rhs);
          this.genBinOp(aop.op, local!.ty);
          f.emitLocalSet(local!.wasmIdx);
        } else if (this.statics.has(name)) {
          const gIdx = this.statics.get(name);
          f.emitGlobalGet(gIdx);
          this.genExpr(aop.rhs);
          this.genBinOp(aop.op);
          f.emitGlobalSet(gIdx);
        }
      }
    } else if (aop.lhs.nd == ND_INDEX_EXPR) {
      // arr[i] += val → addr = base + i*4; mem[addr] = mem[addr] op rhs
      const ie = aop.lhs as IndexExpr;
      this.genExpr(ie.object);
      this.genExpr(ie.index);
      f.emitI32Const(4);
      f.emitI32Mul();
      f.emitI32Add();
      const addrLocal = f.addLocal(WT_I32);
      f.emitLocalSet(addrLocal);
      f.emitLocalGet(addrLocal);
      f.emitLocalGet(addrLocal);
      f.emitI32Load(2, 0);
      this.genExpr(aop.rhs);
      this.genBinOp(aop.op);
      f.emitI32Store(2, 0);
    } else if (aop.lhs.nd == ND_FIELD_EXPR) {
      // s.field += val → addr = base; mem[addr+off] = mem[addr+off] op rhs
      const fe = aop.lhs as FieldExpr;
      const sd = this.resolveFieldStructDef(fe.object);
      if (sd != null) {
        for (let i = 0; i < sd!.fields.length; i++) {
          if (sd!.fields[i].name == fe.field) {
            const off = sd!.fields[i].offset;
            const fTy = sd!.fields[i].ty;
            this.genExpr(fe.object);
            const baseLocal = f.addLocal(WT_I32);
            f.emitLocalSet(baseLocal);
            f.emitLocalGet(baseLocal);
            f.emitLocalGet(baseLocal);
            this.emitTypedLoad(f, fTy, 2, off);
            this.genExpr(aop.rhs);
            this.genBinOp(aop.op, fTy);
            this.emitTypedStore(f, fTy, 2, off);
            break;
          }
        }
      }
    }
    // Compound assignment produces unit
    f.emitI32Const(0);
  }

  private genBinOp(op: i32, ty: Ty = I32_TY): void {
    const f = this.curFunc!;
    if (this.isF64Ty(ty)) {
      switch (op) {
        case BOP_ADD: f.emitOp(0xA0); break;
        case BOP_SUB: f.emitOp(0xA1); break;
        case BOP_MUL: f.emitOp(0xA2); break;
        case BOP_DIV: f.emitOp(0xA3); break;
      }
    } else if (this.isF32Ty(ty)) {
      switch (op) {
        case BOP_ADD: f.emitOp(0x92); break;
        case BOP_SUB: f.emitOp(0x93); break;
        case BOP_MUL: f.emitOp(0x94); break;
        case BOP_DIV: f.emitOp(0x95); break;
      }
    } else if (this.isI64Ty(ty)) {
      const uns = this.isUnsignedTy(ty);
      switch (op) {
        case BOP_ADD:    f.emitOp(0x7C); break;
        case BOP_SUB:    f.emitOp(0x7D); break;
        case BOP_MUL:    f.emitOp(0x7E); break;
        case BOP_DIV:    f.emitOp(uns ? 0x80 : 0x7F); break;
        case BOP_REM:    f.emitOp(uns ? 0x82 : 0x81); break;
        case BOP_BITAND: f.emitOp(0x83); break;
        case BOP_BITOR:  f.emitOp(0x84); break;
        case BOP_BITXOR: f.emitOp(0x85); break;
        case BOP_SHL:    f.emitOp(0x86); break;
        case BOP_SHR:    f.emitOp(uns ? 0x88 : 0x87); break;
      }
    } else {
      const uns = this.isUnsignedTy(ty);
      switch (op) {
        case BOP_ADD:    f.emitOp(0x6A); break;
        case BOP_SUB:    f.emitOp(0x6B); break;
        case BOP_MUL:    f.emitOp(0x6C); break;
        case BOP_DIV:    f.emitOp(uns ? 0x6E : 0x6D); break;
        case BOP_REM:    f.emitOp(uns ? 0x70 : 0x6F); break;
        case BOP_BITAND: f.emitOp(0x71); break;
        case BOP_BITOR:  f.emitOp(0x72); break;
        case BOP_BITXOR: f.emitOp(0x73); break;
        case BOP_SHL:    f.emitOp(0x74); break;
        case BOP_SHR:    f.emitOp(uns ? 0x76 : 0x75); break;
      }
    }
  }

  // ── Reference ───────────────────────────────────────────────────────────

  private genRef(ref_: RefExpr): void {
    const f = this.curFunc!;
    // Check if we're taking a reference to an array → create a slice fat pointer
    const innerTy = this.inferExprType(ref_.operand);
    if (innerTy.kind == TY_ARRAY) {
      const arrTy = innerTy as ArrayTy;
      // Evaluate array (gets raw data pointer)
      this.genExpr(ref_.operand);
      const dataPtr = f.addLocal(WT_I32);
      f.emitLocalSet(dataPtr);
      // Allocate fat pointer: [data_ptr, len]
      const allocIdx = this.mod.findFunc("__alloc");
      f.emitI32Const(8);
      f.emitCall(allocIdx);
      const fatPtr = f.addLocal(WT_I32);
      f.emitLocalSet(fatPtr);
      f.emitLocalGet(fatPtr);
      f.emitLocalGet(dataPtr);
      f.emitI32Store(2, 0);
      f.emitLocalGet(fatPtr);
      f.emitI32Const(arrTy.len);
      f.emitI32Store(2, 4);
      f.emitLocalGet(fatPtr);
      return;
    }
    // For struct/tuple/enum that are already heap pointers, &x is just the pointer value
    if (innerTy.kind == TY_STRUCT || innerTy.kind == TY_TUPLE ||
        innerTy.kind == TY_ENUM || innerTy.kind == TY_VEC ||
        innerTy.kind == TY_STRING || innerTy.kind == TY_HASHMAP) {
      this.genExpr(ref_.operand);
      return;
    }
    // For primitives (i32, bool, u8, etc): heap-allocate 4 bytes, store value, push address
    const allocIdx = this.mod.findFunc("__alloc");
    this.genExpr(ref_.operand);
    const valTmp = f.addLocal(WT_I32);
    f.emitLocalSet(valTmp);
    f.emitI32Const(4);
    f.emitCall(allocIdx);
    const ptrTmp = f.addLocal(WT_I32);
    f.emitLocalSet(ptrTmp);
    f.emitLocalGet(ptrTmp);
    f.emitLocalGet(valTmp);
    f.emitI32Store(2, 0);
    f.emitLocalGet(ptrTmp);
    // If &mut of a named local, promote it: future reads/writes of that
    // variable go through the heap pointer so mutations via *r are visible.
    if (ref_.isMut && ref_.operand.nd == ND_IDENT_EXPR) {
      const promotedName = (ref_.operand as IdentExpr).name;
      this.promotedLocals.set(promotedName, ptrTmp);
    }
  }

  // ── Data-carrying enum variants ─────────────────────────────────────────

  private findVariantByName(name: string): EnumVariantResult | null {
    for (let ei = 0; ei < this.tyCtx.enums.length; ei++) {
      const ed = this.tyCtx.enums[ei];
      for (let vi = 0; vi < ed.variants.length; vi++) {
        if (ed.variants[vi].name == name && ed.variants[vi].fields.length > 0) {
          return new EnumVariantResult(ed, ed.variants[vi]);
        }
      }
    }
    return null;
  }

  private findUnitVariantByName(name: string): EnumVariantResult | null {
    for (let ei = 0; ei < this.tyCtx.enums.length; ei++) {
      const ed = this.tyCtx.enums[ei];
      for (let vi = 0; vi < ed.variants.length; vi++) {
        if (ed.variants[vi].name == name) {
          return new EnumVariantResult(ed, ed.variants[vi]);
        }
      }
    }
    return null;
  }

  private genEnumVariantAlloc(ed: EnumDef, vd: VariantDef, args: Array<ExprNode>): void {
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");

    // Allocate enum size (tag + data)
    f.emitI32Const(ed.size);
    f.emitCall(allocIdx);
    const ptr = f.addLocal(WT_I32);
    f.emitLocalSet(ptr);

    // Store tag at offset 0
    f.emitLocalGet(ptr);
    f.emitI32Const(vd.tag);
    f.emitI32Store(2, 0);

    // Store fields at their computed offsets
    for (let i = 0; i < args.length && i < vd.fields.length; i++) {
      f.emitLocalGet(ptr);
      this.genExpr(args[i]);
      this.emitTypedStore(f, vd.fields[i].ty, 2, vd.fields[i].offset);
    }

    f.emitLocalGet(ptr);
  }

  // Generate struct-like enum variant: Shape::Circle { radius: 5 }
  private genStructEnumVariant(ed: EnumDef, vd: VariantDef, fields: Array<StructFieldInit>): void {
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");

    f.emitI32Const(ed.size);
    f.emitCall(allocIdx);
    const ptr = f.addLocal(WT_I32);
    f.emitLocalSet(ptr);

    // Store tag at offset 0
    f.emitLocalGet(ptr);
    f.emitI32Const(vd.tag);
    f.emitI32Store(2, 0);

    // Store named fields by matching name to variant field definition
    for (let i = 0; i < fields.length; i++) {
      let fd: FieldDef | null = null;
      for (let j = 0; j < vd.fields.length; j++) {
        if (vd.fields[j].name == fields[i].name) {
          fd = vd.fields[j];
          break;
        }
      }
      if (fd == null && i < vd.fields.length) fd = vd.fields[i]; // fallback: positional
      const off = fd != null ? fd!.offset : 4 + i * 4;
      const fTy = fd != null ? fd!.ty : I32_TY;
      f.emitLocalGet(ptr);
      this.genExpr(fields[i].value);
      this.emitTypedStore(f, fTy, 2, off);
    }

    f.emitLocalGet(ptr);
  }

  // ── Vec built-ins ───────────────────────────────────────────────────────

  private genVecNew(): void {
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");
    // Allocate 12-byte header: [data_ptr=0, len=0, cap=0]
    f.emitI32Const(12);
    f.emitCall(allocIdx);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);
    f.emitLocalGet(hdr);
    f.emitI32Const(0);
    f.emitI32Store(2, 0);
    f.emitLocalGet(hdr);
    f.emitI32Const(0);
    f.emitI32Store(2, 4);
    f.emitLocalGet(hdr);
    f.emitI32Const(0);
    f.emitI32Store(2, 8);
    f.emitLocalGet(hdr);
  }

  private genVecPush(receiver: ExprNode, arg: ExprNode): void {
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");

    // Load Vec header pointer
    this.genExpr(receiver);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);

    // Evaluate the value to push
    this.genExpr(arg);
    const val = f.addLocal(WT_I32);
    f.emitLocalSet(val);

    // Load current len and cap
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 4);
    const curLen = f.addLocal(WT_I32);
    f.emitLocalSet(curLen);

    f.emitLocalGet(hdr);
    f.emitI32Load(2, 8);
    const curCap = f.addLocal(WT_I32);
    f.emitLocalSet(curCap);

    // If len >= cap, grow
    f.emitLocalGet(curLen);
    f.emitLocalGet(curCap);
    f.emitOp(0x4E); // i32.ge_s
    f.emitIf(WT_VOID);

    // new_cap = max(curCap * 2, 4)
    f.emitLocalGet(curCap);
    f.emitI32Const(2);
    f.emitI32Mul();
    const newCap = f.addLocal(WT_I32);
    f.emitLocalSet(newCap);

    f.emitLocalGet(newCap);
    f.emitI32Const(4);
    f.emitOp(0x48); // i32.lt_s
    f.emitIf(WT_VOID);
    f.emitI32Const(4);
    f.emitLocalSet(newCap);
    f.emitEnd();

    // Allocate new buffer (newCap * 4 bytes)
    f.emitLocalGet(newCap);
    f.emitI32Const(4);
    f.emitI32Mul();
    f.emitCall(allocIdx);
    const newBuf = f.addLocal(WT_I32);
    f.emitLocalSet(newBuf);

    // Copy old data
    f.emitLocalGet(newBuf);
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 0);
    f.emitLocalGet(curLen);
    f.emitI32Const(4);
    f.emitI32Mul();
    f.emitMemCopy();

    // Update header
    f.emitLocalGet(hdr);
    f.emitLocalGet(newBuf);
    f.emitI32Store(2, 0);
    f.emitLocalGet(hdr);
    f.emitLocalGet(newCap);
    f.emitI32Store(2, 8);

    f.emitEnd(); // end if grow

    // Store value at data_ptr + len * 4
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 0);
    f.emitLocalGet(curLen);
    f.emitI32Const(4);
    f.emitI32Mul();
    f.emitI32Add();
    f.emitLocalGet(val);
    f.emitI32Store(2, 0);

    // Update len
    f.emitLocalGet(hdr);
    f.emitLocalGet(curLen);
    f.emitI32Const(1);
    f.emitI32Add();
    f.emitI32Store(2, 4);

    // push returns unit
    f.emitI32Const(0);
  }

  private genVecPop(receiver: ExprNode): void {
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");

    // Load Vec header
    this.genExpr(receiver);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);

    // Load len
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 4);
    const len = f.addLocal(WT_I32);
    f.emitLocalSet(len);

    // Allocate Option [tag, value] — 8 bytes
    f.emitI32Const(8);
    if (allocIdx >= 0) f.emitCall(allocIdx);
    const opt = f.addLocal(WT_I32);
    f.emitLocalSet(opt);

    // If len == 0, return None (tag=0)
    f.emitLocalGet(len);
    f.emitI32Const(0);
    f.emitI32Eq();
    f.emitIf(WT_VOID);
    // tag=0 (None), value=0 — already zeroed by alloc
    f.emitLocalGet(opt);
    f.emitI32Const(0);
    f.emitI32Store(2, 0);
    f.emitElse();

    // Decrement len
    f.emitLocalGet(hdr);
    f.emitLocalGet(len);
    f.emitI32Const(1);
    f.emitI32Sub();
    f.emitI32Store(2, 4);

    // Load element at data_ptr + (len-1) * 4
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 0); // data_ptr
    f.emitLocalGet(len);
    f.emitI32Const(1);
    f.emitI32Sub();
    f.emitI32Const(4);
    f.emitI32Mul();
    f.emitI32Add();
    f.emitI32Load(2, 0);
    const elem = f.addLocal(WT_I32);
    f.emitLocalSet(elem);

    // Store Some: tag=1, value=elem
    f.emitLocalGet(opt);
    f.emitI32Const(1);
    f.emitI32Store(2, 0);
    f.emitLocalGet(opt);
    f.emitLocalGet(elem);
    f.emitI32Store(2, 4);

    f.emitEnd();

    // Push the Option pointer
    f.emitLocalGet(opt);
  }

  // Check if mc is vec.iter().{for_each|map|filter|fold}(...)
  private isVecIterChain(mc: MethodCallExpr): bool {
    if (mc.method != "for_each" && mc.method != "map" && mc.method != "filter" && mc.method != "fold") return false;
    // Receiver must be .iter() on a Vec
    if (mc.receiver.nd != ND_METHOD_EXPR) return false;
    const iterCall = mc.receiver as MethodCallExpr;
    if (iterCall.method != "iter") return false;
    const vecTy = this.inferExprType(iterCall.receiver);
    const inner = vecTy.kind == TY_REF ? (vecTy as RefTy).inner : vecTy;
    return inner.kind == TY_VEC;
  }

  // Extract the Vec expression from vec.iter().method(...)
  private getVecFromIterChain(mc: MethodCallExpr): ExprNode {
    return (mc.receiver as MethodCallExpr).receiver;
  }

  // Generate: vec.iter().for_each(|x| ...) or vec.iter().fold(init, |acc, x| ...)
  private genVecIterChain(mc: MethodCallExpr): void {
    const f = this.curFunc!;
    const vecExpr = this.getVecFromIterChain(mc);

    // Load Vec header: [data_ptr, len, cap]
    this.genExpr(vecExpr);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);

    const dataPtr = f.addLocal(WT_I32);
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 0);
    f.emitLocalSet(dataPtr);

    const len = f.addLocal(WT_I32);
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 4);
    f.emitLocalSet(len);

    if (mc.method == "for_each" && mc.args.length == 1 && mc.args[0].nd == ND_CLOSURE_EXPR) {
      // for_each: inline the closure body for each element
      const cl = mc.args[0] as ClosureExpr;
      const paramName = cl.params.length > 0 ? this.patName(cl.params[0].pat) : "_";

      const idx = f.addLocal(WT_I32);
      f.emitI32Const(0);
      f.emitLocalSet(idx);

      f.emitBlock(WT_VOID);
      f.emitLoop(WT_VOID);
      // if idx >= len, break
      f.emitLocalGet(idx);
      f.emitLocalGet(len);
      f.emitOp(0x4E); // i32.ge_s
      f.emitBrIf(1);
      // Compute element address: data_ptr + idx * 4
      f.emitLocalGet(dataPtr);
      f.emitLocalGet(idx);
      f.emitI32Const(4);
      f.emitI32Mul();
      f.emitI32Add();
      // Bind closure param to element address (by-ref since iter())
      const elemLocal = f.addLocal(WT_I32);
      f.emitLocalSet(elemLocal);
      const prevScope = this.scope;
      this.scope = new Scope(this.scope);
      this.scope.define(paramName, elemLocal, I32_TY);
      // Execute closure body
      this.genExpr(cl.body);
      // Drop any value left on stack from body
      if (cl.body.nd != ND_BLOCK_EXPR || (cl.body as BlockExpr).tailExpr != null) {
        // body might produce a value; drop it
      }
      this.scope = prevScope;
      // Increment
      f.emitLocalGet(idx);
      f.emitI32Const(1);
      f.emitI32Add();
      f.emitLocalSet(idx);
      f.emitBr(0);
      f.emitEnd(); // loop
      f.emitEnd(); // block
      f.emitI32Const(0); // unit
      return;
    }

    if (mc.method == "fold" && mc.args.length == 2) {
      // fold(init, |acc, x| ...)
      this.genExpr(mc.args[0]); // init
      const acc = f.addLocal(WT_I32);
      f.emitLocalSet(acc);

      this.genExpr(mc.args[1]); // closure
      const closureEnv = f.addLocal(WT_I32);
      f.emitLocalSet(closureEnv);

      const idx = f.addLocal(WT_I32);
      f.emitI32Const(0);
      f.emitLocalSet(idx);

      f.emitBlock(WT_VOID);
      f.emitLoop(WT_VOID);
      f.emitLocalGet(idx);
      f.emitLocalGet(len);
      f.emitOp(0x4E); // i32.ge_s
      f.emitBrIf(1);
      // Load element
      f.emitLocalGet(dataPtr);
      f.emitLocalGet(idx);
      f.emitI32Const(4);
      f.emitI32Mul();
      f.emitI32Add();
      f.emitI32Load(2, 0);
      const elem = f.addLocal(WT_I32);
      f.emitLocalSet(elem);
      // Call closure: (acc, elem, env_ptr) -> i32
      f.emitLocalGet(acc);
      f.emitLocalGet(elem);
      f.emitLocalGet(closureEnv);
      f.emitLocalGet(closureEnv);
      f.emitI32Load(2, 0);
      const foldParams = new Array<i32>();
      foldParams.push(WT_I32); foldParams.push(WT_I32); foldParams.push(WT_I32);
      const foldTypeIdx = this.mod.findTypeIdx(foldParams, WT_I32);
      f.emitCallIndirect(foldTypeIdx);
      f.emitLocalSet(acc);
      // Increment
      f.emitLocalGet(idx);
      f.emitI32Const(1);
      f.emitI32Add();
      f.emitLocalSet(idx);
      f.emitBr(0);
      f.emitEnd(); // loop
      f.emitEnd(); // block
      f.emitLocalGet(acc);
      return;
    }

    // map and filter: these produce iterators, handled via collect
    // If called standalone (without collect), just push unit
    f.emitI32Const(0);
  }

  // Generate: vec.iter().map(|x| ...).collect() or vec.iter().filter(|x| ...).collect()
  private genVecIterCollect(inner: MethodCallExpr): void {
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");
    const vecExpr = this.getVecFromIterChain(inner);

    // Load source Vec
    this.genExpr(vecExpr);
    const srcHdr = f.addLocal(WT_I32);
    f.emitLocalSet(srcHdr);
    const srcData = f.addLocal(WT_I32);
    f.emitLocalGet(srcHdr);
    f.emitI32Load(2, 0);
    f.emitLocalSet(srcData);
    const srcLen = f.addLocal(WT_I32);
    f.emitLocalGet(srcHdr);
    f.emitI32Load(2, 4);
    f.emitLocalSet(srcLen);

    // Evaluate closure
    this.genExpr(inner.args[0]);
    const closureEnv = f.addLocal(WT_I32);
    f.emitLocalSet(closureEnv);

    // Allocate result Vec header
    f.emitI32Const(12);
    f.emitCall(allocIdx);
    const dstHdr = f.addLocal(WT_I32);
    f.emitLocalSet(dstHdr);

    // Allocate result data (srcLen * 4 for map, same capacity for filter)
    f.emitLocalGet(srcLen);
    f.emitI32Const(4);
    f.emitI32Mul();
    f.emitCall(allocIdx);
    const dstData = f.addLocal(WT_I32);
    f.emitLocalSet(dstData);

    // Init dst header
    f.emitLocalGet(dstHdr);
    f.emitLocalGet(dstData);
    f.emitI32Store(2, 0); // data_ptr
    f.emitLocalGet(dstHdr);
    f.emitI32Const(0);
    f.emitI32Store(2, 4); // len = 0
    f.emitLocalGet(dstHdr);
    f.emitLocalGet(srcLen);
    f.emitI32Store(2, 8); // cap = srcLen

    const idx = f.addLocal(WT_I32);
    f.emitI32Const(0);
    f.emitLocalSet(idx);
    const dstLen = f.addLocal(WT_I32);
    f.emitI32Const(0);
    f.emitLocalSet(dstLen);

    if (inner.method == "map") {
      // map: transform each element, store in dst
      f.emitBlock(WT_VOID);
      f.emitLoop(WT_VOID);
      f.emitLocalGet(idx);
      f.emitLocalGet(srcLen);
      f.emitOp(0x4E); // i32.ge_s
      f.emitBrIf(1);
      // Load src element
      f.emitLocalGet(srcData);
      f.emitLocalGet(idx);
      f.emitI32Const(4);
      f.emitI32Mul();
      f.emitI32Add();
      f.emitI32Load(2, 0);
      // Call closure: (elem, env_ptr) -> i32
      f.emitLocalGet(closureEnv);
      f.emitLocalGet(closureEnv);
      f.emitI32Load(2, 0);
      const mapParams = new Array<i32>();
      mapParams.push(WT_I32); mapParams.push(WT_I32);
      const mapTypeIdx = this.mod.findTypeIdx(mapParams, WT_I32);
      f.emitCallIndirect(mapTypeIdx);
      // Store result in dst
      const mapped = f.addLocal(WT_I32);
      f.emitLocalSet(mapped);
      f.emitLocalGet(dstData);
      f.emitLocalGet(dstLen);
      f.emitI32Const(4);
      f.emitI32Mul();
      f.emitI32Add();
      f.emitLocalGet(mapped);
      f.emitI32Store(2, 0);
      f.emitLocalGet(dstLen);
      f.emitI32Const(1);
      f.emitI32Add();
      f.emitLocalSet(dstLen);
      // Increment
      f.emitLocalGet(idx);
      f.emitI32Const(1);
      f.emitI32Add();
      f.emitLocalSet(idx);
      f.emitBr(0);
      f.emitEnd(); // loop
      f.emitEnd(); // block
    } else if (inner.method == "filter") {
      // filter: keep elements where closure returns true
      f.emitBlock(WT_VOID);
      f.emitLoop(WT_VOID);
      f.emitLocalGet(idx);
      f.emitLocalGet(srcLen);
      f.emitOp(0x4E); // i32.ge_s
      f.emitBrIf(1);
      // Load src element
      f.emitLocalGet(srcData);
      f.emitLocalGet(idx);
      f.emitI32Const(4);
      f.emitI32Mul();
      f.emitI32Add();
      f.emitI32Load(2, 0);
      const elem = f.addLocal(WT_I32);
      f.emitLocalSet(elem);
      // Call closure: (elem, env_ptr) -> i32 (bool)
      f.emitLocalGet(elem);
      f.emitLocalGet(closureEnv);
      f.emitLocalGet(closureEnv);
      f.emitI32Load(2, 0);
      const filterParams = new Array<i32>();
      filterParams.push(WT_I32); filterParams.push(WT_I32);
      const filterTypeIdx = this.mod.findTypeIdx(filterParams, WT_I32);
      f.emitCallIndirect(filterTypeIdx);
      // If true, store in dst
      f.emitIf(WT_VOID);
      f.emitLocalGet(dstData);
      f.emitLocalGet(dstLen);
      f.emitI32Const(4);
      f.emitI32Mul();
      f.emitI32Add();
      f.emitLocalGet(elem);
      f.emitI32Store(2, 0);
      f.emitLocalGet(dstLen);
      f.emitI32Const(1);
      f.emitI32Add();
      f.emitLocalSet(dstLen);
      f.emitEnd(); // if
      // Increment
      f.emitLocalGet(idx);
      f.emitI32Const(1);
      f.emitI32Add();
      f.emitLocalSet(idx);
      f.emitBr(0);
      f.emitEnd(); // loop
      f.emitEnd(); // block
    }

    // Update dst len
    f.emitLocalGet(dstHdr);
    f.emitLocalGet(dstLen);
    f.emitI32Store(2, 4);

    // Push dst header pointer as result
    f.emitLocalGet(dstHdr);
  }

  private genVecMacro(mc: MacroCallExpr): void {
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");

    // Parse vec![a, b, c] — split on commas
    const parts = this.splitMacroArgs(mc.tokens);
    const args = parts.args;
    const count = args.length;

    // Allocate header
    f.emitI32Const(12);
    f.emitCall(allocIdx);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);

    // Allocate data buffer
    const cap = count > 0 ? count : 4;
    f.emitI32Const(cap * 4);
    f.emitCall(allocIdx);
    const buf = f.addLocal(WT_I32);
    f.emitLocalSet(buf);

    // Store elements
    for (let i = 0; i < count; i++) {
      f.emitLocalGet(buf);
      this.compileArgExpr(args[i]);
      f.emitI32Store(2, i * 4);
    }

    // Fill header
    f.emitLocalGet(hdr);
    f.emitLocalGet(buf);
    f.emitI32Store(2, 0);
    f.emitLocalGet(hdr);
    f.emitI32Const(count);
    f.emitI32Store(2, 4);
    f.emitLocalGet(hdr);
    f.emitI32Const(cap);
    f.emitI32Store(2, 8);

    f.emitLocalGet(hdr);
  }

  // ── HashMap built-ins ───────────────────────────────────────────────────
  // Layout: header [buckets_ptr, len, cap] (12 bytes)
  // Bucket: [occupied(i32), key(i32), value(i32)] (12 bytes each)
  // Hash: (key & 0x7FFFFFFF) % cap, linear probing

  private genHashMapNew(): void {
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");
    const initCap: i32 = 16;

    // Allocate header
    f.emitI32Const(12);
    f.emitCall(allocIdx);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);

    // Allocate buckets (initCap * 12 bytes, zero-initialized)
    f.emitI32Const(initCap * 12);
    f.emitCall(allocIdx);
    const buckets = f.addLocal(WT_I32);
    f.emitLocalSet(buckets);

    // Zero-fill buckets (memory.fill)
    f.emitLocalGet(buckets);
    f.emitI32Const(0);
    f.emitI32Const(initCap * 12);
    f.emitMemFill();

    // Fill header
    f.emitLocalGet(hdr);
    f.emitLocalGet(buckets);
    f.emitI32Store(2, 0);
    f.emitLocalGet(hdr);
    f.emitI32Const(0);
    f.emitI32Store(2, 4);
    f.emitLocalGet(hdr);
    f.emitI32Const(initCap);
    f.emitI32Store(2, 8);

    f.emitLocalGet(hdr);
  }

  private genHashMapInsert(receiver: ExprNode, keyExpr: ExprNode, valExpr: ExprNode): void {
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");

    // Load header
    this.genExpr(receiver);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);

    // Evaluate key and value
    this.genExpr(keyExpr);
    const key = f.addLocal(WT_I32);
    f.emitLocalSet(key);

    this.genExpr(valExpr);
    const val = f.addLocal(WT_I32);
    f.emitLocalSet(val);

    // Load cap
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 8);
    const cap = f.addLocal(WT_I32);
    f.emitLocalSet(cap);

    // Load buckets_ptr
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 0);
    const bucketsPtr = f.addLocal(WT_I32);
    f.emitLocalSet(bucketsPtr);

    // hash = (key & 0x7FFFFFFF) % cap
    f.emitLocalGet(key);
    f.emitI32Const(0x7FFFFFFF);
    f.emitOp(0x71); // i32.and
    f.emitLocalGet(cap);
    f.emitOp(0x6F); // i32.rem_u
    const idx = f.addLocal(WT_I32);
    f.emitLocalSet(idx);

    // Linear probe: loop until empty slot or matching key
    f.emitBlock(WT_VOID);
    f.emitLoop(WT_VOID);

    // bucket_addr = buckets_ptr + idx * 12
    f.emitLocalGet(bucketsPtr);
    f.emitLocalGet(idx);
    f.emitI32Const(12);
    f.emitI32Mul();
    f.emitI32Add();
    const bucketAddr = f.addLocal(WT_I32);
    f.emitLocalSet(bucketAddr);

    // Check occupied
    f.emitLocalGet(bucketAddr);
    f.emitI32Load(2, 0);
    f.emitI32Const(0);
    f.emitI32Eq();
    f.emitIf(WT_VOID);
    // Empty: store here
    f.emitLocalGet(bucketAddr);
    f.emitI32Const(1);
    f.emitI32Store(2, 0); // occupied = 1
    f.emitLocalGet(bucketAddr);
    f.emitLocalGet(key);
    f.emitI32Store(2, 4); // key
    f.emitLocalGet(bucketAddr);
    f.emitLocalGet(val);
    f.emitI32Store(2, 8); // value
    // Increment len
    f.emitLocalGet(hdr);
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 4);
    f.emitI32Const(1);
    f.emitI32Add();
    f.emitI32Store(2, 4);
    f.emitBr(2); // break outer block
    f.emitEnd();

    // Check if key matches
    f.emitLocalGet(bucketAddr);
    f.emitI32Load(2, 4);
    f.emitLocalGet(key);
    f.emitI32Eq();
    f.emitIf(WT_VOID);
    // Key matches: update value
    f.emitLocalGet(bucketAddr);
    f.emitLocalGet(val);
    f.emitI32Store(2, 8);
    f.emitBr(2); // break outer block
    f.emitEnd();

    // Advance idx = (idx + 1) % cap
    f.emitLocalGet(idx);
    f.emitI32Const(1);
    f.emitI32Add();
    f.emitLocalGet(cap);
    f.emitOp(0x6F); // i32.rem_u
    f.emitLocalSet(idx);

    f.emitBr(0); // continue loop
    f.emitEnd(); // end loop
    f.emitEnd(); // end block

    // insert returns unit
    f.emitI32Const(0);
  }

  private genHashMapGet(receiver: ExprNode, keyExpr: ExprNode): void {
    const f = this.curFunc!;

    this.genExpr(receiver);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);

    this.genExpr(keyExpr);
    const key = f.addLocal(WT_I32);
    f.emitLocalSet(key);

    f.emitLocalGet(hdr);
    f.emitI32Load(2, 8);
    const cap = f.addLocal(WT_I32);
    f.emitLocalSet(cap);

    f.emitLocalGet(hdr);
    f.emitI32Load(2, 0);
    const bucketsPtr = f.addLocal(WT_I32);
    f.emitLocalSet(bucketsPtr);

    // hash
    f.emitLocalGet(key);
    f.emitI32Const(0x7FFFFFFF);
    f.emitOp(0x71); // i32.and
    f.emitLocalGet(cap);
    f.emitOp(0x6F); // i32.rem_u
    const idx = f.addLocal(WT_I32);
    f.emitLocalSet(idx);

    // Result local: 0 = not found, otherwise the value
    const found = f.addLocal(WT_I32);
    f.emitI32Const(0);
    f.emitLocalSet(found);
    const result = f.addLocal(WT_I32);
    f.emitI32Const(0);
    f.emitLocalSet(result);

    // Linear probe
    f.emitBlock(WT_VOID);
    f.emitLoop(WT_VOID);

    f.emitLocalGet(bucketsPtr);
    f.emitLocalGet(idx);
    f.emitI32Const(12);
    f.emitI32Mul();
    f.emitI32Add();
    const bucketAddr = f.addLocal(WT_I32);
    f.emitLocalSet(bucketAddr);

    // If not occupied, key not found → break
    f.emitLocalGet(bucketAddr);
    f.emitI32Load(2, 0);
    f.emitI32Const(0);
    f.emitI32Eq();
    f.emitBrIf(1); // break

    // If key matches → found
    f.emitLocalGet(bucketAddr);
    f.emitI32Load(2, 4);
    f.emitLocalGet(key);
    f.emitI32Eq();
    f.emitIf(WT_VOID);
    f.emitI32Const(1);
    f.emitLocalSet(found);
    f.emitLocalGet(bucketAddr);
    f.emitI32Load(2, 8);
    f.emitLocalSet(result);
    f.emitBr(2); // break
    f.emitEnd();

    // Advance
    f.emitLocalGet(idx);
    f.emitI32Const(1);
    f.emitI32Add();
    f.emitLocalGet(cap);
    f.emitOp(0x6F); // i32.rem_u
    f.emitLocalSet(idx);

    f.emitBr(0); // continue
    f.emitEnd(); // end loop
    f.emitEnd(); // end block

    // Return the value directly (simpler than returning Option for now)
    // In Rust, .get() returns Option<&V>, but we return i32 directly
    f.emitLocalGet(result);
  }

  private genHashMapContainsKey(receiver: ExprNode, keyExpr: ExprNode): void {
    const f = this.curFunc!;

    this.genExpr(receiver);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);

    this.genExpr(keyExpr);
    const key = f.addLocal(WT_I32);
    f.emitLocalSet(key);

    f.emitLocalGet(hdr);
    f.emitI32Load(2, 8);
    const cap = f.addLocal(WT_I32);
    f.emitLocalSet(cap);

    f.emitLocalGet(hdr);
    f.emitI32Load(2, 0);
    const bucketsPtr = f.addLocal(WT_I32);
    f.emitLocalSet(bucketsPtr);

    f.emitLocalGet(key);
    f.emitI32Const(0x7FFFFFFF);
    f.emitOp(0x71); // i32.and
    f.emitLocalGet(cap);
    f.emitOp(0x6F); // i32.rem_u
    const idx = f.addLocal(WT_I32);
    f.emitLocalSet(idx);

    const found = f.addLocal(WT_I32);
    f.emitI32Const(0);
    f.emitLocalSet(found);

    f.emitBlock(WT_VOID);
    f.emitLoop(WT_VOID);

    f.emitLocalGet(bucketsPtr);
    f.emitLocalGet(idx);
    f.emitI32Const(12);
    f.emitI32Mul();
    f.emitI32Add();
    const bucketAddr = f.addLocal(WT_I32);
    f.emitLocalSet(bucketAddr);

    f.emitLocalGet(bucketAddr);
    f.emitI32Load(2, 0);
    f.emitI32Const(0);
    f.emitI32Eq();
    f.emitBrIf(1);

    f.emitLocalGet(bucketAddr);
    f.emitI32Load(2, 4);
    f.emitLocalGet(key);
    f.emitI32Eq();
    f.emitIf(WT_VOID);
    f.emitI32Const(1);
    f.emitLocalSet(found);
    f.emitBr(2);
    f.emitEnd();

    f.emitLocalGet(idx);
    f.emitI32Const(1);
    f.emitI32Add();
    f.emitLocalGet(cap);
    f.emitOp(0x6F);
    f.emitLocalSet(idx);

    f.emitBr(0);
    f.emitEnd();
    f.emitEnd();

    f.emitLocalGet(found);
  }

  private genHashMapRemove(receiver: ExprNode, keyExpr: ExprNode): void {
    const f = this.curFunc!;

    this.genExpr(receiver);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);

    this.genExpr(keyExpr);
    const key = f.addLocal(WT_I32);
    f.emitLocalSet(key);

    f.emitLocalGet(hdr);
    f.emitI32Load(2, 8);
    const cap = f.addLocal(WT_I32);
    f.emitLocalSet(cap);

    f.emitLocalGet(hdr);
    f.emitI32Load(2, 0);
    const bucketsPtr = f.addLocal(WT_I32);
    f.emitLocalSet(bucketsPtr);

    f.emitLocalGet(key);
    f.emitI32Const(0x7FFFFFFF);
    f.emitOp(0x71); // i32.and
    f.emitLocalGet(cap);
    f.emitOp(0x6F); // i32.rem_u
    const idx = f.addLocal(WT_I32);
    f.emitLocalSet(idx);

    const result = f.addLocal(WT_I32);
    f.emitI32Const(0);
    f.emitLocalSet(result);

    f.emitBlock(WT_VOID);
    f.emitLoop(WT_VOID);

    f.emitLocalGet(bucketsPtr);
    f.emitLocalGet(idx);
    f.emitI32Const(12);
    f.emitI32Mul();
    f.emitI32Add();
    const bucketAddr = f.addLocal(WT_I32);
    f.emitLocalSet(bucketAddr);

    // If not occupied → break
    f.emitLocalGet(bucketAddr);
    f.emitI32Load(2, 0);
    f.emitI32Const(0);
    f.emitI32Eq();
    f.emitBrIf(1);

    // If key matches → remove
    f.emitLocalGet(bucketAddr);
    f.emitI32Load(2, 4);
    f.emitLocalGet(key);
    f.emitI32Eq();
    f.emitIf(WT_VOID);
    // Save value
    f.emitLocalGet(bucketAddr);
    f.emitI32Load(2, 8);
    f.emitLocalSet(result);
    // Clear bucket
    f.emitLocalGet(bucketAddr);
    f.emitI32Const(0);
    f.emitI32Store(2, 0);
    // Decrement len
    f.emitLocalGet(hdr);
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 4);
    f.emitI32Const(1);
    f.emitI32Sub();
    f.emitI32Store(2, 4);
    f.emitBr(2);
    f.emitEnd();

    // Advance
    f.emitLocalGet(idx);
    f.emitI32Const(1);
    f.emitI32Add();
    f.emitLocalGet(cap);
    f.emitOp(0x6F);
    f.emitLocalSet(idx);

    f.emitBr(0);
    f.emitEnd();
    f.emitEnd();

    f.emitLocalGet(result);
  }

  // ── Try operator (?) ────────────────────────────────────────────────────

  private genTryExpr(tryExpr: TryExpr): void {
    const f = this.curFunc!;

    // Evaluate the operand — should be an enum (Result/Option) pointer
    const operandTy = this.inferExprType(tryExpr.operand);
    this.genExpr(tryExpr.operand);
    const ptr = f.addLocal(WT_I32);
    f.emitLocalSet(ptr);

    if (operandTy.kind == TY_ENUM) {
      const eTy = operandTy as EnumTy;
      if (eTy.defId >= 0 && eTy.defId < this.tyCtx.enums.length) {
        const ed = this.tyCtx.enums[eTy.defId];

        // Find the "success" tag (Ok or Some)
        let successTag: i32 = -1;
        for (let vi = 0; vi < ed.variants.length; vi++) {
          if (ed.variants[vi].name == "Ok" || ed.variants[vi].name == "Some") {
            successTag = ed.variants[vi].tag;
            break;
          }
        }

        if (successTag >= 0 && ed.size > 4) {
          // Load tag
          f.emitLocalGet(ptr);
          f.emitI32Load(2, 0);
          f.emitI32Const(successTag);
          f.emitI32Eq();
          f.emitIf(WT_I32);
          // Success: extract payload at offset 4
          f.emitLocalGet(ptr);
          f.emitI32Load(2, 4);
          f.emitElse();
          // Error/None: return the original pointer early
          f.emitLocalGet(ptr);
          f.emitReturn();
          f.emitI32Const(0); // unreachable but needed for validation
          f.emitEnd();
          return;
        }
      }
    }

    // Fallback: just return the value as-is
    f.emitLocalGet(ptr);
  }

  // ── Box built-in ─────────────────────────────────────────────────────

  private genBoxNew(arg: ExprNode): void {
    const f = this.curFunc!;
    const innerTy = this.inferExprType(arg);
    // For struct/tuple/enum that are already heap pointers, Box is just the pointer
    if (innerTy.kind == TY_STRUCT || innerTy.kind == TY_TUPLE ||
        innerTy.kind == TY_ENUM || innerTy.kind == TY_VEC ||
        innerTy.kind == TY_STRING || innerTy.kind == TY_HASHMAP) {
      this.genExpr(arg);
      return;
    }
    // For primitives: allocate 4 bytes, store value, push pointer
    const allocIdx = this.mod.findFunc("__alloc");
    this.genExpr(arg);
    const valTmp = f.addLocal(WT_I32);
    f.emitLocalSet(valTmp);
    f.emitI32Const(4);
    f.emitCall(allocIdx);
    const ptrTmp = f.addLocal(WT_I32);
    f.emitLocalSet(ptrTmp);
    f.emitLocalGet(ptrTmp);
    f.emitLocalGet(valTmp);
    f.emitI32Store(2, 0);
    f.emitLocalGet(ptrTmp);
  }

  // ── String built-ins ────────────────────────────────────────────────────

  private genStringNew(): void {
    // Allocate 12-byte header: [data_ptr=0, len=0, cap=0]
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");
    f.emitI32Const(12);
    f.emitCall(allocIdx);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);
    f.emitLocalGet(hdr);
    f.emitI32Const(0);
    f.emitI32Store(2, 0); // data_ptr = 0
    f.emitLocalGet(hdr);
    f.emitI32Const(0);
    f.emitI32Store(2, 4); // len = 0
    f.emitLocalGet(hdr);
    f.emitI32Const(0);
    f.emitI32Store(2, 8); // cap = 0
    f.emitLocalGet(hdr);
  }

  private genStringFrom(arg: ExprNode): void {
    // String::from("literal") or String::from(str_expr)
    // Evaluate arg as &str (fat pointer with ptr, len)
    // Allocate 12-byte header + buffer, copy data
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");

    // Evaluate the &str argument — produces a fat pointer (ptr to [ptr, len])
    this.genExpr(arg);
    const srcFat = f.addLocal(WT_I32);
    f.emitLocalSet(srcFat);

    // Load source ptr and len
    f.emitLocalGet(srcFat);
    f.emitI32Load(2, 0);
    const srcPtr = f.addLocal(WT_I32);
    f.emitLocalSet(srcPtr);

    f.emitLocalGet(srcFat);
    f.emitI32Load(2, 4);
    const srcLen = f.addLocal(WT_I32);
    f.emitLocalSet(srcLen);

    // Allocate header (12 bytes)
    f.emitI32Const(12);
    f.emitCall(allocIdx);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);

    // Allocate data buffer (len bytes)
    f.emitLocalGet(srcLen);
    f.emitCall(allocIdx);
    const buf = f.addLocal(WT_I32);
    f.emitLocalSet(buf);

    // Copy bytes from source to buffer using memory.copy
    f.emitLocalGet(buf);    // dest
    f.emitLocalGet(srcPtr); // src
    f.emitLocalGet(srcLen); // len
    f.emitMemCopy();

    // Fill header
    f.emitLocalGet(hdr);
    f.emitLocalGet(buf);
    f.emitI32Store(2, 0); // data_ptr
    f.emitLocalGet(hdr);
    f.emitLocalGet(srcLen);
    f.emitI32Store(2, 4); // len
    f.emitLocalGet(hdr);
    f.emitLocalGet(srcLen);
    f.emitI32Store(2, 8); // cap = len

    f.emitLocalGet(hdr);
  }

  private genStringPushStr(receiver: ExprNode, arg: ExprNode): void {
    // s.push_str("text") — append bytes to String
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");

    // Load String header pointer
    this.genExpr(receiver);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);

    // Evaluate &str argument
    this.genExpr(arg);
    const srcFat = f.addLocal(WT_I32);
    f.emitLocalSet(srcFat);

    f.emitLocalGet(srcFat);
    f.emitI32Load(2, 0);
    const srcPtr = f.addLocal(WT_I32);
    f.emitLocalSet(srcPtr);

    f.emitLocalGet(srcFat);
    f.emitI32Load(2, 4);
    const srcLen = f.addLocal(WT_I32);
    f.emitLocalSet(srcLen);

    // Load current len and cap
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 4);
    const curLen = f.addLocal(WT_I32);
    f.emitLocalSet(curLen);

    f.emitLocalGet(hdr);
    f.emitI32Load(2, 8);
    const curCap = f.addLocal(WT_I32);
    f.emitLocalSet(curCap);

    // new_len = curLen + srcLen
    f.emitLocalGet(curLen);
    f.emitLocalGet(srcLen);
    f.emitI32Add();
    const newLen = f.addLocal(WT_I32);
    f.emitLocalSet(newLen);

    // If new_len > curCap, reallocate
    f.emitLocalGet(newLen);
    f.emitLocalGet(curCap);
    f.emitOp(0x4A); // i32.gt_s
    f.emitIf(WT_VOID);

    // new_cap = max(new_len, curCap * 2, 16)
    f.emitLocalGet(newLen);
    const newCap = f.addLocal(WT_I32);
    f.emitLocalSet(newCap);
    f.emitLocalGet(curCap);
    f.emitI32Const(2);
    f.emitI32Mul();
    const doubled = f.addLocal(WT_I32);
    f.emitLocalSet(doubled);
    f.emitLocalGet(doubled);
    f.emitLocalGet(newCap);
    f.emitOp(0x4A); // i32.gt_s
    f.emitIf(WT_VOID);
    f.emitLocalGet(doubled);
    f.emitLocalSet(newCap);
    f.emitEnd();
    f.emitLocalGet(newCap);
    f.emitI32Const(16);
    f.emitOp(0x48); // i32.lt_s
    f.emitIf(WT_VOID);
    f.emitI32Const(16);
    f.emitLocalSet(newCap);
    f.emitEnd();

    // Allocate new buffer
    f.emitLocalGet(newCap);
    f.emitCall(allocIdx);
    const newBuf = f.addLocal(WT_I32);
    f.emitLocalSet(newBuf);

    // Copy old data to new buffer
    f.emitLocalGet(newBuf);
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 0); // old data_ptr
    f.emitLocalGet(curLen);
    f.emitMemCopy();

    // Update header
    f.emitLocalGet(hdr);
    f.emitLocalGet(newBuf);
    f.emitI32Store(2, 0); // data_ptr = newBuf
    f.emitLocalGet(hdr);
    f.emitLocalGet(newCap);
    f.emitI32Store(2, 8); // cap = newCap

    f.emitEnd(); // end if realloc

    // Copy src data to data_ptr + curLen
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 0); // data_ptr
    f.emitLocalGet(curLen);
    f.emitI32Add();       // dest = data_ptr + curLen
    f.emitLocalGet(srcPtr);
    f.emitLocalGet(srcLen);
    f.emitMemCopy();

    // Update len
    f.emitLocalGet(hdr);
    f.emitLocalGet(newLen);
    f.emitI32Store(2, 4);

    // push_str returns unit
    f.emitI32Const(0);
  }

  // Load (data_ptr, len) from a string-typed expression into two locals
  private loadStrPtrLen(expr: ExprNode, ty: Ty): Array<i32> {
    const f = this.curFunc!;
    this.genExpr(expr);
    const tmp = f.addLocal(WT_I32);
    f.emitLocalSet(tmp);
    const ptr = f.addLocal(WT_I32);
    const len = f.addLocal(WT_I32);
    // Both String (heap header) and &str (fat pointer) have [ptr, len] at offsets 0 and 4
    f.emitLocalGet(tmp);
    f.emitI32Load(2, 0);
    f.emitLocalSet(ptr);
    f.emitLocalGet(tmp);
    f.emitI32Load(2, 4);
    f.emitLocalSet(len);
    return [ptr, len];
  }

  private genStrStartsWith(receiver: ExprNode, needle: ExprNode, recvTy: Ty): void {
    const f = this.curFunc!;
    const rpl = this.loadStrPtrLen(receiver, recvTy);
    const needleTy = this.inferExprType(needle);
    const npl = this.loadStrPtrLen(needle, needleTy);
    f.emitLocalGet(rpl[0]);
    f.emitLocalGet(rpl[1]);
    f.emitLocalGet(npl[0]);
    f.emitLocalGet(npl[1]);
    f.emitCall(this.mod.findFunc("__str_starts_with"));
  }

  private genStrEndsWith(receiver: ExprNode, needle: ExprNode, recvTy: Ty): void {
    const f = this.curFunc!;
    const rpl = this.loadStrPtrLen(receiver, recvTy);
    const needleTy = this.inferExprType(needle);
    const npl = this.loadStrPtrLen(needle, needleTy);
    f.emitLocalGet(rpl[0]);
    f.emitLocalGet(rpl[1]);
    f.emitLocalGet(npl[0]);
    f.emitLocalGet(npl[1]);
    f.emitCall(this.mod.findFunc("__str_ends_with"));
  }

  private genStrContains(receiver: ExprNode, needle: ExprNode, recvTy: Ty): void {
    const f = this.curFunc!;
    const rpl = this.loadStrPtrLen(receiver, recvTy);
    const needleTy = this.inferExprType(needle);
    const npl = this.loadStrPtrLen(needle, needleTy);
    f.emitLocalGet(rpl[0]);
    f.emitLocalGet(rpl[1]);
    f.emitLocalGet(npl[0]);
    f.emitLocalGet(npl[1]);
    f.emitCall(this.mod.findFunc("__str_contains"));
  }

  // genStringPushBytes: pushes raw bytes to a String header
  // Stack must have: [hdr, srcPtr, srcLen]
  private genStringPushBytes(): void {
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");
    const srcLen = f.addLocal(WT_I32);
    f.emitLocalSet(srcLen);
    const srcPtr = f.addLocal(WT_I32);
    f.emitLocalSet(srcPtr);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);

    f.emitLocalGet(hdr);
    f.emitI32Load(2, 4);
    const curLen = f.addLocal(WT_I32);
    f.emitLocalSet(curLen);

    f.emitLocalGet(hdr);
    f.emitI32Load(2, 8);
    const curCap = f.addLocal(WT_I32);
    f.emitLocalSet(curCap);

    f.emitLocalGet(curLen);
    f.emitLocalGet(srcLen);
    f.emitI32Add();
    const newLen = f.addLocal(WT_I32);
    f.emitLocalSet(newLen);

    // If new_len > curCap, reallocate
    f.emitLocalGet(newLen);
    f.emitLocalGet(curCap);
    f.emitOp(0x4A); // i32.gt_s
    f.emitIf(WT_VOID);

    f.emitLocalGet(newLen);
    const newCap = f.addLocal(WT_I32);
    f.emitLocalSet(newCap);
    f.emitLocalGet(curCap);
    f.emitI32Const(2);
    f.emitI32Mul();
    const doubled = f.addLocal(WT_I32);
    f.emitLocalSet(doubled);
    f.emitLocalGet(doubled);
    f.emitLocalGet(newCap);
    f.emitOp(0x4A);
    f.emitIf(WT_VOID);
    f.emitLocalGet(doubled);
    f.emitLocalSet(newCap);
    f.emitEnd();
    f.emitLocalGet(newCap);
    f.emitI32Const(16);
    f.emitOp(0x48);
    f.emitIf(WT_VOID);
    f.emitI32Const(16);
    f.emitLocalSet(newCap);
    f.emitEnd();

    f.emitLocalGet(newCap);
    f.emitCall(allocIdx);
    const newBuf = f.addLocal(WT_I32);
    f.emitLocalSet(newBuf);

    f.emitLocalGet(newBuf);
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 0);
    f.emitLocalGet(curLen);
    f.emitMemCopy();

    f.emitLocalGet(hdr);
    f.emitLocalGet(newBuf);
    f.emitI32Store(2, 0);
    f.emitLocalGet(hdr);
    f.emitLocalGet(newCap);
    f.emitI32Store(2, 8);

    f.emitEnd();

    // Copy src data
    f.emitLocalGet(hdr);
    f.emitI32Load(2, 0);
    f.emitLocalGet(curLen);
    f.emitI32Add();
    f.emitLocalGet(srcPtr);
    f.emitLocalGet(srcLen);
    f.emitMemCopy();

    f.emitLocalGet(hdr);
    f.emitLocalGet(newLen);
    f.emitI32Store(2, 4);
  }

  // genStringPushStrInline: stack has [hdr, strValue]
  // If isString=true, strValue is a String header; otherwise it's a &str fat pointer
  private genStringPushStrInline(isString: bool): void {
    const f = this.curFunc!;
    const val = f.addLocal(WT_I32);
    f.emitLocalSet(val);
    const hdr = f.addLocal(WT_I32);
    f.emitLocalSet(hdr);

    f.emitLocalGet(hdr);
    f.emitLocalGet(val);
    f.emitI32Load(2, 0); // data_ptr (same layout for both String and &str)
    f.emitLocalGet(val);
    f.emitI32Load(2, 4); // len
    this.genStringPushBytes();
  }

  // ── Constant evaluation ─────────────────────────────────────────────────

  private evalConstI32(expr: ExprNode): i32 {
    if (expr.nd == ND_LIT_EXPR) {
      return i32((expr as LitExpr).intVal);
    }
    if (expr.nd == ND_CAST_EXPR) {
      return this.evalConstI32((expr as CastExpr).expr);
    }
    if (expr.nd == ND_UNARY_EXPR) {
      const un = expr as UnaryExpr;
      if (un.op == UOP_NEG) return -this.evalConstI32(un.operand);
    }
    if (expr.nd == ND_PAREN_EXPR) {
      return this.evalConstI32((expr as ParenExpr).inner);
    }
    // Path expression: X::A — look up enum variant tag
    if (expr.nd == ND_PATH_EXPR) {
      const pe = expr as PathExpr;
      if (pe.segments.length == 2) {
        const enumName = pe.segments[0].name;
        const varName = pe.segments[1].name;
        const ed = this.tyCtx.findEnum(enumName);
        if (ed != null) {
          for (let i = 0; i < ed!.variants.length; i++) {
            if (ed!.variants[i].name == varName) return ed!.variants[i].tag;
          }
        }
      }
    }
    if (expr.nd == ND_IDENT_EXPR) {
      const name = (expr as IdentExpr).name;
      if (this.constants.has(name)) return this.constants.get(name);
    }
    return 0;
  }

  // ── Cast ────────────────────────────────────────────────────────────────

  private genCast(cast: CastExpr): void {
    const srcTy = this.inferExprType(cast.expr);
    // Enum-to-integer cast: extract discriminant tag
    if (srcTy.kind == TY_ENUM) {
      const ed = this.tyCtx.findEnum((srcTy as EnumTy).name);
      this.genExpr(cast.expr);
      if (ed != null && ed!.size > 4) {
        this.curFunc!.emitI32Load(2, 0); // load tag from memory
      }
      // else: for unit-only enums (size<=4), value IS the tag already
      return;
    }
    this.genExpr(cast.expr);
    const targetTy = this.resolveTypeSyntax(cast.ty);
    const f = this.curFunc!;
    const srcW = this.tyToWasm(srcTy);
    const dstW = this.tyToWasm(targetTy);

    // Same WASM type — only narrowing masks needed
    if (srcW == dstW) {
      switch (targetTy.kind) {
        case TY_U8:
          f.emitI32Const(0xFF); f.emitI32And(); break;
        case TY_I8:
          f.emitI32Const(24); f.emitOp(0x74);
          f.emitI32Const(24); f.emitOp(0x75); break;
        case TY_U16:
          f.emitI32Const(0xFFFF); f.emitI32And(); break;
        case TY_I16:
          f.emitI32Const(16); f.emitOp(0x74);
          f.emitI32Const(16); f.emitOp(0x75); break;
        case TY_BOOL:
          f.emitI32Const(0); f.emitOp(0x47); break; // i32.ne
        default: break;
      }
      return;
    }

    // Cross-type conversions
    if (srcW == WT_I32 && dstW == WT_I64) {
      f.emitOp(this.isUnsignedTy(srcTy) ? 0xAD : 0xAC); // i64.extend_i32_u / _s
    } else if (srcW == WT_I64 && dstW == WT_I32) {
      f.emitOp(0xA7); // i32.wrap_i64
    } else if (srcW == WT_I32 && dstW == WT_F32) {
      f.emitOp(this.isUnsignedTy(srcTy) ? 0xB3 : 0xB2); // f32.convert_i32_u / _s
    } else if (srcW == WT_I32 && dstW == WT_F64) {
      f.emitOp(this.isUnsignedTy(srcTy) ? 0xB8 : 0xB7); // f64.convert_i32_u / _s
    } else if (srcW == WT_I64 && dstW == WT_F32) {
      f.emitOp(this.isUnsignedTy(srcTy) ? 0xB5 : 0xB4); // f32.convert_i64_u / _s
    } else if (srcW == WT_I64 && dstW == WT_F64) {
      f.emitOp(this.isUnsignedTy(srcTy) ? 0xBA : 0xB9); // f64.convert_i64_u / _s
    } else if (srcW == WT_F32 && dstW == WT_I32) {
      f.emitOp(this.isUnsignedTy(targetTy) ? 0xA9 : 0xA8); // i32.trunc_f32_u / _s
    } else if (srcW == WT_F64 && dstW == WT_I32) {
      f.emitOp(this.isUnsignedTy(targetTy) ? 0xAB : 0xAA); // i32.trunc_f64_u / _s
    } else if (srcW == WT_F32 && dstW == WT_I64) {
      f.emitOp(this.isUnsignedTy(targetTy) ? 0xAF : 0xAE); // i64.trunc_f32_u / _s
    } else if (srcW == WT_F64 && dstW == WT_I64) {
      f.emitOp(this.isUnsignedTy(targetTy) ? 0xB1 : 0xB0); // i64.trunc_f64_u / _s
    } else if (srcW == WT_F32 && dstW == WT_F64) {
      f.emitOp(0xBB); // f64.promote_f32
    } else if (srcW == WT_F64 && dstW == WT_F32) {
      f.emitOp(0xB6); // f32.demote_f64
    }
  }

  // ── Tuple ───────────────────────────────────────────────────────────────

  private genTuple(tuple: TupleExpr): void {
    const f = this.curFunc!;
    if (tuple.elems.length == 0) {
      f.emitI32Const(0);
      return;
    }
    // Allocate tuple on heap: N * 4 bytes
    const count = tuple.elems.length;
    const allocIdx = this.mod.findFunc("__alloc");
    f.emitI32Const(count * 4);
    if (allocIdx >= 0) f.emitCall(allocIdx);
    const ptrLocal = f.addLocal(WT_I32);
    f.emitLocalSet(ptrLocal);
    for (let i = 0; i < count; i++) {
      f.emitLocalGet(ptrLocal);
      this.genExpr(tuple.elems[i]);
      f.emitI32Store(2, i * 4);
    }
    f.emitLocalGet(ptrLocal);
  }

  // ── Array ───────────────────────────────────────────────────────────────

  private genArray(arr: ArrayExpr): void {
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");

    if (arr.elems.length > 0) {
      // [a, b, c, ...] — allocate and store elements
      const count = arr.elems.length;
      f.emitI32Const(count * 4);
      if (allocIdx >= 0) f.emitCall(allocIdx);
      const ptrLocal = f.addLocal(WT_I32);
      f.emitLocalSet(ptrLocal);
      for (let i = 0; i < count; i++) {
        f.emitLocalGet(ptrLocal);
        this.genExpr(arr.elems[i]);
        f.emitI32Store(2, i * 4);
      }
      f.emitLocalGet(ptrLocal);
    } else if (arr.repeatValue != null && arr.repeatCount != null) {
      // [val; count] — allocate and fill
      // For now, evaluate count as a constant
      const countExpr = arr.repeatCount!;
      let count: i32 = 0;
      if (countExpr.nd == ND_LIT_EXPR) {
        count = i32((countExpr as LitExpr).intVal);
      }
      f.emitI32Const(count * 4);
      if (allocIdx >= 0) f.emitCall(allocIdx);
      const ptrLocal = f.addLocal(WT_I32);
      f.emitLocalSet(ptrLocal);
      for (let i: i32 = 0; i < count; i++) {
        f.emitLocalGet(ptrLocal);
        this.genExpr(arr.repeatValue!);
        f.emitI32Store(2, i * 4);
      }
      f.emitLocalGet(ptrLocal);
    } else {
      f.emitI32Const(0);
    }
  }

  // ── Struct literal ──────────────────────────────────────────────────────

  private genStructLit(se: StructExpr): void {
    const f = this.curFunc!;
    // Find the struct definition
    let structName = "";
    for (let i = 0; i < se.path.length; i++) {
      if (i > 0) structName += "::";
      structName += se.path[i].name;
    }
    const sd = this.tyCtx.findStruct(structName);
    if (sd == null) {
      // Check if it's a struct-like enum variant: Shape::Circle { radius: 5 }
      if (se.path.length >= 2) {
        const enumName = se.path[0].name;
        const variantName = se.path[se.path.length - 1].name;
        const ed = this.tyCtx.findEnum(enumName);
        if (ed != null) {
          for (let vi = 0; vi < ed!.variants.length; vi++) {
            if (ed!.variants[vi].name == variantName) {
              this.genStructEnumVariant(ed!, ed!.variants[vi], se.fields);
              return;
            }
          }
        }
      }
      this.errors.push("unknown struct: " + structName);
      f.emitI32Const(0);
      return;
    }

    // Allocate memory for the struct
    const allocIdx = this.mod.findFunc("__alloc");
    f.emitI32Const(sd!.size);
    if (allocIdx >= 0) {
      f.emitCall(allocIdx);
    }
    // Save pointer in a temp local
    const ptrLocal = f.addLocal(WT_I32);
    f.emitLocalSet(ptrLocal);

    // If there is a ..base expression, copy all fields from base first
    if (se.rest != null) {
      this.genExpr(se.rest!);
      const baseLocal = f.addLocal(WT_I32);
      f.emitLocalSet(baseLocal);
      for (let j = 0; j < sd!.fields.length; j++) {
        f.emitLocalGet(ptrLocal);
        f.emitLocalGet(baseLocal);
        this.emitTypedLoad(f, sd!.fields[j].ty, 2, sd!.fields[j].offset);
        this.emitTypedStore(f, sd!.fields[j].ty, 2, sd!.fields[j].offset);
      }
    }

    // Store each explicitly specified field
    // Build set of explicit field names
    const explicitFields = new Set<string>();
    for (let i = 0; i < se.fields.length; i++) {
      explicitFields.add(se.fields[i].name);
    }

    for (let i = 0; i < se.fields.length; i++) {
      const fi = se.fields[i];
      // Find the field definition
      let fieldDef: FieldDef | null = null;
      for (let j = 0; j < sd!.fields.length; j++) {
        if (sd!.fields[j].name == fi.name) {
          fieldDef = sd!.fields[j];
          break;
        }
      }
      if (fieldDef == null) {
        this.errors.push("unknown field: " + fi.name);
        continue;
      }
      // Store: mem[ptr + offset] = value
      if (fieldDef!.ty.kind == TY_STRUCT) {
        // Struct-typed field: copy contents inline (memcpy)
        const innerSd = this.tyCtx.findStruct((fieldDef!.ty as StructTy).name);
        const innerSize = innerSd != null ? innerSd!.size : 0;
        // Evaluate inner struct expression → pointer to source
        this.genExpr(fi.value);
        const srcLocal = f.addLocal(WT_I32);
        f.emitLocalSet(srcLocal);
        // Copy word by word
        for (let b: i32 = 0; b < innerSize; b += 4) {
          f.emitLocalGet(ptrLocal);
          f.emitLocalGet(srcLocal);
          f.emitI32Load(2, b);
          f.emitI32Store(2, fieldDef!.offset + b);
        }
      } else {
        f.emitLocalGet(ptrLocal);
        this.genExpr(fi.value);
        this.emitTypedStore(f, fieldDef!.ty, 2, fieldDef!.offset);
      }
    }

    // Leave the pointer on stack
    f.emitLocalGet(ptrLocal);
  }

  // ── Tuple struct constructor ────────────────────────────────────────────

  private genTupleStructAlloc(sd: StructDef, args: Array<ExprNode>): void {
    const f = this.curFunc!;
    const allocIdx = this.mod.findFunc("__alloc");
    f.emitI32Const(sd.size);
    if (allocIdx >= 0) f.emitCall(allocIdx);
    const ptrLocal = f.addLocal(WT_I32);
    f.emitLocalSet(ptrLocal);
    for (let i = 0; i < args.length && i < sd.fields.length; i++) {
      f.emitLocalGet(ptrLocal);
      this.genExpr(args[i]);
      this.emitTypedStore(f, sd.fields[i].ty, 2, sd.fields[i].offset);
    }
    f.emitLocalGet(ptrLocal);
  }

  // ── Macro calls ─────────────────────────────────────────────────────────

  // Emit debug printing for {:?} format — prints "StructName { field: val, ... }"
  private emitDebugPrint(argText: string, fd: i32, nwrittenAddr: i32): void {
    const f = this.curFunc!;
    const fdWriteIdx = this.mod.findFunc("fd_write");
    const itoaIdx = this.mod.findFunc("__itoa");

    // Look up struct type for the argument
    const local = this.scope.lookup(argText);
    const sType = local != null ? local!.structType : "";
    const sd = sType != "" ? this.tyCtx.findStruct(sType) : null;

    if (sd != null && local != null) {
      // Print: StructName { field1: val, field2: val }
      this.emitFdWriteStr(sType + " { ", fd, nwrittenAddr);
      for (let fi = 0; fi < sd!.fields.length; fi++) {
        if (fi > 0) this.emitFdWriteStr(", ", fd, nwrittenAddr);
        this.emitFdWriteStr(sd!.fields[fi].name + ": ", fd, nwrittenAddr);
        // Load field value and print as integer
        const iovecAddr = this.allocScratch(8);
        const itoaBuf = this.allocScratch(12);
        f.emitLocalGet(local!.wasmIdx);
        f.emitI32Load(2, sd!.fields[fi].offset);
        if (itoaIdx >= 0) {
          f.emitI32Const(itoaBuf);
          f.emitCall(itoaIdx);
          const lenLocal = f.addLocal(WT_I32);
          f.emitLocalSet(lenLocal);
          f.emitI32Const(iovecAddr);
          f.emitI32Const(itoaBuf);
          f.emitI32Store(2, 0);
          f.emitI32Const(iovecAddr + 4);
          f.emitLocalGet(lenLocal);
          f.emitI32Store(2, 0);
          f.emitI32Const(fd);
          f.emitI32Const(iovecAddr);
          f.emitI32Const(1);
          f.emitI32Const(nwrittenAddr);
          if (fdWriteIdx >= 0) {
            f.emitCall(fdWriteIdx);
            f.emitDrop();
          }
        }
      }
      this.emitFdWriteStr(" }", fd, nwrittenAddr);
    } else {
      // Fallback: print as integer
      const iovecAddr = this.allocScratch(8);
      const itoaBuf = this.allocScratch(12);
      this.compileArgExpr(argText);
      if (itoaIdx >= 0) {
        f.emitI32Const(itoaBuf);
        f.emitCall(itoaIdx);
        const lenLocal = f.addLocal(WT_I32);
        f.emitLocalSet(lenLocal);
        f.emitI32Const(iovecAddr);
        f.emitI32Const(itoaBuf);
        f.emitI32Store(2, 0);
        f.emitI32Const(iovecAddr + 4);
        f.emitLocalGet(lenLocal);
        f.emitI32Store(2, 0);
        f.emitI32Const(fd);
        f.emitI32Const(iovecAddr);
        f.emitI32Const(1);
        f.emitI32Const(nwrittenAddr);
        if (fdWriteIdx >= 0) {
          f.emitCall(fdWriteIdx);
          f.emitDrop();
        }
      }
    }
  }

  // Helper: emit fd_write for a string literal
  private emitFdWriteStr(s: string, fd: i32, nwrittenAddr: i32): void {
    if (s.length == 0) return;
    const f = this.curFunc!;
    const fdWriteIdx = this.mod.findFunc("fd_write");
    const sl = this.internString('"' + s + '"');
    const iovecAddr = this.allocScratch(8);
    f.emitI32Const(iovecAddr);
    f.emitI32Const(sl.offset);
    f.emitI32Store(2, 0);
    f.emitI32Const(iovecAddr + 4);
    f.emitI32Const(sl.len);
    f.emitI32Store(2, 0);
    f.emitI32Const(fd);
    f.emitI32Const(iovecAddr);
    f.emitI32Const(1);
    f.emitI32Const(nwrittenAddr);
    if (fdWriteIdx >= 0) {
      f.emitCall(fdWriteIdx);
      f.emitDrop();
    }
  }

  private genMacroCall(mc: MacroCallExpr): void {
    const f = this.curFunc!;

    if (mc.path == "println" || mc.path == "print" || mc.path == "eprintln" || mc.path == "eprint") {
      const fd = (mc.path == "eprintln" || mc.path == "eprint") ? 2 : 1;
      const addNl = (mc.path == "println" || mc.path == "eprintln");
      const fdWriteIdx = this.mod.findFunc("fd_write");
      const itoaIdx = this.mod.findFunc("__itoa");

      const parts = this.parsePrintTokens(mc.tokens);
      const fmt = parts.formatStr;

      // Split format string on {} placeholders
      const segments = new Array<string>();
      let argSlots = 0;
      let si = 0;
      let segStart = 0;
      while (si < fmt.length) {
        if (si + 3 < fmt.length && fmt.charCodeAt(si) == 123 && fmt.charCodeAt(si + 1) == 58 && fmt.charCodeAt(si + 2) == 63 && fmt.charCodeAt(si + 3) == 125) {
          // Found {:?}
          segments.push(fmt.substring(segStart, si));
          segments.push("{:?}");
          argSlots++;
          si += 4;
          segStart = si;
        } else if (si + 1 < fmt.length && fmt.charCodeAt(si) == 123 && fmt.charCodeAt(si + 1) == 125) {
          // Found {}
          segments.push(fmt.substring(segStart, si));
          segments.push("{}");
          argSlots++;
          si += 2;
          segStart = si;
        } else {
          si++;
        }
      }
      // Remaining literal after last {}
      let tail = fmt.substring(segStart);
      if (addNl) tail += "\\n";
      segments.push(tail);

      // Helper: emit fd_write for a string literal
      const nwrittenAddr = this.allocScratch(4);
      let argIdx = 0;

      for (let seg = 0; seg < segments.length; seg++) {
        const s = segments[seg];
        if (s == "{:?}") {
          // Debug format: print struct fields
          if (argIdx < parts.args.length) {
            const argText = parts.args[argIdx];
            this.emitDebugPrint(argText, fd, nwrittenAddr);
          }
          argIdx++;
        } else if (s == "{}") {
          if (argIdx < parts.args.length) {
            const argText = parts.args[argIdx];
            const isStr = this.isStrArg(argText);
            const iovecAddr = this.allocScratch(8);

            const isBool = this.isBoolArg(argText);
            const isString = this.isStringArg(argText);
            if (isString) {
              // String (heap-backed): load data_ptr and len from header
              this.compileArgExpr(argText);
              const strHdrLocal = f.addLocal(WT_I32);
              f.emitLocalSet(strHdrLocal);
              f.emitI32Const(iovecAddr);
              f.emitLocalGet(strHdrLocal);
              f.emitI32Load(2, 0); // data_ptr
              f.emitI32Store(2, 0);
              f.emitI32Const(iovecAddr + 4);
              f.emitLocalGet(strHdrLocal);
              f.emitI32Load(2, 4); // len
              f.emitI32Store(2, 0);
            } else if (isStr) {
              // String argument: load (ptr, len) from fat pointer
              this.compileArgExpr(argText);
              const strPtrLocal = f.addLocal(WT_I32);
              f.emitLocalSet(strPtrLocal);
              // Build iovec from fat pointer fields
              f.emitI32Const(iovecAddr);
              f.emitLocalGet(strPtrLocal);
              f.emitI32Load(2, 0); // ptr
              f.emitI32Store(2, 0);
              f.emitI32Const(iovecAddr + 4);
              f.emitLocalGet(strPtrLocal);
              f.emitI32Load(2, 4); // len
              f.emitI32Store(2, 0);
            } else if (isBool) {
              // Bool argument: emit "true" or "false"
              const trueStr = this.internString('"true"');
              const falseStr = this.internString('"false"');
              this.compileArgExpr(argText);
              f.emitIf(WT_VOID);
              f.emitI32Const(iovecAddr);
              f.emitI32Const(trueStr.offset);
              f.emitI32Store(2, 0);
              f.emitI32Const(iovecAddr + 4);
              f.emitI32Const(trueStr.len);
              f.emitI32Store(2, 0);
              f.emitElse();
              f.emitI32Const(iovecAddr);
              f.emitI32Const(falseStr.offset);
              f.emitI32Store(2, 0);
              f.emitI32Const(iovecAddr + 4);
              f.emitI32Const(falseStr.len);
              f.emitI32Store(2, 0);
              f.emitEnd();
            } else {
              const argTy = this.inferArgType(argText);
              const ftoaBuf = this.allocScratch(32);
              if (this.isFloatTy(argTy)) {
                // Float argument: format via __ftoa (takes f64)
                const ftoaIdx = this.mod.findFunc("__ftoa");
                this.compileArgExpr(argText);
                if (this.isF32Ty(argTy)) {
                  f.emitOp(0xBB); // f64.promote_f32
                }
                f.emitI32Const(ftoaBuf);
                if (ftoaIdx >= 0) f.emitCall(ftoaIdx);
                const lenLocal = f.addLocal(WT_I32);
                f.emitLocalSet(lenLocal);
                f.emitI32Const(iovecAddr);
                f.emitI32Const(ftoaBuf);
                f.emitI32Store(2, 0);
                f.emitI32Const(iovecAddr + 4);
                f.emitLocalGet(lenLocal);
                f.emitI32Store(2, 0);
              } else if (this.isI64Ty(argTy)) {
                // i64/u64 argument: format via __i64toa
                const i64toaIdx = this.mod.findFunc("__i64toa");
                this.compileArgExpr(argText);
                f.emitI32Const(ftoaBuf);
                if (i64toaIdx >= 0) f.emitCall(i64toaIdx);
                const lenLocal = f.addLocal(WT_I32);
                f.emitLocalSet(lenLocal);
                f.emitI32Const(iovecAddr);
                f.emitI32Const(ftoaBuf);
                f.emitI32Store(2, 0);
                f.emitI32Const(iovecAddr + 4);
                f.emitLocalGet(lenLocal);
                f.emitI32Store(2, 0);
              } else if (itoaIdx >= 0) {
                // Integer argument: format via __itoa
                this.compileArgExpr(argText);
                // Auto-deref Box<primitive> for formatting
                if (this.isBoxPrimitiveArg(argText)) {
                  f.emitI32Load(2, 0);
                }
                f.emitI32Const(ftoaBuf);
                f.emitCall(itoaIdx);
                const lenLocal = f.addLocal(WT_I32);
                f.emitLocalSet(lenLocal);
                f.emitI32Const(iovecAddr);
                f.emitI32Const(ftoaBuf);
                f.emitI32Store(2, 0);
                f.emitI32Const(iovecAddr + 4);
                f.emitLocalGet(lenLocal);
                f.emitI32Store(2, 0);
              }
            }
            // fd_write
            f.emitI32Const(fd);
            f.emitI32Const(iovecAddr);
            f.emitI32Const(1);
            f.emitI32Const(nwrittenAddr);
            if (fdWriteIdx >= 0) {
              f.emitCall(fdWriteIdx);
              f.emitDrop();
            }
          }
          argIdx++;
        } else if (s.length > 0) {
          // Literal segment
          const sl = this.internString('"' + s + '"');
          const iovecAddr = this.allocScratch(8);
          f.emitI32Const(iovecAddr);
          f.emitI32Const(sl.offset);
          f.emitI32Store(2, 0);
          f.emitI32Const(iovecAddr + 4);
          f.emitI32Const(sl.len);
          f.emitI32Store(2, 0);
          f.emitI32Const(fd);
          f.emitI32Const(iovecAddr);
          f.emitI32Const(1);
          f.emitI32Const(nwrittenAddr);
          if (fdWriteIdx >= 0) {
            f.emitCall(fdWriteIdx);
            f.emitDrop();
          }
        }
      }

      // Push unit value so genExpr contract (always leaves one value) is met
      f.emitI32Const(0);
      return;
    }

    if (mc.path == "vec") {
      this.genVecMacro(mc);
      return;
    }

    if (mc.path == "format") {
      // format!(...) — build a heap-backed String
      const parts = this.parsePrintTokens(mc.tokens);
      const fmt = parts.formatStr;
      const allocIdx = this.mod.findFunc("__alloc");
      const itoaIdx = this.mod.findFunc("__itoa");

      // Allocate a String header [data_ptr=0, len=0, cap=0]
      f.emitI32Const(12);
      f.emitCall(allocIdx);
      const strHdr = f.addLocal(WT_I32);
      f.emitLocalSet(strHdr);
      f.emitLocalGet(strHdr);
      f.emitI32Const(0);
      f.emitI32Store(2, 0);
      f.emitLocalGet(strHdr);
      f.emitI32Const(0);
      f.emitI32Store(2, 4);
      f.emitLocalGet(strHdr);
      f.emitI32Const(0);
      f.emitI32Store(2, 8);

      // Split format string on {} placeholders
      const fSegments = new Array<string>();
      let fArgSlots = 0;
      let fsi = 0;
      let fSegStart = 0;
      while (fsi < fmt.length) {
        if (fsi + 1 < fmt.length && fmt.charCodeAt(fsi) == 123 && fmt.charCodeAt(fsi + 1) == 125) {
          fSegments.push(fmt.substring(fSegStart, fsi));
          fSegments.push("{}");
          fArgSlots++;
          fsi += 2;
          fSegStart = fsi;
        } else {
          fsi++;
        }
      }
      fSegments.push(fmt.substring(fSegStart));

      let fArgIdx = 0;
      for (let seg = 0; seg < fSegments.length; seg++) {
        const s = fSegments[seg];
        if (s == "{}") {
          if (fArgIdx < parts.args.length) {
            const argText = parts.args[fArgIdx];
            const isStr = this.isStrArg(argText);
            const isBool = this.isBoolArg(argText);
            const isString = this.isStringArg(argText);
            if (isStr || isString) {
              // push_str with &str or String content
              f.emitLocalGet(strHdr);
              this.compileArgExpr(argText);
              this.genStringPushStrInline(isString);
            } else if (isBool) {
              const trueStr = this.internString('"true"');
              const falseStr = this.internString('"false"');
              this.compileArgExpr(argText);
              f.emitIf(WT_VOID);
              f.emitLocalGet(strHdr);
              f.emitI32Const(trueStr.offset);
              f.emitI32Const(trueStr.len);
              this.genStringPushBytes();
              f.emitElse();
              f.emitLocalGet(strHdr);
              f.emitI32Const(falseStr.offset);
              f.emitI32Const(falseStr.len);
              this.genStringPushBytes();
              f.emitEnd();
            } else if (itoaIdx >= 0) {
              // Integer: convert via itoa then push
              const itoaBuf = this.allocScratch(12);
              this.compileArgExpr(argText);
              f.emitI32Const(itoaBuf);
              f.emitCall(itoaIdx);
              const lenLocal = f.addLocal(WT_I32);
              f.emitLocalSet(lenLocal);
              f.emitLocalGet(strHdr);
              f.emitI32Const(itoaBuf);
              f.emitLocalGet(lenLocal);
              this.genStringPushBytes();
            }
            fArgIdx++;
          }
        } else if (s.length > 0) {
          // Literal segment
          const sl = this.internString('"' + s + '"');
          f.emitLocalGet(strHdr);
          f.emitI32Const(sl.offset);
          f.emitI32Const(sl.len);
          this.genStringPushBytes();
        }
      }

      f.emitLocalGet(strHdr);
      return;
    }

    if (mc.path == "panic") {
      // panic!("message") — print message to stderr then exit(1)
      if (mc.tokens.length > 0) {
        // Print message to stderr — strip outer quotes if present
        let raw = mc.tokens;
        if (raw.length >= 2 && raw.charCodeAt(0) == 34 && raw.charCodeAt(raw.length - 1) == 34) {
          raw = raw.substring(1, raw.length - 1);
        }
        const msg = this.unescapeString(raw);
        const sl = this.internString('"' + msg + '\\n"');
        const iovecAddr = this.allocScratch(8);
        const nwrittenAddr = this.allocScratch(4);
        f.emitI32Const(iovecAddr);
        f.emitI32Const(sl.offset);
        f.emitI32Store(2, 0);
        f.emitI32Const(iovecAddr + 4);
        f.emitI32Const(sl.len);
        f.emitI32Store(2, 0);
        f.emitI32Const(2); // stderr
        f.emitI32Const(iovecAddr);
        f.emitI32Const(1);
        f.emitI32Const(nwrittenAddr);
        const fdWriteIdx = this.mod.findFunc("fd_write");
        if (fdWriteIdx >= 0) {
          f.emitCall(fdWriteIdx);
          f.emitDrop();
        }
      }
      f.emitI32Const(1);
      const exitIdx = this.mod.findFunc("proc_exit");
      if (exitIdx >= 0) f.emitCall(exitIdx);
      f.emitUnreachable();
      return;
    }

    if (mc.path == "assert") {
      // assert!(expr) — if !expr { panic }
      if (mc.tokens.length > 0) {
        this.compileArgExpr(mc.tokens);
        f.emitI32Eqz();
        f.emitIf(WT_VOID);
        // Print assertion failure message
        const msg = "assertion failed: " + mc.tokens;
        const sl = this.internString('"' + msg + '\\n"');
        const iovecAddr = this.allocScratch(8);
        const nwrittenAddr = this.allocScratch(4);
        f.emitI32Const(iovecAddr);
        f.emitI32Const(sl.offset);
        f.emitI32Store(2, 0);
        f.emitI32Const(iovecAddr + 4);
        f.emitI32Const(sl.len);
        f.emitI32Store(2, 0);
        f.emitI32Const(2);
        f.emitI32Const(iovecAddr);
        f.emitI32Const(1);
        f.emitI32Const(nwrittenAddr);
        const fdWriteIdx = this.mod.findFunc("fd_write");
        if (fdWriteIdx >= 0) {
          f.emitCall(fdWriteIdx);
          f.emitDrop();
        }
        f.emitI32Const(1);
        const exitIdx = this.mod.findFunc("proc_exit");
        if (exitIdx >= 0) f.emitCall(exitIdx);
        f.emitUnreachable();
        f.emitEnd();
      }
      f.emitI32Const(0);
      return;
    }

    if (mc.path == "assert_eq") {
      // assert_eq!(a, b) — split tokens on ", " and compare
      const parts = this.splitMacroArgs(mc.tokens);
      if (parts.args.length >= 2) {
        const aTy = this.inferArgType(parts.args[0]);
        const isStr = this.isStrArg(parts.args[0]);
        const isString = this.isStringArg(parts.args[0]);
        const isStrB = this.isStrArg(parts.args[1]);
        const isStringB = this.isStringArg(parts.args[1]);
        if (isStr || isString || isStrB || isStringB) {
          // String/&str comparison via __str_eq(aPtr, aLen, bPtr, bLen)
          // Both &str and String compile to a single i32 (fat-pointer / header address)
          // &str fat pointer: [data_ptr @ 0, len @ 4]
          // String header:    [data_ptr @ 0, len @ 4, cap @ 8]
          // So both use the same layout for (ptr, len)
          this.compileArgExpr(parts.args[0]);
          const fp0 = f.addLocal(WT_I32);
          f.emitLocalSet(fp0);
          this.compileArgExpr(parts.args[1]);
          const fp1 = f.addLocal(WT_I32);
          f.emitLocalSet(fp1);
          f.emitLocalGet(fp0);
          f.emitI32Load(2, 0); // aPtr
          f.emitLocalGet(fp0);
          f.emitI32Load(2, 4); // aLen
          f.emitLocalGet(fp1);
          f.emitI32Load(2, 0); // bPtr
          f.emitLocalGet(fp1);
          f.emitI32Load(2, 4); // bLen
          f.emitCall(this.mod.findFunc("__str_eq"));
          f.emitI32Eqz(); // not equal → branch to fail
        } else if (this.isI64Ty(aTy)) {
          this.compileArgExpr(parts.args[0]);
          this.compileArgExpr(parts.args[1]);
          f.emitOp(0x51); // i64.eq
          f.emitI32Eqz(); // not equal → branch to fail
        } else if (this.isF64Ty(aTy)) {
          this.compileArgExpr(parts.args[0]);
          this.compileArgExpr(parts.args[1]);
          f.emitOp(0x61); // f64.eq
          f.emitI32Eqz();
        } else if (this.isF32Ty(aTy)) {
          this.compileArgExpr(parts.args[0]);
          this.compileArgExpr(parts.args[1]);
          f.emitOp(0x5B); // f32.eq
          f.emitI32Eqz();
        } else {
          this.compileArgExpr(parts.args[0]);
          this.compileArgExpr(parts.args[1]);
          f.emitOp(0x47); // i32.ne
        }
        f.emitIf(WT_VOID);
        const msg = "assertion failed: " + parts.args[0] + " == " + parts.args[1];
        const sl = this.internString('"' + msg + '\\n"');
        const iovecAddr = this.allocScratch(8);
        const nwrittenAddr = this.allocScratch(4);
        f.emitI32Const(iovecAddr);
        f.emitI32Const(sl.offset);
        f.emitI32Store(2, 0);
        f.emitI32Const(iovecAddr + 4);
        f.emitI32Const(sl.len);
        f.emitI32Store(2, 0);
        f.emitI32Const(2);
        f.emitI32Const(iovecAddr);
        f.emitI32Const(1);
        f.emitI32Const(nwrittenAddr);
        const fdWriteIdx = this.mod.findFunc("fd_write");
        if (fdWriteIdx >= 0) {
          f.emitCall(fdWriteIdx);
          f.emitDrop();
        }
        f.emitI32Const(1);
        const exitIdx = this.mod.findFunc("proc_exit");
        if (exitIdx >= 0) f.emitCall(exitIdx);
        f.emitUnreachable();
        f.emitEnd();
      }
      f.emitI32Const(0);
      return;
    }

    // Unknown macro — just push 0
    f.emitI32Const(0);
  }

  // ── Monomorphization ────────────────────────────────────────────────────

  private extractCallTypeArgs(call: CallExpr): Array<TypeNode> {
    // Extract explicit type arguments from turbofish: foo::<i32>(x)
    if (call.callee.nd == ND_IDENT_EXPR) return new Array<TypeNode>();
    if (call.callee.nd == ND_PATH_EXPR) {
      const pe = call.callee as PathExpr;
      const lastSeg = pe.segments[pe.segments.length - 1];
      return lastSeg.typeArgs;
    }
    return new Array<TypeNode>();
  }

  private monomorphize(baseName: string, typeArgs: Array<Ty>): string {
    // Build mangled name: identity$i32, pair$i32$bool, etc.
    let mangled = baseName;
    for (let i = 0; i < typeArgs.length; i++) {
      mangled += "$" + this.tyCtx.displayTy(typeArgs[i]);
    }

    // Already generated?
    if (this.monomorphized.has(mangled)) return mangled;

    const genFn = this.genericFns.get(baseName);
    if (genFn == null) return mangled;

    this.monomorphized.add(mangled);

    // Build a type substitution map: generic param name -> concrete Ty
    const subst = new Map<string, Ty>();
    for (let i = 0; i < genFn!.generics.params.length && i < typeArgs.length; i++) {
      subst.set(genFn!.generics.params[i].name, typeArgs[i]);
    }

    // Save full compilation context
    const prevSubst = this.typeSubst;
    const prevFunc = this.curFunc;
    const prevScope = this.scope;
    const prevNextLocal = this.nextLocal;
    const prevCfDepth = this.cfDepth;
    const prevLoopDepth = this.loopDepth;

    this.typeSubst = subst;

    // Generate the monomorphized function with mangled name
    const origName = genFn!.name;
    genFn!.name = mangled;
    // Temporarily clear generics so genFn doesn't skip it
    const origGenerics = genFn!.generics;
    genFn!.generics = new Generics(genFn!.span);
    this.genFn(genFn!);
    genFn!.generics = origGenerics;
    genFn!.name = origName;

    // Restore compilation context
    this.typeSubst = prevSubst;
    this.curFunc = prevFunc;
    this.scope = prevScope;
    this.nextLocal = prevNextLocal;
    this.cfDepth = prevCfDepth;
    this.loopDepth = prevLoopDepth;

    return mangled;
  }

  // ── Type inference ──────────────────────────────────────────────────────

  private inferExprType(expr: ExprNode): Ty {
    if (expr.nd == ND_LIT_EXPR) {
      const lit = expr as LitExpr;
      switch (lit.litKind) {
        case LIT_INT:
          if (lit.suffix == "i64") return I64_TY;
          if (lit.suffix == "u64") return new Ty(TY_U64);
          if (lit.suffix == "u32") return U32_TY;
          if (lit.suffix == "u8")  return U8_TY;
          if (lit.suffix == "usize") return USIZE_TY;
          if (lit.suffix == "isize") return new Ty(TY_ISIZE);
          return I32_TY;
        case LIT_BOOL:  return BOOL_TY;
        case LIT_STR:   return new RefTy(STR_TY, false);
        case LIT_FLOAT:
          if (lit.suffix == "f32") return F32_TY;
          return F64_TY;
        default:        return I32_TY;
      }
    }
    if (expr.nd == ND_IDENT_EXPR) {
      const identName = (expr as IdentExpr).name;
      const local = this.scope.lookup(identName);
      if (local != null) return local!.ty;
      // Check for unqualified enum variant (e.g., None)
      const evrI = this.findUnitVariantByName(identName);
      if (evrI != null) return new EnumTy(evrI!.ed.id, evrI!.ed.name);
      // Check for unit struct (e.g., Dog)
      const usd = this.tyCtx.findStruct(identName);
      if (usd != null) return new StructTy(usd!.id, identName);
    }
    if (expr.nd == ND_CALL_EXPR) {
      const call = expr as CallExpr;
      let calledName = "";
      if (call.callee.nd == ND_IDENT_EXPR) {
        calledName = (call.callee as IdentExpr).name;
      } else if (call.callee.nd == ND_PATH_EXPR) {
        const pe = call.callee as PathExpr;
        for (let i = 0; i < pe.segments.length; i++) {
          if (i > 0) calledName += "::";
          calledName += pe.segments[i].name;
        }
      }
      if (calledName == "String::from" || calledName == "String::new") {
        return STRING_TY;
      }
      if (calledName == "Vec::new") {
        return VEC_TY;
      }
      if (calledName == "Box::new" && call.args.length == 1) {
        return new BoxTy(this.inferExprType(call.args[0]));
      }
      if (calledName == "HashMap::new") {
        return HASHMAP_TY;
      }
      if (calledName != "") {
        // Check if it's an enum variant constructor
        const evr = this.findVariantByName(calledName);
        if (evr != null) return new EnumTy(evr!.ed.id, evr!.ed.name);
        // Also check for unit variant constructors
        const evrUnit = this.findUnitVariantByName(calledName);
        if (evrUnit != null) return new EnumTy(evrUnit!.ed.id, evrUnit!.ed.name);
        // Check qualified variant: Option::Some
        if (call.callee.nd == ND_PATH_EXPR) {
          const pe2 = call.callee as PathExpr;
          if (pe2.segments.length == 2) {
            const ed2 = this.tyCtx.findEnum(pe2.segments[0].name);
            if (ed2 != null) return new EnumTy(ed2!.id, ed2!.name);
          }
        }
        const sig = this.tyCtx.findFn(calledName);
        if (sig != null) return sig!.ret;
      }
    }
    if (expr.nd == ND_PATH_EXPR) {
      const pe = expr as PathExpr;
      if (pe.segments.length == 2) {
        const ed = this.tyCtx.findEnum(pe.segments[0].name);
        if (ed != null) return new EnumTy(ed!.id, pe.segments[0].name);
      }
    }
    if (expr.nd == ND_MACRO_CALL) {
      const mc = expr as MacroCallExpr;
      if (mc.path == "vec") return VEC_TY;
      if (mc.path == "format") return STRING_TY;
    }
    if (expr.nd == ND_ARRAY_EXPR) {
      const ae = expr as ArrayExpr;
      let count: i32;
      if (ae.repeatValue != null && ae.repeatCount != null) {
        if (ae.repeatCount!.nd == ND_LIT_EXPR) {
          count = i32((ae.repeatCount! as LitExpr).intVal);
        } else {
          count = 0;
        }
      } else {
        count = ae.elems.length;
      }
      return new ArrayTy(I32_TY, count);
    }
    if (expr.nd == ND_STRUCT_EXPR) {
      const se = expr as StructExpr;
      let structName = "";
      for (let i = 0; i < se.path.length; i++) {
        if (i > 0) structName += "::";
        structName += se.path[i].name;
      }
      const sd = this.tyCtx.findStruct(structName);
      if (sd != null) return new StructTy(sd!.id, structName);
    }
    if (expr.nd == ND_METHOD_EXPR) {
      const mc = expr as MethodCallExpr;
      let mcRecvTy = this.inferExprType(mc.receiver);
      if (mcRecvTy.kind == TY_REF) mcRecvTy = (mcRecvTy as RefTy).inner;
      // Struct method return type
      if (mcRecvTy.kind == TY_STRUCT) {
        const sd = this.tyCtx.findStruct((mcRecvTy as StructTy).name);
        if (sd != null) {
          const sig = this.tyCtx.findFn(sd!.name + "::" + mc.method);
          if (sig != null) return sig!.ret;
        }
      }
      // .to_string() always returns String
      if (mc.method == "to_string") return STRING_TY;
      // Vec method return types
      if (mcRecvTy.kind == TY_VEC) {
        if (mc.method == "as_slice") return new SliceTy(I32_TY);
        if (mc.method == "len" || mc.method == "is_empty") return I32_TY;
        if (mc.method == "pop") {
          const ed = this.tyCtx.findEnum("Option");
          if (ed != null) return new EnumTy(ed!.id, "Option");
          return I32_TY;
        }
      }
      // Slice method return types
      if (mcRecvTy.kind == TY_SLICE) {
        if (mc.method == "len") return I32_TY;
      }
      // Enum method return type
      if (mcRecvTy.kind == TY_ENUM) {
        const eName = (mcRecvTy as EnumTy).name;
        const sig = this.tyCtx.findFn(eName + "::" + mc.method);
        if (sig != null) return sig!.ret;
      }
    }
    if (expr.nd == ND_FIELD_EXPR) {
      const fe = expr as FieldExpr;
      let baseTy = this.inferExprType(fe.object);
      if (baseTy.kind == TY_REF) baseTy = (baseTy as RefTy).inner;
      if (baseTy.kind == TY_STRUCT) {
        const st = baseTy as StructTy;
        if (st.defId >= 0 && st.defId < this.tyCtx.structs.length) {
          const sd = this.tyCtx.structs[st.defId];
          for (let fi = 0; fi < sd.fields.length; fi++) {
            if (sd.fields[fi].name == fe.field) {
              return sd.fields[fi].ty;
            }
          }
        }
      }
    }
    if (expr.nd == ND_BLOCK_EXPR) {
      const blk = expr as BlockExpr;
      if (blk.tailExpr != null) return this.inferExprType(blk.tailExpr!);
      if (blk.stmts.length == 0) return UNIT_TY;
      const last = blk.stmts[blk.stmts.length - 1];
      if (last.nd == ND_EXPR_STMT) {
        const es = last as ExprStmt;
        if (!es.hasSemi) return this.inferExprType(es.expr);
      }
      return UNIT_TY;
    }
    if (expr.nd == ND_IF_EXPR) {
      const ifE = expr as IfExpr;
      return this.inferExprType(ifE.thenBlock);
    }
    if (expr.nd == ND_UNARY_EXPR) {
      const un = expr as UnaryExpr;
      if (un.op == UOP_DEREF) {
        const operandTy = this.inferExprType(un.operand);
        if (operandTy.kind == TY_REF) return (operandTy as RefTy).inner;
        if (operandTy.kind == TY_BOX) return (operandTy as BoxTy).inner;
        return I32_TY;
      }
      return this.inferExprType(un.operand);
    }
    if (expr.nd == ND_REF_EXPR) {
      const refE = expr as RefExpr;
      const inner = this.inferExprType(refE.operand);
      if (inner.kind == TY_ARRAY) {
        return new SliceTy((inner as ArrayTy).elem);
      }
      return new RefTy(inner, refE.isMut);
    }
    if (expr.nd == ND_INDEX_EXPR) {
      const idxE = expr as IndexExpr;
      let objTy = this.inferExprType(idxE.object);
      if (objTy.kind == TY_REF) objTy = (objTy as RefTy).inner;
      if (objTy.kind == TY_VEC) return I32_TY;
      if (objTy.kind == TY_SLICE) return I32_TY;
      if (objTy.kind == TY_ARRAY) return I32_TY;
      return I32_TY;
    }
    if (expr.nd == ND_UNARY_EXPR) {
      const un = expr as UnaryExpr;
      if (un.op == UOP_NEG) return this.inferExprType(un.operand);
      if (un.op == UOP_NOT) return BOOL_TY;
      if (un.op == UOP_DEREF) {
        const inner = this.inferExprType(un.operand);
        if (inner.kind == TY_REF) return (inner as RefTy).inner;
        if (inner.kind == TY_BOX) return (inner as BoxTy).inner;
      }
      return I32_TY;
    }
    if (expr.nd == ND_BINARY_EXPR) {
      const bin = expr as BinaryExpr;
      let binLhsTy = this.inferExprType(bin.lhs);
      if (binLhsTy.kind == TY_REF) binLhsTy = (binLhsTy as RefTy).inner;
      if (binLhsTy.kind == TY_STRUCT) {
        const sName = (binLhsTy as StructTy).name;
        const opM = this.binOpMethodName(bin.op);
        if (opM != "") {
          const opQual = sName + "::" + opM;
          if (this.opTraitImpls.has(opQual)) {
            const sig = this.tyCtx.findFn(opQual);
            if (sig != null) return sig!.ret;
          }
        }
      }
      // Comparison ops always return bool (i32)
      if (bin.op == BOP_EQ || bin.op == BOP_NE || bin.op == BOP_LT ||
          bin.op == BOP_GT || bin.op == BOP_LE || bin.op == BOP_GE ||
          bin.op == BOP_AND || bin.op == BOP_OR) {
        return BOOL_TY;
      }
      // Arithmetic ops return the operand type
      return binLhsTy;
    }
    if (expr.nd == ND_CLOSURE_EXPR) {
      const cl = expr as ClosureExpr;
      const params = new Array<Ty>();
      for (let i = 0; i < cl.params.length; i++) {
        params.push(I32_TY);
      }
      const ret = this.inferExprType(cl.body);
      return new FnTy(params, ret);
    }
    return I32_TY;
  }

  // Check if a format argument is Box<primitive> (needs auto-deref for formatting)
  private isBoxPrimitiveArg(argText: string): bool {
    const trimmed = argText.trim();
    const lexer = new Lexer(trimmed, "<type-check>");
    const tokens = lexer.tokenize();
    const parser = new Parser(tokens, "<type-check>");
    const expr = parser.parseExpr();
    const ty = this.inferExprType(expr);
    if (ty.kind != TY_BOX) return false;
    const inner = (ty as BoxTy).inner;
    // Primitive integer types that need i32.load deref
    return inner.kind == TY_I32 || inner.kind == TY_U32 || inner.kind == TY_I8 ||
           inner.kind == TY_U8 || inner.kind == TY_I16 || inner.kind == TY_U16 ||
           inner.kind == TY_ISIZE || inner.kind == TY_USIZE;
  }

  // Check if a format argument is a heap-backed String type
  private isStringArg(argText: string): bool {
    const trimmed = argText.trim();
    const lexer = new Lexer(trimmed, "<type-check>");
    const tokens = lexer.tokenize();
    const parser = new Parser(tokens, "<type-check>");
    const expr = parser.parseExpr();
    let ty = this.inferExprType(expr);
    if (ty.kind == TY_BOX) ty = (ty as BoxTy).inner;
    return ty.kind == TY_STRING;
  }

  // Check if a format argument is a boolean type
  private isBoolArg(argText: string): bool {
    if (argText.trim() == "true" || argText.trim() == "false") return true;
    const trimmed = argText.trim();
    const lexer = new Lexer(trimmed, "<type-check>");
    const tokens = lexer.tokenize();
    const parser = new Parser(tokens, "<type-check>");
    const expr = parser.parseExpr();
    let ty = this.inferExprType(expr);
    if (ty.kind == TY_BOX) ty = (ty as BoxTy).inner;
    return ty.kind == TY_BOOL;
  }

  // Check if a format argument is a string type
  private isStrArg(argText: string): bool {
    // Check if it's a string literal
    if (argText.length >= 2 && argText.charCodeAt(0) == 34) return true; // starts with "
    // Parse the expression to infer its type
    const trimmed = argText.trim();
    const lexer = new Lexer(trimmed, "<type-check>");
    const tokens = lexer.tokenize();
    const parser = new Parser(tokens, "<type-check>");
    const expr = parser.parseExpr();
    return this.isStrExpr(expr);
  }

  private isStrExpr(expr: ExprNode): bool {
    if (expr.nd == ND_IDENT_EXPR) {
      const name = (expr as IdentExpr).name;
      const local = this.scope.lookup(name);
      if (local != null) {
        let ty = local!.ty;
        if (ty.kind == TY_REF) ty = (ty as RefTy).inner;
        if (ty.kind == TY_BOX) ty = (ty as BoxTy).inner;
        if (ty.kind == TY_STR || ty.kind == TY_STRING) return true;
      }
    } else if (expr.nd == ND_CALL_EXPR) {
      const call = expr as CallExpr;
      let calledName = "";
      if (call.callee.nd == ND_IDENT_EXPR) {
        calledName = (call.callee as IdentExpr).name;
      } else if (call.callee.nd == ND_PATH_EXPR) {
        const pe = call.callee as PathExpr;
        for (let i = 0; i < pe.segments.length; i++) {
          if (i > 0) calledName += "::";
          calledName += pe.segments[i].name;
        }
      }
      if (calledName != "") {
        const sig = this.tyCtx.findFn(calledName);
        if (sig != null) {
          let ret = sig!.ret;
          if (ret.kind == TY_REF) ret = (ret as RefTy).inner;
          if (ret.kind == TY_STR) return true;
        }
      }
    } else if (expr.nd == ND_METHOD_EXPR) {
      const mc = expr as MethodCallExpr;
      if (mc.receiver.nd == ND_IDENT_EXPR) {
        const local = this.scope.lookup((mc.receiver as IdentExpr).name);
        if (local != null) {
          let typeName = "";
          const sd = this.resolveStructFromTy(local!.ty);
          if (sd != null) {
            typeName = sd!.name;
          } else {
            let ty = local!.ty;
            if (ty.kind == TY_REF) ty = (ty as RefTy).inner;
            if (ty.kind == TY_ENUM) typeName = (ty as EnumTy).name;
          }
          if (typeName != "") {
            const sig = this.tyCtx.findFn(typeName + "::" + mc.method);
            if (sig != null) {
              let ret = sig!.ret;
              if (ret.kind == TY_REF) ret = (ret as RefTy).inner;
              if (ret.kind == TY_STR) return true;
            }
          }
        }
      }
    } else if (expr.nd == ND_LIT_EXPR) {
      if ((expr as LitExpr).litKind == LIT_STR) return true;
    }
    return false;
  }

  // ── Built-in __itoa ───────────────────────────────────────────────────
  // __itoa(value: i32, buf: i32) -> i32 (length)
  // Writes decimal representation of value to buf, returns number of bytes written

  private emitBuiltinItoa(): void {
    const params = new Array<i32>();
    params.push(WT_I32); // value
    params.push(WT_I32); // buf ptr
    const fn_ = this.mod.addFunc("__itoa", params, WT_I32);
    this.funcReturnsValue.set("__itoa", true);

    // Locals: 0=value, 1=buf, 2=pos, 3=start, 4=neg, 5=digit, 6=temp, 7=len
    const posLocal = fn_.addLocal(WT_I32);   // 2: write position (end of buffer)
    const startLocal = fn_.addLocal(WT_I32); // 3: start position
    const negLocal = fn_.addLocal(WT_I32);   // 4: is negative
    const digitLocal = fn_.addLocal(WT_I32); // 5: current digit
    const tempLocal = fn_.addLocal(WT_I32);  // 6: temp for swapping
    const lenLocal = fn_.addLocal(WT_I32);   // 7: final length

    // pos = buf
    fn_.emitLocalGet(1);
    fn_.emitLocalSet(posLocal);
    // start = buf
    fn_.emitLocalGet(1);
    fn_.emitLocalSet(startLocal);

    // Handle value == 0 specially
    fn_.emitLocalGet(0);
    fn_.emitI32Eqz();
    fn_.emitIf(WT_VOID);
      // store '0' at buf
      fn_.emitLocalGet(1);
      fn_.emitI32Const(48); // '0'
      fn_.emitI32Store8(0, 0);
      // return 1
      fn_.emitI32Const(1);
      fn_.emitReturn();
    fn_.emitEnd();

    // Handle negative
    fn_.emitLocalGet(0);
    fn_.emitI32Const(0);
    fn_.emitOp(0x48); // i32.lt_s
    fn_.emitIf(WT_VOID);
      // neg = 1
      fn_.emitI32Const(1);
      fn_.emitLocalSet(negLocal);
      // value = 0 - value
      fn_.emitI32Const(0);
      fn_.emitLocalGet(0);
      fn_.emitI32Sub();
      fn_.emitLocalSet(0);
      // store '-' at buf, advance pos
      fn_.emitLocalGet(posLocal);
      fn_.emitI32Const(45); // '-'
      fn_.emitI32Store8(0, 0);
      fn_.emitLocalGet(posLocal);
      fn_.emitI32Const(1);
      fn_.emitI32Add();
      fn_.emitLocalSet(posLocal);
      // start = pos (digits start after '-')
      fn_.emitLocalGet(posLocal);
      fn_.emitLocalSet(startLocal);
    fn_.emitEnd();

    // Extract digits in reverse
    fn_.emitBlock(WT_VOID);
    fn_.emitLoop(WT_VOID);
      // digit = value % 10
      fn_.emitLocalGet(0);
      fn_.emitI32Const(10);
      fn_.emitOp(0x70); // i32.rem_u
      fn_.emitLocalSet(digitLocal);
      // store digit + '0' at pos
      fn_.emitLocalGet(posLocal);
      fn_.emitLocalGet(digitLocal);
      fn_.emitI32Const(48);
      fn_.emitI32Add();
      fn_.emitI32Store8(0, 0);
      // pos++
      fn_.emitLocalGet(posLocal);
      fn_.emitI32Const(1);
      fn_.emitI32Add();
      fn_.emitLocalSet(posLocal);
      // value = value / 10
      fn_.emitLocalGet(0);
      fn_.emitI32Const(10);
      fn_.emitOp(0x6E); // i32.div_u
      fn_.emitLocalSet(0);
      // if value > 0, continue
      fn_.emitLocalGet(0);
      fn_.emitI32Const(0);
      fn_.emitOp(0x4A); // i32.gt_s
      fn_.emitBrIf(0);  // continue loop
    fn_.emitEnd();
    fn_.emitEnd();

    // Reverse the digits: start..pos-1
    // len = pos - buf
    fn_.emitLocalGet(posLocal);
    fn_.emitLocalGet(1);
    fn_.emitI32Sub();
    fn_.emitLocalSet(lenLocal);

    // Now reverse digits between start and pos-1
    // pos = pos - 1 (make it point to last digit)
    fn_.emitLocalGet(posLocal);
    fn_.emitI32Const(1);
    fn_.emitI32Sub();
    fn_.emitLocalSet(posLocal);

    fn_.emitBlock(WT_VOID);
    fn_.emitLoop(WT_VOID);
      // if start >= pos, break
      fn_.emitLocalGet(startLocal);
      fn_.emitLocalGet(posLocal);
      fn_.emitOp(0x4F); // i32.ge_u
      fn_.emitBrIf(1);  // break outer block
      // temp = mem[start]
      fn_.emitLocalGet(startLocal);
      fn_.emitI32Load8U(0, 0);
      fn_.emitLocalSet(tempLocal);
      // mem[start] = mem[pos]
      fn_.emitLocalGet(startLocal);
      fn_.emitLocalGet(posLocal);
      fn_.emitI32Load8U(0, 0);
      fn_.emitI32Store8(0, 0);
      // mem[pos] = temp
      fn_.emitLocalGet(posLocal);
      fn_.emitLocalGet(tempLocal);
      fn_.emitI32Store8(0, 0);
      // start++, pos--
      fn_.emitLocalGet(startLocal);
      fn_.emitI32Const(1);
      fn_.emitI32Add();
      fn_.emitLocalSet(startLocal);
      fn_.emitLocalGet(posLocal);
      fn_.emitI32Const(1);
      fn_.emitI32Sub();
      fn_.emitLocalSet(posLocal);
      fn_.emitBr(0); // continue loop
    fn_.emitEnd();
    fn_.emitEnd();

    // return len
    fn_.emitLocalGet(lenLocal);
  }

  // ── Built-in __i64toa ───────────────────────────────────────────────
  // __i64toa(value: i64, buf: i32) -> i32 (length)
  // Converts i64 to decimal string in buf, returns byte count

  private emitBuiltinI64toa(): void {
    const params = new Array<i32>();
    params.push(WT_I64); // value
    params.push(WT_I32); // buf ptr
    const fn_ = this.mod.addFunc("__i64toa", params, WT_I32);
    this.funcReturnsValue.set("__i64toa", true);

    const posLocal = fn_.addLocal(WT_I32);   // 2
    const startLocal = fn_.addLocal(WT_I32); // 3
    const negLocal = fn_.addLocal(WT_I32);   // 4
    const digitLocal = fn_.addLocal(WT_I32); // 5
    const tempLocal = fn_.addLocal(WT_I32);  // 6
    const lenLocal = fn_.addLocal(WT_I32);   // 7
    const valLocal = fn_.addLocal(WT_I64);   // 8: working value

    // valLocal = value
    fn_.emitLocalGet(0);
    fn_.emitLocalSet(valLocal);
    // pos = buf
    fn_.emitLocalGet(1);
    fn_.emitLocalSet(posLocal);
    // start = buf
    fn_.emitLocalGet(1);
    fn_.emitLocalSet(startLocal);

    // if (value < 0) { neg = 1; valLocal = -valLocal; mem[pos++] = '-' }
    fn_.emitLocalGet(valLocal);
    fn_.emitI64Const(0);
    fn_.emitOp(0x53); // i64.lt_s
    fn_.emitIf(WT_VOID);
      fn_.emitI32Const(1);
      fn_.emitLocalSet(negLocal);
      fn_.emitI64Const(0);
      fn_.emitLocalGet(valLocal);
      fn_.emitOp(0x7D); // i64.sub
      fn_.emitLocalSet(valLocal);
      fn_.emitLocalGet(posLocal);
      fn_.emitI32Const(45); // '-'
      fn_.emitI32Store8(0, 0);
      fn_.emitLocalGet(posLocal);
      fn_.emitI32Const(1);
      fn_.emitI32Add();
      fn_.emitLocalSet(posLocal);
      fn_.emitLocalGet(startLocal);
      fn_.emitI32Const(1);
      fn_.emitI32Add();
      fn_.emitLocalSet(startLocal);
    fn_.emitEnd();

    // do { digit = (i32)(valLocal % 10); mem[pos++] = '0' + digit; valLocal /= 10; } while (valLocal > 0)
    fn_.emitBlock(WT_VOID);
    fn_.emitLoop(WT_VOID);
      fn_.emitLocalGet(posLocal);
      fn_.emitLocalGet(valLocal);
      fn_.emitI64Const(10);
      fn_.emitOp(0x82); // i64.rem_u
      fn_.emitOp(0xA7); // i32.wrap_i64
      fn_.emitI32Const(48);
      fn_.emitI32Add();
      fn_.emitI32Store8(0, 0);
      fn_.emitLocalGet(posLocal);
      fn_.emitI32Const(1);
      fn_.emitI32Add();
      fn_.emitLocalSet(posLocal);
      fn_.emitLocalGet(valLocal);
      fn_.emitI64Const(10);
      fn_.emitOp(0x80); // i64.div_u
      fn_.emitLocalSet(valLocal);
      fn_.emitLocalGet(valLocal);
      fn_.emitI64Const(0);
      fn_.emitOp(0x55); // i64.gt_u
      fn_.emitBrIf(0);
    fn_.emitEnd();
    fn_.emitEnd();

    // len = pos - buf
    fn_.emitLocalGet(posLocal);
    fn_.emitLocalGet(1);
    fn_.emitI32Sub();
    fn_.emitLocalSet(lenLocal);

    // Reverse digits: start..pos-1
    fn_.emitLocalGet(posLocal);
    fn_.emitI32Const(1);
    fn_.emitI32Sub();
    fn_.emitLocalSet(posLocal);
    fn_.emitBlock(WT_VOID);
    fn_.emitLoop(WT_VOID);
      fn_.emitLocalGet(startLocal);
      fn_.emitLocalGet(posLocal);
      fn_.emitOp(0x4E); // i32.ge_s
      fn_.emitBrIf(1);
      fn_.emitLocalGet(startLocal);
      fn_.emitI32Load8U(0, 0);
      fn_.emitLocalSet(tempLocal);
      fn_.emitLocalGet(startLocal);
      fn_.emitLocalGet(posLocal);
      fn_.emitI32Load8U(0, 0);
      fn_.emitI32Store8(0, 0);
      fn_.emitLocalGet(posLocal);
      fn_.emitLocalGet(tempLocal);
      fn_.emitI32Store8(0, 0);
      fn_.emitLocalGet(startLocal);
      fn_.emitI32Const(1);
      fn_.emitI32Add();
      fn_.emitLocalSet(startLocal);
      fn_.emitLocalGet(posLocal);
      fn_.emitI32Const(1);
      fn_.emitI32Sub();
      fn_.emitLocalSet(posLocal);
      fn_.emitBr(0);
    fn_.emitEnd();
    fn_.emitEnd();

    fn_.emitLocalGet(lenLocal);
  }

  // ── Built-in __ftoa ─────────────────────────────────────────────────
  // __ftoa(value: f64, buf: i32) -> i32 (length)
  // Simple float-to-string: "[-]integer.6-digits"

  private emitBuiltinFtoa(): void {
    const params = new Array<i32>();
    params.push(WT_F64); // value
    params.push(WT_I32); // buf ptr
    const fn_ = this.mod.addFunc("__ftoa", params, WT_I32);
    this.funcReturnsValue.set("__ftoa", true);

    const posLocal = fn_.addLocal(WT_I32);   // 2: write position
    const intPartLocal = fn_.addLocal(WT_I64); // 3: integer part
    const fracPartLocal = fn_.addLocal(WT_I64); // 4: fractional part
    const valLocal = fn_.addLocal(WT_F64);   // 5: working value (absolute)
    const iLocal = fn_.addLocal(WT_I32);     // 6: loop counter
    const itoaLen = fn_.addLocal(WT_I32);    // 7: itoa result length

    // pos = buf
    fn_.emitLocalGet(1);
    fn_.emitLocalSet(posLocal);
    // valLocal = value
    fn_.emitLocalGet(0);
    fn_.emitLocalSet(valLocal);

    // if (value < 0) { mem[pos++] = '-'; valLocal = -valLocal }
    fn_.emitLocalGet(valLocal);
    fn_.emitF64Const(0.0);
    fn_.emitOp(0x63); // f64.lt
    fn_.emitIf(WT_VOID);
      fn_.emitLocalGet(posLocal);
      fn_.emitI32Const(45); // '-'
      fn_.emitI32Store8(0, 0);
      fn_.emitLocalGet(posLocal);
      fn_.emitI32Const(1);
      fn_.emitI32Add();
      fn_.emitLocalSet(posLocal);
      fn_.emitLocalGet(valLocal);
      fn_.emitOp(0x9A); // f64.neg
      fn_.emitLocalSet(valLocal);
    fn_.emitEnd();

    // intPart = (i64)valLocal (truncate)
    fn_.emitLocalGet(valLocal);
    fn_.emitOp(0xB0); // i64.trunc_f64_s
    fn_.emitLocalSet(intPartLocal);

    // fracPart = (i64)((valLocal - (f64)intPart) * 1000000.0)
    fn_.emitLocalGet(valLocal);
    fn_.emitLocalGet(intPartLocal);
    fn_.emitOp(0xB9); // f64.convert_i64_s
    fn_.emitOp(0xA1); // f64.sub
    fn_.emitF64Const(1000000.0);
    fn_.emitOp(0xA2); // f64.mul
    fn_.emitOp(0xB0); // i64.trunc_f64_s
    fn_.emitLocalSet(fracPartLocal);

    // Write integer part via __i64toa
    fn_.emitLocalGet(intPartLocal);
    fn_.emitLocalGet(posLocal);
    fn_.emitCall(this.mod.findFunc("__i64toa"));
    fn_.emitLocalSet(itoaLen);
    fn_.emitLocalGet(posLocal);
    fn_.emitLocalGet(itoaLen);
    fn_.emitI32Add();
    fn_.emitLocalSet(posLocal);

    // Write '.'
    fn_.emitLocalGet(posLocal);
    fn_.emitI32Const(46); // '.'
    fn_.emitI32Store8(0, 0);
    fn_.emitLocalGet(posLocal);
    fn_.emitI32Const(1);
    fn_.emitI32Add();
    fn_.emitLocalSet(posLocal);

    // If fracPart < 0, negate it
    fn_.emitLocalGet(fracPartLocal);
    fn_.emitI64Const(0);
    fn_.emitOp(0x53); // i64.lt_s
    fn_.emitIf(WT_VOID);
      fn_.emitI64Const(0);
      fn_.emitLocalGet(fracPartLocal);
      fn_.emitOp(0x7D); // i64.sub
      fn_.emitLocalSet(fracPartLocal);
    fn_.emitEnd();

    // Write 6 fractional digits (pad with leading zeros)
    fn_.emitI32Const(5);
    fn_.emitLocalSet(iLocal); // i = 5 (write from position pos+5 down to pos)
    fn_.emitBlock(WT_VOID);
    fn_.emitLoop(WT_VOID);
      fn_.emitLocalGet(iLocal);
      fn_.emitI32Const(0);
      fn_.emitOp(0x48); // i32.lt_s
      fn_.emitBrIf(1);
      // mem[pos + i] = '0' + (fracPart % 10)
      fn_.emitLocalGet(posLocal);
      fn_.emitLocalGet(iLocal);
      fn_.emitI32Add();
      fn_.emitLocalGet(fracPartLocal);
      fn_.emitI64Const(10);
      fn_.emitOp(0x82); // i64.rem_u
      fn_.emitOp(0xA7); // i32.wrap_i64
      fn_.emitI32Const(48);
      fn_.emitI32Add();
      fn_.emitI32Store8(0, 0);
      // fracPart /= 10
      fn_.emitLocalGet(fracPartLocal);
      fn_.emitI64Const(10);
      fn_.emitOp(0x80); // i64.div_u
      fn_.emitLocalSet(fracPartLocal);
      // i--
      fn_.emitLocalGet(iLocal);
      fn_.emitI32Const(1);
      fn_.emitI32Sub();
      fn_.emitLocalSet(iLocal);
      fn_.emitBr(0);
    fn_.emitEnd();
    fn_.emitEnd();

    // pos += 6
    fn_.emitLocalGet(posLocal);
    fn_.emitI32Const(6);
    fn_.emitI32Add();
    fn_.emitLocalSet(posLocal);

    // return pos - buf
    fn_.emitLocalGet(posLocal);
    fn_.emitLocalGet(1);
    fn_.emitI32Sub();
  }

  // ── Built-in __alloc ─────────────────────────────────────────────────
  // __alloc(size: i32) -> i32 (pointer)
  // Bump allocator: returns current heap pointer and advances it by size (aligned to 8)

  private emitBuiltinAlloc(): void {
    // Create the heap pointer global (mutable i32, init value set later)
    this.heapPtrGlobal = this.mod.addGlobal(WT_I32, true, 0);

    const params = new Array<i32>();
    params.push(WT_I32); // size
    const fn_ = this.mod.addFunc("__alloc", params, WT_I32);
    this.funcReturnsValue.set("__alloc", true);

    const ptrLocal = fn_.addLocal(WT_I32); // 1: saved pointer

    // ptr = __heap_ptr
    fn_.emitGlobalGet(this.heapPtrGlobal);
    fn_.emitLocalSet(ptrLocal);

    // __heap_ptr = __heap_ptr + ((size + 7) & ~7)  (align to 8)
    fn_.emitGlobalGet(this.heapPtrGlobal);
    fn_.emitLocalGet(0); // size
    fn_.emitI32Const(7);
    fn_.emitI32Add();
    fn_.emitI32Const(-8); // ~7 = 0xFFFFFFF8
    fn_.emitI32And();
    fn_.emitI32Add();
    fn_.emitGlobalSet(this.heapPtrGlobal);

    // return ptr
    fn_.emitLocalGet(ptrLocal);
  }

  private splitMacroArgs(tokens: string): PrintParts {
    const result = new PrintParts();
    result.formatStr = "";
    let i = 0;
    while (i < tokens.length) {
      while (i < tokens.length && (tokens.charCodeAt(i) == 32 || tokens.charCodeAt(i) == 44)) i++;
      if (i >= tokens.length) break;
      let argStart = i;
      let depth = 0;
      while (i < tokens.length) {
        const ch = tokens.charCodeAt(i);
        if (ch == 40 || ch == 91 || ch == 123) depth++;
        else if (ch == 41 || ch == 93 || ch == 125) depth--;
        else if (ch == 44 && depth == 0) break;
        i++;
      }
      let argEnd = i;
      while (argEnd > argStart && tokens.charCodeAt(argEnd - 1) == 32) argEnd--;
      if (argEnd > argStart) {
        result.args.push(tokens.substring(argStart, argEnd));
      }
    }
    return result;
  }

  // ── Format string helpers ────────────────────────────────────────────────

  private parsePrintTokens(tokens: string): PrintParts {
    // Parse tokens like: "hello {} world {}", expr1, expr2
    // Returns: format string parts and argument expression strings
    const result = new PrintParts();

    // Find the format string (first quoted string)
    let i = 0;
    // Skip whitespace
    while (i < tokens.length && tokens.charCodeAt(i) == 32) i++;
    if (i >= tokens.length || tokens.charCodeAt(i) != 34) {
      // No format string — treat entire tokens as a plain string
      result.formatStr = tokens;
      return result;
    }
    // Find end of format string
    i++; // skip opening quote
    let fmtStart = i;
    while (i < tokens.length) {
      if (tokens.charCodeAt(i) == 92) { i += 2; continue; } // skip escape
      if (tokens.charCodeAt(i) == 34) break;
      i++;
    }
    result.formatStr = tokens.substring(fmtStart, i);
    i++; // skip closing quote

    // Parse comma-separated arguments
    while (i < tokens.length) {
      // Skip whitespace and comma
      while (i < tokens.length && (tokens.charCodeAt(i) == 32 || tokens.charCodeAt(i) == 44)) i++;
      if (i >= tokens.length) break;
      // Collect argument text until next comma or end
      let argStart = i;
      let depth = 0;
      while (i < tokens.length) {
        const ch = tokens.charCodeAt(i);
        if (ch == 40 || ch == 91 || ch == 123) depth++;    // ( [ {
        else if (ch == 41 || ch == 93 || ch == 125) depth--; // ) ] }
        else if (ch == 44 && depth == 0) break;              // ,
        i++;
      }
      let argEnd = i;
      // Trim trailing whitespace
      while (argEnd > argStart && tokens.charCodeAt(argEnd - 1) == 32) argEnd--;
      if (argEnd > argStart) {
        result.args.push(tokens.substring(argStart, argEnd));
      }
    }

    return result;
  }

  // Parse a macro argument text as an expression and generate code for it
  private compileArgExpr(argText: string): void {
    const lexer = new Lexer(argText, "<macro-arg>");
    const tokens = lexer.tokenize();
    const parser = new Parser(tokens, "<macro-arg>");
    const expr = parser.parseExpr();
    this.genExpr(expr);
  }

  private inferArgType(argText: string): Ty {
    const lexer = new Lexer(argText, "<macro-arg>");
    const tokens = lexer.tokenize();
    const parser = new Parser(tokens, "<macro-arg>");
    const expr = parser.parseExpr();
    return this.inferExprType(expr);
  }

  private allocScratch(size: i32): i32 {
    // Align to 4 bytes
    const align4 = (this.dataOffset + 3) & ~3;
    while (this.dataSegment.length < align4) {
      this.dataSegment.push(0);
    }
    this.dataOffset = align4;

    const addr = this.dataOffset;
    this.dataOffset += size;
    // Pad data segment
    for (let i = 0; i < size; i++) {
      this.dataSegment.push(0);
    }
    return addr;
  }

  // ── Built-in string operation functions ───────────────────────────────

  private emitBuiltinStrOps(): void {
    // All take (hayPtr, hayLen, ndlPtr, ndlLen) → i32 (0 or 1)
    const params4 = new Array<i32>();
    params4.push(WT_I32); params4.push(WT_I32);
    params4.push(WT_I32); params4.push(WT_I32);

    // __str_eq: (aPtr, aLen, bPtr, bLen) → i32 (0 or 1)
    {
      const fn_ = this.mod.addFunc("__str_eq", params4, WT_I32);
      this.funcReturnsValue.set("__str_eq", true);
      const idx = fn_.addLocal(WT_I32); // 4
      // if aLen != bLen → return 0
      fn_.emitLocalGet(1); fn_.emitLocalGet(3); fn_.emitOp(0x47); // i32.ne
      fn_.emitIf(WT_I32);
      fn_.emitI32Const(0);
      fn_.emitElse();
      fn_.emitI32Const(0); fn_.emitLocalSet(idx);
      fn_.emitBlock(WT_I32);
      fn_.emitLoop(WT_VOID);
      fn_.emitLocalGet(idx); fn_.emitLocalGet(1); fn_.emitOp(0x4E); // i32.ge_s
      fn_.emitIf(WT_VOID); fn_.emitI32Const(1); fn_.emitBr(2); fn_.emitEnd();
      fn_.emitLocalGet(0); fn_.emitLocalGet(idx); fn_.emitI32Add(); fn_.emitI32Load8U(0, 0);
      fn_.emitLocalGet(2); fn_.emitLocalGet(idx); fn_.emitI32Add(); fn_.emitI32Load8U(0, 0);
      fn_.emitI32Eq(); fn_.emitI32Const(0); fn_.emitI32Eq();
      fn_.emitIf(WT_VOID); fn_.emitI32Const(0); fn_.emitBr(2); fn_.emitEnd();
      fn_.emitLocalGet(idx); fn_.emitI32Const(1); fn_.emitI32Add(); fn_.emitLocalSet(idx);
      fn_.emitBr(0);
      fn_.emitEnd(); // loop
      fn_.emitI32Const(1);
      fn_.emitEnd(); // block
      fn_.emitEnd(); // if/else
      fn_.emitReturn();
    }

    // __str_starts_with
    {
      const fn_ = this.mod.addFunc("__str_starts_with", params4, WT_I32);
      this.funcReturnsValue.set("__str_starts_with", true);
      // params: 0=hayPtr, 1=hayLen, 2=ndlPtr, 3=ndlLen
      const idx = fn_.addLocal(WT_I32); // 4
      // if ndlLen > hayLen → return 0
      fn_.emitLocalGet(3); fn_.emitLocalGet(1); fn_.emitOp(0x4A); // gt_s
      fn_.emitIf(WT_I32);
      fn_.emitI32Const(0);
      fn_.emitElse();
      // compare loop
      fn_.emitI32Const(0); fn_.emitLocalSet(idx);
      fn_.emitBlock(WT_I32);
      fn_.emitLoop(WT_VOID);
      fn_.emitLocalGet(idx); fn_.emitLocalGet(3); fn_.emitOp(0x4E); // ge_s
      fn_.emitIf(WT_VOID); fn_.emitI32Const(1); fn_.emitBr(2); fn_.emitEnd();
      // compare bytes
      fn_.emitLocalGet(0); fn_.emitLocalGet(idx); fn_.emitI32Add(); fn_.emitI32Load8U(0, 0);
      fn_.emitLocalGet(2); fn_.emitLocalGet(idx); fn_.emitI32Add(); fn_.emitI32Load8U(0, 0);
      fn_.emitI32Eq(); fn_.emitI32Const(0); fn_.emitI32Eq(); // not equal
      fn_.emitIf(WT_VOID); fn_.emitI32Const(0); fn_.emitBr(2); fn_.emitEnd();
      fn_.emitLocalGet(idx); fn_.emitI32Const(1); fn_.emitI32Add(); fn_.emitLocalSet(idx);
      fn_.emitBr(0);
      fn_.emitEnd(); // loop
      fn_.emitI32Const(1); // fallthrough (shouldn't reach)
      fn_.emitEnd(); // block
      fn_.emitEnd(); // if/else
      fn_.emitReturn();
    }

    // __str_ends_with
    {
      const fn_ = this.mod.addFunc("__str_ends_with", params4, WT_I32);
      this.funcReturnsValue.set("__str_ends_with", true);
      const idx = fn_.addLocal(WT_I32); // 4
      const off = fn_.addLocal(WT_I32); // 5
      fn_.emitLocalGet(3); fn_.emitLocalGet(1); fn_.emitOp(0x4A);
      fn_.emitIf(WT_I32);
      fn_.emitI32Const(0);
      fn_.emitElse();
      // off = hayLen - ndlLen
      fn_.emitLocalGet(1); fn_.emitLocalGet(3); fn_.emitI32Sub(); fn_.emitLocalSet(off);
      fn_.emitI32Const(0); fn_.emitLocalSet(idx);
      fn_.emitBlock(WT_I32);
      fn_.emitLoop(WT_VOID);
      fn_.emitLocalGet(idx); fn_.emitLocalGet(3); fn_.emitOp(0x4E);
      fn_.emitIf(WT_VOID); fn_.emitI32Const(1); fn_.emitBr(2); fn_.emitEnd();
      fn_.emitLocalGet(0); fn_.emitLocalGet(off); fn_.emitI32Add();
      fn_.emitLocalGet(idx); fn_.emitI32Add(); fn_.emitI32Load8U(0, 0);
      fn_.emitLocalGet(2); fn_.emitLocalGet(idx); fn_.emitI32Add(); fn_.emitI32Load8U(0, 0);
      fn_.emitI32Eq(); fn_.emitI32Const(0); fn_.emitI32Eq();
      fn_.emitIf(WT_VOID); fn_.emitI32Const(0); fn_.emitBr(2); fn_.emitEnd();
      fn_.emitLocalGet(idx); fn_.emitI32Const(1); fn_.emitI32Add(); fn_.emitLocalSet(idx);
      fn_.emitBr(0);
      fn_.emitEnd(); // loop
      fn_.emitI32Const(1);
      fn_.emitEnd(); // block
      fn_.emitEnd(); // if/else
      fn_.emitReturn();
    }

    // __str_contains
    {
      const fn_ = this.mod.addFunc("__str_contains", params4, WT_I32);
      this.funcReturnsValue.set("__str_contains", true);
      const oi = fn_.addLocal(WT_I32);    // 4: outer index
      const ji = fn_.addLocal(WT_I32);    // 5: inner index
      const limit = fn_.addLocal(WT_I32); // 6: hayLen - ndlLen + 1
      const match_ = fn_.addLocal(WT_I32);// 7: inner match flag

      // if ndlLen == 0 → return 1
      fn_.emitLocalGet(3); fn_.emitI32Const(0); fn_.emitI32Eq();
      fn_.emitIf(WT_I32); fn_.emitI32Const(1);
      fn_.emitElse();

      // if ndlLen > hayLen → return 0
      fn_.emitLocalGet(3); fn_.emitLocalGet(1); fn_.emitOp(0x4A);
      fn_.emitIf(WT_I32); fn_.emitI32Const(0);
      fn_.emitElse();

      // limit = hayLen - ndlLen + 1
      fn_.emitLocalGet(1); fn_.emitLocalGet(3); fn_.emitI32Sub();
      fn_.emitI32Const(1); fn_.emitI32Add(); fn_.emitLocalSet(limit);
      fn_.emitI32Const(0); fn_.emitLocalSet(oi);

      fn_.emitBlock(WT_I32);  // $B
      fn_.emitLoop(WT_VOID);  // $L
      fn_.emitLocalGet(oi); fn_.emitLocalGet(limit); fn_.emitOp(0x4E);
      fn_.emitIf(WT_VOID); fn_.emitI32Const(0); fn_.emitBr(2); fn_.emitEnd(); // break $B with 0

      // Inner match
      fn_.emitI32Const(1); fn_.emitLocalSet(match_);
      fn_.emitI32Const(0); fn_.emitLocalSet(ji);
      fn_.emitBlock(WT_VOID);  // $IB
      fn_.emitLoop(WT_VOID);   // $IL
      fn_.emitLocalGet(ji); fn_.emitLocalGet(3); fn_.emitOp(0x4E);
      fn_.emitBrIf(1); // break $IB (all matched)
      fn_.emitLocalGet(0); fn_.emitLocalGet(oi); fn_.emitI32Add();
      fn_.emitLocalGet(ji); fn_.emitI32Add(); fn_.emitI32Load8U(0, 0);
      fn_.emitLocalGet(2); fn_.emitLocalGet(ji); fn_.emitI32Add(); fn_.emitI32Load8U(0, 0);
      fn_.emitI32Eq(); fn_.emitI32Const(0); fn_.emitI32Eq();
      fn_.emitIf(WT_VOID);
      fn_.emitI32Const(0); fn_.emitLocalSet(match_);
      fn_.emitBr(2); // break $IB
      fn_.emitEnd();
      fn_.emitLocalGet(ji); fn_.emitI32Const(1); fn_.emitI32Add(); fn_.emitLocalSet(ji);
      fn_.emitBr(0); // continue $IL
      fn_.emitEnd(); // $IL
      fn_.emitEnd(); // $IB

      // If match, return 1
      fn_.emitLocalGet(match_);
      fn_.emitIf(WT_VOID); fn_.emitI32Const(1); fn_.emitBr(2); fn_.emitEnd(); // break $B with 1

      fn_.emitLocalGet(oi); fn_.emitI32Const(1); fn_.emitI32Add(); fn_.emitLocalSet(oi);
      fn_.emitBr(0); // continue $L
      fn_.emitEnd(); // $L
      fn_.emitI32Const(0); // fallthrough
      fn_.emitEnd(); // $B

      fn_.emitEnd(); // else (ndlLen > hayLen)
      fn_.emitEnd(); // else (ndlLen == 0)
      fn_.emitReturn();
    }
  }
}
