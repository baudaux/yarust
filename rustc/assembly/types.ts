// types.ts — Internal type representation for the Rust type system.
// These are resolved types (after name resolution), distinct from AST TypeNodes.

// ── Type kind tags ──────────────────────────────────────────────────────────

export const TY_BOOL      : i32 = 0;
export const TY_CHAR      : i32 = 1;
export const TY_I8        : i32 = 2;
export const TY_I16       : i32 = 3;
export const TY_I32       : i32 = 4;
export const TY_I64       : i32 = 5;
export const TY_I128      : i32 = 6;
export const TY_ISIZE     : i32 = 7;
export const TY_U8        : i32 = 8;
export const TY_U16       : i32 = 9;
export const TY_U32       : i32 = 10;
export const TY_U64       : i32 = 11;
export const TY_U128      : i32 = 12;
export const TY_USIZE     : i32 = 13;
export const TY_F32       : i32 = 14;
export const TY_F64       : i32 = 15;
export const TY_STR       : i32 = 16;  // str (unsized)
export const TY_NEVER     : i32 = 17;  // !
export const TY_UNIT      : i32 = 18;  // ()
export const TY_REF       : i32 = 19;  // &T, &mut T
export const TY_PTR       : i32 = 20;  // *const T, *mut T
export const TY_SLICE     : i32 = 21;  // [T]
export const TY_ARRAY     : i32 = 22;  // [T; N]
export const TY_TUPLE     : i32 = 23;  // (A, B, C)
export const TY_FN        : i32 = 24;  // fn(A) -> B
export const TY_STRUCT    : i32 = 25;
export const TY_ENUM      : i32 = 26;
export const TY_TRAIT_OBJ : i32 = 27;  // dyn Trait
export const TY_PARAM     : i32 = 28;  // generic type parameter T
export const TY_INFER     : i32 = 29;  // inference variable
export const TY_STRING    : i32 = 30;  // String (heap-backed)
export const TY_VEC       : i32 = 31;  // Vec<T> (heap-backed)
export const TY_HASHMAP   : i32 = 32;  // HashMap<K,V> (heap-backed)
export const TY_BOX       : i32 = 34;  // Box<T> (heap-backed)
export const TY_ERROR     : i32 = 33;  // error sentinel

// ── Ty (resolved type) ─────────────────────────────────────────────────────

export class Ty {
  kind: i32;
  constructor(kind: i32) { this.kind = kind; }
}

// Primitive types — singletons
export const BOOL_TY  = new Ty(TY_BOOL);
export const CHAR_TY  = new Ty(TY_CHAR);
export const I8_TY    = new Ty(TY_I8);
export const I16_TY   = new Ty(TY_I16);
export const I32_TY   = new Ty(TY_I32);
export const I64_TY   = new Ty(TY_I64);
export const I128_TY  = new Ty(TY_I128);
export const ISIZE_TY = new Ty(TY_ISIZE);
export const U8_TY    = new Ty(TY_U8);
export const U16_TY   = new Ty(TY_U16);
export const U32_TY   = new Ty(TY_U32);
export const U64_TY   = new Ty(TY_U64);
export const U128_TY  = new Ty(TY_U128);
export const USIZE_TY = new Ty(TY_USIZE);
export const F32_TY   = new Ty(TY_F32);
export const F64_TY   = new Ty(TY_F64);
export const STR_TY   = new Ty(TY_STR);
export const NEVER_TY = new Ty(TY_NEVER);
export const UNIT_TY  = new Ty(TY_UNIT);
export const STRING_TY = new Ty(TY_STRING);
export const VEC_TY = new Ty(TY_VEC);
export const HASHMAP_TY = new Ty(TY_HASHMAP);
export const ERROR_TY = new Ty(TY_ERROR);

// Box type
export class BoxTy extends Ty {
  inner: Ty;
  constructor(inner: Ty) {
    super(TY_BOX);
    this.inner = inner;
  }
}

// Reference type
export class RefTy extends Ty {
  isMut: bool;
  inner: Ty;
  lifetime: string;
  constructor(inner: Ty, isMut: bool) {
    super(TY_REF);
    this.inner = inner;
    this.isMut = isMut;
    this.lifetime = "";
  }
}

// Raw pointer type
export class PtrTy extends Ty {
  isMut: bool;
  inner: Ty;
  constructor(inner: Ty, isMut: bool) {
    super(TY_PTR);
    this.inner = inner;
    this.isMut = isMut;
  }
}

// Slice type [T]
export class SliceTy extends Ty {
  elem: Ty;
  constructor(elem: Ty) {
    super(TY_SLICE);
    this.elem = elem;
  }
}

