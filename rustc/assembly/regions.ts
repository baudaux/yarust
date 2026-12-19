// regions.ts — Region / lifetime infrastructure for the borrow checker.
// Provides region variables, outlives constraints, variance, and lifetime checking.

import { Span } from "./token";
import {
  Crate, AstNode, FnItem, FnParam, StructItem, ImplItem, GenericParam, Generics,
  ExprNode, IdentExpr, BlockExpr, ReturnExpr, IfExpr,
  Stmt, ExprStmt, LetStmt,
  IdentPat, ND_IDENT_PAT,
  RefExpr, RefType, TypeNode, StructExpr,
  CallExpr, PathExpr, FieldExpr, UnaryExpr, UOP_DEREF,
  ModItem, ND_FN_ITEM, ND_IMPL_ITEM, ND_STRUCT_ITEM, ND_MOD_ITEM,
  ND_REF_TYPE, ND_PATH_TYPE, ND_TUPLE_TYPE, ND_FN_TYPE,
  ND_SLICE_TYPE, ND_ARRAY_TYPE,
  ND_IDENT_EXPR, ND_BLOCK_EXPR, ND_RETURN_EXPR, ND_IF_EXPR,
  ND_REF_EXPR, ND_STRUCT_EXPR, ND_EXPR_STMT, ND_LET_STMT,
  ND_CALL_EXPR, ND_PATH_EXPR, ND_FIELD_EXPR, ND_UNARY_EXPR,
  PathType, TupleType,
} from "./ast";

// ── Region kinds ──────────────────────────────────────────────────────────────

export const RGN_NAMED  : i32 = 0;  // 'a, 'b (user-named)
export const RGN_STATIC : i32 = 1;  // 'static
export const RGN_ANON   : i32 = 2;  // anonymous / elided
export const RGN_ERASED : i32 = 3;  // erased (codegen)

// ── Outlives constraint: sup outlives sub ('sup: 'sub) ────────────────────────

export class OutlivesConstraint {
  sup: string;   // the longer-lived region name
  sub: string;   // the shorter-lived region name
  span: Span;
  constructor(sup: string, sub: string, span: Span) {
    this.sup = sup;
    this.sub = sub;
    this.span = span;
  }
}

// ── Variance ──────────────────────────────────────────────────────────────────

export const VARIANCE_COVARIANT     : i32 = 0;  // &'a T — can shorten 'a
export const VARIANCE_CONTRAVARIANT : i32 = 1;  // fn(&'a T) — can lengthen 'a
export const VARIANCE_INVARIANT     : i32 = 2;  // &'a mut T — must be exact
export const VARIANCE_BIVARIANT     : i32 = 3;  // unused — any lifetime OK

// Combine variances (composition rule)
export function combineVariance(outer: i32, inner: i32): i32 {
  if (outer == VARIANCE_BIVARIANT || inner == VARIANCE_BIVARIANT) return VARIANCE_BIVARIANT;
  if (outer == VARIANCE_INVARIANT || inner == VARIANCE_INVARIANT) return VARIANCE_INVARIANT;
  if (outer == inner) return VARIANCE_COVARIANT;
  return VARIANCE_CONTRAVARIANT;
}

// Join variances (at a merge point — if both branches use it, take the stricter)
export function joinVariance(a: i32, b: i32): i32 {
  if (a == b) return a;
  if (a == VARIANCE_BIVARIANT) return b;
  if (b == VARIANCE_BIVARIANT) return a;
  return VARIANCE_INVARIANT;
}

// ── Lifetime diagnostic ───────────────────────────────────────────────────────

export class LifetimeError {
  message: string;
  span: Span;
  constructor(message: string, span: Span) {
    this.message = message;
    this.span = span;
  }
}

// ── Lifetime checker ──────────────────────────────────────────────────────────
// Runs on function signatures with explicit lifetime parameters.
// Checks:
//   1. All lifetime names in types are declared in generics
//   2. Outlives constraints from generic bounds are consistent
//   3. Return reference lifetimes are covered by input lifetimes (or 'static)
//   4. If returning 'a, there must be an input with 'a (or an outlives path to it)

export class LifetimeChecker {
  errors: Array<LifetimeError>;
  // All functions in the crate, keyed by name, for call-site resolution
  fnMap: Map<string, FnItem>;
  // All structs in the crate, keyed by name, for field-access lifetime resolution
  structMap: Map<string, StructItem>;

  constructor() {
    this.errors = new Array<LifetimeError>();
    this.fnMap = new Map<string, FnItem>();
    this.structMap = new Map<string, StructItem>();
  }

