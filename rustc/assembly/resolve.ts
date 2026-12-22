// resolve.ts — Name resolution and type checking pass.
// Runs after parsing, before codegen. Catches undefined variables, functions,
// types, wrong argument counts, unknown struct fields, and unknown enum variants.

import {
  AstNode, Crate,
  FnItem, FnParam, StructItem, EnumItem, ImplItem, TraitItem, ModItem, UseItem,
  TypeAliasItem, ConstItem, StaticItem, ExternBlock,
  ND_FN_ITEM, ND_STRUCT_ITEM, ND_ENUM_ITEM, ND_IMPL_ITEM, ND_TRAIT_ITEM,
  ND_MOD_ITEM, ND_USE_ITEM, ND_TYPE_ALIAS, ND_CONST_ITEM, ND_STATIC_ITEM,
  ND_EXTERN_BLOCK,
  ExprNode, LitExpr, IdentExpr, PathExpr, BinaryExpr, UnaryExpr,
  CallExpr, MethodCallExpr, FieldExpr, IndexExpr, BlockExpr,
  IfExpr, IfLetExpr, MatchExpr, MatchArm, LoopExpr, WhileExpr, WhileLetExpr,
  ForExpr, ReturnExpr, BreakExpr, ContinueExpr,
  AssignExpr, AssignOpExpr, RefExpr, DerefExpr, CastExpr,
  ClosureExpr, TupleExpr, ArrayExpr, StructExpr, RangeExpr, TryExpr,
  MacroCallExpr, ParenExpr, UnsafeExpr,
  ND_LIT_EXPR, ND_IDENT_EXPR, ND_PATH_EXPR, ND_BINARY_EXPR, ND_UNARY_EXPR,
  ND_CALL_EXPR, ND_METHOD_EXPR, ND_FIELD_EXPR, ND_INDEX_EXPR, ND_BLOCK_EXPR,
  ND_IF_EXPR, ND_IF_LET_EXPR, ND_MATCH_EXPR, ND_LOOP_EXPR, ND_WHILE_EXPR,
  ND_WHILE_LET_EXPR, ND_FOR_EXPR, ND_RETURN_EXPR, ND_BREAK_EXPR, ND_CONTINUE_EXPR,
  ND_ASSIGN_EXPR, ND_ASSIGN_OP_EXPR, ND_REF_EXPR, ND_DEREF_EXPR, ND_CAST_EXPR,
  ND_CLOSURE_EXPR, ND_TUPLE_EXPR, ND_ARRAY_EXPR, ND_STRUCT_EXPR, ND_RANGE_EXPR,
  ND_TRY_EXPR, ND_MACRO_CALL, ND_PAREN_EXPR, ND_UNSAFE_EXPR,
  Stmt, LetStmt, ExprStmt, ItemStmt,
  ND_LET_STMT, ND_EXPR_STMT, ND_ITEM_STMT,
  PatNode, IdentPat, TuplePat, StructPat, TupleStructPat, StructFieldPat, RefPat,
  ND_IDENT_PAT, ND_TUPLE_PAT, ND_STRUCT_PAT, ND_TUPLE_STRUCT_PAT, ND_REF_PAT,
  TypeNode, PathType, RefType, SliceType, ArrayType, TupleType,
  ND_PATH_TYPE, ND_REF_TYPE, ND_SLICE_TYPE, ND_ARRAY_TYPE, ND_TUPLE_TYPE,
  UseTree, USE_NESTED, USE_GLOB,
  PathSegment, StructFieldInit,
} from "./ast";

import { Span } from "./token";

// ── Resolve scope ────────────────────────────────────────────────────────────
// Borrow/move checking is handled by NLL pass (nll.ts).
// RScope only tracks name resolution here.

class RScope {
  names: Map<string, bool>;
  parent: RScope | null;
  constructor(parent: RScope | null) {
    this.names = new Map<string, bool>();
    this.parent = parent;
  }

  define(name: string, isMut: bool = false): void {
    this.names.set(name, isMut);
  }

  has(name: string): bool {
    if (this.names.has(name)) return true;
    if (this.parent != null) return this.parent!.has(name);
    return false;
  }
}

// ── Function signature info ──────────────────────────────────────────────────

class FnInfo {
  arity: i32;        // number of parameters
  isGeneric: bool;
  constructor(arity: i32, isGeneric: bool) {
    this.arity = arity;
    this.isGeneric = isGeneric;
  }
}

