// mir_build.ts — Lower AST to MIR for NLL borrow checking.
// Walks function bodies, building a CFG of borrow-relevant events.

import {
  AstNode, Crate, Attribute, PathSegment,
  FnItem, FnParam, StructItem, StructField, EnumItem, ImplItem, TraitItem,
  ModItem, ND_FN_ITEM, ND_STRUCT_ITEM, ND_IMPL_ITEM, ND_TRAIT_ITEM, ND_MOD_ITEM,
  ExprNode, LitExpr, IdentExpr, PathExpr, BinaryExpr, UnaryExpr, UOP_DEREF,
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
  PatNode, IdentPat, TuplePat, StructPat, TupleStructPat,
  ND_IDENT_PAT, ND_TUPLE_PAT, ND_STRUCT_PAT, ND_TUPLE_STRUCT_PAT,
  TypeNode, PathType, RefType, SliceType, ArrayType, TupleType,
  ND_PATH_TYPE, ND_REF_TYPE, ND_TUPLE_TYPE,
  StructFieldInit,
} from "./ast";

// Self-parameter modes for method signatures
export const SELF_NONE: i32 = 0;     // not a method
export const SELF_VALUE: i32 = 1;    // self / mut self (move)
export const SELF_REF: i32 = 2;      // &self (shared borrow)
export const SELF_MUT_REF: i32 = 3;  // &mut self (mutable borrow)

import { Span } from "./token";

import {
  MirBody, MirEvent, MirTerminator, MirLocal,
  EVT_USE, EVT_MOVE, EVT_BORROW, EVT_ASSIGN,
  EVT_STORAGE_LIVE, EVT_STORAGE_DEAD,
  TERM_GOTO, TERM_SWITCH, TERM_RETURN,
} from "./mir";

// ── Loop context for break/continue ─────────────────────────────────────────

class LoopCtx {
  headerBb: i32;
  exitBb: i32;
  constructor(header: i32, exit: i32) {
    this.headerBb = header;
    this.exitBb = exit;
  }
}

// ── MIR Builder ─────────────────────────────────────────────────────────────

export class MirBuilder {
  body: MirBody;
  cur: i32;  // current basic block index
  loopStack: Array<LoopCtx>;
  structs: Set<string>;
  enums: Set<string>;
  // struct name → (field name → isCopy)
  structFieldCopy: Map<string, Map<string, bool>>;
  // Trait-based Copy/Drop sets
  copyTypes: Set<string>;
  dropTypes: Set<string>;
  // Method signatures: typeName → (methodName → selfMode)
  methodSigs: Map<string, Map<string, i32>>;

  constructor(name: string, structs: Set<string>, enums: Set<string>,
              structFieldCopy: Map<string, Map<string, bool>>,
              copyTypes: Set<string>, dropTypes: Set<string>,
              methodSigs: Map<string, Map<string, i32>>) {
    this.loopStack = new Array<LoopCtx>();
    this.structs = structs;
    this.enums = enums;
    this.structFieldCopy = structFieldCopy;
    this.copyTypes = copyTypes;
    this.dropTypes = dropTypes;
    this.methodSigs = methodSigs;
    this.body = new MirBody(name);
    this.cur = this.body.newBlock();
  }

  // ── Build from function ─────────────────────────────────────────────────

  buildFn(fn_: FnItem): MirBody {
    // Add parameters as locals
    for (let i = 0; i < fn_.params.length; i++) {
      this.addParamLocals(fn_.params[i]);
    }
    this.body.argCount = fn_.params.length;

    if (fn_.body != null) {
      this.buildBlock(fn_.body!);
    }

    // Terminate last block with return if not already terminated
    if (this.body.blocks[this.cur].terminator.kind > TERM_RETURN) {
      this.terminate(TERM_RETURN, fn_.span);
    }
    return this.body;
  }

  // ── Helpers ─────────────────────────────────────────────────────────────

  private emit(kind: i32, local: i32, span: Span): void {
    this.body.blocks[this.cur].events.push(new MirEvent(kind, local, span));
  }

  private emitBorrow(borrower: i32, borrowed: i32, isMut: bool, span: Span,
                     borrowField: string = "", twoPhase: bool = false): void {
    const e = new MirEvent(EVT_BORROW, borrower, span);
    e.borrowedFrom = borrowed;
    e.isMutBorrow = isMut;
    e.borrowField = borrowField;
    e.isTwoPhase = twoPhase;
    this.body.blocks[this.cur].events.push(e);
  }

  private emitField(kind: i32, local: i32, field: string, span: Span): void {
    const e = new MirEvent(kind, local, span);
    e.field = field;
    this.body.blocks[this.cur].events.push(e);
  }

  // Check if a struct field is Copy
  isFieldCopy(structType: string, fieldName: string): bool {
    if (this.structFieldCopy.has(structType)) {
      const fields = this.structFieldCopy.get(structType);
      if (fields.has(fieldName)) return fields.get(fieldName);
    }
    return true; // default: assume Copy
  }

  // Known methods that return a borrow from self (e.g. get, iter, first, last)
  private static BORROW_RETURNING_METHODS: StaticArray<string> = [
    "get", "first", "last", "iter", "iter_mut",
    "peek", "front", "back", "as_str", "as_bytes",
    "as_slice", "as_mut_slice", "index",
  ];

  methodReturnsBorrow(structType: string, methodName: string): bool {
    if (structType == "") return false;
    for (let i = 0; i < MirBuilder.BORROW_RETURNING_METHODS.length; i++) {
      if (methodName == MirBuilder.BORROW_RETURNING_METHODS[i]) return true;
    }
    return false;
  }

  // Look up method self mode from collected signatures
  lookupSelfMode(structType: string, methodName: string): i32 {
    if (structType != "" && this.methodSigs.has(structType)) {
      const methods = this.methodSigs.get(structType);
      if (methods.has(methodName)) return methods.get(methodName);
    }
    return SELF_REF; // default: assume &self (conservative)
  }

  // ── Closure capture analysis ─────────────────────────────────────────
  // Scan closure body for references to outer-scope variables.
  // For each captured variable, emit appropriate borrow/move events
  // at the closure creation site.
  private analyzeClosureCaptures(clos: ClosureExpr): void {
    // Collect closure parameter names (not captures)
    const paramNames = new Set<string>();
    for (let i = 0; i < clos.params.length; i++) {
      if (clos.params[i].pat.nd == ND_IDENT_PAT) {
        paramNames.add((clos.params[i].pat as IdentPat).name);
      }
    }

    // Collect free variable references from the closure body
    const captures = new Map<string, i32>(); // name → mode (SELF_REF=read, SELF_MUT_REF=mutate, SELF_VALUE=move)
    this.scanClosureBody(clos.body, paramNames, captures, clos.isMove);

    // Emit capture events at closure creation
    const capKeys = captures.keys();
    for (let i = 0; i < capKeys.length; i++) {
      const name = capKeys[i];
      const mode = captures.get(name);
      const local = this.body.getLocal(name);
      if (local < 0) continue;
      const loc = this.body.locals[local];

      if (mode == SELF_VALUE || clos.isMove) {
        // move capture
        if (!loc.isCopy) {
          this.emit(EVT_MOVE, local, clos.span);
        } else {
          this.emit(EVT_USE, local, clos.span);
        }
      } else if (mode == SELF_MUT_REF) {
        // &mut capture — the closure borrows the variable mutably
        // Emit as borrow so the checker validates &mut requires mut
        const e = new MirEvent(EVT_BORROW, local, clos.span);
        e.borrowedFrom = local;
        e.isMutBorrow = true;
        this.body.blocks[this.cur].events.push(e);
      } else {
        // &capture — shared borrow (closure holds a ref to the variable)
        const capTmp = this.body.addLocal("_cap_" + name, false, true);
        this.emit(EVT_STORAGE_LIVE, capTmp, clos.span);
        this.emitBorrow(capTmp, local, false, clos.span);
        this.emit(EVT_USE, capTmp, clos.span);
      }
    }
  }