  // Check a function's lifetime annotations
  checkFn(fn_: FnItem): void {
    // Only check functions with explicit lifetime parameters
    const lifetimeParams = new Array<string>();
    for (let i = 0; i < fn_.generics.params.length; i++) {
      const p = fn_.generics.params[i];
      if (p.isLifetime) lifetimeParams.push(p.name);
    }
    if (lifetimeParams.length == 0) return;

    // Collect outlives constraints from generic bounds and where clauses
    const constraints = new Array<OutlivesConstraint>();
    for (let i = 0; i < fn_.generics.params.length; i++) {
      const p = fn_.generics.params[i];
      if (!p.isLifetime) continue;
      for (let j = 0; j < p.lifetimeBounds.length; j++) {
        // 'a: 'b means 'a outlives 'b (sup='a, sub='b)
        constraints.push(new OutlivesConstraint(p.name, p.lifetimeBounds[j], p.span));
      }
    }
    // Also collect from where clauses: where 'a: 'b
    for (let i = 0; i < fn_.generics.whereClause.length; i++) {
      const wp = fn_.generics.whereClause[i];
      if (wp.isLifetimePredicate) {
        for (let j = 0; j < wp.lifetimeBounds.length; j++) {
          constraints.push(new OutlivesConstraint(wp.lifetimeName, wp.lifetimeBounds[j], wp.span));
        }
      }
    }

    // Check that all lifetime names used in parameter types are declared
    for (let i = 0; i < fn_.params.length; i++) {
      this.checkLifetimeNames(fn_.params[i].ty, lifetimeParams, fn_.params[i].span);
    }
    if (fn_.retType != null) {
      this.checkLifetimeNames(fn_.retType!, lifetimeParams, fn_.retType!.span);
    }

    // Check return lifetime coverage
    if (fn_.retType != null) {
      this.checkReturnLifetimes(fn_, lifetimeParams, constraints);
    }

    // Check lifetime coercion in return expressions
    if (fn_.retType != null && fn_.body != null) {
      this.checkReturnCoercion(fn_, constraints);
    }

    // Check variance at coercion sites: let-assignments and call arguments
    if (fn_.body != null) {
      // Build param name → lifetime map
      const paramLt = new Map<string, string>();
      for (let i = 0; i < fn_.params.length; i++) {
        const pLts = new Array<string>();
        this.collectLifetimes(fn_.params[i].ty, pLts);
        if (pLts.length > 0) {
          const pName = this.patName(fn_.params[i]);
          if (pName != "") paramLt.set(pName, pLts[0]);
        }
      }
      // Also build a local let-binding name → lifetime map as we walk
      const localLt = new Map<string, string>();
      this.checkCoercionSites(fn_.body!, paramLt, localLt, constraints, lifetimeParams);
    }
  }

  // Verify all lifetime names in a type are declared
  private checkLifetimeNames(ty: TypeNode, declared: Array<string>, span: Span): void {
    if (ty.nd == ND_REF_TYPE) {
      const ref_ = ty as RefType;
      if (ref_.lifetime != "" && ref_.lifetime != "'static" && !ref_.lifetime.startsWith("'_elided")) {
        if (!this.containsStr(declared, ref_.lifetime)) {
          this.errors.push(new LifetimeError(
            "use of undeclared lifetime name `" + ref_.lifetime + "`", span));
        }
      }
      this.checkLifetimeNames(ref_.inner, declared, span);
    } else if (ty.nd == ND_TUPLE_TYPE) {
      const tup = ty as TupleType;
      for (let i = 0; i < tup.elems.length; i++) {
        this.checkLifetimeNames(tup.elems[i], declared, span);
      }
    }
  }

  // Check that return reference lifetimes are reachable from input lifetimes
  private checkReturnLifetimes(fn_: FnItem, lifetimeParams: Array<string>,
                                constraints: Array<OutlivesConstraint>): void {
    // Collect lifetimes appearing in output references
    const outputLifetimes = new Array<string>();
    this.collectLifetimes(fn_.retType!, outputLifetimes);

    if (outputLifetimes.length == 0) return;

    // Collect lifetimes appearing in input references
    const inputLifetimes = new Array<string>();
    for (let i = 0; i < fn_.params.length; i++) {
      this.collectLifetimes(fn_.params[i].ty, inputLifetimes);
    }

    // For each output lifetime, verify it appears in inputs or is reachable via outlives
    for (let i = 0; i < outputLifetimes.length; i++) {
      const outLt = outputLifetimes[i];
      if (outLt == "'static") continue;
      if (outLt.startsWith("'_elided")) continue; // elided lifetimes already handled

      // Direct: output lifetime appears in some input
      if (this.containsStr(inputLifetimes, outLt)) continue;

      // Indirect: some input lifetime 'x has 'x: outLt (x outlives outLt)
      // meaning we could return a reference with outLt from x
      let reachable = false;
      for (let j = 0; j < inputLifetimes.length; j++) {
        if (this.outlives(inputLifetimes[j], outLt, constraints)) {
          reachable = true;
          break;
        }
      }
      if (reachable) continue;

      this.errors.push(new LifetimeError(
        "lifetime `" + outLt + "` in return type is not constrained by inputs",
        fn_.retType!.span));
    }
  }

  // Check if 'sup outlives 'sub via constraints (transitive closure)
  private outlives(sup: string, sub: string, constraints: Array<OutlivesConstraint>): bool {
    if (sup == sub) return true;
    if (sup == "'static") return true;

    // Direct: there exists a constraint sup: sub
    for (let i = 0; i < constraints.length; i++) {
      if (constraints[i].sup == sup && constraints[i].sub == sub) return true;
    }

    // Transitive: sup: mid and mid: sub
    for (let i = 0; i < constraints.length; i++) {
      if (constraints[i].sup == sup && constraints[i].sub != sup) {
        if (this.outlives(constraints[i].sub, sub, constraints)) return true;
      }
    }

    return false;
  }

