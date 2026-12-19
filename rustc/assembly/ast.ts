// ast.ts — Rust AST node definitions.
// Every node carries a Span for diagnostics. Nodes use tagged classes for dispatch.

import { Span } from "./token";

// ── Node IDs (for tagged dispatch) ──────────────────────────────────────────

// Items
export const ND_FN_ITEM       : i32 = 1;
export const ND_STRUCT_ITEM   : i32 = 2;
export const ND_ENUM_ITEM     : i32 = 3;
export const ND_IMPL_ITEM     : i32 = 4;
export const ND_TRAIT_ITEM    : i32 = 5;
export const ND_MOD_ITEM      : i32 = 6;
export const ND_USE_ITEM      : i32 = 7;
export const ND_TYPE_ALIAS    : i32 = 8;
export const ND_CONST_ITEM    : i32 = 9;
export const ND_STATIC_ITEM   : i32 = 10;
export const ND_EXTERN_BLOCK  : i32 = 11;

// Expressions
export const ND_LIT_EXPR      : i32 = 50;
export const ND_IDENT_EXPR    : i32 = 51;
export const ND_PATH_EXPR     : i32 = 52;
export const ND_BINARY_EXPR   : i32 = 53;
export const ND_UNARY_EXPR    : i32 = 54;
export const ND_CALL_EXPR     : i32 = 55;
export const ND_METHOD_EXPR   : i32 = 56;
export const ND_FIELD_EXPR    : i32 = 57;
export const ND_INDEX_EXPR    : i32 = 58;
export const ND_BLOCK_EXPR    : i32 = 59;
export const ND_IF_EXPR       : i32 = 60;
export const ND_MATCH_EXPR    : i32 = 61;
export const ND_LOOP_EXPR     : i32 = 62;
export const ND_WHILE_EXPR    : i32 = 63;
export const ND_FOR_EXPR      : i32 = 64;
export const ND_RETURN_EXPR   : i32 = 65;
export const ND_BREAK_EXPR    : i32 = 66;
export const ND_CONTINUE_EXPR : i32 = 67;
export const ND_ASSIGN_EXPR   : i32 = 68;
export const ND_ASSIGN_OP_EXPR: i32 = 69;
export const ND_REF_EXPR      : i32 = 70;
export const ND_DEREF_EXPR    : i32 = 71;
export const ND_CAST_EXPR     : i32 = 72;
export const ND_CLOSURE_EXPR  : i32 = 73;
export const ND_TUPLE_EXPR    : i32 = 74;
export const ND_ARRAY_EXPR    : i32 = 75;
export const ND_STRUCT_EXPR   : i32 = 76;
export const ND_RANGE_EXPR    : i32 = 77;
export const ND_TRY_EXPR      : i32 = 78; // expr?
export const ND_MACRO_CALL    : i32 = 79;
export const ND_PAREN_EXPR    : i32 = 80;
export const ND_UNSAFE_EXPR   : i32 = 81;
export const ND_IF_LET_EXPR   : i32 = 82;
export const ND_WHILE_LET_EXPR: i32 = 83;

// Statements
export const ND_LET_STMT      : i32 = 100;
export const ND_EXPR_STMT     : i32 = 101;
export const ND_ITEM_STMT     : i32 = 102;

// Types
export const ND_PATH_TYPE     : i32 = 150;
export const ND_REF_TYPE      : i32 = 151;
export const ND_SLICE_TYPE    : i32 = 152;
export const ND_ARRAY_TYPE    : i32 = 153;
export const ND_TUPLE_TYPE    : i32 = 154;
export const ND_FN_TYPE       : i32 = 155;
export const ND_INFER_TYPE    : i32 = 156;
export const ND_NEVER_TYPE    : i32 = 157;
export const ND_PTR_TYPE      : i32 = 158;
export const ND_DYN_TYPE      : i32 = 159;
export const ND_IMPL_TRAIT_TYPE: i32 = 160;

// Patterns
export const ND_IDENT_PAT     : i32 = 200;
export const ND_WILDCARD_PAT  : i32 = 201;
export const ND_LIT_PAT       : i32 = 202;
export const ND_REF_PAT       : i32 = 203;
export const ND_TUPLE_PAT     : i32 = 204;
export const ND_STRUCT_PAT    : i32 = 205;
export const ND_TUPLE_STRUCT_PAT: i32 = 206;
export const ND_RANGE_PAT     : i32 = 207;
export const ND_OR_PAT        : i32 = 208;
export const ND_PATH_PAT      : i32 = 209;
export const ND_SLICE_PAT     : i32 = 210;