  // Like analyzeClosureCaptures but uses an existing local (the closure binding)
  // as the borrower, so borrows remain live as long as the closure variable is live.
  private analyzeClosureCapturesWithBorrower(clos: ClosureExpr, closIdx: i32): void {
    const paramNames = new Set<string>();
    for (let i = 0; i < clos.params.length; i++) {
      if (clos.params[i].pat.nd == ND_IDENT_PAT) {
        paramNames.add((clos.params[i].pat as IdentPat).name);
      }
    }
    const captures = new Map<string, i32>();
    this.scanClosureBody(clos.body, paramNames, captures, clos.isMove);

    const capKeys = captures.keys();
    for (let i = 0; i < capKeys.length; i++) {
      const name = capKeys[i];
      const mode = captures.get(name);
      const local = this.body.getLocal(name);
      if (local < 0) continue;
      const loc = this.body.locals[local];

      if (mode == SELF_VALUE || clos.isMove) {
        if (!loc.isCopy) {
          this.emit(EVT_MOVE, local, clos.span);
        } else {
          this.emit(EVT_USE, local, clos.span);
        }
      } else if (mode == SELF_MUT_REF) {
        // &mut capture — closure mutably borrows the variable
        if (closIdx >= 0) {
          this.emitBorrow(closIdx, local, true, clos.span);
        } else {
          const e = new MirEvent(EVT_BORROW, local, clos.span);
          e.borrowedFrom = local;
          e.isMutBorrow = true;
          this.body.blocks[this.cur].events.push(e);
        }
      } else {
        // &capture — closure borrows the variable immutably
        if (closIdx >= 0) {
          this.emitBorrow(closIdx, local, false, clos.span);
        } else {
          this.emit(EVT_USE, local, clos.span);
        }
      }
    }
  }

  // Recursively scan an expression for free variable references
  private scanClosureBody(expr: ExprNode, params: Set<string>,
                          captures: Map<string, i32>, isMove: bool): void {
    switch (expr.nd) {
      case ND_IDENT_EXPR: {
        const name = (expr as IdentExpr).name;
        if (name == "true" || name == "false" || name == "self") break;
        if (params.has(name)) break;
        // If this ident refers to an outer local, it's a capture
        const local = this.body.getLocal(name);
        if (local >= 0) {
          if (!captures.has(name)) {
            captures.set(name, isMove ? SELF_VALUE : SELF_REF);
          }
        }
        break;
      }
      case ND_ASSIGN_EXPR: {
        const assign = expr as AssignExpr;
        // If LHS is an outer variable, it's a mutable capture
        if (assign.lhs.nd == ND_IDENT_EXPR) {
          const name = (assign.lhs as IdentExpr).name;
          if (!params.has(name)) {
            const local = this.body.getLocal(name);
            if (local >= 0) {
              captures.set(name, SELF_MUT_REF);
            }
          }
        } else {
          this.scanClosureBody(assign.lhs, params, captures, isMove);
        }
        this.scanClosureBody(assign.rhs, params, captures, isMove);
        break;
      }
      case ND_ASSIGN_OP_EXPR: {
        // x += 1 — LHS is a mutable capture
        const aop = expr as AssignOpExpr;
        if (aop.lhs.nd == ND_IDENT_EXPR) {
          const name = (aop.lhs as IdentExpr).name;
          if (!params.has(name)) {
            const local = this.body.getLocal(name);
            if (local >= 0) {
              captures.set(name, SELF_MUT_REF);
            }
          }
        } else {
          this.scanClosureBody(aop.lhs, params, captures, isMove);
        }
        this.scanClosureBody(aop.rhs, params, captures, isMove);
        break;
      }
      case ND_BINARY_EXPR: {
        const bin = expr as BinaryExpr;
        this.scanClosureBody(bin.lhs, params, captures, isMove);
        this.scanClosureBody(bin.rhs, params, captures, isMove);
        break;
      }
      case ND_UNARY_EXPR:
        this.scanClosureBody((expr as UnaryExpr).operand, params, captures, isMove);
        break;
      case ND_CALL_EXPR: {
        const call = expr as CallExpr;
        for (let i = 0; i < call.args.length; i++)
          this.scanClosureBody(call.args[i], params, captures, isMove);
        break;
      }
      case ND_METHOD_EXPR: {
        const mc = expr as MethodCallExpr;
        this.scanClosureBody(mc.receiver, params, captures, isMove);
        for (let i = 0; i < mc.args.length; i++)
          this.scanClosureBody(mc.args[i], params, captures, isMove);
        break;
      }
      case ND_FIELD_EXPR:
        this.scanClosureBody((expr as FieldExpr).object, params, captures, isMove);
        break;
      case ND_INDEX_EXPR: {
        const idx = expr as IndexExpr;
        this.scanClosureBody(idx.object, params, captures, isMove);
        this.scanClosureBody(idx.index, params, captures, isMove);
        break;
      }
      case ND_BLOCK_EXPR: {
        const block = expr as BlockExpr;
        for (let i = 0; i < block.stmts.length; i++) {
          const stmt = block.stmts[i];
          if (stmt.nd == ND_LET_STMT) {
            const ls = stmt as LetStmt;
            if (ls.init != null) this.scanClosureBody(ls.init!, params, captures, isMove);
            // Add let binding to local params (shadowing)
            if (ls.pat.nd == ND_IDENT_PAT) params.add((ls.pat as IdentPat).name);
          } else if (stmt.nd == ND_EXPR_STMT) {
            this.scanClosureBody((stmt as ExprStmt).expr, params, captures, isMove);
          }
        }
        break;
      }
      case ND_IF_EXPR: {
        const ifE = expr as IfExpr;
        this.scanClosureBody(ifE.cond, params, captures, isMove);
        this.scanClosureBody(ifE.thenBlock, params, captures, isMove);
        if (ifE.elseExpr != null) this.scanClosureBody(ifE.elseExpr!, params, captures, isMove);
        break;
      }
      case ND_REF_EXPR:
        this.scanClosureBody((expr as RefExpr).operand, params, captures, isMove);
        break;
      case ND_DEREF_EXPR:
        this.scanClosureBody((expr as DerefExpr).operand, params, captures, isMove);
        break;
      case ND_RETURN_EXPR: {
        const ret = expr as ReturnExpr;
        if (ret.value != null) this.scanClosureBody(ret.value!, params, captures, isMove);
        break;
      }
      case ND_PAREN_EXPR:
        this.scanClosureBody((expr as ParenExpr).inner, params, captures, isMove);
        break;
      case ND_CLOSURE_EXPR: {
        // Nested closure — scan its body for outer captures (transitive capture)
        const innerClos = expr as ClosureExpr;
        // Add inner closure params to avoid capturing them
        const innerParams = new Set<string>();
        const pkeys = params.values();
        for (let pi = 0; pi < pkeys.length; pi++) innerParams.add(pkeys[pi]);
        for (let pi = 0; pi < innerClos.params.length; pi++) {
          if (innerClos.params[pi].pat.nd == ND_IDENT_PAT) {
            innerParams.add((innerClos.params[pi].pat as IdentPat).name);
          }
        }
        this.scanClosureBody(innerClos.body, innerParams, captures, isMove || innerClos.isMove);
        break;
      }
      case ND_MACRO_CALL: {
        // Simple: treat macro args as reads of any outer idents
        const mac = expr as MacroCallExpr;
        const tokens = mac.tokens;
        let mi: i32 = 0;
        while (mi < tokens.length) {
          if (this.isIdentStart(tokens.charCodeAt(mi))) {
            const start = mi;
            while (mi < tokens.length && this.isIdentCont(tokens.charCodeAt(mi))) mi++;
            const name = tokens.substring(start, mi);
            if (!params.has(name) && name != "mut") {
              const local = this.body.getLocal(name);
              if (local >= 0 && !captures.has(name)) {
                captures.set(name, isMove ? SELF_VALUE : SELF_REF);
              }
            }
          } else {
            mi++;
          }
        }
        break;
      }
    }
  }

  private terminate(kind: i32, span: Span, targets: Array<i32> | null = null): void {
    const t = new MirTerminator(kind, span);
    if (targets != null) {
      for (let i = 0; i < targets!.length; i++) t.targets.push(targets![i]);
    }
    this.body.blocks[this.cur].terminator = t;
  }

  private startBlock(): i32 {
    const bb = this.body.newBlock();
    this.cur = bb;
    return bb;
  }

  private gotoNew(span: Span): i32 {
    const bb = this.body.newBlock();
    const tgts = new Array<i32>();
    tgts.push(bb);
    this.terminate(TERM_GOTO, span, tgts);
    this.cur = bb;
    return bb;
  }

  // ── Type heuristics ─────────────────────────────────────────────────────

  isTypeCopy(ty: TypeNode): bool {
    if (ty.nd == ND_PATH_TYPE) {
      const pt = ty as PathType;
      if (pt.segments.length == 1) {
        const name = pt.segments[0].name;
        // Primitives are always Copy
        if (name == "i8" || name == "i16" || name == "i32" || name == "i64" ||
            name == "u8" || name == "u16" || name == "u32" || name == "u64" ||
            name == "f32" || name == "f64" || name == "bool" || name == "char" ||
            name == "isize" || name == "usize") return true;
        // Well-known non-Copy standard types
        if (name == "String" || name == "Vec" || name == "HashMap" || name == "Box") return false;
        // Trait-based: check if explicitly marked Copy
        if (this.copyTypes.has(name)) return true;
        // User structs/enums without Copy trait are non-Copy
        if (this.structs.has(name) || this.enums.has(name)) return false;
      }
      return true;
    }
    if (ty.nd == ND_REF_TYPE) return true;
    if (ty.nd == ND_TUPLE_TYPE) {
      const tt = ty as TupleType;
      for (let i = 0; i < tt.elems.length; i++) {
        if (!this.isTypeCopy(tt.elems[i])) return false;
      }
      return true;
    }
    return true;
  }