  // Collect all named lifetimes from a type (including type arguments)
  private collectLifetimes(ty: TypeNode, out: Array<string>): void {
    if (ty.nd == ND_REF_TYPE) {
      const ref_ = ty as RefType;
      if (ref_.lifetime != "" && !this.containsStr(out, ref_.lifetime)) {
        out.push(ref_.lifetime);
      }
      this.collectLifetimes(ref_.inner, out);
    } else if (ty.nd == ND_TUPLE_TYPE) {
      const tup = ty as TupleType;
      for (let i = 0; i < tup.elems.length; i++) {
        this.collectLifetimes(tup.elems[i], out);
      }
    } else if (ty.nd == ND_PATH_TYPE) {
      const pt = ty as PathType;
      for (let i = 0; i < pt.segments.length; i++) {
        const seg = pt.segments[i];
        // Collect lifetime args: Wrapper<'a> → 'a
        for (let j = 0; j < seg.lifetimeArgs.length; j++) {
          if (!this.containsStr(out, seg.lifetimeArgs[j])) {
            out.push(seg.lifetimeArgs[j]);
          }
        }
        // Recurse into type args
        for (let j = 0; j < seg.typeArgs.length; j++) {
          this.collectLifetimes(seg.typeArgs[j], out);
        }
      }
    }
  }

  // Check that return expressions have compatible lifetimes with the return type
  private checkReturnCoercion(fn_: FnItem, constraints: Array<OutlivesConstraint>): void {
    // Get the expected return lifetime
    const retLifetimes = new Array<string>();
    this.collectLifetimes(fn_.retType!, retLifetimes);
    if (retLifetimes.length == 0) return;
    const expectedLt = retLifetimes[0]; // primary return lifetime
    if (expectedLt == "'static" || expectedLt.startsWith("'_elided")) return;

    // Build param name → lifetime map
    const paramLt = new Map<string, string>();
    for (let i = 0; i < fn_.params.length; i++) {
      const pLts = new Array<string>();
      this.collectLifetimes(fn_.params[i].ty, pLts);
      if (pLts.length > 0) {
        // Map each param's pattern name to its lifetime
        const pName = this.patName(fn_.params[i]);
        if (pName != "") paramLt.set(pName, pLts[0]);
      }
    }

    // Walk the body for return expressions and tail expressions
    this.checkBlockReturns(fn_.body!, expectedLt, paramLt, constraints);
  }

  // Extract parameter name from FnParam pattern
  private patName(p: FnParam): string {
    if (p.pat.nd == ND_IDENT_PAT) return (p.pat as IdentPat).name;
    return "";
  }

  // Walk a block checking return exprs and tail expr
  private checkBlockReturns(block: BlockExpr, expectedLt: string,
                             paramLt: Map<string, string>,
                             constraints: Array<OutlivesConstraint>): void {
    // Check statements for return expressions
    for (let i = 0; i < block.stmts.length; i++) {
      this.checkStmtReturns(block.stmts[i], expectedLt, paramLt, constraints);
    }
    // Check tail expression
    if (block.tailExpr != null) {
      this.checkExprReturn(block.tailExpr!, expectedLt, paramLt, constraints);
    }
  }

  private checkStmtReturns(stmt: Stmt, expectedLt: string,
                            paramLt: Map<string, string>,
                            constraints: Array<OutlivesConstraint>): void {
    if (stmt.nd == ND_EXPR_STMT) {
      const es = stmt as ExprStmt;
      this.checkExprReturn(es.expr, expectedLt, paramLt, constraints);
    }
  }

  private checkExprReturn(expr: ExprNode, expectedLt: string,
                           paramLt: Map<string, string>,
                           constraints: Array<OutlivesConstraint>): void {
    if (expr.nd == ND_RETURN_EXPR) {
      const ret = expr as ReturnExpr;
      if (ret.value != null) {
        this.checkReturnValue(ret.value!, expectedLt, paramLt, constraints, expr.span);
      }
    } else if (expr.nd == ND_IDENT_EXPR) {
      // Tail expression returning an identifier
      this.checkReturnValue(expr, expectedLt, paramLt, constraints, expr.span);
    } else if (expr.nd == ND_STRUCT_EXPR) {
      // Struct construction in tail position — check each field's ref lifetime
      const se = expr as StructExpr;
      for (let i = 0; i < se.fields.length; i++) {
        this.checkReturnValue(se.fields[i].value, expectedLt, paramLt, constraints, se.fields[i].value.span);
      }
    } else if (expr.nd == ND_CALL_EXPR) {
      // Call expression in tail/return position — check result lifetime
      this.checkReturnValue(expr, expectedLt, paramLt, constraints, expr.span);
    } else if (expr.nd == ND_BLOCK_EXPR) {
      this.checkBlockReturns(expr as BlockExpr, expectedLt, paramLt, constraints);
    } else if (expr.nd == ND_IF_EXPR) {
      const ifE = expr as IfExpr;
      this.checkBlockReturns(ifE.thenBlock, expectedLt, paramLt, constraints);
      if (ifE.elseExpr != null) {
        this.checkExprReturn(ifE.elseExpr!, expectedLt, paramLt, constraints);
      }
    }
  }