// ── Resolver error ───────────────────────────────────────────────────────────

export class ResolveError {
  message: string;
  span: Span;
  constructor(message: string, span: Span) {
    this.message = message;
    this.span = span;
  }
}

// ── Resolver ─────────────────────────────────────────────────────────────────

export class Resolver {
  errors: Array<ResolveError>;

  // Top-level declarations
  functions: Map<string, FnInfo>;
  structs: Map<string, Array<string>>;     // struct name → field names
  enums: Map<string, Array<string>>;       // enum name → variant names
  variantToEnum: Map<string, string>;      // variant name → enum name
  variantArity: Map<string, i32>;          // "Enum::Variant" → field count
  traits: Set<string>;
  constants: Set<string>;
  statics: Set<string>;
  typeNames: Set<string>;                  // all known type names
  useAliases: Map<string, string>;

  // Module support
  modulePrefix: string;

  // Built-in names that should not trigger "undefined" errors
  private builtinTypes: Set<string>;
  private builtinFns: Set<string>;

  constructor() {
    this.errors = new Array<ResolveError>();
    this.functions = new Map<string, FnInfo>();
    this.structs = new Map<string, Array<string>>();
    this.enums = new Map<string, Array<string>>();
    this.variantToEnum = new Map<string, string>();
    this.variantArity = new Map<string, i32>();
    this.traits = new Set<string>();
    this.constants = new Set<string>();
    this.statics = new Set<string>();
    this.typeNames = new Set<string>();
    this.useAliases = new Map<string, string>();
    this.modulePrefix = "";
    this.builtinTypes = new Set<string>();
    this.builtinFns = new Set<string>();

    // Initialize built-in types
    const btypes: string[] = ["i8", "i16", "i32", "i64", "i128", "isize",
                     "u8", "u16", "u32", "u64", "u128", "usize",
                     "f32", "f64", "bool", "char", "str",
                     "String", "Vec", "HashMap", "Box", "Option", "Result",
                     "Self"];
    for (let i = 0; i < btypes.length; i++) this.builtinTypes.add(btypes[i]);

    // Initialize built-in function-like names
    const bfns: string[] = ["drop", "std::mem::drop"];
    for (let i = 0; i < bfns.length; i++) this.builtinFns.add(bfns[i]);

    // Built-in Option enum (prelude)
    const optVars = new Array<string>();
    optVars.push("None");
    optVars.push("Some");
    this.enums.set("Option", optVars);
    this.variantToEnum.set("None", "Option");
    this.variantToEnum.set("Some", "Option");
    this.variantArity.set("Option::None", 0);
    this.variantArity.set("Option::Some", 1);

    // Built-in Result enum (prelude)
    const resVars = new Array<string>();
    resVars.push("Ok");
    resVars.push("Err");
    this.enums.set("Result", resVars);
    this.variantToEnum.set("Ok", "Result");
    this.variantToEnum.set("Err", "Result");
    this.variantArity.set("Result::Ok", 1);
    this.variantArity.set("Result::Err", 1);
  }

  // ── Entry point ──────────────────────────────────────────────────────────

  resolve(crate: Crate): void {
    // Phase 1: collect all top-level declarations
    this.collectDefs(crate);

    // Phase 2: walk function bodies — resolve names
    for (let i = 0; i < crate.items.length; i++) {
      this.resolveItem(crate.items[i]);
    }
  }

  // ── Error helper ─────────────────────────────────────────────────────────

  private error(msg: string, span: Span): void {
    this.errors.push(new ResolveError(msg, span));
  }

  // ── Phase 1: collect definitions ─────────────────────────────────────────

  private collectDefs(crate: Crate): void {
    for (let i = 0; i < crate.items.length; i++) {
      this.collectItem(crate.items[i]);
    }
  }