  private isExprCopy(expr: ExprNode): bool {
    if (expr.nd == ND_LIT_EXPR) return true;
    if (expr.nd == ND_REF_EXPR) return true;
    if (expr.nd == ND_STRUCT_EXPR) {
      // Check if struct type is Copy
      const se = expr as StructExpr;
      if (se.path.length > 0) {
        const name = se.path[se.path.length - 1].name;
        if (this.copyTypes.has(name)) return true;
      }
      return false;
    }
    if (expr.nd == ND_CALL_EXPR) {
      const call = expr as CallExpr;
      if (call.callee.nd == ND_PATH_EXPR) {
        const pe = call.callee as PathExpr;
        let name = "";
        for (let i = 0; i < pe.segments.length; i++) {
          if (i > 0) name += "::";
          name += pe.segments[i].name;
        }
        if (name == "String::from" || name == "String::new" ||
            name == "Vec::new" || name == "Vec::with_capacity" ||
            name == "HashMap::new" || name == "Box::new") return false;
      }
    }
    return true;
  }

  // ── Parameter locals ────────────────────────────────────────────────────

  private addParamLocals(param: FnParam): void {
    if (param.pat.nd == ND_IDENT_PAT) {
      const ip = param.pat as IdentPat;
      const isCopy = this.isTypeCopy(param.ty);
      const idx = this.body.addLocal(ip.name, ip.isMut, isCopy);
      this.emit(EVT_STORAGE_LIVE, idx, ip.span);
    }
  }

  // ── Block ───────────────────────────────────────────────────────────────

  private buildBlock(block: BlockExpr): void {
    this.body.pushScope();
    const scopeLocals = new Array<i32>();

    for (let i = 0; i < block.stmts.length; i++) {
      this.buildStmt(block.stmts[i], scopeLocals);
    }

    // Visit tail expression (last expr without semicolon)
    if (block.tailExpr != null) {
      this.visitExpr(block.tailExpr!);
    }

    // StorageDead for all locals in this scope
    for (let i = scopeLocals.length - 1; i >= 0; i--) {
      this.emit(EVT_STORAGE_DEAD, scopeLocals[i], block.span);
    }
    this.body.popScope();
  }

  // ── Statements ──────────────────────────────────────────────────────────

  private buildStmt(stmt: Stmt, scopeLocals: Array<i32>): void {
    switch (stmt.nd) {
      case ND_LET_STMT: {
        const ls = stmt as LetStmt;

        // Determine if the binding is Copy
        let copy = true;
        if (ls.ty != null) {
          copy = this.isTypeCopy(ls.ty!);
        } else if (ls.init != null) {
          copy = this.isExprCopy(ls.init!);
        }

        // Resolve initializer — may move or borrow
        if (ls.init != null) {
          // Check if init is &x or &mut x — record borrow
          if (ls.init!.nd == ND_REF_EXPR) {
            const ref_ = ls.init! as RefExpr;
            // &p.field — field-sensitive borrow
            if (ref_.operand.nd == ND_FIELD_EXPR) {
              const fe = ref_.operand as FieldExpr;
              if (fe.object.nd == ND_IDENT_EXPR) {
                const borrowedName = (fe.object as IdentExpr).name;
                const borrowedIdx = this.body.getLocal(borrowedName);
                const borrowerIdx = this.defFromPat(ls.pat, ls.isMut, true, scopeLocals);
                if (borrowerIdx >= 0 && borrowedIdx >= 0) {
                  this.emitBorrow(borrowerIdx, borrowedIdx, ref_.isMut, ls.init!.span, fe.field);
                }
                return;
              }
            }
            // &x — whole-variable borrow
            if (ref_.operand.nd == ND_IDENT_EXPR) {
              const borrowedName = (ref_.operand as IdentExpr).name;
              const borrowedIdx = this.body.getLocal(borrowedName);
              const borrowerIdx = this.defFromPat(ls.pat, ls.isMut, true, scopeLocals);
              if (borrowerIdx >= 0 && borrowedIdx >= 0) {
                this.emitBorrow(borrowerIdx, borrowedIdx, ref_.isMut, ls.init!.span);
              }
              return;
            }
            // &*r or &mut *r — reborrow through a reference
            // Parser produces UnaryExpr(UOP_DEREF, ...) or DerefExpr
            let reborrowInner: ExprNode | null = null;
            if (ref_.operand.nd == ND_DEREF_EXPR) {
              reborrowInner = (ref_.operand as DerefExpr).operand;
            } else if (ref_.operand.nd == ND_UNARY_EXPR) {
              const ue = ref_.operand as UnaryExpr;
              if (ue.op == UOP_DEREF) reborrowInner = ue.operand;
            }
            if (reborrowInner != null && reborrowInner!.nd == ND_IDENT_EXPR) {
              const origRefName = (reborrowInner! as IdentExpr).name;
              const origRefIdx = this.body.getLocal(origRefName);
              const borrowerIdx = this.defFromPat(ls.pat, ls.isMut, true, scopeLocals);
              if (borrowerIdx >= 0 && origRefIdx >= 0) {
                // Reborrow: the new ref borrows through the original ref
                // While borrower is live, origRef is considered borrowed
                const e = new MirEvent(EVT_BORROW, borrowerIdx, ls.init!.span);
                e.borrowedFrom = origRefIdx;
                e.isMutBorrow = ref_.isMut;
                e.isReborrow = true;
                this.body.blocks[this.cur].events.push(e);
              }
              return;
            }
          }

          // Check if init is p.field (may be a partial move)
          if (ls.init!.nd == ND_FIELD_EXPR) {
            const fe = ls.init! as FieldExpr;
            if (fe.object.nd == ND_IDENT_EXPR) {
              const srcName = (fe.object as IdentExpr).name;
              const srcIdx = this.body.getLocal(srcName);
              if (srcIdx >= 0) {
                const srcLocal = this.body.locals[srcIdx];
                const fieldCopy = this.isFieldCopy(srcLocal.structType, fe.field);
                if (!fieldCopy) {
                  this.emitField(EVT_MOVE, srcIdx, fe.field, ls.init!.span);
                } else {
                  this.emitField(EVT_USE, srcIdx, fe.field, ls.init!.span);
                }
                // Define the binding and record struct type for the new local
                const newIdx = this.defFromPat(ls.pat, ls.isMut, fieldCopy, scopeLocals);
                break;
              }
            }
          }

          // Check if init is ident (may be a whole move or reference copy)
          if (ls.init!.nd == ND_IDENT_EXPR) {
            const srcName = (ls.init! as IdentExpr).name;
            const srcIdx = this.body.getLocal(srcName);
            if (srcIdx >= 0) {
              const srcLocal = this.body.locals[srcIdx];
              if (!srcLocal.isCopy) {
                this.emit(EVT_MOVE, srcIdx, ls.init!.span);
              } else {
                this.emit(EVT_USE, srcIdx, ls.init!.span);
                // Polonius: record reference copy source for origin propagation
                const newIdx = this.defFromPat(ls.pat, ls.isMut, copy, scopeLocals);
                if (newIdx >= 0) {
                  // Tag the STORAGE_LIVE event with copyFrom
                  const evts = this.body.blocks[this.cur].events;
                  for (let ei = evts.length - 1; ei >= 0; ei--) {
                    if (evts[ei].kind == EVT_STORAGE_LIVE && evts[ei].local == newIdx) {
                      evts[ei].copyFrom = srcIdx;
                      break;
                    }
                  }
                }
                break;
              }
            }
          // Check if init is a struct expr — record struct type on the new local
          } else if (ls.init!.nd == ND_STRUCT_EXPR) {
            const se = ls.init! as StructExpr;
            this.visitExpr(ls.init!);
            const newIdx = this.defFromPat(ls.pat, ls.isMut, copy, scopeLocals);
            if (newIdx >= 0 && se.path.length > 0) {
              const sName = se.path[se.path.length - 1].name;
              this.body.locals[newIdx].structType = sName;
              if (this.dropTypes.has(sName)) this.body.locals[newIdx].hasDrop = true;
            }
            break;
          } else if (ls.init!.nd == ND_CALL_EXPR) {
            // Check for Type::new() / Type::from() patterns to set structType
            const callInit = ls.init! as CallExpr;
            this.visitExpr(ls.init!);
            const newIdx = this.defFromPat(ls.pat, ls.isMut, copy, scopeLocals);
            if (newIdx >= 0 && callInit.callee.nd == ND_PATH_EXPR) {
              const pathE = callInit.callee as PathExpr;
              if (pathE.segments.length >= 2) {
                const typeSeg = pathE.segments[pathE.segments.length - 2].name;
                const methodSeg = pathE.segments[pathE.segments.length - 1].name;
                if (methodSeg == "new" || methodSeg == "from" || methodSeg == "with_capacity" || methodSeg == "default") {
                  this.body.locals[newIdx].structType = typeSeg;
                  if (this.dropTypes.has(typeSeg)) this.body.locals[newIdx].hasDrop = true;
                }
              }
            }
            break;
          } else if (ls.init!.nd == ND_METHOD_EXPR) {
            // Method call init — check if the method returns a borrow from self
            const mc = ls.init! as MethodCallExpr;
            this.visitExpr(ls.init!);
            const newIdx = this.defFromPat(ls.pat, ls.isMut, copy, scopeLocals);
            if (newIdx >= 0 && mc.receiver.nd == ND_IDENT_EXPR) {
              const recvName = (mc.receiver as IdentExpr).name;
              const recvIdx = this.body.getLocal(recvName);
              if (recvIdx >= 0 && this.methodReturnsBorrow(this.body.locals[recvIdx].structType, mc.method)) {
                this.emitBorrow(newIdx, recvIdx, false, ls.init!.span);
              }
            }
            break;
          } else if (ls.init!.nd == ND_CLOSURE_EXPR) {
            // Closure init — define binding first, then emit captures with
            // the closure variable as borrower so borrows stay live while closure is live
            const closIdx = this.defFromPat(ls.pat, ls.isMut, copy, scopeLocals);
            this.analyzeClosureCapturesWithBorrower(ls.init! as ClosureExpr, closIdx);
            break;
          } else {
            // General init — visit for uses
            this.visitExpr(ls.init!);
          }
        }

        // Define the binding
        this.defFromPat(ls.pat, ls.isMut, copy, scopeLocals);
        break;
      }
      case ND_EXPR_STMT: {
        this.visitExpr((stmt as ExprStmt).expr);
        break;
      }
      case ND_ITEM_STMT:
        // Inner items — skip for MIR
        break;
    }
  }