  // Check that a returned value's lifetime is compatible with the expected return lifetime
  private checkReturnValue(expr: ExprNode, expectedLt: string,
                            paramLt: Map<string, string>,
                            constraints: Array<OutlivesConstraint>,
                            span: Span): void {
    // Recurse into struct fields
    if (expr.nd == ND_STRUCT_EXPR) {
      const se = expr as StructExpr;
      for (let i = 0; i < se.fields.length; i++) {
        this.checkReturnValue(se.fields[i].value, expectedLt, paramLt, constraints, se.fields[i].value.span);
      }
      return;
    }
    // Recurse through & references
    if (expr.nd == ND_REF_EXPR) {
      const ref_ = expr as RefExpr;
      this.checkReturnValue(ref_.operand, expectedLt, paramLt, constraints, span);
      return;
    }
    // Handle call expressions: compute result lifetime through callee signature
    if (expr.nd == ND_CALL_EXPR) {
      const actualLt = this.callResultLifetime(expr as CallExpr, paramLt);
      if (actualLt == "" || actualLt == expectedLt || actualLt == "'static") return;
      if (actualLt.startsWith("'_elided")) return;
      if (this.outlives(actualLt, expectedLt, constraints)) return;
      this.errors.push(new LifetimeError(
        "lifetime mismatch: call returns value with lifetime `" + actualLt +
        "` where lifetime `" + expectedLt + "` is expected" +
        " (help: add `" + actualLt + ": " + expectedLt + "` bound)",
        span));
      return;
    }
    if (expr.nd != ND_IDENT_EXPR) return;
    const name = (expr as IdentExpr).name;
    if (!paramLt.has(name)) return;
    const actualLt = paramLt.get(name);
    if (actualLt == expectedLt) return; // same lifetime, OK
    if (actualLt == "'static") return; // 'static outlives everything

    // Check if actualLt outlives expectedLt via constraints
    if (this.outlives(actualLt, expectedLt, constraints)) return;

    this.errors.push(new LifetimeError(
      "lifetime mismatch: returning `" + name + "` with lifetime `" + actualLt +
      "` where lifetime `" + expectedLt + "` is expected" +
      " (help: add `" + actualLt + ": " + expectedLt + "` bound)",
      span));
  }

  // Compute the result lifetime of a function call by mapping callee's return
  // lifetime through its arguments' concrete lifetimes
  private callResultLifetime(call: CallExpr, paramLt: Map<string, string>): string {
    let fnName = "";
    if (call.callee.nd == ND_PATH_EXPR) {
      const pe = call.callee as PathExpr;
      if (pe.segments.length == 0) return "";
      fnName = pe.segments[pe.segments.length - 1].name;
    } else if (call.callee.nd == ND_IDENT_EXPR) {
      fnName = (call.callee as IdentExpr).name;
    } else {
      return "";
    }
    if (!this.fnMap.has(fnName)) return "";
    const callee = this.fnMap.get(fnName);
    if (callee.retType == null) return "";

    // Get callee's return lifetime
    const retLts = new Array<string>();
    this.collectLifetimes(callee.retType!, retLts);
    if (retLts.length == 0) return "";
    const retLtName = retLts[0]; // callee's return lifetime param name

    // Map callee lifetime to concrete caller lifetime via arguments
    const argCount = call.args.length < callee.params.length ? call.args.length : callee.params.length;
    for (let i: i32 = 0; i < argCount; i++) {
      const pLts = new Array<string>();
      this.collectLifetimes(callee.params[i].ty, pLts);
      if (pLts.length == 0) continue;
      if (pLts[0] == retLtName) {
        // This param shares the return lifetime — the arg's concrete lifetime is the result
        const argLt = this.exprLifetime(call.args[i], paramLt, new Map<string, string>());
        if (argLt != "") return argLt;
      }
    }
    return "";
  }

  // ── Variance enforcement at coercion sites ─────────────────────────────
  // Walk a function body checking let-assignments and call arguments for
  // lifetime compatibility. A coercion from &'b T into &'a T requires
  // 'b: 'a (source outlives target). For &mut references the check is
  // the same at the top level (reference lifetime subtyping).

  private checkCoercionSites(block: BlockExpr, paramLt: Map<string, string>,
                              localLt: Map<string, string>,
                              constraints: Array<OutlivesConstraint>,
                              declared: Array<string>): void {
    for (let i = 0; i < block.stmts.length; i++) {
      const st = block.stmts[i];
      if (st.nd == ND_LET_STMT) {
        const ls = st as LetStmt;
        // Check let-assignment with explicit lifetime type
        if (ls.ty != null && ls.init != null) {
          this.checkLetCoercion(ls, paramLt, localLt, constraints, declared);
        }
        // Track local bindings with lifetimes from their type annotation
        if (ls.ty != null && ls.pat.nd == ND_IDENT_PAT) {
          const lts = new Array<string>();
          this.collectLifetimes(ls.ty!, lts);
          if (lts.length > 0) {
            localLt.set((ls.pat as IdentPat).name, lts[0]);
          }
        }
        // If no explicit type but init is an ident with known lifetime, propagate
        if (ls.ty == null && ls.init != null && ls.pat.nd == ND_IDENT_PAT) {
          if (ls.init!.nd == ND_IDENT_EXPR) {
            const srcName = (ls.init! as IdentExpr).name;
            const srcLt = paramLt.has(srcName) ? paramLt.get(srcName) :
                          (localLt.has(srcName) ? localLt.get(srcName) : "");
            if (srcLt != "") {
              localLt.set((ls.pat as IdentPat).name, srcLt);
            }
          }
        }
      } else if (st.nd == ND_EXPR_STMT) {
        const es = st as ExprStmt;
        this.checkExprCoercion(es.expr, paramLt, localLt, constraints, declared);
      }
    }
    // Check tail expression
    if (block.tailExpr != null) {
      this.checkExprCoercion(block.tailExpr!, paramLt, localLt, constraints, declared);
    }
  }