// Array type [T; N]
export class ArrayTy extends Ty {
  elem: Ty;
  len: i32;
  constructor(elem: Ty, len: i32) {
    super(TY_ARRAY);
    this.elem = elem;
    this.len = len;
  }
}

// Tuple type (A, B, C)
export class TupleTy extends Ty {
  elems: Array<Ty>;
  constructor(elems: Array<Ty>) {
    super(TY_TUPLE);
    this.elems = elems;
  }
}

// Function type fn(A, B) -> C
export class FnTy extends Ty {
  params: Array<Ty>;
  ret: Ty;
  constructor(params: Array<Ty>, ret: Ty) {
    super(TY_FN);
    this.params = params;
    this.ret = ret;
  }
}

// Struct type (resolved)
export class StructTy extends Ty {
  defId: i32;                    // index into the definition table
  name: string;
  typeArgs: Array<Ty>;           // monomorphized type arguments
  constructor(defId: i32, name: string) {
    super(TY_STRUCT);
    this.defId = defId;
    this.name = name;
    this.typeArgs = new Array<Ty>();
  }
}

// Enum type (resolved)
export class EnumTy extends Ty {
  defId: i32;
  name: string;
  typeArgs: Array<Ty>;
  constructor(defId: i32, name: string) {
    super(TY_ENUM);
    this.defId = defId;
    this.name = name;
    this.typeArgs = new Array<Ty>();
  }
}

// Trait object type: dyn Trait
export class TraitObjTy extends Ty {
  traitDefId: i32;
  name: string;
  typeArgs: Array<Ty>;
  constructor(traitDefId: i32, name: string) {
    super(TY_TRAIT_OBJ);
    this.traitDefId = traitDefId;
    this.name = name;
    this.typeArgs = new Array<Ty>();
  }
}

// Generic parameter T — used before monomorphization
export class ParamTy extends Ty {
  index: i32;
  name: string;
  constructor(index: i32, name: string) {
    super(TY_PARAM);
    this.index = index;
    this.name = name;
  }
}

// Inference variable — created during type checking, resolved later
let _nextInferId: i32 = 0;

export class InferTy extends Ty {
  id: i32;
  resolved: Ty | null;
  constructor() {
    super(TY_INFER);
    this.id = _nextInferId++;
    this.resolved = null;
  }
}

// ── Definition tables ───────────────────────────────────────────────────────

export class FieldDef {
  name: string;
  ty: Ty;
  offset: i32;                // byte offset in memory layout
  constructor(name: string, ty: Ty) {
    this.name = name;
    this.ty = ty;
    this.offset = 0;
  }
}

export class StructDef {
  id: i32;
  name: string;
  genericCount: i32;
  fields: Array<FieldDef>;
  size: i32;
  align: i32;
  constructor(id: i32, name: string) {
    this.id = id;
    this.name = name;
    this.genericCount = 0;
    this.fields = new Array<FieldDef>();
    this.size = 0;
    this.align = 1;
  }
}

export class VariantDef {
  name: string;
  tag: i32;
  fields: Array<FieldDef>;
  constructor(name: string, tag: i32) {
    this.name = name;
    this.tag = tag;
    this.fields = new Array<FieldDef>();
  }
}

export class EnumDef {
  id: i32;
  name: string;
  genericCount: i32;
  variants: Array<VariantDef>;
  size: i32;
  align: i32;
  constructor(id: i32, name: string) {
    this.id = id;
    this.name = name;
    this.genericCount = 0;
    this.variants = new Array<VariantDef>();
    this.size = 0;
    this.align = 1;
  }
}

export class FnSig {
  name: string;
  params: Array<Ty>;
  ret: Ty;
  genericCount: i32;
  constructor(name: string, params: Array<Ty>, ret: Ty) {
    this.name = name;
    this.params = params;
    this.ret = ret;
    this.genericCount = 0;
  }
}

export class TraitDef {
  id: i32;
  name: string;
  genericCount: i32;
  methods: Array<FnSig>;
  superTraits: Array<i32>;    // defIds of super traits
  constructor(id: i32, name: string) {
    this.id = id;
    this.name = name;
    this.genericCount = 0;
    this.methods = new Array<FnSig>();
    this.superTraits = new Array<i32>();
  }
}

export class ImplDef {
  id: i32;
  selfTy: Ty;
  traitDefId: i32;            // -1 if inherent impl
  methods: Map<string, FnSig>;
  constructor(id: i32, selfTy: Ty) {
    this.id = id;
    this.selfTy = selfTy;
    this.traitDefId = -1;
    this.methods = new Map<string, FnSig>();
  }
}