  // Define locals from a pattern, return the first local index (or -1)
  private defFromPat(pat: PatNode, forceMut: bool, isCopy: bool, scopeLocals: Array<i32>): i32 {
    if (pat.nd == ND_IDENT_PAT) {
      const ip = pat as IdentPat;
      if (ip.name == "_") return -1;
      const idx = this.body.addLocal(ip.name, ip.isMut || forceMut, isCopy);
      this.emit(EVT_STORAGE_LIVE, idx, ip.span);
      this.emit(EVT_ASSIGN, idx, ip.span);
      scopeLocals.push(idx);
      return idx;
    }
    if (pat.nd == ND_TUPLE_PAT) {
      const tp = pat as TuplePat;
      let first: i32 = -1;
      for (let i = 0; i < tp.elems.length; i++) {
        const r = this.defFromPat(tp.elems[i], forceMut, isCopy, scopeLocals);
        if (first < 0) first = r;
      }
      return first;
    }
    if (pat.nd == ND_STRUCT_PAT) {
      const sp = pat as StructPat;
      let first: i32 = -1;
      for (let i = 0; i < sp.fields.length; i++) {
        const r = this.defFromPat(sp.fields[i].pat, forceMut, isCopy, scopeLocals);
        if (first < 0) first = r;
      }
      return first;
    }
    if (pat.nd == ND_TUPLE_STRUCT_PAT) {
      const tsp = pat as TupleStructPat;
      let first: i32 = -1;
      for (let i = 0; i < tsp.elems.length; i++) {
        const r = this.defFromPat(tsp.elems[i], forceMut, isCopy, scopeLocals);
        if (first < 0) first = r;
      }
      return first;
    }
    return -1;
  }

  // ── Expression visitor ──────────────────────────────────────────────────
  // Walks expressions to emit Use/Move/Borrow events.
  // Does NOT fully lower — just identifies variable access patterns.