// ── Base node ───────────────────────────────────────────────────────────────

export class AstNode {
  nd: i32;
  span: Span;
  constructor(nd: i32, span: Span) { this.nd = nd; this.span = span; }
}

// ── Visibility ──────────────────────────────────────────────────────────────

export const VIS_INHERITED : i32 = 0; // default (private)
export const VIS_PUB       : i32 = 1; // pub
export const VIS_PUB_CRATE : i32 = 2; // pub(crate)
export const VIS_PUB_SUPER : i32 = 3; // pub(super)

// ── Attributes ──────────────────────────────────────────────────────────────

export class Attribute {
  path: string;        // e.g. "derive", "cfg", "allow"
  tokens: string;      // raw token content inside parens
  isInner: bool;       // #![...] vs #[...]
  span: Span;
  constructor(path: string, tokens: string, isInner: bool, span: Span) {
    this.path = path; this.tokens = tokens; this.isInner = isInner; this.span = span;
  }
}

// ── Generic parameters ──────────────────────────────────────────────────────

export class GenericParam {
  name: string;
  bounds: Array<TypeNode>;    // trait bounds: T: Clone + Debug
  lifetimeBounds: Array<string>; // lifetime outlives bounds: 'a: 'b + 'c
  defaultType: TypeNode | null;
  isLifetime: bool;
  span: Span;
  constructor(name: string, span: Span) {
    this.name = name;
    this.bounds = new Array<TypeNode>();
    this.lifetimeBounds = new Array<string>();
    this.defaultType = null;
    this.isLifetime = false;
    this.span = span;
  }
}

export class Generics {
  params: Array<GenericParam>;
  whereClause: Array<WherePredicate>;
  span: Span;
  constructor(span: Span) {
    this.params = new Array<GenericParam>();
    this.whereClause = new Array<WherePredicate>();
    this.span = span;
  }

  // True if generics contain type parameters (not just lifetime params)
  hasTypeParams(): bool {
    for (let i = 0; i < this.params.length; i++) {
      if (!this.params[i].isLifetime) return true;
    }
    return false;
  }
}