  private collectItem(node: AstNode): void {
    switch (node.nd) {
      case ND_FN_ITEM: {
        const fn_ = node as FnItem;
        const qualName = this.modulePrefix + fn_.name;
        this.functions.set(qualName, new FnInfo(fn_.params.length, fn_.generics.hasTypeParams()));
        break;
      }
      case ND_STRUCT_ITEM: {
        const s = node as StructItem;
        this.typeNames.add(s.name);
        const fields = new Array<string>();
        for (let i = 0; i < s.fields.length; i++) {
          fields.push(s.fields[i].name);
        }
        this.structs.set(s.name, fields);
        // Tuple structs are callable constructors: Counter(42)
        if (s.isTuple) {
          this.functions.set(s.name, new FnInfo(s.fields.length, s.generics.hasTypeParams()));
        }
        // Unit structs (no fields, not tuple) are usable as values
        if (!s.isTuple && s.fields.length == 0) {
          this.constants.add(s.name);
        }
        break;
      }
      case ND_ENUM_ITEM: {
        const e = node as EnumItem;
        this.typeNames.add(e.name);
        const variants = new Array<string>();
        for (let i = 0; i < e.variants.length; i++) {
          const v = e.variants[i];
          variants.push(v.name);
          this.variantToEnum.set(v.name, e.name);
          this.variantArity.set(e.name + "::" + v.name, v.fields.length);
        }
        this.enums.set(e.name, variants);
        break;
      }
      case ND_IMPL_ITEM: {
        const impl_ = node as ImplItem;
        const selfName = this.typeNodeName(impl_.selfType);
        for (let i = 0; i < impl_.items.length; i++) {
          if (impl_.items[i].nd == ND_FN_ITEM) {
            const fn_ = impl_.items[i] as FnItem;
            const qualName = selfName + "::" + fn_.name;
            this.functions.set(qualName, new FnInfo(fn_.params.length, fn_.generics.hasTypeParams()));
          }
        }
        break;
      }
      case ND_TRAIT_ITEM: {
        const tr = node as TraitItem;
        this.traits.add(tr.name);
        this.typeNames.add(tr.name);
        break;
      }
      case ND_MOD_ITEM: {
        const m = node as ModItem;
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
        this.collectUse((node as UseItem).tree, "");
        break;
      }
      case ND_TYPE_ALIAS: {
        const ta = node as TypeAliasItem;
        this.typeNames.add(ta.name);
        break;
      }
      case ND_CONST_ITEM: {
        const ci = node as ConstItem;
        this.constants.add(ci.name);
        break;
      }
      case ND_STATIC_ITEM: {
        const si = node as StaticItem;
        this.statics.add(si.name);
        break;
      }
      case ND_EXTERN_BLOCK: {
        const eb = node as ExternBlock;
        for (let i = 0; i < eb.items.length; i++) {
          if (eb.items[i].nd == ND_FN_ITEM) {
            const fn_ = eb.items[i] as FnItem;
            this.functions.set(fn_.name, new FnInfo(fn_.params.length, false));
          }
        }
        break;
      }
    }
  }

  private collectUse(tree: UseTree, prefix: string): void {
    let path = prefix;
    for (let i = 0; i < tree.prefix.length; i++) {
      if (tree.prefix[i] == "crate") continue;
      if (path != "") path += "::";
      path += tree.prefix[i];
    }
    if (tree.kind == USE_NESTED) {
      for (let i = 0; i < tree.nested.length; i++) {
        this.collectUse(tree.nested[i], path);
      }
      return;
    }
    if (tree.kind == USE_GLOB) return;
    if (tree.prefix.length > 0) {
      const lastName = tree.prefix[tree.prefix.length - 1];
      const alias = tree.alias != "" ? tree.alias : lastName;
      if (alias != "crate") {
        this.useAliases.set(alias, path);
      }
    }
  }

  // ── Lifetime elision ──────────────────────────────────────────────────────

  private nextLifetimeId: i32 = 0;

  private freshLifetime(): string {
    this.nextLifetimeId++;
    return "'_elided" + this.nextLifetimeId.toString();
  }

  // Collect all RefType nodes from a TypeNode (recursively)
  private collectRefTypes(ty: TypeNode, out: Array<RefType>): void {
    if (ty.nd == ND_REF_TYPE) {
      out.push(ty as RefType);
      this.collectRefTypes((ty as RefType).inner, out);
    } else if (ty.nd == ND_SLICE_TYPE) {
      this.collectRefTypes((ty as SliceType).elem, out);
    } else if (ty.nd == ND_ARRAY_TYPE) {
      this.collectRefTypes((ty as ArrayType).elem, out);
    } else if (ty.nd == ND_TUPLE_TYPE) {
      const tt = ty as TupleType;
      for (let i = 0; i < tt.elems.length; i++) {
        this.collectRefTypes(tt.elems[i], out);
      }
    }
  }