  private visitExpr(expr: ExprNode): void {
    switch (expr.nd) {
      case ND_LIT_EXPR:
        break;

      case ND_IDENT_EXPR: {
        const name = (expr as IdentExpr).name;
        if (name == "true" || name == "false" || name == "self") break;
        const idx = this.body.getLocal(name);
        if (idx >= 0) {
          this.emit(EVT_USE, idx, expr.span);
        }
        break;
      }

      case ND_PATH_EXPR:
        break;

      case ND_BINARY_EXPR: {
        const bin = expr as BinaryExpr;
        this.visitExpr(bin.lhs);
        this.visitExpr(bin.rhs);
        break;
      }

      case ND_UNARY_EXPR: {
        this.visitExpr((expr as UnaryExpr).operand);
        break;
      }

      case ND_CALL_EXPR: {
        const call = expr as CallExpr;
        // Visit callee
        if (call.callee.nd == ND_IDENT_EXPR) {
          // Emit Use for local variables (closures), not for global function names
          const calleeName = (call.callee as IdentExpr).name;
          const calleeLocal = this.body.getLocal(calleeName);
          if (calleeLocal >= 0) this.emit(EVT_USE, calleeLocal, call.callee.span);
        } else if (call.callee.nd == ND_PATH_EXPR) {
          // Don't emit Use for function paths
        } else {
          this.visitExpr(call.callee);
        }
        // Two-phase arg handling:
        // Phase 1: create all borrow temps (they overlap temporally)
        const argTemps = new Array<i32>();
        for (let i = 0; i < call.args.length; i++) {
          argTemps.push(this.visitCallArgBorrow(call.args[i]));
        }
        // Phase 2: use all temps (keeps them live at the same point)
        for (let i = 0; i < argTemps.length; i++) {
          if (argTemps[i] >= 0) {
            this.emit(EVT_USE, argTemps[i], call.args[i].span);
          }
        }
        break;
      }

      case ND_METHOD_EXPR: {
        const mc = expr as MethodCallExpr;
        // Look up method signature for receiver handling
        if (mc.receiver.nd == ND_IDENT_EXPR) {
          const recvName = (mc.receiver as IdentExpr).name;
          const recvIdx = this.body.getLocal(recvName);
          if (recvIdx >= 0) {
            const recvLocal = this.body.locals[recvIdx];
            const selfMode = this.lookupSelfMode(recvLocal.structType, mc.method);
            if (selfMode == SELF_MUT_REF) {
              // &mut self — emit two-phase mutable borrow of receiver
              const tpEvt = new MirEvent(EVT_BORROW, recvIdx, mc.receiver.span);
              tpEvt.borrowedFrom = recvIdx;
              tpEvt.isMutBorrow = true;
              tpEvt.isTwoPhase = true;
              this.body.blocks[this.cur].events.push(tpEvt);
            } else if (selfMode == SELF_VALUE) {
              // self (by value) — move the receiver
              if (!recvLocal.isCopy) {
                this.emit(EVT_MOVE, recvIdx, mc.receiver.span);
              } else {
                this.emit(EVT_USE, recvIdx, mc.receiver.span);
              }
            } else {
              // &self or unknown — shared use
              this.emit(EVT_USE, recvIdx, mc.receiver.span);
            }
          } else {
            this.visitExpr(mc.receiver);
          }
        } else {
          this.visitExpr(mc.receiver);
        }
        for (let i = 0; i < mc.args.length; i++) {
          this.visitCallArg(mc.args[i]);
        }
        break;
      }

      case ND_FIELD_EXPR: {
        const fe = expr as FieldExpr;
        // Field-sensitive tracking: p.field
        if (fe.object.nd == ND_IDENT_EXPR) {
          const objName = (fe.object as IdentExpr).name;
          const objIdx = this.body.getLocal(objName);
          if (objIdx >= 0) {
            this.emitField(EVT_USE, objIdx, fe.field, expr.span);
            break;
          }
        }
        this.visitExpr(fe.object);
        break;
      }

      case ND_INDEX_EXPR: {
        const idx = expr as IndexExpr;
        this.visitExpr(idx.object);
        this.visitExpr(idx.index);
        break;
      }

      case ND_BLOCK_EXPR: {
        this.buildBlock(expr as BlockExpr);
        break;
      }

      case ND_IF_EXPR: {
        this.buildIf(expr as IfExpr);
        break;
      }

      case ND_IF_LET_EXPR: {
        const ifLet = expr as IfLetExpr;
        this.visitExpr(ifLet.scrutinee);
        this.buildBlock(ifLet.thenBlock);
        if (ifLet.elseExpr != null) this.visitExpr(ifLet.elseExpr!);
        break;
      }

      case ND_MATCH_EXPR: {
        this.buildMatch(expr as MatchExpr);
        break;
      }

      case ND_LOOP_EXPR: {
        this.buildLoop(expr as LoopExpr);
        break;
      }

      case ND_WHILE_EXPR: {
        this.buildWhile(expr as WhileExpr);
        break;
      }

      case ND_WHILE_LET_EXPR: {
        this.buildWhileLet(expr as WhileLetExpr);
        break;
      }

      case ND_FOR_EXPR: {
        this.buildFor(expr as ForExpr);
        break;
      }

      case ND_RETURN_EXPR: {
        const ret = expr as ReturnExpr;
        if (ret.value != null) {
          // Return may move
          if (ret.value!.nd == ND_IDENT_EXPR) {
            const name = (ret.value! as IdentExpr).name;
            const local = this.body.getLocal(name);
            if (local >= 0 && !this.body.locals[local].isCopy) {
              this.emit(EVT_MOVE, local, ret.value!.span);
            } else if (local >= 0) {
              this.emit(EVT_USE, local, ret.value!.span);
            }
          } else {
            this.visitExpr(ret.value!);
          }
        }
        this.terminate(TERM_RETURN, expr.span);
        this.startBlock(); // unreachable continuation
        break;
      }

      case ND_BREAK_EXPR: {
        const brk = expr as BreakExpr;
        if (brk.value != null) this.visitExpr(brk.value!);
        if (this.loopStack.length > 0) {
          const lc = this.loopStack[this.loopStack.length - 1];
          const tgts = new Array<i32>();
          tgts.push(lc.exitBb);
          this.terminate(TERM_GOTO, expr.span, tgts);
          this.startBlock(); // unreachable continuation
        }
        break;
      }

      case ND_CONTINUE_EXPR: {
        if (this.loopStack.length > 0) {
          const lc = this.loopStack[this.loopStack.length - 1];
          const tgts = new Array<i32>();
          tgts.push(lc.headerBb);
          this.terminate(TERM_GOTO, expr.span, tgts);
          this.startBlock(); // unreachable continuation
        }
        break;
      }

      case ND_ASSIGN_EXPR: {
        const assign = expr as AssignExpr;
        // RHS may move
        if (assign.rhs.nd == ND_IDENT_EXPR) {
          const name = (assign.rhs as IdentExpr).name;
          const local = this.body.getLocal(name);
          if (local >= 0 && !this.body.locals[local].isCopy) {
            this.emit(EVT_MOVE, local, assign.rhs.span);
          } else if (local >= 0) {
            this.emit(EVT_USE, local, assign.rhs.span);
          }
        } else if (assign.rhs.nd == ND_REF_EXPR) {
          this.visitRefExpr(assign.rhs as RefExpr, assign.lhs);
        } else {
          this.visitExpr(assign.rhs);
        }
        // LHS is assigned
        if (assign.lhs.nd == ND_IDENT_EXPR) {
          const name = (assign.lhs as IdentExpr).name;
          const local = this.body.getLocal(name);
          if (local >= 0) this.emit(EVT_ASSIGN, local, assign.lhs.span);
        } else if (assign.lhs.nd == ND_UNARY_EXPR && (assign.lhs as UnaryExpr).op == UOP_DEREF) {
          // *r = val — dereference write, emit use of r
          this.visitExpr((assign.lhs as UnaryExpr).operand);
        } else if (assign.lhs.nd == ND_DEREF_EXPR) {
          // *r = val (DerefExpr variant)
          this.visitExpr((assign.lhs as DerefExpr).operand);
        } else if (assign.lhs.nd == ND_FIELD_EXPR) {
          // p.field = val — field-level assign (not whole-variable assign)
          const fe = assign.lhs as FieldExpr;
          if (fe.object.nd == ND_IDENT_EXPR) {
            const objName = (fe.object as IdentExpr).name;
            const objIdx = this.body.getLocal(objName);
            if (objIdx >= 0) {
              this.emitField(EVT_ASSIGN, objIdx, fe.field, assign.lhs.span);
            }
          } else {
            this.visitExpr(fe.object);
          }
        } else {
          this.visitExpr(assign.lhs);
        }
        break;
      }

      case ND_ASSIGN_OP_EXPR: {
        const aop = expr as AssignOpExpr;
        this.visitExpr(aop.rhs);
        this.visitExpr(aop.lhs);
        // The LHS is also being assigned (read-modify-write)
        if (aop.lhs.nd == ND_IDENT_EXPR) {
          const name = (aop.lhs as IdentExpr).name;
          const local = this.body.getLocal(name);
          if (local >= 0) this.emit(EVT_ASSIGN, local, aop.lhs.span);
        } else if (aop.lhs.nd == ND_FIELD_EXPR) {
          const fe = aop.lhs as FieldExpr;
          if (fe.object.nd == ND_IDENT_EXPR) {
            const objIdx = this.body.getLocal((fe.object as IdentExpr).name);
            if (objIdx >= 0) this.emitField(EVT_ASSIGN, objIdx, fe.field, aop.lhs.span);
          }
        }
        break;
      }

      case ND_REF_EXPR: {
        // Standalone &x or &mut x (not in let/assign context)
        const ref_ = expr as RefExpr;
        if (ref_.operand.nd == ND_IDENT_EXPR) {
          const name = (ref_.operand as IdentExpr).name;
          const borrowed = this.body.getLocal(name);
          if (borrowed >= 0) {
            this.emit(EVT_USE, borrowed, expr.span);
          }
        } else {
          this.visitExpr(ref_.operand);
        }
        break;
      }

      case ND_DEREF_EXPR: {
        this.visitExpr((expr as DerefExpr).operand);
        break;
      }

      case ND_CAST_EXPR: {
        this.visitExpr((expr as CastExpr).expr);
        break;
      }

      case ND_CLOSURE_EXPR: {
        // Closure capture analysis: scan body for free variables
        const clos = expr as ClosureExpr;
        this.analyzeClosureCaptures(clos);
        break;
      }

      case ND_TUPLE_EXPR: {
        const tup = expr as TupleExpr;
        for (let i = 0; i < tup.elems.length; i++) this.visitExpr(tup.elems[i]);
        break;
      }

      case ND_ARRAY_EXPR: {
        const arr = expr as ArrayExpr;
        for (let i = 0; i < arr.elems.length; i++) this.visitExpr(arr.elems[i]);
        break;
      }

      case ND_STRUCT_EXPR: {
        const se = expr as StructExpr;
        for (let i = 0; i < se.fields.length; i++) {
          this.visitExpr(se.fields[i].value);
        }
        break;
      }

      case ND_RANGE_EXPR: {
        const range = expr as RangeExpr;
        if (range.lo != null) this.visitExpr(range.lo!);
        if (range.hi != null) this.visitExpr(range.hi!);
        break;
      }

      case ND_TRY_EXPR: {
        this.visitExpr((expr as TryExpr).operand);
        break;
      }

      case ND_MACRO_CALL: {
        // Extract idents from macro args for liveness
        this.visitMacroArgs(expr as MacroCallExpr);
        break;
      }

      case ND_PAREN_EXPR: {
        this.visitExpr((expr as ParenExpr).inner);
        break;
      }

      case ND_UNSAFE_EXPR: {
        this.buildBlock((expr as UnsafeExpr).body);
        break;
      }
    }
  }

  // Visit a ref expression that has a known destination (let/assign)
  private visitRefExpr(ref_: RefExpr, dest: ExprNode): void {
    if (ref_.operand.nd == ND_IDENT_EXPR && dest.nd == ND_IDENT_EXPR) {
      const borrowedName = (ref_.operand as IdentExpr).name;
      const borrowerName = (dest as IdentExpr).name;
      const borrowed = this.body.getLocal(borrowedName);
      const borrower = this.body.getLocal(borrowerName);
      if (borrowed >= 0 && borrower >= 0) {
        this.emitBorrow(borrower, borrowed, ref_.isMut, ref_.span);
        return;
      }
    }
    this.visitExpr(ref_.operand);
  }