// ── Type context ────────────────────────────────────────────────────────────

export class TyCtx {
  structs: Array<StructDef>;
  enums: Array<EnumDef>;
  traits: Array<TraitDef>;
  impls: Array<ImplDef>;
  fns: Array<FnSig>;

  constructor() {
    this.structs = new Array<StructDef>();
    this.enums = new Array<EnumDef>();
    this.traits = new Array<TraitDef>();
    this.impls = new Array<ImplDef>();
    this.fns = new Array<FnSig>();
  }

  addStruct(name: string): StructDef {
    const id = this.structs.length;
    const sd = new StructDef(id, name);
    this.structs.push(sd);
    return sd;
  }

  findStruct(name: string): StructDef | null {
    for (let i = 0; i < this.structs.length; i++) {
      if (this.structs[i].name == name) return this.structs[i];
    }
    return null;
  }

  addEnum(name: string): EnumDef {
    const id = this.enums.length;
    const ed = new EnumDef(id, name);
    this.enums.push(ed);
    return ed;
  }

  findEnum(name: string): EnumDef | null {
    for (let i = 0; i < this.enums.length; i++) {
      if (this.enums[i].name == name) return this.enums[i];
    }
    return null;
  }

  addTrait(name: string): TraitDef {
    const id = this.traits.length;
    const td = new TraitDef(id, name);
    this.traits.push(td);
    return td;
  }

  addImpl(selfTy: Ty): ImplDef {
    const id = this.impls.length;
    const imp = new ImplDef(id, selfTy);
    this.impls.push(imp);
    return imp;
  }

  findFn(name: string): FnSig | null {
    for (let i = 0; i < this.fns.length; i++) {
      if (this.fns[i].name == name) return this.fns[i];
    }
    return null;
  }

  addFn(name: string, params: Array<Ty>, ret: Ty): FnSig {
    const sig = new FnSig(name, params, ret);
    this.fns.push(sig);
    return sig;
  }

  // Resolve a primitive type name
  primitiveTy(name: string): Ty | null {
    if (name == "bool")  return BOOL_TY;
    if (name == "char")  return CHAR_TY;
    if (name == "i8")    return I8_TY;
    if (name == "i16")   return I16_TY;
    if (name == "i32")   return I32_TY;
    if (name == "i64")   return I64_TY;
    if (name == "i128")  return I128_TY;
    if (name == "isize") return ISIZE_TY;
    if (name == "u8")    return U8_TY;
    if (name == "u16")   return U16_TY;
    if (name == "u32")   return U32_TY;
    if (name == "u64")   return U64_TY;
    if (name == "u128")  return U128_TY;
    if (name == "usize") return USIZE_TY;
    if (name == "f32")   return F32_TY;
    if (name == "f64")   return F64_TY;
    if (name == "str")   return STR_TY;
    return null;
  }

  // Size in bytes of a type (for WASM32)
  sizeOf(ty: Ty): i32 {
    switch (ty.kind) {
      case TY_BOOL: case TY_I8: case TY_U8:
        return 1;
      case TY_I16: case TY_U16:
        return 2;
      case TY_I32: case TY_U32: case TY_F32:
      case TY_ISIZE: case TY_USIZE: case TY_CHAR:
        return 4;
      case TY_I64: case TY_U64: case TY_F64:
        return 8;
      case TY_I128: case TY_U128:
        return 16;
      case TY_UNIT: case TY_NEVER:
        return 0;
      case TY_REF: case TY_PTR:
        return 4;  // WASM32 pointer
      case TY_SLICE:
        return 8;  // fat pointer: (ptr, len)
      case TY_STR:
        return 8;  // fat pointer: (ptr, len)
      case TY_STRING:
        return 4;  // pointer to heap (ptr, len, cap)
      case TY_VEC:
        return 4;  // pointer to heap (ptr, len, cap)
      case TY_HASHMAP:
        return 4;  // pointer to heap (buckets, len, cap)
      case TY_BOX:
        return 4;  // pointer to heap
      case TY_ARRAY: {
        const at = ty as ArrayTy;
        return this.sizeOf(at.elem) * at.len;
      }
      case TY_TUPLE: {
        const tt = ty as TupleTy;
        let size: i32 = 0;
        for (let i = 0; i < tt.elems.length; i++) {
          const elemSize = this.sizeOf(tt.elems[i]);
          const elemAlign = this.alignOf(tt.elems[i]);
          size = (size + elemAlign - 1) & ~(elemAlign - 1);
          size += elemSize;
        }
        return size;
      }
      case TY_STRUCT: {
        const st = ty as StructTy;
        if (st.defId < this.structs.length) return this.structs[st.defId].size;
        return 0;
      }
      case TY_ENUM: {
        const et = ty as EnumTy;
        if (et.defId < this.enums.length) return this.enums[et.defId].size;
        return 0;
      }
      case TY_FN:
        return 4;  // function pointer
      case TY_TRAIT_OBJ:
        return 8;  // fat pointer: (data_ptr, vtable_ptr)
      default:
        return 0;
    }
  }