  // Apply lifetime elision rules to a function signature (mutates the AST)
  private elideLifetimes(fn_: FnItem, isSelfMethod: bool): void {
    // Rule 1: assign fresh lifetimes to all elided input references
    const inputRefs = new Array<RefType>();
    let selfLifetime = "";
    for (let i = 0; i < fn_.params.length; i++) {
      const paramRefs = new Array<RefType>();
      this.collectRefTypes(fn_.params[i].ty, paramRefs);
      for (let j = 0; j < paramRefs.length; j++) {
        if (paramRefs[j].lifetime == "") {
          paramRefs[j].lifetime = this.freshLifetime();
        }
        inputRefs.push(paramRefs[j]);
      }
      // Track self lifetime (first &self / &mut self param)
      if (i == 0 && isSelfMethod && paramRefs.length > 0) {
        selfLifetime = paramRefs[0].lifetime;
      }
    }

    // Collect elided output references
    if (fn_.retType == null) return;
    const outputRefs = new Array<RefType>();
    this.collectRefTypes(fn_.retType!, outputRefs);
    let needsElision = false;
    for (let i = 0; i < outputRefs.length; i++) {
      if (outputRefs[i].lifetime == "") { needsElision = true; break; }
    }
    if (!needsElision) return;

    // Rule 3: if &self / &mut self, all output lifetimes get self's lifetime
    if (selfLifetime != "") {
      for (let i = 0; i < outputRefs.length; i++) {
        if (outputRefs[i].lifetime == "") {
          outputRefs[i].lifetime = selfLifetime;
        }
      }
      return;
    }

    // Rule 2: if exactly one input lifetime, use it for all outputs
    if (inputRefs.length == 1) {
      for (let i = 0; i < outputRefs.length; i++) {
        if (outputRefs[i].lifetime == "") {
          outputRefs[i].lifetime = inputRefs[0].lifetime;
        }
      }
      return;
    }

    // Multiple input lifetimes, no self → cannot elide output
    // (In real Rust this is an error, but we just leave them empty for now)
  }

  // ── Phase 2: resolve names in items ──────────────────────────────────────

  private resolveItem(node: AstNode): void {
    switch (node.nd) {
      case ND_FN_ITEM: {
        const fn_ = node as FnItem;
        if (fn_.body == null) break;
        if (fn_.generics.hasTypeParams()) break; // skip type-parameter generics
        // Apply lifetime elision
        this.elideLifetimes(fn_, false);
        // Check parameter type annotations
        for (let i = 0; i < fn_.params.length; i++) {
          this.checkType(fn_.params[i].ty);
        }
        if (fn_.retType != null) this.checkType(fn_.retType!);
        // Build scope with parameters
        const scope = new RScope(null);
        for (let i = 0; i < fn_.params.length; i++) {
          this.defineFromPat(fn_.params[i].pat, scope);
        }
        this.resolveBlock(fn_.body!, scope);
        break;
      }
      case ND_IMPL_ITEM: {
        const impl_ = node as ImplItem;
        // Register impl-level type params as known type names
        const implTypeParams = new Array<string>();
        for (let gi = 0; gi < impl_.generics.params.length; gi++) {
          const gp = impl_.generics.params[gi];
          if (!gp.isLifetime) {
            implTypeParams.push(gp.name);
            this.typeNames.add(gp.name);
          }
        }
        for (let i = 0; i < impl_.items.length; i++) {
          if (impl_.items[i].nd == ND_FN_ITEM) {
            const fn_ = impl_.items[i] as FnItem;
            if (fn_.body == null) continue;
            if (fn_.generics.hasTypeParams()) continue;
            // Check if first param is &self / &mut self
            const isSelfMethod = fn_.params.length > 0 && this.isSelfParam(fn_.params[0]);
            this.elideLifetimes(fn_, isSelfMethod);
            const scope = new RScope(null);
            // `self` is implicitly in scope
            scope.define("self", false);
            for (let j = 0; j < fn_.params.length; j++) {
              this.defineFromPat(fn_.params[j].pat, scope);
            }
            if (fn_.retType != null) this.checkType(fn_.retType!);
            this.resolveBlock(fn_.body!, scope);
          }
        }
        // Unregister impl-level type params
        for (let gi = 0; gi < implTypeParams.length; gi++) {
          this.typeNames.delete(implTypeParams[gi]);
        }
        break;
      }
      case ND_MOD_ITEM: {
        const m = node as ModItem;
        if (m.items != null) {
          const prevPrefix = this.modulePrefix;
          this.modulePrefix = prevPrefix + m.name + "::";
          for (let i = 0; i < m.items!.length; i++) {
            this.resolveItem(m.items![i]);
          }
          this.modulePrefix = prevPrefix;
        }
        break;
      }
    }
  }