  // Visit a call argument — two-phase version.
  // Phase 1: create borrows and moves, return temp index for ref args (-1 otherwise).
  // The caller emits EVT_USE for all temps in phase 2 to keep them simultaneously live.
  private visitCallArgBorrow(arg: ExprNode): i32 {
    if (arg.nd == ND_IDENT_EXPR) {
      const name = (arg as IdentExpr).name;
      const local = this.body.getLocal(name);
      if (local >= 0) {
        if (!this.body.locals[local].isCopy) {
          this.emit(EVT_MOVE, local, arg.span);
        } else {
          this.emit(EVT_USE, local, arg.span);
        }
        return -1;
      }
    }
    // p.field in call args
    if (arg.nd == ND_FIELD_EXPR) {
      const fe = arg as FieldExpr;
      if (fe.object.nd == ND_IDENT_EXPR) {
        const objName = (fe.object as IdentExpr).name;
        const objIdx = this.body.getLocal(objName);
        if (objIdx >= 0) {
          const loc = this.body.locals[objIdx];
          const fieldCopy = this.isFieldCopy(loc.structType, fe.field);
          if (!fieldCopy) {
            this.emitField(EVT_MOVE, objIdx, fe.field, arg.span);
          } else {
            this.emitField(EVT_USE, objIdx, fe.field, arg.span);
          }
          return -1;
        }
      }
    }
    // &x or &mut x — create borrow temp, DON'T use yet (phase 2)
    if (arg.nd == ND_REF_EXPR) {
      const ref_ = arg as RefExpr;
      if (ref_.operand.nd == ND_IDENT_EXPR) {
        const name = (ref_.operand as IdentExpr).name;
        const local = this.body.getLocal(name);
        if (local >= 0) {
          const tmpIdx = this.body.addLocal("_arg_ref", false, true);
          this.emit(EVT_STORAGE_LIVE, tmpIdx, arg.span);
          this.emitBorrow(tmpIdx, local, ref_.isMut, arg.span);
          return tmpIdx;
        }
      } else if (ref_.operand.nd == ND_FIELD_EXPR) {
        const fe = ref_.operand as FieldExpr;
        if (fe.object.nd == ND_IDENT_EXPR) {
          const objIdx = this.body.getLocal((fe.object as IdentExpr).name);
          if (objIdx >= 0) {
            const tmpIdx = this.body.addLocal("_arg_ref", false, true);
            this.emit(EVT_STORAGE_LIVE, tmpIdx, arg.span);
            this.emitBorrow(tmpIdx, objIdx, ref_.isMut, arg.span, fe.field);
            return tmpIdx;
          }
        }
      }
      this.visitExpr(ref_.operand);
      return -1;
    }
    this.visitExpr(arg);
    return -1;
  }

  // Visit a call argument — emit Move for non-Copy idents (legacy single-phase)
  private visitCallArg(arg: ExprNode): void {
    if (arg.nd == ND_IDENT_EXPR) {
      const name = (arg as IdentExpr).name;
      const local = this.body.getLocal(name);
      if (local >= 0) {
        if (!this.body.locals[local].isCopy) {
          this.emit(EVT_MOVE, local, arg.span);
        } else {
          this.emit(EVT_USE, local, arg.span);
        }
        return;
      }
    }
    // p.field in call args — partial move or field use
    if (arg.nd == ND_FIELD_EXPR) {
      const fe = arg as FieldExpr;
      if (fe.object.nd == ND_IDENT_EXPR) {
        const objName = (fe.object as IdentExpr).name;
        const objIdx = this.body.getLocal(objName);
        if (objIdx >= 0) {
          const loc = this.body.locals[objIdx];
          const fieldCopy = this.isFieldCopy(loc.structType, fe.field);
          if (!fieldCopy) {
            this.emitField(EVT_MOVE, objIdx, fe.field, arg.span);
          } else {
            this.emitField(EVT_USE, objIdx, fe.field, arg.span);
          }
          return;
        }
      }
    }
    // &x or &mut x in call args — emit borrow so NLL detects aliasing conflicts
    if (arg.nd == ND_REF_EXPR) {
      const ref_ = arg as RefExpr;
      if (ref_.operand.nd == ND_IDENT_EXPR) {
        const name = (ref_.operand as IdentExpr).name;
        const local = this.body.getLocal(name);
        if (local >= 0) {
          const tmpIdx = this.body.addLocal("_arg_ref", false, true);
          this.emit(EVT_STORAGE_LIVE, tmpIdx, arg.span);
          this.emitBorrow(tmpIdx, local, ref_.isMut, arg.span);
          this.emit(EVT_USE, tmpIdx, arg.span);
        }
      } else if (ref_.operand.nd == ND_FIELD_EXPR) {
        const fe = ref_.operand as FieldExpr;
        if (fe.object.nd == ND_IDENT_EXPR) {
          const objIdx = this.body.getLocal((fe.object as IdentExpr).name);
          if (objIdx >= 0) {
            const tmpIdx = this.body.addLocal("_arg_ref", false, true);
            this.emit(EVT_STORAGE_LIVE, tmpIdx, arg.span);
            this.emitBorrow(tmpIdx, objIdx, ref_.isMut, arg.span, fe.field);
            this.emit(EVT_USE, tmpIdx, arg.span);
          }
        } else {
          this.visitExpr(ref_.operand);
        }
      } else {
        this.visitExpr(ref_.operand);
      }
      return;
    }
    this.visitExpr(arg);
  }

  // Extract identifiers from macro args text for liveness tracking
  private visitMacroArgs(mac: MacroCallExpr): void {
    const args = mac.tokens;
    // Skip format string, find bare identifiers
    let i: i32 = 0;
    // Skip past first string literal if present
    if (i < args.length && args.charCodeAt(i) == 34) { // "
      i++;
      while (i < args.length && args.charCodeAt(i) != 34) {
        if (args.charCodeAt(i) == 92) i++; // backslash escape
        i++;
      }
      i++; // closing "
    }
    // Now scan for identifiers after commas
    while (i < args.length) {
      const ch = args.charCodeAt(i);
      if (this.isIdentStart(ch)) {
        let start = i;
        while (i < args.length && this.isIdentCont(args.charCodeAt(i))) i++;
        const name = args.substring(start, i);
        if (name != "mut") {
          // Check for field access: name.field or name . field (tokens have spaces)
          let dotPos = i;
          while (dotPos < args.length && args.charCodeAt(dotPos) == 32) dotPos++; // skip spaces
          if (dotPos < args.length && args.charCodeAt(dotPos) == 46) { // '.'
            let fpos = dotPos + 1;
            while (fpos < args.length && args.charCodeAt(fpos) == 32) fpos++; // skip spaces
            if (fpos < args.length && this.isIdentStart(args.charCodeAt(fpos))) {
              const fstart = fpos;
              while (fpos < args.length && this.isIdentCont(args.charCodeAt(fpos))) fpos++;
              const fieldName = args.substring(fstart, fpos);
              i = fpos;
              const local = this.body.getLocal(name);
              if (local >= 0) {
                this.emitField(EVT_USE, local, fieldName, mac.span);
              }
            } else {
              const local = this.body.getLocal(name);
              if (local >= 0) this.emit(EVT_USE, local, mac.span);
            }
          } else {
            const local = this.body.getLocal(name);
            if (local >= 0) {
              this.emit(EVT_USE, local, mac.span);
            }
          }
        }
      } else {
        i++;
      }
    }
  }

  private isIdentStart(ch: i32): bool {
    return (ch >= 65 && ch <= 90) || (ch >= 97 && ch <= 122) || ch == 95;
  }

  private isIdentCont(ch: i32): bool {
    return this.isIdentStart(ch) || (ch >= 48 && ch <= 57);
  }

  // ── Control flow builders ───────────────────────────────────────────────

  private buildIf(ifE: IfExpr): void {
    this.visitExpr(ifE.cond);

    const thenBb = this.body.newBlock();
    const elseBb = this.body.newBlock();
    const mergeBb = this.body.newBlock();

    const tgts = new Array<i32>();
    tgts.push(thenBb);
    tgts.push(elseBb);
    this.terminate(TERM_SWITCH, ifE.span, tgts);

    // Then branch
    this.cur = thenBb;
    this.buildBlock(ifE.thenBlock);
    const thenTgts = new Array<i32>();
    thenTgts.push(mergeBb);
    this.terminate(TERM_GOTO, ifE.span, thenTgts);

    // Else branch
    this.cur = elseBb;
    if (ifE.elseExpr != null) {
      this.visitExpr(ifE.elseExpr!);
    }
    const elseTgts = new Array<i32>();
    elseTgts.push(mergeBb);
    this.terminate(TERM_GOTO, ifE.span, elseTgts);

    this.cur = mergeBb;
  }

