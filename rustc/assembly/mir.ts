// mir.ts — Mid-level IR for NLL borrow checking.
// A simplified CFG focused on borrow/move events, not a full lowering.

import { Span } from "./token";

// ── Event kinds (statements within a basic block) ───────────────────────────

export const EVT_USE: i32 = 0;           // variable is read (copy)
export const EVT_MOVE: i32 = 1;          // variable is moved (consumed)
export const EVT_BORROW: i32 = 2;        // &x or &mut x — creates a borrow
export const EVT_ASSIGN: i32 = 3;        // variable is assigned/reassigned
export const EVT_STORAGE_LIVE: i32 = 4;  // variable enters scope
export const EVT_STORAGE_DEAD: i32 = 5;  // variable leaves scope

// ── Terminator kinds ────────────────────────────────────────────────────────

export const TERM_GOTO: i32 = 0;         // unconditional jump
export const TERM_SWITCH: i32 = 1;       // conditional branch (if/match)
export const TERM_RETURN: i32 = 2;       // function return
export const TERM_UNREACHABLE: i32 = 3;  // dead code

// ── MIR Local (variable) ───────────────────────────────────────────────────

export class MirLocal {
  index: i32;
  name: string;
  isMut: bool;
  isCopy: bool;
  hasDrop: bool;       // type implements Drop
  structType: string;  // struct type name (empty if not a struct)

  constructor(index: i32, name: string, isMut: bool, isCopy: bool) {
    this.index = index;
    this.name = name;
    this.isMut = isMut;
    this.isCopy = isCopy;
    this.hasDrop = false;
    this.structType = "";
  }
}

// ── MIR Event (borrow-relevant statement) ───────────────────────────────────

export class MirEvent {
  kind: i32;
  local: i32;          // primary local index
  borrowedFrom: i32;   // for EVT_BORROW: the local being borrowed (-1 if N/A)
  isMutBorrow: bool;   // for EVT_BORROW: is it &mut?
  field: string;       // "" = whole variable, "x" = field x (partial move/borrow)
  borrowField: string; // for EVT_BORROW: field on the borrowed variable
  isTwoPhase: bool;    // for EVT_BORROW: two-phase borrow (method receiver)
  isReborrow: bool;    // for EVT_BORROW: reborrow through a reference (&*r)
  copyFrom: i32;       // for Polonius: source local for reference copy (-1 if N/A)
  span: Span;

  constructor(kind: i32, local: i32, span: Span) {
    this.kind = kind;
    this.local = local;
    this.borrowedFrom = -1;
    this.isMutBorrow = false;
    this.field = "";
    this.borrowField = "";
    this.isTwoPhase = false;
    this.isReborrow = false;
    this.copyFrom = -1;
    this.span = span;
  }
}

// ── MIR Terminator (control flow at end of block) ───────────────────────────

export class MirTerminator {
  kind: i32;
  targets: Array<i32>;
  span: Span;

  constructor(kind: i32, span: Span) {
    this.kind = kind;
    this.targets = new Array<i32>();
    this.span = span;
  }
}

// ── MIR Basic Block ─────────────────────────────────────────────────────────

export class MirBlock {
  id: i32;
  events: Array<MirEvent>;
  terminator: MirTerminator;

  constructor(id: i32) {
    this.id = id;
    this.events = new Array<MirEvent>();
    this.terminator = new MirTerminator(TERM_UNREACHABLE, new Span("", 0, 0));
  }
}

// ── MIR Body (one per function) ─────────────────────────────────────────────

export class MirBody {
  name: string;
  locals: Array<MirLocal>;
  blocks: Array<MirBlock>;
  argCount: i32;

  // Name → local index mapping (topmost binding for each name)
  private nameStack: Array<Map<string, i32>>;

  constructor(name: string) {
    this.name = name;
    this.locals = new Array<MirLocal>();
    this.blocks = new Array<MirBlock>();
    this.argCount = 0;
    this.nameStack = new Array<Map<string, i32>>();
    this.nameStack.push(new Map<string, i32>());
  }

  addLocal(name: string, isMut: bool, isCopy: bool): i32 {
    const idx: i32 = this.locals.length;
    this.locals.push(new MirLocal(idx, name, isMut, isCopy));
    if (name != "" && this.nameStack.length > 0) {
      this.nameStack[this.nameStack.length - 1].set(name, idx);
    }
    return idx;
  }

  getLocal(name: string): i32 {
    for (let i = this.nameStack.length - 1; i >= 0; i--) {
      if (this.nameStack[i].has(name)) return this.nameStack[i].get(name);
    }
    return -1;
  }

  pushScope(): void {
    this.nameStack.push(new Map<string, i32>());
  }

  popScope(): void {
    if (this.nameStack.length > 1) {
      this.nameStack.pop();
    }
  }

  newBlock(): i32 {
    const id: i32 = this.blocks.length;
    this.blocks.push(new MirBlock(id));
    return id;
  }
}