  // ── Resolve expressions ──────────────────────────────────────────────────

  private resolveExpr(expr: ExprNode, scope: RScope): void {
    switch (expr.nd) {
      case ND_LIT_EXPR:
        break;
      case ND_IDENT_EXPR: {
        const ie = expr as IdentExpr;
        const name = ie.name;
        // Check: in scope, or is a constant/static/function/enum variant/use alias
        if (!scope.has(name) &&
            !this.constants.has(name) &&
            !this.statics.has(name) &&
            !this.functions.has(name) &&
            !this.functions.has(this.modulePrefix + name) &&
            !this.variantToEnum.has(name) &&
            !this.useAliases.has(name) &&
            !this.builtinFns.has(name) &&
            name != "true" && name != "false" && name != "self") {
          this.error("cannot find value `" + name + "` in this scope", expr.span);
        }
        break;
      }
      case ND_PATH_EXPR: {
        // Paths like Foo::bar, Some, None — skip checking for now
        // (enum variants, associated functions, module paths)
        break;
      }
      case ND_BINARY_EXPR: {
        const bin = expr as BinaryExpr;
        this.resolveExpr(bin.lhs, scope);
        this.resolveExpr(bin.rhs, scope);
        break;
      }
      case ND_UNARY_EXPR: {
        const un = expr as UnaryExpr;
        this.resolveExpr(un.operand, scope);
        break;
      }
      case ND_CALL_EXPR: {
        const call = expr as CallExpr;
        this.resolveCallExpr(call, scope);
        break;
      }
      case ND_METHOD_EXPR: {
        const mc = expr as MethodCallExpr;
        this.resolveExpr(mc.receiver, scope);
        for (let i = 0; i < mc.args.length; i++) {
          this.resolveExpr(mc.args[i], scope);
        }
        break;
      }
      case ND_FIELD_EXPR: {
        const fe = expr as FieldExpr;
        this.resolveExpr(fe.object, scope);
        break;
      }
      case ND_INDEX_EXPR: {
        const idx = expr as IndexExpr;
        this.resolveExpr(idx.object, scope);
        this.resolveExpr(idx.index, scope);
        break;
      }
      case ND_BLOCK_EXPR: {
        this.resolveBlock(expr as BlockExpr, scope);
        break;
      }
      case ND_IF_EXPR: {
        const ifE = expr as IfExpr;
        this.resolveExpr(ifE.cond, scope);
        this.resolveBlock(ifE.thenBlock, scope);
        if (ifE.elseExpr != null) this.resolveExpr(ifE.elseExpr!, scope);
        break;
      }
      case ND_IF_LET_EXPR: {
        const ifLet = expr as IfLetExpr;
        this.resolveExpr(ifLet.scrutinee, scope);
        const thenScope = new RScope(scope);
        this.defineFromPat(ifLet.pat, thenScope);
        this.resolveBlock(ifLet.thenBlock, thenScope);
        if (ifLet.elseExpr != null) this.resolveExpr(ifLet.elseExpr!, scope);
        break;
      }
      case ND_MATCH_EXPR: {
        const match_ = expr as MatchExpr;
        this.resolveExpr(match_.scrutinee, scope);
        for (let i = 0; i < match_.arms.length; i++) {
          const arm = match_.arms[i];
          const armScope = new RScope(scope);
          this.defineFromPat(arm.pat, armScope);
          if (arm.guard != null) this.resolveExpr(arm.guard!, armScope);
          this.resolveExpr(arm.body, armScope);
        }
        break;
      }
      case ND_LOOP_EXPR: {
        const loop_ = expr as LoopExpr;
        this.resolveBlock(loop_.body, scope);
        break;
      }
      case ND_WHILE_EXPR: {
        const while_ = expr as WhileExpr;
        this.resolveExpr(while_.cond, scope);
        this.resolveBlock(while_.body, scope);
        break;
      }
      case ND_WHILE_LET_EXPR: {
        const wl = expr as WhileLetExpr;
        this.resolveExpr(wl.scrutinee, scope);
        const bodyScope = new RScope(scope);
        this.defineFromPat(wl.pat, bodyScope);
        this.resolveBlock(wl.body, bodyScope);
        break;
      }
      case ND_FOR_EXPR: {
        const for_ = expr as ForExpr;
        this.resolveExpr(for_.iter, scope);
        const bodyScope = new RScope(scope);
        this.defineFromPat(for_.pat, bodyScope);
        this.resolveBlock(for_.body, bodyScope);
        break;
      }
      case ND_RETURN_EXPR: {
        const ret = expr as ReturnExpr;
        if (ret.value != null) this.resolveExpr(ret.value!, scope);
        break;
      }
      case ND_BREAK_EXPR: {
        const brk = expr as BreakExpr;
        if (brk.value != null) this.resolveExpr(brk.value!, scope);
        break;
      }
      case ND_CONTINUE_EXPR:
        break;
      case ND_ASSIGN_EXPR: {
        const assign = expr as AssignExpr;
        this.resolveExpr(assign.lhs, scope);
        this.resolveExpr(assign.rhs, scope);
        break;
      }
      case ND_ASSIGN_OP_EXPR: {
        const aop = expr as AssignOpExpr;
        this.resolveExpr(aop.lhs, scope);
        this.resolveExpr(aop.rhs, scope);
        break;
      }
      case ND_REF_EXPR: {
        const ref_ = expr as RefExpr;
        this.resolveExpr(ref_.operand, scope);
        break;
      }
      case ND_DEREF_EXPR: {
        const deref = expr as DerefExpr;
        this.resolveExpr(deref.operand, scope);
        break;
      }
      case ND_CAST_EXPR: {
        const cast = expr as CastExpr;
        this.resolveExpr(cast.expr, scope);
        this.checkType(cast.ty);
        break;
      }
      case ND_CLOSURE_EXPR: {
        const cl = expr as ClosureExpr;
        const clScope = new RScope(scope);
        for (let i = 0; i < cl.params.length; i++) {
          this.defineFromPat(cl.params[i].pat, clScope);
        }
        this.resolveExpr(cl.body, clScope);
        break;
      }
      case ND_TUPLE_EXPR: {
        const tup = expr as TupleExpr;
        for (let i = 0; i < tup.elems.length; i++) {
          this.resolveExpr(tup.elems[i], scope);
        }
        break;
      }
      case ND_ARRAY_EXPR: {
        const arr = expr as ArrayExpr;
        for (let i = 0; i < arr.elems.length; i++) {
          this.resolveExpr(arr.elems[i], scope);
        }
        if (arr.repeatValue != null) this.resolveExpr(arr.repeatValue!, scope);
        if (arr.repeatCount != null) this.resolveExpr(arr.repeatCount!, scope);
        break;
      }
      case ND_STRUCT_EXPR: {
        const se = expr as StructExpr;
        // Check struct name
        const sName = se.path.length > 0 ? se.path[se.path.length - 1].name : "";
        if (sName != "" && !this.structs.has(sName) && !this.variantToEnum.has(sName)) {
          this.error("cannot find struct `" + sName + "` in this scope", expr.span);
        }
        // Check fields
        if (sName != "" && this.structs.has(sName)) {
          const knownFields = this.structs.get(sName);
          for (let i = 0; i < se.fields.length; i++) {
            const fi = se.fields[i];
            let found = false;
            for (let j = 0; j < knownFields.length; j++) {
              if (knownFields[j] == fi.name) { found = true; break; }
            }
            if (!found) {
              this.error("struct `" + sName + "` has no field named `" + fi.name + "`", fi.span);
            }
            this.resolveExpr(fi.value, scope);
          }
        } else {
          for (let i = 0; i < se.fields.length; i++) {
            this.resolveExpr(se.fields[i].value, scope);
          }
        }
        if (se.rest != null) this.resolveExpr(se.rest!, scope);
        break;
      }
      case ND_RANGE_EXPR: {
        const range = expr as RangeExpr;
        if (range.lo != null) this.resolveExpr(range.lo!, scope);
        if (range.hi != null) this.resolveExpr(range.hi!, scope);
        break;
      }
      case ND_TRY_EXPR: {
        this.resolveExpr((expr as TryExpr).operand, scope);
        break;
      }
      case ND_MACRO_CALL:
        // Macros have raw token text — skip deep resolution
        break;
      case ND_PAREN_EXPR: {
        this.resolveExpr((expr as ParenExpr).inner, scope);
        break;
      }
      case ND_UNSAFE_EXPR: {
        this.resolveBlock((expr as UnsafeExpr).body, scope);
        break;
      }
    }
  }