  private buildMatch(match_: MatchExpr): void {
    this.visitExpr(match_.scrutinee);

    // Track scrutinee for pattern-match borrows
    let scrutineeIdx: i32 = -1;
    if (match_.scrutinee.nd == ND_IDENT_EXPR) {
      scrutineeIdx = this.body.getLocal((match_.scrutinee as IdentExpr).name);
    } else if (match_.scrutinee.nd == ND_REF_EXPR) {
      const ref_ = match_.scrutinee as RefExpr;
      if (ref_.operand.nd == ND_IDENT_EXPR) {
        scrutineeIdx = this.body.getLocal((ref_.operand as IdentExpr).name);
      }
    }

    const mergeBb = this.body.newBlock();
    const armBbs = new Array<i32>();
    for (let i = 0; i < match_.arms.length; i++) {
      armBbs.push(this.body.newBlock());
    }

    this.terminate(TERM_SWITCH, match_.span, armBbs);

    for (let i = 0; i < match_.arms.length; i++) {
      this.cur = armBbs[i];
      const arm = match_.arms[i];
      // Pattern bindings in match arms borrow the scrutinee
      if (scrutineeIdx >= 0) {
        this.emitPatternBorrows(arm.pat, scrutineeIdx, match_.span);
      }
      if (arm.guard != null) this.visitExpr(arm.guard!);
      this.visitExpr(arm.body);
      const tgts = new Array<i32>();
      tgts.push(mergeBb);
      this.terminate(TERM_GOTO, match_.span, tgts);
    }

    this.cur = mergeBb;
  }

  // Emit use events for pattern bindings that implicitly borrow the scrutinee
  private emitPatternBorrows(pat: PatNode, scrutineeIdx: i32, span: Span): void {
    // The scrutinee is used (read) through the pattern
    this.emit(EVT_USE, scrutineeIdx, span);
  }

  private buildLoop(loop_: LoopExpr): void {
    const headerBb = this.body.newBlock();
    const bodyBb = this.body.newBlock();
    const exitBb = this.body.newBlock();

    const hdrTgts = new Array<i32>();
    hdrTgts.push(headerBb);
    this.terminate(TERM_GOTO, loop_.span, hdrTgts);

    // Header → body
    this.cur = headerBb;
    const bodyTgts = new Array<i32>();
    bodyTgts.push(bodyBb);
    this.terminate(TERM_GOTO, loop_.span, bodyTgts);

    // Body
    this.cur = bodyBb;
    this.loopStack.push(new LoopCtx(headerBb, exitBb));
    this.buildBlock(loop_.body);
    this.loopStack.pop();
    // Back-edge
    const backTgts = new Array<i32>();
    backTgts.push(headerBb);
    this.terminate(TERM_GOTO, loop_.span, backTgts);

    this.cur = exitBb;
  }

  private buildWhile(while_: WhileExpr): void {
    const headerBb = this.body.newBlock();
    const bodyBb = this.body.newBlock();
    const exitBb = this.body.newBlock();

    const hdrTgts = new Array<i32>();
    hdrTgts.push(headerBb);
    this.terminate(TERM_GOTO, while_.span, hdrTgts);

    // Header: evaluate condition, branch
    this.cur = headerBb;
    this.visitExpr(while_.cond);
    const brTgts = new Array<i32>();
    brTgts.push(bodyBb);
    brTgts.push(exitBb);
    this.terminate(TERM_SWITCH, while_.span, brTgts);

    // Body
    this.cur = bodyBb;
    this.loopStack.push(new LoopCtx(headerBb, exitBb));
    this.buildBlock(while_.body);
    this.loopStack.pop();
    const backTgts = new Array<i32>();
    backTgts.push(headerBb);
    this.terminate(TERM_GOTO, while_.span, backTgts);

    this.cur = exitBb;
  }

  private buildWhileLet(wl: WhileLetExpr): void {
    const headerBb = this.body.newBlock();
    const bodyBb = this.body.newBlock();
    const exitBb = this.body.newBlock();

    const hdrTgts = new Array<i32>();
    hdrTgts.push(headerBb);
    this.terminate(TERM_GOTO, wl.span, hdrTgts);

    // Header: evaluate scrutinee, branch
    this.cur = headerBb;
    this.visitExpr(wl.scrutinee);
    const brTgts = new Array<i32>();
    brTgts.push(bodyBb);
    brTgts.push(exitBb);
    this.terminate(TERM_SWITCH, wl.span, brTgts);

    // Body
    this.cur = bodyBb;
    this.loopStack.push(new LoopCtx(headerBb, exitBb));
    this.buildBlock(wl.body);
    this.loopStack.pop();
    const backTgts = new Array<i32>();
    backTgts.push(headerBb);
    this.terminate(TERM_GOTO, wl.span, backTgts);

    this.cur = exitBb;
  }

  private buildFor(for_: ForExpr): void {
    // If iterator is &v or &mut v, emit a borrow that spans the loop
    let forBorrower: i32 = -1;
    if (for_.iter.nd == ND_REF_EXPR) {
      const ref_ = for_.iter as RefExpr;
      if (ref_.operand.nd == ND_IDENT_EXPR) {
        const iterName = (ref_.operand as IdentExpr).name;
        const iterLocal = this.body.getLocal(iterName);
        if (iterLocal >= 0) {
          forBorrower = this.body.addLocal("_for_iter", false, true);
          this.emit(EVT_STORAGE_LIVE, forBorrower, for_.span);
          this.emitBorrow(forBorrower, iterLocal, ref_.isMut, for_.span);
        }
      }
    }
    if (forBorrower < 0) {
      this.visitExpr(for_.iter);
    }

    const headerBb = this.body.newBlock();
    const bodyBb = this.body.newBlock();
    const exitBb = this.body.newBlock();

    const hdrTgts = new Array<i32>();
    hdrTgts.push(headerBb);
    this.terminate(TERM_GOTO, for_.span, hdrTgts);

    // Header: branch to body or exit
    this.cur = headerBb;
    const brTgts = new Array<i32>();
    brTgts.push(bodyBb);
    brTgts.push(exitBb);
    this.terminate(TERM_SWITCH, for_.span, brTgts);

    // Body
    this.cur = bodyBb;
    // Keep the iterator borrow live throughout the loop body
    if (forBorrower >= 0) this.emit(EVT_USE, forBorrower, for_.span);
    this.loopStack.push(new LoopCtx(headerBb, exitBb));
    this.buildBlock(for_.body);
    this.loopStack.pop();
    // Use the iterator borrow at the back-edge too
    if (forBorrower >= 0) this.emit(EVT_USE, forBorrower, for_.span);
    const backTgts = new Array<i32>();
    backTgts.push(headerBb);
    this.terminate(TERM_GOTO, for_.span, backTgts);

    this.cur = exitBb;
    if (forBorrower >= 0) this.emit(EVT_STORAGE_DEAD, forBorrower, for_.span);
  }
}

// ── Build MIR for all functions in a crate ────────────────────────────────

// Helper: check if a type is Copy based on name sets
function isFieldTypeCopy(ty: TypeNode, structs: Set<string>, enums: Set<string>,
                         copyTypes: Set<string>): bool {
  if (ty.nd == ND_PATH_TYPE) {
    const pt = ty as PathType;
    if (pt.segments.length == 1) {
      const name = pt.segments[0].name;
      if (name == "i8" || name == "i16" || name == "i32" || name == "i64" ||
          name == "u8" || name == "u16" || name == "u32" || name == "u64" ||
          name == "f32" || name == "f64" || name == "bool" || name == "char" ||
          name == "isize" || name == "usize") return true;
      if (name == "String" || name == "Vec" || name == "HashMap" || name == "Box") return false;
      if (copyTypes.has(name)) return true;
      if (structs.has(name) || enums.has(name)) return false;
    }
    return true;
  }
  if (ty.nd == ND_REF_TYPE) return true;
  if (ty.nd == ND_TUPLE_TYPE) {
    const tt = ty as TupleType;
    for (let i = 0; i < tt.elems.length; i++) {
      if (!isFieldTypeCopy(tt.elems[i], structs, enums, copyTypes)) return false;
    }
    return true;
  }
  return true;
}