  // Check a let-assignment: let r: &'a T = expr — the expr must have a lifetime that outlives 'a
  private checkLetCoercion(ls: LetStmt, paramLt: Map<string, string>,
                            localLt: Map<string, string>,
                            constraints: Array<OutlivesConstraint>,
                            declared: Array<string>): void {
    // Get target lifetimes from explicit type
    const targetLts = new Array<string>();
    this.collectLifetimes(ls.ty!, targetLts);
    if (targetLts.length == 0) return;

    // Get source lifetimes from initializer
    const sourceLts = new Array<string>();
    this.collectExprLifetimes(ls.init!, paramLt, localLt, sourceLts);

    // Check each target lifetime position against the corresponding source position
    // If fewer source lifetimes, use the first source for all remaining targets
    for (let i = 0; i < targetLts.length; i++) {
      const targetLt = targetLts[i];
      if (targetLt == "" || targetLt == "'static" || targetLt.startsWith("'_elided")) continue;
      if (!this.containsStr(declared, targetLt)) continue;

      // Pick the corresponding source lifetime, or first if fewer source positions
      let sourceLt = "";
      if (i < sourceLts.length) {
        sourceLt = sourceLts[i];
      } else if (sourceLts.length > 0) {
        sourceLt = sourceLts[0];
      }

      if (sourceLt == "" || sourceLt == "'static" || sourceLt.startsWith("'_elided")) continue;
      if (sourceLt == targetLt) continue;  // same lifetime, OK

      // Check source outlives target
      if (this.outlives(sourceLt, targetLt, constraints)) continue;

      this.errors.push(new LifetimeError(
        "lifetime mismatch: assigning value with lifetime `" + sourceLt +
        "` to binding with lifetime `" + targetLt + "`" +
        " (help: add `" + sourceLt + ": " + targetLt + "` bound)",
        ls.init!.span));
    }
  }

  // Collect all lifetimes from an expression (by position, matching collectLifetimes order)
  private collectExprLifetimes(expr: ExprNode, paramLt: Map<string, string>,
                                localLt: Map<string, string>,
                                out: Array<string>): void {
    // For struct constructors, collect per-field lifetimes for positional matching
    if (expr.nd == ND_STRUCT_EXPR) {
      const se = expr as StructExpr;
      for (let i = 0; i < se.fields.length; i++) {
        const flt = this.exprLifetime(se.fields[i].value, paramLt, localLt);
        if (flt != "") out.push(flt);
      }
      if (out.length > 0) return;
    }
    // For simple ident/ref/call/etc, return the single known lifetime
    const lt = this.exprLifetime(expr, paramLt, localLt);
    if (lt != "") {
      out.push(lt);
    }
  }

  // Check expressions for call-site coercion
  private checkExprCoercion(expr: ExprNode, paramLt: Map<string, string>,
                             localLt: Map<string, string>,
                             constraints: Array<OutlivesConstraint>,
                             declared: Array<string>): void {
    if (expr.nd == ND_CALL_EXPR) {
      this.checkCallCoercion(expr as CallExpr, paramLt, localLt, constraints, declared);
    } else if (expr.nd == ND_BLOCK_EXPR) {
      this.checkCoercionSites(expr as BlockExpr, paramLt, localLt, constraints, declared);
    } else if (expr.nd == ND_IF_EXPR) {
      const ifE = expr as IfExpr;
      this.checkCoercionSites(ifE.thenBlock, paramLt, localLt, constraints, declared);
      if (ifE.elseExpr != null) {
        this.checkExprCoercion(ifE.elseExpr!, paramLt, localLt, constraints, declared);
      }
    }
  }