  // ── Resolve call expressions ─────────────────────────────────────────────

  private resolveCallExpr(call: CallExpr, scope: RScope): void {
    // Resolve arguments
    for (let i = 0; i < call.args.length; i++) {
      this.resolveExpr(call.args[i], scope);
    }

    if (call.callee.nd == ND_IDENT_EXPR) {
      const name = (call.callee as IdentExpr).name;
      // Check if it's a known function, closure variable, enum variant, or use alias
      const resolved = this.resolveCallName(name);
      if (resolved == "") {
        // Could be a closure in scope, or a use-aliased name from external module
        if (!scope.has(name) && !this.useAliases.has(name)) {
          this.error("cannot find function `" + name + "` in this scope", call.callee.span);
        }
      } else {
        // Check arity for known functions
        this.checkCallArity(resolved, call.args.length, call.span);
      }
    } else if (call.callee.nd == ND_PATH_EXPR) {
      const pe = call.callee as PathExpr;
      let calledName = "";
      for (let i = 0; i < pe.segments.length; i++) {
        if (i > 0) calledName += "::";
        calledName += pe.segments[i].name;
      }
      // Built-in constructors: String::from, String::new, Vec::new, HashMap::new, Box::new
      if (calledName == "String::from" || calledName == "String::new" ||
          calledName == "Vec::new" || calledName == "HashMap::new" ||
          calledName == "Box::new") {
        return; // built-in
      }
      // Check if it's a known function or enum variant constructor
      if (!this.functions.has(calledName) &&
          !this.variantArity.has(calledName)) {
        // May be a use alias resolution
        if (pe.segments.length == 1 && this.useAliases.has(pe.segments[0].name)) {
          // OK
        } else if (pe.segments.length >= 2) {
          // Could be EnumName::Variant — check
          const enumName = pe.segments[0].name;
          const varName = pe.segments[pe.segments.length - 1].name;
          if (!this.enums.has(enumName) && !this.structs.has(enumName) &&
              !this.useAliases.has(enumName) && !this.builtinTypes.has(enumName)) {
            // Unknown path — but don't error on common patterns
          }
        }
      } else {
        // Check arity
        this.checkCallArity(calledName, call.args.length, call.span);
      }
    } else {
      // Indirect call — resolve the callee expression
      this.resolveExpr(call.callee, scope);
    }
  }