  alignOf(ty: Ty): i32 {
    switch (ty.kind) {
      case TY_BOOL: case TY_I8: case TY_U8:
        return 1;
      case TY_I16: case TY_U16:
        return 2;
      case TY_I32: case TY_U32: case TY_F32:
      case TY_ISIZE: case TY_USIZE: case TY_CHAR:
        return 4;
      case TY_I64: case TY_U64: case TY_F64:
        return 8;
      case TY_REF: case TY_PTR: case TY_FN: case TY_BOX:
        return 4;
      case TY_STRUCT: {
        const st = ty as StructTy;
        if (st.defId < this.structs.length) return this.structs[st.defId].align;
        return 1;
      }
      default:
        return 4;
    }
  }

  // Map to WASM value type
  wasmType(ty: Ty): string {
    switch (ty.kind) {
      case TY_BOOL: case TY_I8: case TY_I16: case TY_I32:
      case TY_U8: case TY_U16: case TY_U32:
      case TY_ISIZE: case TY_USIZE: case TY_CHAR:
        return "i32";
      case TY_I64: case TY_U64:
        return "i64";
      case TY_F32:
        return "f32";
      case TY_F64:
        return "f64";
      case TY_REF: case TY_PTR: case TY_FN: case TY_BOX:
        return "i32"; // WASM32 pointer
      default:
        return "i32";
    }
  }

  // Check if a type is a "fat pointer" (needs two WASM values)
  isFatPtr(ty: Ty): bool {
    if (ty.kind == TY_REF) {
      const r = ty as RefTy;
      return r.inner.kind == TY_SLICE || r.inner.kind == TY_STR || r.inner.kind == TY_TRAIT_OBJ;
    }
    return ty.kind == TY_TRAIT_OBJ;
  }

  // Type display for diagnostics
  displayTy(ty: Ty): string {
    switch (ty.kind) {
      case TY_BOOL:  return "bool";
      case TY_CHAR:  return "char";
      case TY_I8:    return "i8";
      case TY_I16:   return "i16";
      case TY_I32:   return "i32";
      case TY_I64:   return "i64";
      case TY_I128:  return "i128";
      case TY_ISIZE: return "isize";
      case TY_U8:    return "u8";
      case TY_U16:   return "u16";
      case TY_U32:   return "u32";
      case TY_U64:   return "u64";
      case TY_U128:  return "u128";
      case TY_USIZE: return "usize";
      case TY_F32:   return "f32";
      case TY_F64:   return "f64";
      case TY_STR:   return "str";
      case TY_STRING: return "String";
      case TY_VEC: return "Vec";
      case TY_HASHMAP: return "HashMap";
      case TY_BOX: {
        const b = ty as BoxTy;
        return "Box<" + this.displayTy(b.inner) + ">";
      }
      case TY_NEVER: return "!";
      case TY_UNIT:  return "()";
      case TY_ERROR: return "{error}";
      case TY_REF: {
        const r = ty as RefTy;
        let s = "&";
        if (r.lifetime != "") s += r.lifetime + " ";
        if (r.isMut) s += "mut ";
        s += this.displayTy(r.inner);
        return s;
      }
      case TY_PTR: {
        const p = ty as PtrTy;
        return "*" + (p.isMut ? "mut " : "const ") + this.displayTy(p.inner);
      }
      case TY_SLICE: {
        const s = ty as SliceTy;
        return "[" + this.displayTy(s.elem) + "]";
      }
      case TY_ARRAY: {
        const a = ty as ArrayTy;
        return "[" + this.displayTy(a.elem) + "; " + a.len.toString() + "]";
      }
      case TY_TUPLE: {
        const t = ty as TupleTy;
        let s = "(";
        for (let i = 0; i < t.elems.length; i++) {
          if (i > 0) s += ", ";
          s += this.displayTy(t.elems[i]);
        }
        return s + ")";
      }
      case TY_STRUCT: return (ty as StructTy).name;
      case TY_ENUM:   return (ty as EnumTy).name;
      case TY_PARAM:  return (ty as ParamTy).name;
      case TY_INFER:  return "_";
      default: return "?";
    }
  }
}