  // Check a function call: foo(arg1, arg2) — each arg's lifetime must satisfy the param's expected lifetime
  private checkCallCoercion(call: CallExpr, paramLt: Map<string, string>,
                             localLt: Map<string, string>,
                             constraints: Array<OutlivesConstraint>,
                             declared: Array<string>): void {
    // Resolve callee to a function
    let fnName = "";
    if (call.callee.nd == ND_PATH_EXPR) {
      const pe = call.callee as PathExpr;
      if (pe.segments.length == 0) return;
      fnName = pe.segments[pe.segments.length - 1].name;
    } else if (call.callee.nd == ND_IDENT_EXPR) {
      fnName = (call.callee as IdentExpr).name;
    } else {
      return;
    }
    if (!this.fnMap.has(fnName)) return;
    const callee = this.fnMap.get(fnName);

    // Collect callee's lifetime params
    const calleeLtParams = new Array<string>();
    for (let i = 0; i < callee.generics.params.length; i++) {
      if (callee.generics.params[i].isLifetime) {
        calleeLtParams.push(callee.generics.params[i].name);
      }
    }
    if (calleeLtParams.length == 0) return;

    // Collect callee's outlives constraints
    const calleeConstraints = new Array<OutlivesConstraint>();
    for (let i = 0; i < callee.generics.params.length; i++) {
      const p = callee.generics.params[i];
      if (!p.isLifetime) continue;
      for (let j = 0; j < p.lifetimeBounds.length; j++) {
        calleeConstraints.push(new OutlivesConstraint(p.name, p.lifetimeBounds[j], p.span));
      }
    }
    for (let i = 0; i < callee.generics.whereClause.length; i++) {
      const wp = callee.generics.whereClause[i];
      if (wp.isLifetimePredicate) {
        for (let j = 0; j < wp.lifetimeBounds.length; j++) {
          calleeConstraints.push(new OutlivesConstraint(wp.lifetimeName, wp.lifetimeBounds[j], wp.span));
        }
      }
    }

    // Build a mapping from callee lifetime params to concrete caller lifetimes
    // based on argument matching
    const ltMapping = new Map<string, string>();
    const argCount = call.args.length < callee.params.length ? call.args.length : callee.params.length;
    for (let i: i32 = 0; i < argCount; i++) {
      const pLts = new Array<string>();
      this.collectLifetimes(callee.params[i].ty, pLts);
      if (pLts.length == 0) continue;
      const paramLtName = pLts[0]; // callee's lifetime param name
      const argLt = this.exprLifetime(call.args[i], paramLt, localLt);
      if (argLt != "" && !argLt.startsWith("'_elided")) {
        ltMapping.set(paramLtName, argLt);
      }
    }

    // Now check: for each callee param, if the arg's concrete lifetime differs
    // from the callee param's mapped lifetime, check outlives
    // Also check callee's internal constraints with concrete lifetimes
    // e.g., callee has 'a, 'b and constraint 'b: 'a — with concrete caller lifetimes
    // we need caller's mapping('b) outlives caller's mapping('a)
    for (let i: i32 = 0; i < calleeConstraints.length; i++) {
      const c = calleeConstraints[i];
      if (!ltMapping.has(c.sup) || !ltMapping.has(c.sub)) continue;
      const concreteSup = ltMapping.get(c.sup);
      const concreteSub = ltMapping.get(c.sub);
      if (concreteSup == concreteSub) continue;
      if (concreteSup == "'static") continue;
      if (this.outlives(concreteSup, concreteSub, constraints)) continue;
      // The callee requires sup: sub but the concrete lifetimes don't satisfy it
      this.errors.push(new LifetimeError(
        "lifetime mismatch in call to `" + fnName + "`: argument has lifetime `" +
        concreteSup + "` but `" + c.sup + ": " + c.sub +
        "` requires `" + concreteSup + ": " + concreteSub + "`",
        call.span));
    }

    // Check return type: if callee returns &'a T and the result is used with
    // a specific lifetime, check compatibility
    // (The main check is callee constraint propagation above)

    // Additional: check if an arg's lifetime matches its expected param lifetime
    // when multiple params share the same callee lifetime
    for (let i: i32 = 0; i < argCount; i++) {
      const pLts = new Array<string>();
      this.collectLifetimes(callee.params[i].ty, pLts);
      if (pLts.length == 0) continue;
      const paramLtName = pLts[0];
      if (!ltMapping.has(paramLtName)) continue;
      const expectedConcreteForParam = ltMapping.get(paramLtName);
      const argLt = this.exprLifetime(call.args[i], paramLt, localLt);
      if (argLt == "" || argLt.startsWith("'_elided")) continue;
      if (argLt == expectedConcreteForParam) continue;
      if (argLt == "'static") continue;
      // This arg has a different concrete lifetime than what was first mapped
      // for this callee lifetime param. Check outlives.
      if (this.outlives(argLt, expectedConcreteForParam, constraints)) continue;
      this.errors.push(new LifetimeError(
        "lifetime mismatch in call to `" + fnName + "`: argument has lifetime `" +
        argLt + "` but parameter expects lifetime `" + expectedConcreteForParam + "`",
        call.args[i].span));
    }
  }

  // Get the lifetime associated with an expression
  private exprLifetime(expr: ExprNode, paramLt: Map<string, string>,
                        localLt: Map<string, string>): string {
    if (expr.nd == ND_IDENT_EXPR) {
      const name = (expr as IdentExpr).name;
      if (paramLt.has(name)) return paramLt.get(name);
      if (localLt.has(name)) return localLt.get(name);
      return "";
    }
    if (expr.nd == ND_REF_EXPR) {
      const ref_ = expr as RefExpr;
      // &x — the lifetime is the lifetime of x
      return this.exprLifetime(ref_.operand, paramLt, localLt);
    }
    if (expr.nd == ND_UNARY_EXPR) {
      const unary = expr as UnaryExpr;
      if (unary.op == UOP_DEREF) {
        // *x — propagate through deref
        return this.exprLifetime(unary.operand, paramLt, localLt);
      }
    }
    if (expr.nd == ND_CALL_EXPR) {
      // foo(x) — infer result lifetime through callee's return type
      return this.callResultLifetime(expr as CallExpr, paramLt);
    }
    if (expr.nd == ND_FIELD_EXPR) {
      // x.field — resolve through struct definition
      const fe = expr as FieldExpr;
      const objLt = this.exprLifetime(fe.object, paramLt, localLt);
      if (objLt != "") return objLt;
      // Try to resolve field's own lifetime from struct definition
      return this.fieldExprLifetime(fe, paramLt, localLt);
    }
    if (expr.nd == ND_BLOCK_EXPR) {
      // { ... tail } — lifetime is the tail expression's lifetime
      const block = expr as BlockExpr;
      if (block.tailExpr != null) {
        return this.exprLifetime(block.tailExpr!, paramLt, localLt);
      }
    }
    if (expr.nd == ND_IF_EXPR) {
      // if c { a } else { b } — use then-branch tail lifetime
      const ifE = expr as IfExpr;
      if (ifE.thenBlock.tailExpr != null) {
        return this.exprLifetime(ifE.thenBlock.tailExpr!, paramLt, localLt);
      }
    }
    if (expr.nd == ND_STRUCT_EXPR) {
      // Struct { field: val } — use path lifetime args if present, else first field's lifetime
      const se = expr as StructExpr;
      if (se.path.length > 0) {
        const seg = se.path[se.path.length - 1];
        if (seg.lifetimeArgs.length > 0) return seg.lifetimeArgs[0];
      }
      // Fall back to first field with a known lifetime
      for (let i = 0; i < se.fields.length; i++) {
        const flt = this.exprLifetime(se.fields[i].value, paramLt, localLt);
        if (flt != "") return flt;
      }
    }
    return "";
  }