  private resolveCallName(name: string): string {
    // Direct function name
    if (this.functions.has(name)) return name;
    // With module prefix
    if (this.functions.has(this.modulePrefix + name)) return this.modulePrefix + name;
    // Use alias
    if (this.useAliases.has(name)) {
      const resolved = this.useAliases.get(name);
      if (this.functions.has(resolved)) return resolved;
    }
    // Enum variant constructor
    if (this.variantToEnum.has(name)) {
      const enumName = this.variantToEnum.get(name);
      return enumName + "::" + name;
    }
    // Built-in
    if (this.builtinFns.has(name)) return name;
    return "";
  }

  private checkCallArity(name: string, argCount: i32, span: Span): void {
    if (this.functions.has(name)) {
      const info = this.functions.get(name);
      if (info.isGeneric) return; // skip arity check for generics
      // For methods, first param is self — don't count it
      let expectedArity = info.arity;
      // Detect method calls: "Type::method" where first param is self
      if (name.includes("::")) {
        // If the function is defined with a self param, the caller passes one fewer arg
        // This is a heuristic — proper resolution would need param names
        // For now, don't strictly check impl methods
        return;
      }
      if (argCount != expectedArity) {
        this.error("function `" + name + "` takes " + expectedArity.toString() + " argument(s) but " + argCount.toString() + " were supplied", span);
      }
    }
    // Check enum variant arity
    if (this.variantArity.has(name)) {
      const expected = this.variantArity.get(name);
      if (argCount != expected) {
        this.error("variant `" + name + "` takes " + expected.toString() + " field(s) but " + argCount.toString() + " were supplied", span);
      }
    }
  }

  // ── Resolve blocks and statements ────────────────────────────────────────