export class WherePredicate {
  ty: TypeNode;
  bounds: Array<TypeNode>;
  lifetimeBounds: Array<string>; // lifetime bounds: T: 'a + 'b
  isLifetimePredicate: bool;     // true for 'a: 'b (lifetime-only predicate)
  lifetimeName: string;          // for lifetime predicates: the subject lifetime
  span: Span;
  constructor(ty: TypeNode, span: Span) {
    this.ty = ty;
    this.bounds = new Array<TypeNode>();
    this.lifetimeBounds = new Array<string>();
    this.isLifetimePredicate = false;
    this.lifetimeName = "";
    this.span = span;
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── ITEMS ────────────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

export class FnParam {
  pat: PatNode;
  ty: TypeNode;
  span: Span;
  constructor(pat: PatNode, ty: TypeNode, span: Span) {
    this.pat = pat; this.ty = ty; this.span = span;
  }
}

export class FnItem extends AstNode {
  name: string;
  vis: i32;
  generics: Generics;
  params: Array<FnParam>;
  retType: TypeNode | null;
  body: BlockExpr | null;    // null for trait method declarations
  isAsync: bool;
  isUnsafe: bool;
  attrs: Array<Attribute>;
  constructor(name: string, span: Span) {
    super(ND_FN_ITEM, span);
    this.name = name;
    this.vis = VIS_INHERITED;
    this.generics = new Generics(span);
    this.params = new Array<FnParam>();
    this.retType = null;
    this.body = null;
    this.isAsync = false;
    this.isUnsafe = false;
    this.attrs = new Array<Attribute>();
  }
}

export class StructField {
  name: string;
  ty: TypeNode;
  vis: i32;
  attrs: Array<Attribute>;
  span: Span;
  constructor(name: string, ty: TypeNode, span: Span) {
    this.name = name; this.ty = ty; this.vis = VIS_INHERITED;
    this.attrs = new Array<Attribute>(); this.span = span;
  }
}

export class StructItem extends AstNode {
  name: string;
  vis: i32;
  generics: Generics;
  fields: Array<StructField>;
  isTuple: bool;              // tuple struct: struct Foo(i32, i32);
  attrs: Array<Attribute>;
  constructor(name: string, span: Span) {
    super(ND_STRUCT_ITEM, span);
    this.name = name;
    this.vis = VIS_INHERITED;
    this.generics = new Generics(span);
    this.fields = new Array<StructField>();
    this.isTuple = false;
    this.attrs = new Array<Attribute>();
  }
}

export class EnumVariant {
  name: string;
  fields: Array<StructField>; // empty for unit variants
  isTuple: bool;
  discriminant: ExprNode | null;
  attrs: Array<Attribute>;
  span: Span;
  constructor(name: string, span: Span) {
    this.name = name; this.fields = new Array<StructField>();
    this.isTuple = false; this.discriminant = null;
    this.attrs = new Array<Attribute>(); this.span = span;
  }
}

export class EnumItem extends AstNode {
  name: string;
  vis: i32;
  generics: Generics;
  variants: Array<EnumVariant>;
  attrs: Array<Attribute>;
  constructor(name: string, span: Span) {
    super(ND_ENUM_ITEM, span);
    this.name = name;
    this.vis = VIS_INHERITED;
    this.generics = new Generics(span);
    this.variants = new Array<EnumVariant>();
    this.attrs = new Array<Attribute>();
  }
}

export class ImplItem extends AstNode {
  generics: Generics;
  selfType: TypeNode;
  traitRef: TypeNode | null;   // impl Trait for Type
  items: Array<AstNode>;      // fn items, type aliases, consts
  isUnsafe: bool;
  attrs: Array<Attribute>;
  constructor(selfType: TypeNode, span: Span) {
    super(ND_IMPL_ITEM, span);
    this.generics = new Generics(span);
    this.selfType = selfType;
    this.traitRef = null;
    this.items = new Array<AstNode>();
    this.isUnsafe = false;
    this.attrs = new Array<Attribute>();
  }
}

export class TraitItem extends AstNode {
  name: string;
  vis: i32;
  generics: Generics;
  superTraits: Array<TypeNode>;
  items: Array<AstNode>;
  isUnsafe: bool;
  attrs: Array<Attribute>;
  constructor(name: string, span: Span) {
    super(ND_TRAIT_ITEM, span);
    this.name = name;
    this.vis = VIS_INHERITED;
    this.generics = new Generics(span);
    this.superTraits = new Array<TypeNode>();
    this.items = new Array<AstNode>();
    this.isUnsafe = false;
    this.attrs = new Array<Attribute>();
  }
}

export class ModItem extends AstNode {
  name: string;
  vis: i32;
  items: Array<AstNode> | null; // null = declaration only (mod foo;)
  attrs: Array<Attribute>;
  constructor(name: string, span: Span) {
    super(ND_MOD_ITEM, span);
    this.name = name;
    this.vis = VIS_INHERITED;
    this.items = null;
    this.attrs = new Array<Attribute>();
  }
}

export class UseTree {
  prefix: Array<string>;
  kind: i32;                  // 0=simple, 1=glob(*), 2=nested, 3=alias
  alias: string;              // for `use foo as bar`
  nested: Array<UseTree>;
  span: Span;
  constructor(span: Span) {
    this.prefix = new Array<string>();
    this.kind = 0;
    this.alias = "";
    this.nested = new Array<UseTree>();
    this.span = span;
  }
}

export const USE_SIMPLE : i32 = 0;
export const USE_GLOB   : i32 = 1;
export const USE_NESTED : i32 = 2;

export class UseItem extends AstNode {
  vis: i32;
  tree: UseTree;
  attrs: Array<Attribute>;
  constructor(tree: UseTree, span: Span) {
    super(ND_USE_ITEM, span);
    this.vis = VIS_INHERITED;
    this.tree = tree;
    this.attrs = new Array<Attribute>();
  }
}

export class TypeAliasItem extends AstNode {
  name: string;
  vis: i32;
  generics: Generics;
  ty: TypeNode | null;        // null for trait associated types without default
  attrs: Array<Attribute>;
  constructor(name: string, span: Span) {
    super(ND_TYPE_ALIAS, span);
    this.name = name;
    this.vis = VIS_INHERITED;
    this.generics = new Generics(span);
    this.ty = null;
    this.attrs = new Array<Attribute>();
  }
}

export class ConstItem extends AstNode {
  name: string;
  vis: i32;
  ty: TypeNode;
  value: ExprNode | null;
  attrs: Array<Attribute>;
  constructor(name: string, ty: TypeNode, span: Span) {
    super(ND_CONST_ITEM, span);
    this.name = name;
    this.vis = VIS_INHERITED;
    this.ty = ty;
    this.value = null;
    this.attrs = new Array<Attribute>();
  }
}

export class StaticItem extends AstNode {
  name: string;
  vis: i32;
  isMut: bool;
  ty: TypeNode;
  value: ExprNode | null;
  attrs: Array<Attribute>;
  constructor(name: string, ty: TypeNode, span: Span) {
    super(ND_STATIC_ITEM, span);
    this.name = name;
    this.vis = VIS_INHERITED;
    this.isMut = false;
    this.ty = ty;
    this.value = null;
    this.attrs = new Array<Attribute>();
  }
}

export class ExternBlock extends AstNode {
  abi: string;                // "C", "system", etc.
  items: Array<AstNode>;
  attrs: Array<Attribute>;
  constructor(abi: string, span: Span) {
    super(ND_EXTERN_BLOCK, span);
    this.abi = abi;
    this.items = new Array<AstNode>();
    this.attrs = new Array<Attribute>();
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── TYPES ────────────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

export class TypeNode extends AstNode {
  constructor(nd: i32, span: Span) { super(nd, span); }
}

export class PathSegment {
  name: string;
  typeArgs: Array<TypeNode>;
  lifetimeArgs: Array<string>; // lifetime arguments: Wrapper<'a> → ["'a"]
  fnParamTypes: Array<TypeNode> | null;  // for Fn(T, U) syntax
  fnRetType: TypeNode | null;            // for Fn(T) -> U syntax
  span: Span;
  constructor(name: string, span: Span) {
    this.name = name;
    this.typeArgs = new Array<TypeNode>();
    this.lifetimeArgs = new Array<string>();
    this.fnParamTypes = null;
    this.fnRetType = null;
    this.span = span;
  }
}

export class PathType extends TypeNode {
  segments: Array<PathSegment>;
  isAbsolute: bool;           // starts with ::
  constructor(span: Span) {
    super(ND_PATH_TYPE, span);
    this.segments = new Array<PathSegment>();
    this.isAbsolute = false;
  }
}

export class RefType extends TypeNode {
  lifetime: string;           // "" if elided
  isMut: bool;
  inner: TypeNode;
  constructor(inner: TypeNode, isMut: bool, span: Span) {
    super(ND_REF_TYPE, span);
    this.lifetime = "";
    this.isMut = isMut;
    this.inner = inner;
  }
}

export class SliceType extends TypeNode {
  elem: TypeNode;
  constructor(elem: TypeNode, span: Span) {
    super(ND_SLICE_TYPE, span);
    this.elem = elem;
  }
}

export class ArrayType extends TypeNode {
  elem: TypeNode;
  len: ExprNode;
  constructor(elem: TypeNode, len: ExprNode, span: Span) {
    super(ND_ARRAY_TYPE, span);
    this.elem = elem;
    this.len = len;
  }
}

export class TupleType extends TypeNode {
  elems: Array<TypeNode>;
  constructor(span: Span) {
    super(ND_TUPLE_TYPE, span);
    this.elems = new Array<TypeNode>();
  }
}

export class FnType extends TypeNode {
  paramTypes: Array<TypeNode>;
  retType: TypeNode | null;
  constructor(span: Span) {
    super(ND_FN_TYPE, span);
    this.paramTypes = new Array<TypeNode>();
    this.retType = null;
  }
}

export class InferType extends TypeNode {
  constructor(span: Span) { super(ND_INFER_TYPE, span); }
}

export class NeverType extends TypeNode {
  constructor(span: Span) { super(ND_NEVER_TYPE, span); }
}

export class PtrType extends TypeNode {
  isMut: bool;
  inner: TypeNode;
  constructor(inner: TypeNode, isMut: bool, span: Span) {
    super(ND_PTR_TYPE, span);
    this.isMut = isMut;
    this.inner = inner;
  }
}

export class DynType extends TypeNode {
  bounds: Array<TypeNode>;
  constructor(span: Span) {
    super(ND_DYN_TYPE, span);
    this.bounds = new Array<TypeNode>();
  }
}

export class ImplTraitType extends TypeNode {
  bounds: Array<TypeNode>;
  constructor(span: Span) {
    super(ND_IMPL_TRAIT_TYPE, span);
    this.bounds = new Array<TypeNode>();
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── EXPRESSIONS ─────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

export class ExprNode extends AstNode {
  constructor(nd: i32, span: Span) { super(nd, span); }
}

// Literal kinds
export const LIT_INT   : i32 = 0;
export const LIT_FLOAT : i32 = 1;
export const LIT_STR   : i32 = 2;
export const LIT_CHAR  : i32 = 3;
export const LIT_BYTE  : i32 = 4;
export const LIT_BOOL  : i32 = 5;

export class LitExpr extends ExprNode {
  litKind: i32;
  strVal: string;
  intVal: i64;
  floatVal: f64;
  suffix: string;
  constructor(litKind: i32, span: Span) {
    super(ND_LIT_EXPR, span);
    this.litKind = litKind;
    this.strVal = "";
    this.intVal = 0;
    this.floatVal = 0.0;
    this.suffix = "";
  }
}

export class IdentExpr extends ExprNode {
  name: string;
  constructor(name: string, span: Span) {
    super(ND_IDENT_EXPR, span);
    this.name = name;
  }
}

export class PathExpr extends ExprNode {
  segments: Array<PathSegment>;
  isAbsolute: bool;
  constructor(span: Span) {
    super(ND_PATH_EXPR, span);
    this.segments = new Array<PathSegment>();
    this.isAbsolute = false;
  }
}

// Binary operator kinds
export const BOP_ADD    : i32 = 0;
export const BOP_SUB    : i32 = 1;
export const BOP_MUL    : i32 = 2;
export const BOP_DIV    : i32 = 3;
export const BOP_REM    : i32 = 4;
export const BOP_BITAND : i32 = 5;
export const BOP_BITOR  : i32 = 6;
export const BOP_BITXOR : i32 = 7;
export const BOP_SHL    : i32 = 8;
export const BOP_SHR    : i32 = 9;
export const BOP_AND    : i32 = 10;
export const BOP_OR     : i32 = 11;
export const BOP_EQ     : i32 = 12;
export const BOP_NE     : i32 = 13;
export const BOP_LT     : i32 = 14;
export const BOP_GT     : i32 = 15;
export const BOP_LE     : i32 = 16;
export const BOP_GE     : i32 = 17;

export class BinaryExpr extends ExprNode {
  op: i32;
  lhs: ExprNode;
  rhs: ExprNode;
  constructor(op: i32, lhs: ExprNode, rhs: ExprNode, span: Span) {
    super(ND_BINARY_EXPR, span);
    this.op = op; this.lhs = lhs; this.rhs = rhs;
  }
}

// Unary operator kinds
export const UOP_NEG    : i32 = 0; // -
export const UOP_NOT    : i32 = 1; // !
export const UOP_DEREF  : i32 = 2; // *

export class UnaryExpr extends ExprNode {
  op: i32;
  operand: ExprNode;
  constructor(op: i32, operand: ExprNode, span: Span) {
    super(ND_UNARY_EXPR, span);
    this.op = op; this.operand = operand;
  }
}

export class CallExpr extends ExprNode {
  callee: ExprNode;
  args: Array<ExprNode>;
  constructor(callee: ExprNode, span: Span) {
    super(ND_CALL_EXPR, span);
    this.callee = callee;
    this.args = new Array<ExprNode>();
  }
}

export class MethodCallExpr extends ExprNode {
  receiver: ExprNode;
  method: string;
  typeArgs: Array<TypeNode>;
  args: Array<ExprNode>;
  constructor(receiver: ExprNode, method: string, span: Span) {
    super(ND_METHOD_EXPR, span);
    this.receiver = receiver;
    this.method = method;
    this.typeArgs = new Array<TypeNode>();
    this.args = new Array<ExprNode>();
  }
}

export class FieldExpr extends ExprNode {
  object: ExprNode;
  field: string;              // name or tuple index as string
  constructor(object: ExprNode, field: string, span: Span) {
    super(ND_FIELD_EXPR, span);
    this.object = object;
    this.field = field;
  }
}

export class IndexExpr extends ExprNode {
  object: ExprNode;
  index: ExprNode;
  constructor(object: ExprNode, index: ExprNode, span: Span) {
    super(ND_INDEX_EXPR, span);
    this.object = object;
    this.index = index;
  }
}

export class Stmt extends AstNode {
  constructor(nd: i32, span: Span) { super(nd, span); }
}

export class LetStmt extends Stmt {
  pat: PatNode;
  ty: TypeNode | null;
  init: ExprNode | null;
  isMut: bool;
  constructor(pat: PatNode, span: Span) {
    super(ND_LET_STMT, span);
    this.pat = pat;
    this.ty = null;
    this.init = null;
    this.isMut = false;
  }
}

export class ExprStmt extends Stmt {
  expr: ExprNode;
  hasSemi: bool;
  constructor(expr: ExprNode, hasSemi: bool, span: Span) {
    super(ND_EXPR_STMT, span);
    this.expr = expr;
    this.hasSemi = hasSemi;
  }
}

export class ItemStmt extends Stmt {
  item: AstNode;
  constructor(item: AstNode, span: Span) {
    super(ND_ITEM_STMT, span);
    this.item = item;
  }
}

export class BlockExpr extends ExprNode {
  stmts: Array<Stmt>;
  tailExpr: ExprNode | null;  // final expression without semicolon
  constructor(span: Span) {
    super(ND_BLOCK_EXPR, span);
    this.stmts = new Array<Stmt>();
    this.tailExpr = null;
  }
}

export class IfExpr extends ExprNode {
  cond: ExprNode;
  thenBlock: BlockExpr;
  elseExpr: ExprNode | null;  // BlockExpr or another IfExpr
  constructor(cond: ExprNode, thenBlock: BlockExpr, span: Span) {
    super(ND_IF_EXPR, span);
    this.cond = cond;
    this.thenBlock = thenBlock;
    this.elseExpr = null;
  }
}

export class IfLetExpr extends ExprNode {
  pat: PatNode;
  scrutinee: ExprNode;
  thenBlock: BlockExpr;
  elseExpr: ExprNode | null;
  constructor(pat: PatNode, scrutinee: ExprNode, thenBlock: BlockExpr, span: Span) {
    super(ND_IF_LET_EXPR, span);
    this.pat = pat;
    this.scrutinee = scrutinee;
    this.thenBlock = thenBlock;
    this.elseExpr = null;
  }
}

export class MatchArm {
  pat: PatNode;
  guard: ExprNode | null;
  body: ExprNode;
  span: Span;
  constructor(pat: PatNode, body: ExprNode, span: Span) {
    this.pat = pat; this.guard = null; this.body = body; this.span = span;
  }
}

export class MatchExpr extends ExprNode {
  scrutinee: ExprNode;
  arms: Array<MatchArm>;
  constructor(scrutinee: ExprNode, span: Span) {
    super(ND_MATCH_EXPR, span);
    this.scrutinee = scrutinee;
    this.arms = new Array<MatchArm>();
  }
}

export class LoopExpr extends ExprNode {
  label: string;
  body: BlockExpr;
  constructor(body: BlockExpr, span: Span) {
    super(ND_LOOP_EXPR, span);
    this.label = "";
    this.body = body;
  }
}

export class WhileExpr extends ExprNode {
  label: string;
  cond: ExprNode;
  body: BlockExpr;
  constructor(cond: ExprNode, body: BlockExpr, span: Span) {
    super(ND_WHILE_EXPR, span);
    this.label = "";
    this.cond = cond;
    this.body = body;
  }
}

export class WhileLetExpr extends ExprNode {
  label: string;
  pat: PatNode;
  scrutinee: ExprNode;
  body: BlockExpr;
  constructor(pat: PatNode, scrutinee: ExprNode, body: BlockExpr, span: Span) {
    super(ND_WHILE_LET_EXPR, span);
    this.label = "";
    this.pat = pat;
    this.scrutinee = scrutinee;
    this.body = body;
  }
}

export class ForExpr extends ExprNode {
  label: string;
  pat: PatNode;
  iter: ExprNode;
  body: BlockExpr;
  constructor(pat: PatNode, iter: ExprNode, body: BlockExpr, span: Span) {
    super(ND_FOR_EXPR, span);
    this.label = "";
    this.pat = pat;
    this.iter = iter;
    this.body = body;
  }
}

export class ReturnExpr extends ExprNode {
  value: ExprNode | null;
  constructor(span: Span) {
    super(ND_RETURN_EXPR, span);
    this.value = null;
  }
}

export class BreakExpr extends ExprNode {
  label: string;
  value: ExprNode | null;
  constructor(span: Span) {
    super(ND_BREAK_EXPR, span);
    this.label = "";
    this.value = null;
  }
}

export class ContinueExpr extends ExprNode {
  label: string;
  constructor(span: Span) {
    super(ND_CONTINUE_EXPR, span);
    this.label = "";
  }
}

// Assign-op kinds (reuse BOP_* for the underlying operation)
export class AssignExpr extends ExprNode {
  lhs: ExprNode;
  rhs: ExprNode;
  constructor(lhs: ExprNode, rhs: ExprNode, span: Span) {
    super(ND_ASSIGN_EXPR, span);
    this.lhs = lhs; this.rhs = rhs;
  }
}

export class AssignOpExpr extends ExprNode {
  op: i32;                    // BOP_ADD, BOP_SUB, etc.
  lhs: ExprNode;
  rhs: ExprNode;
  constructor(op: i32, lhs: ExprNode, rhs: ExprNode, span: Span) {
    super(ND_ASSIGN_OP_EXPR, span);
    this.op = op; this.lhs = lhs; this.rhs = rhs;
  }
}

export class RefExpr extends ExprNode {
  isMut: bool;
  operand: ExprNode;
  constructor(operand: ExprNode, isMut: bool, span: Span) {
    super(ND_REF_EXPR, span);
    this.isMut = isMut;
    this.operand = operand;
  }
}

export class DerefExpr extends ExprNode {
  operand: ExprNode;
  constructor(operand: ExprNode, span: Span) {
    super(ND_DEREF_EXPR, span);
    this.operand = operand;
  }
}

export class CastExpr extends ExprNode {
  expr: ExprNode;
  ty: TypeNode;
  constructor(expr: ExprNode, ty: TypeNode, span: Span) {
    super(ND_CAST_EXPR, span);
    this.expr = expr; this.ty = ty;
  }
}

export class ClosureParam {
  pat: PatNode;
  ty: TypeNode | null;
  span: Span;
  constructor(pat: PatNode, span: Span) {
    this.pat = pat; this.ty = null; this.span = span;
  }
}

export class ClosureExpr extends ExprNode {
  params: Array<ClosureParam>;
  retType: TypeNode | null;
  body: ExprNode;
  isMove: bool;
  constructor(body: ExprNode, span: Span) {
    super(ND_CLOSURE_EXPR, span);
    this.params = new Array<ClosureParam>();
    this.retType = null;
    this.body = body;
    this.isMove = false;
  }
}

export class TupleExpr extends ExprNode {
  elems: Array<ExprNode>;
  constructor(span: Span) {
    super(ND_TUPLE_EXPR, span);
    this.elems = new Array<ExprNode>();
  }
}

export class ArrayExpr extends ExprNode {
  elems: Array<ExprNode>;
  repeatValue: ExprNode | null; // [expr; count]
  repeatCount: ExprNode | null;
  constructor(span: Span) {
    super(ND_ARRAY_EXPR, span);
    this.elems = new Array<ExprNode>();
    this.repeatValue = null;
    this.repeatCount = null;
  }
}

export class StructFieldInit {
  name: string;
  value: ExprNode;
  span: Span;
  constructor(name: string, value: ExprNode, span: Span) {
    this.name = name; this.value = value; this.span = span;
  }
}

export class StructExpr extends ExprNode {
  path: Array<PathSegment>;
  fields: Array<StructFieldInit>;
  rest: ExprNode | null;      // ..other
  constructor(span: Span) {
    super(ND_STRUCT_EXPR, span);
    this.path = new Array<PathSegment>();
    this.fields = new Array<StructFieldInit>();
    this.rest = null;
  }
}

export class RangeExpr extends ExprNode {
  lo: ExprNode | null;
  hi: ExprNode | null;
  inclusive: bool;
  constructor(span: Span) {
    super(ND_RANGE_EXPR, span);
    this.lo = null; this.hi = null; this.inclusive = false;
  }
}

export class TryExpr extends ExprNode {
  operand: ExprNode;
  constructor(operand: ExprNode, span: Span) {
    super(ND_TRY_EXPR, span);
    this.operand = operand;
  }
}

export class MacroCallExpr extends ExprNode {
  path: string;
  tokens: string;             // raw token content (e.g. for println!)
  constructor(path: string, tokens: string, span: Span) {
    super(ND_MACRO_CALL, span);
    this.path = path;
    this.tokens = tokens;
  }
}

export class ParenExpr extends ExprNode {
  inner: ExprNode;
  constructor(inner: ExprNode, span: Span) {
    super(ND_PAREN_EXPR, span);
    this.inner = inner;
  }
}

export class UnsafeExpr extends ExprNode {
  body: BlockExpr;
  constructor(body: BlockExpr, span: Span) {
    super(ND_UNSAFE_EXPR, span);
    this.body = body;
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── PATTERNS ────────────────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

export class PatNode extends AstNode {
  constructor(nd: i32, span: Span) { super(nd, span); }
}

export class IdentPat extends PatNode {
  name: string;
  isMut: bool;
  isRef: bool;
  binding: PatNode | null;    // @ pattern
  constructor(name: string, span: Span) {
    super(ND_IDENT_PAT, span);
    this.name = name;
    this.isMut = false;
    this.isRef = false;
    this.binding = null;
  }
}

export class WildcardPat extends PatNode {
  constructor(span: Span) { super(ND_WILDCARD_PAT, span); }
}

export class LitPat extends PatNode {
  expr: ExprNode;
  isNeg: bool;
  constructor(expr: ExprNode, span: Span) {
    super(ND_LIT_PAT, span);
    this.expr = expr;
    this.isNeg = false;
  }
}

export class RefPat extends PatNode {
  isMut: bool;
  inner: PatNode;
  constructor(inner: PatNode, isMut: bool, span: Span) {
    super(ND_REF_PAT, span);
    this.isMut = isMut;
    this.inner = inner;
  }
}

export class TuplePat extends PatNode {
  elems: Array<PatNode>;
  constructor(span: Span) {
    super(ND_TUPLE_PAT, span);
    this.elems = new Array<PatNode>();
  }
}

export class StructFieldPat {
  name: string;
  pat: PatNode;
  span: Span;
  constructor(name: string, pat: PatNode, span: Span) {
    this.name = name; this.pat = pat; this.span = span;
  }
}

export class StructPat extends PatNode {
  path: Array<PathSegment>;
  fields: Array<StructFieldPat>;
  hasRest: bool;              // { x, y, .. }
  constructor(span: Span) {
    super(ND_STRUCT_PAT, span);
    this.path = new Array<PathSegment>();
    this.fields = new Array<StructFieldPat>();
    this.hasRest = false;
  }
}

export class TupleStructPat extends PatNode {
  path: Array<PathSegment>;
  elems: Array<PatNode>;
  constructor(span: Span) {
    super(ND_TUPLE_STRUCT_PAT, span);
    this.path = new Array<PathSegment>();
    this.elems = new Array<PatNode>();
  }
}

export class RangePat extends PatNode {
  lo: PatNode | null;
  hi: PatNode | null;
  inclusive: bool;
  constructor(span: Span) {
    super(ND_RANGE_PAT, span);
    this.lo = null; this.hi = null; this.inclusive = false;
  }
}

export class OrPat extends PatNode {
  pats: Array<PatNode>;
  constructor(span: Span) {
    super(ND_OR_PAT, span);
    this.pats = new Array<PatNode>();
  }
}

export class PathPat extends PatNode {
  segments: Array<PathSegment>;
  constructor(span: Span) {
    super(ND_PATH_PAT, span);
    this.segments = new Array<PathSegment>();
  }
}

export class SlicePat extends PatNode {
  elems: Array<PatNode>;
  constructor(span: Span) {
    super(ND_SLICE_PAT, span);
    this.elems = new Array<PatNode>();
  }
}

// ══════════════════════════════════════════════════════════════════════════════
// ── CRATE (top-level) ───────────────────────────────────────────────────────
// ══════════════════════════════════════════════════════════════════════════════

export class Crate {
  items: Array<AstNode>;
  attrs: Array<Attribute>;    // inner attributes (#![...])
  constructor() {
    this.items = new Array<AstNode>();
    this.attrs = new Array<Attribute>();
  }
}