// Check if an attribute list contains #[derive(X)]
function hasDeriveAttr(attrs: Array<Attribute>, name: string): bool {
  for (let i = 0; i < attrs.length; i++) {
    if (attrs[i].path == "derive") {
      // Parse token text: "Copy, Clone" or "Copy" etc.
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

// Extract self-mode from a method's first parameter
function getSelfMode(fn_: FnItem): i32 {
  if (fn_.params.length == 0) return SELF_NONE;
  const first = fn_.params[0];
  if (first.pat.nd != ND_IDENT_PAT) return SELF_NONE;
  if ((first.pat as IdentPat).name != "self") return SELF_NONE;
  // Check type: &Self = &self, &mut Self = &mut self, Self = self
  if (first.ty.nd == ND_REF_TYPE) {
    const rt = first.ty as RefType;
    return rt.isMut ? SELF_MUT_REF : SELF_REF;
  }
  return SELF_VALUE;
}

// Get the type name from an ImplItem
function getImplTypeName(impl_: ImplItem): string {
  if (impl_.selfType.nd == ND_PATH_TYPE) {
    const pt = impl_.selfType as PathType;
    if (pt.segments.length > 0) return pt.segments[pt.segments.length - 1].name;
  }
  return "";
}

function collectCopyDrop(items: Array<AstNode>, copyTypes: Set<string>, dropTypes: Set<string>): void {
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.nd == ND_STRUCT_ITEM) {
      const si = item as StructItem;
      if (hasDeriveAttr(si.attrs, "Copy")) copyTypes.add(si.name);
    } else if (item.nd == ND_IMPL_ITEM) {
      const impl_ = item as ImplItem;
      const typeName = getImplTypeName(impl_);
      if (typeName != "" && impl_.traitRef != null) {
        if (impl_.traitRef!.nd == ND_PATH_TYPE) {
          const tpt = impl_.traitRef! as PathType;
          if (tpt.segments.length == 1) {
            const traitName = tpt.segments[0].name;
            if (traitName == "Copy") copyTypes.add(typeName);
            if (traitName == "Drop") dropTypes.add(typeName);
          }
        }
      }
    } else if (item.nd == ND_MOD_ITEM) {
      const m = item as ModItem;
      if (m.items != null) collectCopyDrop(m.items!, copyTypes, dropTypes);
    }
  }
}

function collectMethodSigs(items: Array<AstNode>, methodSigs: Map<string, Map<string, i32>>): void {
  for (let i = 0; i < items.length; i++) {
    if (items[i].nd == ND_IMPL_ITEM) {
      const impl_ = items[i] as ImplItem;
      const typeName = getImplTypeName(impl_);
      if (typeName == "") continue;
      if (!methodSigs.has(typeName)) methodSigs.set(typeName, new Map<string, i32>());
      const sigMap = methodSigs.get(typeName);
      for (let j = 0; j < impl_.items.length; j++) {
        if (impl_.items[j].nd == ND_FN_ITEM) {
          const fn_ = impl_.items[j] as FnItem;
          sigMap.set(fn_.name, getSelfMode(fn_));
        }
      }
    } else if (items[i].nd == ND_MOD_ITEM) {
      const m = items[i] as ModItem;
      if (m.items != null) collectMethodSigs(m.items!, methodSigs);
    }
  }
}

function collectStructFieldCopy(items: Array<AstNode>, structFieldCopy: Map<string, Map<string, bool>>,
                                structs: Set<string>, enums: Set<string>, copyTypes: Set<string>): void {
  for (let i = 0; i < items.length; i++) {
    if (items[i].nd == ND_STRUCT_ITEM) {
      const si = items[i] as StructItem;
      const fieldMap = new Map<string, bool>();
      for (let j = 0; j < si.fields.length; j++) {
        fieldMap.set(si.fields[j].name, isFieldTypeCopy(si.fields[j].ty, structs, enums, copyTypes));
      }
      structFieldCopy.set(si.name, fieldMap);
    } else if (items[i].nd == ND_MOD_ITEM) {
      const m = items[i] as ModItem;
      if (m.items != null) collectStructFieldCopy(m.items!, structFieldCopy, structs, enums, copyTypes);
    }
  }
}

function buildMirItems(items: Array<AstNode>, bodies: Array<MirBody>,
                       structs: Set<string>, enums: Set<string>,
                       structFieldCopy: Map<string, Map<string, bool>>,
                       copyTypes: Set<string>, dropTypes: Set<string>,
                       methodSigs: Map<string, Map<string, i32>>): void {
  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    if (item.nd == ND_FN_ITEM) {
      const fn_ = item as FnItem;
      if (fn_.body == null) continue;
      if (fn_.generics.hasTypeParams()) continue;
      const builder = new MirBuilder(fn_.name, structs, enums, structFieldCopy,
                                     copyTypes, dropTypes, methodSigs);
      bodies.push(builder.buildFn(fn_));
    } else if (item.nd == ND_IMPL_ITEM) {
      const impl_ = item as ImplItem;
      for (let j = 0; j < impl_.items.length; j++) {
        if (impl_.items[j].nd == ND_FN_ITEM) {
          const fn_ = impl_.items[j] as FnItem;
          if (fn_.body == null) continue;
          if (fn_.generics.hasTypeParams()) continue;
          const builder = new MirBuilder(fn_.name, structs, enums, structFieldCopy,
                                         copyTypes, dropTypes, methodSigs);
          bodies.push(builder.buildFn(fn_));
        }
      }
    } else if (item.nd == ND_MOD_ITEM) {
      const m = item as ModItem;
      if (m.items != null) buildMirItems(m.items!, bodies, structs, enums, structFieldCopy, copyTypes, dropTypes, methodSigs);
    }
  }
}

export function buildMir(crate: Crate, structs: Set<string>, enums: Set<string>): Array<MirBody> {
  const bodies = new Array<MirBody>();

  // ── 1. Collect Copy/Drop types from #[derive(Copy)] and impl Copy/Drop ──
  const copyTypes = new Set<string>();
  const dropTypes = new Set<string>();
  collectCopyDrop(crate.items, copyTypes, dropTypes);

  // ── 2. Collect method signatures ─────────────────────────────────────────
  const methodSigs = new Map<string, Map<string, i32>>();

  // Built-in method signatures for standard library types
  const vecSigs = new Map<string, i32>();
  vecSigs.set("push", SELF_MUT_REF);
  vecSigs.set("pop", SELF_MUT_REF);
  vecSigs.set("insert", SELF_MUT_REF);
  vecSigs.set("remove", SELF_MUT_REF);
  vecSigs.set("clear", SELF_MUT_REF);
  vecSigs.set("truncate", SELF_MUT_REF);
  vecSigs.set("swap", SELF_MUT_REF);
  vecSigs.set("sort", SELF_MUT_REF);
  vecSigs.set("reverse", SELF_MUT_REF);
  vecSigs.set("retain", SELF_MUT_REF);
  vecSigs.set("extend", SELF_MUT_REF);
  vecSigs.set("resize", SELF_MUT_REF);
  vecSigs.set("dedup", SELF_MUT_REF);
  vecSigs.set("drain", SELF_MUT_REF);
  vecSigs.set("len", SELF_REF);
  vecSigs.set("is_empty", SELF_REF);
  vecSigs.set("contains", SELF_REF);
  vecSigs.set("iter", SELF_REF);
  vecSigs.set("get", SELF_REF);
  methodSigs.set("Vec", vecSigs);

  const stringSigs = new Map<string, i32>();
  stringSigs.set("push", SELF_MUT_REF);
  stringSigs.set("push_str", SELF_MUT_REF);
  stringSigs.set("insert", SELF_MUT_REF);
  stringSigs.set("truncate", SELF_MUT_REF);
  stringSigs.set("clear", SELF_MUT_REF);
  stringSigs.set("len", SELF_REF);
  stringSigs.set("is_empty", SELF_REF);
  stringSigs.set("contains", SELF_REF);
  stringSigs.set("as_str", SELF_REF);
  stringSigs.set("as_bytes", SELF_REF);
  methodSigs.set("String", stringSigs);

  const hmapSigs = new Map<string, i32>();
  hmapSigs.set("insert", SELF_MUT_REF);
  hmapSigs.set("remove", SELF_MUT_REF);
  hmapSigs.set("clear", SELF_MUT_REF);
  hmapSigs.set("entry", SELF_MUT_REF);
  hmapSigs.set("get", SELF_REF);
  hmapSigs.set("contains_key", SELF_REF);
  hmapSigs.set("len", SELF_REF);
  hmapSigs.set("is_empty", SELF_REF);
  hmapSigs.set("keys", SELF_REF);
  hmapSigs.set("values", SELF_REF);
  hmapSigs.set("iter", SELF_REF);
  methodSigs.set("HashMap", hmapSigs);

  // User-defined method signatures from impl blocks
  collectMethodSigs(crate.items, methodSigs);

  // ── 3. Pre-compute struct field Copy info ────────────────────────────────
  const structFieldCopy = new Map<string, Map<string, bool>>();
  collectStructFieldCopy(crate.items, structFieldCopy, structs, enums, copyTypes);

  // ── 4. Build MIR for all functions ───────────────────────────────────────
  buildMirItems(crate.items, bodies, structs, enums, structFieldCopy, copyTypes, dropTypes, methodSigs);

  return bodies;
}