  private resolveBlock(block: BlockExpr, parentScope: RScope): void {
    const scope = new RScope(parentScope);
    for (let i = 0; i < block.stmts.length; i++) {
      this.resolveStmt(block.stmts[i], scope);
    }
    if (block.tailExpr != null) {
      this.resolveExpr(block.tailExpr!, scope);
    }
  }

  private resolveStmt(stmt: Stmt, scope: RScope): void {
    switch (stmt.nd) {
      case ND_LET_STMT: {
        const ls = stmt as LetStmt;
        // Resolve the initializer first (before the binding is in scope)
        if (ls.init != null) this.resolveExpr(ls.init!, scope);
        // Check type annotation
        if (ls.ty != null) this.checkType(ls.ty!);
        // Add binding to scope
        this.defineFromPat(ls.pat, scope);
        break;
      }
      case ND_EXPR_STMT: {
        this.resolveExpr((stmt as ExprStmt).expr, scope);
        break;
      }
      case ND_ITEM_STMT: {
        const item = (stmt as ItemStmt).item;
        // Collect inner item definitions (functions defined inside functions)
        this.collectItem(item);
        this.resolveItem(item);
        break;
      }
    }
  }

  // ── Define bindings from patterns ────────────────────────────────────────

  private defineFromPat(pat: PatNode, scope: RScope): void {
    switch (pat.nd) {
      case ND_IDENT_PAT: {
        const ip = pat as IdentPat;
        if (ip.name != "_") scope.define(ip.name, ip.isMut);
        break;
      }
      case ND_TUPLE_PAT: {
        const tp = pat as TuplePat;
        for (let i = 0; i < tp.elems.length; i++) this.defineFromPat(tp.elems[i], scope);
        break;
      }
      case ND_STRUCT_PAT: {
        const sp = pat as StructPat;
        for (let i = 0; i < sp.fields.length; i++) this.defineFromPat(sp.fields[i].pat, scope);
        break;
      }
      case ND_TUPLE_STRUCT_PAT: {
        const tsp = pat as TupleStructPat;
        for (let i = 0; i < tsp.elems.length; i++) this.defineFromPat(tsp.elems[i], scope);
        break;
      }
      case ND_REF_PAT: {
        const rp = pat as RefPat;
        this.defineFromPat(rp.inner, scope);
        break;
      }
      default:
        break;
    }
  }


  // ── Check type annotations ───────────────────────────────────────────────

  private checkType(ty: TypeNode): void {
    switch (ty.nd) {
      case ND_PATH_TYPE: {
        const pt = ty as PathType;
        if (pt.segments.length == 1) {
          const name = pt.segments[0].name;
          if (!this.builtinTypes.has(name) &&
              !this.typeNames.has(name) &&
              !this.traits.has(name)) {
            this.error("cannot find type `" + name + "` in this scope", ty.span);
          }
          // Check generic args recursively
          for (let i = 0; i < pt.segments[0].typeArgs.length; i++) {
            this.checkType(pt.segments[0].typeArgs[i]);
          }
        }
        break;
      }
      case ND_REF_TYPE: {
        this.checkType((ty as RefType).inner);
        break;
      }
      case ND_SLICE_TYPE: {
        this.checkType((ty as SliceType).elem);
        break;
      }
      case ND_ARRAY_TYPE: {
        this.checkType((ty as ArrayType).elem);
        break;
      }
      case ND_TUPLE_TYPE: {
        const tt = ty as TupleType;
        for (let i = 0; i < tt.elems.length; i++) {
          this.checkType(tt.elems[i]);
        }
        break;
      }
    }
  }

  // ── Helpers ──────────────────────────────────────────────────────────────

  private typeNodeName(ty: TypeNode): string {
    if (ty.nd == ND_PATH_TYPE) {
      const pt = ty as PathType;
      if (pt.segments.length > 0) return pt.segments[pt.segments.length - 1].name;
    }
    return "Unknown";
  }

  // Check if a function parameter is &self or &mut self
  private isSelfParam(param: FnParam): bool {
    if (param.ty.nd == ND_REF_TYPE) {
      const rt = param.ty as RefType;
      if (rt.inner.nd == ND_PATH_TYPE) {
        const pt = rt.inner as PathType;
        if (pt.segments.length == 1 && pt.segments[0].name == "Self") return true;
      }
    }
    return false;
  }
}