  // Resolve a field access lifetime through the struct definition
  private fieldExprLifetime(fe: FieldExpr, paramLt: Map<string, string>,
                             localLt: Map<string, string>): string {
    // We need to know the struct type of fe.object. If the object is an ident
    // whose type we don't track, we can't resolve. For now, handle the case
    // where the object itself has a known lifetime (handled by caller) or
    // where we can infer the struct name from a call result or constructor.
    return "";
  }

  private containsStr(arr: Array<string>, s: string): bool {
    for (let i = 0; i < arr.length; i++) {
      if (arr[i] == s) return true;
    }
    return false;
  }

  // ── Lifetime elision ambiguity ──────────────────────────────────────────
  // Rust's elision rules:
  //   1. Each reference input gets its own implicit lifetime.
  //   2. If exactly one input lifetime, all output references get it.
  //   3. If one input is &self / &mut self, output references get self's lifetime.
  // If none of these apply, the programmer must annotate explicitly.
  checkElisionAmbiguity(fn_: FnItem): void {
    // Skip if function already has explicit lifetime params
    for (let i = 0; i < fn_.generics.params.length; i++) {
      if (fn_.generics.params[i].isLifetime) return;
    }
    // Only relevant if function returns a reference
    if (fn_.retType == null) return;
    const retLts = new Array<string>();
    this.collectLifetimes(fn_.retType!, retLts);
    // Check if return type contains a reference
    if (fn_.retType!.nd != ND_REF_TYPE && retLts.length == 0) return;

    // Count distinct reference-bearing input positions
    let refInputCount: i32 = 0;
    let hasSelfRef: bool = false;
    for (let i = 0; i < fn_.params.length; i++) {
      const pLts = new Array<string>();
      this.collectLifetimes(fn_.params[i].ty, pLts);
      if (fn_.params[i].ty.nd == ND_REF_TYPE || pLts.length > 0) {
        refInputCount++;
        const pName = this.patName(fn_.params[i]);
        if (pName == "self") hasSelfRef = true;
      }
    }

    // Rule 3: &self / &mut self → output gets self's lifetime
    if (hasSelfRef) return;
    // Rule 2: exactly one input lifetime → output gets it
    if (refInputCount == 1) return;
    // Rule 1 only assigns input lifetimes; with 2+ inputs, output is ambiguous
    // With 0 ref inputs, the reference is implicitly 'static (e.g. &str returning
    // string literals) — dangling ref check handles the actual safety.
    if (refInputCount >= 2) {
      this.errors.push(new LifetimeError(
        "missing lifetime specifier: this function's return type contains a borrowed reference, but the signature has multiple input references — add explicit lifetime parameters",
        fn_.retType!.span));
    }
  }

  // ── Dangling reference detection ─────────────────────────────────────────
  // Detect functions that return references to local variables.
  // A function returning &T must return a reference derived from a parameter,
  // not from a let-binding inside the function body.
  checkDanglingRefs(fn_: FnItem): void {
    if (fn_.retType == null) return;
    if (fn_.body == null) return;

    // Collect parameter names
    const paramNames = new Array<string>();
    for (let i = 0; i < fn_.params.length; i++) {
      const pName = this.patName(fn_.params[i]);
      if (pName != "") paramNames.push(pName);
    }

    // Collect local variable names (from let statements in body)
    const localNames = new Array<string>();
    this.collectLocalNames(fn_.body!, localNames);

    // Check tail expression and return statements
    this.checkDanglingExpr(fn_.body!, paramNames, localNames);
  }

  // Collect all let-binding names in a block (recursively)
  private collectLocalNames(block: BlockExpr, out: Array<string>): void {
    for (let i = 0; i < block.stmts.length; i++) {
      const st = block.stmts[i];
      if (st.nd == ND_LET_STMT) {
        const ls = st as LetStmt;
        if (ls.pat.nd == ND_IDENT_PAT) {
          out.push((ls.pat as IdentPat).name);
        }
      }
    }
  }

  // Check if a block's tail expr or return stmts return &local
  private checkDanglingExpr(block: BlockExpr, params: Array<string>,
                             locals: Array<string>): void {
    // Check statements for return expressions
    for (let i = 0; i < block.stmts.length; i++) {
      const st = block.stmts[i];
      if (st.nd == ND_EXPR_STMT) {
        const es = st as ExprStmt;
        if (es.expr.nd == ND_RETURN_EXPR) {
          const ret = es.expr as ReturnExpr;
          if (ret.value != null) {
            this.checkRefToLocal(ret.value!, params, locals, ret.value!.span);
          }
        } else if (es.expr.nd == ND_BLOCK_EXPR) {
          this.checkDanglingExpr(es.expr as BlockExpr, params, locals);
        }
      }
    }

    // Check tail expression
    if (block.tailExpr != null) {
      this.checkRefToLocal(block.tailExpr!, params, locals, block.tailExpr!.span);
      // Recurse into blocks and if-exprs
      if (block.tailExpr!.nd == ND_BLOCK_EXPR) {
        this.checkDanglingExpr(block.tailExpr! as BlockExpr, params, locals);
      } else if (block.tailExpr!.nd == ND_IF_EXPR) {
        const ifE = block.tailExpr! as IfExpr;
        this.checkDanglingExpr(ifE.thenBlock, params, locals);
        if (ifE.elseExpr != null && ifE.elseExpr!.nd == ND_BLOCK_EXPR) {
          this.checkDanglingExpr(ifE.elseExpr! as BlockExpr, params, locals);
        }
      }
    }
  }

  // Check if an expression is &local_var or Struct { field: &local_var }
  private checkRefToLocal(expr: ExprNode, params: Array<string>,
                           locals: Array<string>, span: Span): void {
    if (expr.nd == ND_REF_EXPR) {
      const ref_ = expr as RefExpr;
      if (ref_.operand.nd != ND_IDENT_EXPR) return;
      const name = (ref_.operand as IdentExpr).name;

      // If it's a parameter, it's fine — the reference borrows from caller scope
      if (this.containsStr(params, name)) return;

      // If it's a local variable, it's a dangling reference
      if (this.containsStr(locals, name)) {
        this.errors.push(new LifetimeError(
          "cannot return reference to local variable `" + name + "`", span));
      }
    } else if (expr.nd == ND_STRUCT_EXPR) {
      // Check struct fields for &local references
      const se = expr as StructExpr;
      for (let i = 0; i < se.fields.length; i++) {
        this.checkRefToLocal(se.fields[i].value, params, locals, se.fields[i].value.span);
      }
    }
  }
}

// ── Entry point: check all functions in crate ────────────────────────────────

export function checkLifetimes(crate: Crate): Array<LifetimeError> {
  const checker = new LifetimeChecker();

  // First pass: collect all function and struct names for resolution
  collectLifetimeItems(crate.items, checker);

  // Second pass: check all functions
  checkLifetimeItems(crate.items, checker);

  return checker.errors;
}

function collectLifetimeItems(items: Array<AstNode>, checker: LifetimeChecker): void {
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.nd == ND_FN_ITEM) {
      const fn_ = item as FnItem;
      checker.fnMap.set(fn_.name, fn_);
    } else if (item.nd == ND_STRUCT_ITEM) {
      const s = item as StructItem;
      checker.structMap.set(s.name, s);
    } else if (item.nd == ND_IMPL_ITEM) {
      const impl_ = item as ImplItem;
      for (let j = 0; j < impl_.items.length; j++) {
        if (impl_.items[j].nd == ND_FN_ITEM) {
          const fn_ = impl_.items[j] as FnItem;
          checker.fnMap.set(fn_.name, fn_);
        }
      }
    } else if (item.nd == ND_MOD_ITEM) {
      const m = item as ModItem;
      if (m.items != null) collectLifetimeItems(m.items!, checker);
    }
  }
}

function checkLifetimeItems(items: Array<AstNode>, checker: LifetimeChecker): void {
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.nd == ND_FN_ITEM) {
      checker.checkFn(item as FnItem);
      checker.checkElisionAmbiguity(item as FnItem);
      checker.checkDanglingRefs(item as FnItem);
    } else if (item.nd == ND_IMPL_ITEM) {
      const impl_ = item as ImplItem;
      for (let j = 0; j < impl_.items.length; j++) {
        if (impl_.items[j].nd == ND_FN_ITEM) {
          checker.checkFn(impl_.items[j] as FnItem);
          checker.checkElisionAmbiguity(impl_.items[j] as FnItem);
          checker.checkDanglingRefs(impl_.items[j] as FnItem);
        }
      }
    } else if (item.nd == ND_MOD_ITEM) {
      const m = item as ModItem;
      if (m.items != null) checkLifetimeItems(m.items!, checker);
    }
  }
}

// ── Variance analyzer ─────────────────────────────────────────────────────────
// Computes variance of each lifetime parameter in a struct definition.

export class VarianceResult {
  structName: string;
  // Maps lifetime param name → variance
  variances: Map<string, i32>;

  constructor(name: string) {
    this.structName = name;
    this.variances = new Map<string, i32>();
  }
}

export function computeStructVariance(s: StructItem): VarianceResult {
  const result = new VarianceResult(s.name);

  // Collect lifetime params
  const ltParams = new Array<string>();
  for (let i = 0; i < s.generics.params.length; i++) {
    if (s.generics.params[i].isLifetime) {
      ltParams.push(s.generics.params[i].name);
      result.variances.set(s.generics.params[i].name, VARIANCE_BIVARIANT);
    }
  }
  if (ltParams.length == 0) return result;

  // Walk fields and compute variance of each lifetime param
  for (let i = 0; i < s.fields.length; i++) {
    computeTypeVariance(s.fields[i].ty, VARIANCE_COVARIANT, ltParams, result);
  }

  return result;
}

function computeTypeVariance(ty: TypeNode, position: i32,
                              ltParams: Array<string>, result: VarianceResult): void {
  if (ty.nd == ND_REF_TYPE) {
    const ref_ = ty as RefType;
    // The lifetime itself is in the current position
    if (ref_.lifetime != "") {
      for (let i = 0; i < ltParams.length; i++) {
        if (ltParams[i] == ref_.lifetime) {
          const v = ref_.isMut ? VARIANCE_INVARIANT : position;
          const cur = result.variances.has(ltParams[i]) ? result.variances.get(ltParams[i]) : VARIANCE_BIVARIANT;
          result.variances.set(ltParams[i], joinVariance(cur, v));
        }
      }
    }
    // The inner type: &T is covariant, &mut T is invariant
    const innerPos = ref_.isMut ? VARIANCE_INVARIANT : position;
    computeTypeVariance(ref_.inner, innerPos, ltParams, result);
  } else if (ty.nd == ND_TUPLE_TYPE) {
    const tup = ty as TupleType;
    for (let i = 0; i < tup.elems.length; i++) {
      computeTypeVariance(tup.elems[i], position, ltParams, result);
    }
  }
  // Other types (paths, slices, etc.) don't directly carry lifetime params
}
