// nll.ts — Polonius-style Non-Lexical Lifetime borrow checker.
// Runs liveness analysis and origin tracking on MIR, then checks borrows.
// A loan is active at a point if any LIVE variable holds the loan in its origin.
// Origins propagate forward: EVT_BORROW sets origin, EVT_ASSIGN clears it,
// reference copies (copyFrom) inherit origins from the source.
// Supports: field-sensitive moves/borrows, partial moves, two-phase borrows,
// origin-based loan invalidation (rebinding a reference drops old loans).

import { Span } from "./token";
import {
  MirBody, MirBlock, MirEvent, MirLocal,
  EVT_USE, EVT_MOVE, EVT_BORROW, EVT_ASSIGN,
  EVT_STORAGE_LIVE, EVT_STORAGE_DEAD,
  TERM_GOTO, TERM_SWITCH, TERM_RETURN,
} from "./mir";

// ── Borrow record ───────────────────────────────────────────────────────────

class Borrow {
  id: i32;
  borrower: i32;     // local index of the variable holding the borrow
  borrowed: i32;     // local index of the variable being borrowed
  isMut: bool;
  field: string;     // "" = whole variable, "x" = field x
  isTwoPhase: bool;  // two-phase borrow (method receiver)
  isReborrow: bool;  // reborrow through a reference (&*r)
  blockId: i32;      // block where the borrow was created
  eventIdx: i32;     // event index within block
  span: Span;

  constructor(id: i32, borrower: i32, borrowed: i32, isMut: bool,
              field: string, isTwoPhase: bool, isReborrow: bool,
              blockId: i32, eventIdx: i32, span: Span) {
    this.id = id;
    this.borrower = borrower;
    this.borrowed = borrowed;
    this.isMut = isMut;
    this.field = field;
    this.isTwoPhase = isTwoPhase;
    this.isReborrow = isReborrow;
    this.blockId = blockId;
    this.eventIdx = eventIdx;
    this.span = span;
  }
}

// ── NLL Diagnostic ──────────────────────────────────────────────────────────

export class NllError {
  message: string;
  span: Span;

  constructor(message: string, span: Span) {
    this.message = message;
    this.span = span;
  }
}

// ── Bit-set for locals (Array<bool>) ────────────────────────────────────────

function newBitSet(size: i32): Array<bool> {
  const bs = new Array<bool>(size);
  for (let i: i32 = 0; i < size; i++) bs[i] = false;
  return bs;
}

function copyBitSet(src: Array<bool>): Array<bool> {
  const dst = new Array<bool>(src.length);
  for (let i: i32 = 0; i < src.length; i++) dst[i] = src[i];
  return dst;
}

function unionInto(dst: Array<bool>, src: Array<bool>): bool {
  let changed: bool = false;
  for (let i: i32 = 0; i < dst.length; i++) {
    if (src[i] && !dst[i]) {
      dst[i] = true;
      changed = true;
    }
  }
  return changed;
}

function bitsEqual(a: Array<bool>, b: Array<bool>): bool {
  for (let i: i32 = 0; i < a.length; i++) {
    if (a[i] != b[i]) return false;
  }
  return true;
}

// ── Field overlap check ─────────────────────────────────────────────────────
// Two places overlap if either is the whole variable or they name the same field.
function fieldsOverlap(a: string, b: string): bool {
  if (a == "" || b == "") return true;  // whole variable overlaps everything
  return a == b;                        // same field overlaps
}

// ── Moved-fields set (string set per local) ─────────────────────────────────
// Key: "localIdx:fieldName" — empty fieldName means whole variable.

function movedKey(local: i32, field: string): string {
  return local.toString() + ":" + field;
}

class FieldMoveSet {
  set: Set<string>;
  constructor() { this.set = new Set<string>(); }

  markMoved(local: i32, field: string): void {
    this.set.add(movedKey(local, field));
  }

  unmarkMoved(local: i32): void {
    // Remove whole and all field entries for this local
    const prefix = local.toString() + ":";
    const keys = this.set.values();
    const toDelete = new Array<string>();
    for (let i: i32 = 0; i < keys.length; i++) {
      if (keys[i].startsWith(prefix)) toDelete.push(keys[i]);
    }
    for (let i: i32 = 0; i < toDelete.length; i++) this.set.delete(toDelete[i]);
  }

  isMoved(local: i32, field: string): bool {
    // Whole var moved?
    if (this.set.has(movedKey(local, ""))) return true;
    // Specific field moved?
    if (field != "" && this.set.has(movedKey(local, field))) return true;
    return false;
  }

  // Is ANY field of this local moved? (for detecting use of partially-moved value)
  isPartiallyMoved(local: i32): bool {
    const prefix = local.toString() + ":";
    const keys = this.set.values();
    for (let i: i32 = 0; i < keys.length; i++) {
      if (keys[i].startsWith(prefix)) return true;
    }
    return false;
  }

  // Get list of moved field names for a local
  movedFieldsOf(local: i32): Array<string> {
    const result = new Array<string>();
    const prefix = local.toString() + ":";
    const keys = this.set.values();
    for (let i: i32 = 0; i < keys.length; i++) {
      if (keys[i].startsWith(prefix)) {
        result.push(keys[i].substring(prefix.length));
      }
    }
    return result;
  }

  clone(): FieldMoveSet {
    const c = new FieldMoveSet();
    const keys = this.set.values();
    for (let i: i32 = 0; i < keys.length; i++) c.set.add(keys[i]);
    return c;
  }

  equals(other: FieldMoveSet): bool {
    if (this.set.size != other.set.size) return false;
    const keys = this.set.values();
    for (let i: i32 = 0; i < keys.length; i++) {
      if (!other.set.has(keys[i])) return false;
    }
    return true;
  }

  mergeFrom(other: FieldMoveSet): bool {
    let changed: bool = false;
    const keys = other.set.values();
    for (let i: i32 = 0; i < keys.length; i++) {
      if (!this.set.has(keys[i])) {
        this.set.add(keys[i]);
        changed = true;
      }
    }
    return changed;
  }
}

// ── Polonius origin state ────────────────────────────────────────────────────
// Per-local set of borrow (loan) IDs the local currently holds.
// When a local holds a loan, it means the local's value may contain a reference
// created by that loan. A loan is "active" at a point if any live local holds it.

class OriginState {
  // origins[localIdx] = set of borrow IDs that local holds
  origins: Array<Set<i32>>;

  constructor(n: i32) {
    this.origins = new Array<Set<i32>>(n);
    for (let i: i32 = 0; i < n; i++) this.origins[i] = new Set<i32>();
  }

  // Set local's origin to a single borrow
  setBorrow(local: i32, borrowId: i32): void {
    this.origins[local].clear();
    this.origins[local].add(borrowId);
  }

  // Clear local's origin (reassignment)
  clearLocal(local: i32): void {
    this.origins[local].clear();
  }

  // Copy origins from src to dst
  copyLocal(dst: i32, src: i32): void {
    this.origins[dst].clear();
    const vals = src >= 0 && src < this.origins.length ? this.origins[src].values() : new Array<i32>(0);
    for (let i: i32 = 0; i < vals.length; i++) this.origins[dst].add(vals[i]);
  }

  // Check if a loan is active: any live local holds it
  isLoanActive(borrowId: i32, liveNow: Array<bool>): bool {
    for (let i: i32 = 0; i < this.origins.length; i++) {
      if (i < liveNow.length && liveNow[i] && this.origins[i].has(borrowId)) return true;
    }
    return false;
  }

  // Merge another state into this one (union at join points)
  mergeFrom(other: OriginState): bool {
    let changed: bool = false;
    for (let i: i32 = 0; i < this.origins.length; i++) {
      const vals = other.origins[i].values();
      for (let j: i32 = 0; j < vals.length; j++) {
        if (!this.origins[i].has(vals[j])) {
          this.origins[i].add(vals[j]);
          changed = true;
        }
      }
    }
    return changed;
  }

  clone(): OriginState {
    const c = new OriginState(this.origins.length);
    for (let i: i32 = 0; i < this.origins.length; i++) {
      const vals = this.origins[i].values();
      for (let j: i32 = 0; j < vals.length; j++) c.origins[i].add(vals[j]);
    }
    return c;
  }

  equals(other: OriginState): bool {
    for (let i: i32 = 0; i < this.origins.length; i++) {
      if (this.origins[i].size != other.origins[i].size) return false;
      const vals = this.origins[i].values();
      for (let j: i32 = 0; j < vals.length; j++) {
        if (!other.origins[i].has(vals[j])) return false;
      }
    }
    return true;
  }
}

// ── NLL Checker ─────────────────────────────────────────────────────────────

export class NllChecker {
  body: MirBody;
  errors: Array<NllError>;

  // Block-level liveness
  liveIn: Array<Array<bool>>;
  liveOut: Array<Array<bool>>;

  // All borrows in the function
  borrows: Array<Borrow>;

  // Move state: whole-variable bitsets for liveness dataflow
  movedIn: Array<Array<bool>>;
  movedOut: Array<Array<bool>>;

  // Field-level move tracking per block entry
  fieldMovedIn: Array<FieldMoveSet>;
  fieldMovedOut: Array<FieldMoveSet>;

  // Polonius: per-block origin state (which loans each local holds)
  originIn: Array<OriginState>;
  originOut: Array<OriginState>;

  // Map from (blockId, eventIdx) to borrow ID for quick lookup
  borrowMap: Map<string, i32>;

  constructor(body: MirBody) {
    this.body = body;
    this.errors = new Array<NllError>();
    this.liveIn = new Array<Array<bool>>();
    this.liveOut = new Array<Array<bool>>();
    this.borrows = new Array<Borrow>();
    this.movedIn = new Array<Array<bool>>();
    this.movedOut = new Array<Array<bool>>();
    this.fieldMovedIn = new Array<FieldMoveSet>();
    this.fieldMovedOut = new Array<FieldMoveSet>();
    this.originIn = new Array<OriginState>();
    this.originOut = new Array<OriginState>();
    this.borrowMap = new Map<string, i32>();
  }

  check(): void {
    if (this.body.blocks.length == 0) return;
    this.collectBorrows();
    this.computeLiveness();
    this.computeMoves();
    this.computeOrigins();
    this.checkBorrowConflicts();
    this.checkDropSafety();
  }

  // ── Collect all borrows ───────────────────────────────────────────────

  private collectBorrows(): void {
    for (let bi: i32 = 0; bi < this.body.blocks.length; bi++) {
      const block = this.body.blocks[bi];
      for (let ei: i32 = 0; ei < block.events.length; ei++) {
        const evt = block.events[ei];
        if (evt.kind == EVT_BORROW && evt.borrowedFrom >= 0) {
          const bid = this.borrows.length;
          this.borrows.push(new Borrow(
            bid, evt.local, evt.borrowedFrom,
            evt.isMutBorrow, evt.borrowField, evt.isTwoPhase, evt.isReborrow,
            bi, ei, evt.span
          ));
          // Build reverse lookup: (block, event) → borrow ID
          this.borrowMap.set(bi.toString() + ":" + ei.toString(), bid);
        }
      }
    }
  }

  // ── Backward liveness analysis ────────────────────────────────────────

  private computeLiveness(): void {
    const n: i32 = this.body.locals.length;
    const nb: i32 = this.body.blocks.length;

    for (let i: i32 = 0; i < nb; i++) {
      this.liveIn.push(newBitSet(n));
      this.liveOut.push(newBitSet(n));
    }

    let changed: bool = true;
    while (changed) {
      changed = false;
      for (let bi: i32 = nb - 1; bi >= 0; bi--) {
        const block = this.body.blocks[bi];

        const newOut = newBitSet(n);
        for (let si: i32 = 0; si < block.terminator.targets.length; si++) {
          const succId = block.terminator.targets[si];
          unionInto(newOut, this.liveIn[succId]);
        }

        const live = copyBitSet(newOut);
        for (let ei: i32 = block.events.length - 1; ei >= 0; ei--) {
          this.applyEventBackward(block.events[ei], live);
        }

        if (!bitsEqual(this.liveIn[bi], live) || !bitsEqual(this.liveOut[bi], newOut)) {
          this.liveIn[bi] = live;
          this.liveOut[bi] = newOut;
          changed = true;
        }
      }
    }
  }

  private applyEventBackward(evt: MirEvent, live: Array<bool>): void {
    switch (evt.kind) {
      case EVT_USE:
        if (evt.local >= 0 && evt.local < live.length) live[evt.local] = true;
        break;
      case EVT_MOVE:
        if (evt.local >= 0 && evt.local < live.length) live[evt.local] = true;
        break;
      case EVT_BORROW:
        if (evt.local >= 0 && evt.local < live.length) live[evt.local] = true;
        if (evt.borrowedFrom >= 0 && evt.borrowedFrom < live.length) live[evt.borrowedFrom] = true;
        break;
      case EVT_ASSIGN:
      case EVT_STORAGE_LIVE:
        if (evt.local >= 0 && evt.local < live.length) live[evt.local] = false;
        break;
      case EVT_STORAGE_DEAD:
        if (evt.local >= 0 && evt.local < live.length) live[evt.local] = false;
        break;
    }
  }

  // ── Forward move analysis (whole-variable + field-level) ───────────────

  private computeMoves(): void {
    const n: i32 = this.body.locals.length;
    const nb: i32 = this.body.blocks.length;

    for (let i: i32 = 0; i < nb; i++) {
      this.movedIn.push(newBitSet(n));
      this.movedOut.push(newBitSet(n));
      this.fieldMovedIn.push(new FieldMoveSet());
      this.fieldMovedOut.push(new FieldMoveSet());
    }

    let changed: bool = true;
    while (changed) {
      changed = false;
      for (let bi: i32 = 0; bi < nb; bi++) {
        const block = this.body.blocks[bi];

        const newIn = newBitSet(n);
        const fmIn = new FieldMoveSet();
        if (bi > 0) {
          for (let pi: i32 = 0; pi < nb; pi++) {
            const pred = this.body.blocks[pi];
            for (let ti: i32 = 0; ti < pred.terminator.targets.length; ti++) {
              if (pred.terminator.targets[ti] == bi) {
                unionInto(newIn, this.movedOut[pi]);
                fmIn.mergeFrom(this.fieldMovedOut[pi]);
              }
            }
          }
        }

        const moved = copyBitSet(newIn);
        const fm = fmIn.clone();
        for (let ei: i32 = 0; ei < block.events.length; ei++) {
          const evt = block.events[ei];
          if (evt.kind == EVT_MOVE && evt.local >= 0 && evt.local < n) {
            if (evt.field == "") {
              moved[evt.local] = true;
            }
            fm.markMoved(evt.local, evt.field);
          }
          if (evt.kind == EVT_ASSIGN && evt.local >= 0 && evt.local < n) {
            moved[evt.local] = false;
            fm.unmarkMoved(evt.local);
          }
          if (evt.kind == EVT_STORAGE_LIVE && evt.local >= 0 && evt.local < n) {
            moved[evt.local] = false;
            fm.unmarkMoved(evt.local);
          }
        }

        if (!bitsEqual(this.movedIn[bi], newIn) || !bitsEqual(this.movedOut[bi], moved) ||
            !this.fieldMovedIn[bi].equals(fmIn) || !this.fieldMovedOut[bi].equals(fm)) {
          this.movedIn[bi] = newIn;
          this.movedOut[bi] = moved;
          this.fieldMovedIn[bi] = fmIn;
          this.fieldMovedOut[bi] = fm;
          changed = true;
        }
      }
    }
  }

  // ── Polonius: forward origin dataflow ────────────────────────────────
  // Tracks which loans (borrow IDs) each local currently holds.
  // Forward propagation: EVT_BORROW sets origin, EVT_ASSIGN clears it,
  // copyFrom on STORAGE_LIVE inherits source origins.

  private computeOrigins(): void {
    const n: i32 = this.body.locals.length;
    const nb: i32 = this.body.blocks.length;

    for (let i: i32 = 0; i < nb; i++) {
      this.originIn.push(new OriginState(n));
      this.originOut.push(new OriginState(n));
    }

    let changed: bool = true;
    while (changed) {
      changed = false;
      for (let bi: i32 = 0; bi < nb; bi++) {
        const block = this.body.blocks[bi];

        // Merge origins from all predecessors
        const newIn = new OriginState(n);
        if (bi > 0) {
          for (let pi: i32 = 0; pi < nb; pi++) {
            const pred = this.body.blocks[pi];
            for (let ti: i32 = 0; ti < pred.terminator.targets.length; ti++) {
              if (pred.terminator.targets[ti] == bi) {
                newIn.mergeFrom(this.originOut[pi]);
              }
            }
          }
        }

        // Process events forward
        const origins = newIn.clone();
        for (let ei: i32 = 0; ei < block.events.length; ei++) {
          const evt = block.events[ei];
          this.applyEventOrigin(evt, origins, bi, ei);
        }

        if (!this.originIn[bi].equals(newIn) || !this.originOut[bi].equals(origins)) {
          this.originIn[bi] = newIn;
          this.originOut[bi] = origins;
          changed = true;
        }
      }
    }
  }

  // Check if a local just had its origin set by a preceding event in the same block:
  // either an EVT_BORROW (r = &y) or an EVT_STORAGE_LIVE with copyFrom (let r2 = r)
  private localHasOriginSetInBlock(local: i32, bi: i32, ei: i32): bool {
    const block = this.body.blocks[bi];
    for (let i: i32 = ei - 1; i >= 0 && i >= ei - 3; i--) {
      const prev = block.events[i];
      if (prev.kind == EVT_BORROW && prev.local == local) return true;
      if (prev.kind == EVT_STORAGE_LIVE && prev.local == local && prev.copyFrom >= 0) return true;
    }
    return false;
  }

  private applyEventOrigin(evt: MirEvent, origins: OriginState, bi: i32, ei: i32): void {
    const n: i32 = this.body.locals.length;
    switch (evt.kind) {
      case EVT_BORROW: {
        // Borrower now holds this loan
        if (evt.local >= 0 && evt.local < n) {
          const key = bi.toString() + ":" + ei.toString();
          if (this.borrowMap.has(key)) {
            const borrowId = this.borrowMap.get(key);
            origins.setBorrow(evt.local, borrowId);
          }
        }
        break;
      }
      case EVT_ASSIGN: {
        // Reassignment clears old origins — but skip clearing if:
        // (a) a borrow just set this local's origin (r = &y pattern)
        // (b) a STORAGE_LIVE with copyFrom just set this local's origin (let r2 = r pattern)
        if (evt.local >= 0 && evt.local < n) {
          if (origins.origins[evt.local].size == 0 || !this.localHasOriginSetInBlock(evt.local, bi, ei)) {
            origins.clearLocal(evt.local);
          }
        }
        break;
      }
      case EVT_STORAGE_LIVE: {
        if (evt.local >= 0 && evt.local < n) {
          origins.clearLocal(evt.local);
          // Reference copy: inherit source's origins
          if (evt.copyFrom >= 0 && evt.copyFrom < n) {
            origins.copyLocal(evt.local, evt.copyFrom);
          }
        }
        break;
      }
      case EVT_STORAGE_DEAD: {
        if (evt.local >= 0 && evt.local < n) {
          origins.clearLocal(evt.local);
        }
        break;
      }
    }
  }

  // ── Borrow conflict checking ──────────────────────────────────────────

  private checkBorrowConflicts(): void {
    const n: i32 = this.body.locals.length;

    for (let bi: i32 = 0; bi < this.body.blocks.length; bi++) {
      const block = this.body.blocks[bi];

      // Per-event liveness (backward scan)
      const liveAtEvent = new Array<Array<bool>>();
      for (let ei: i32 = 0; ei < block.events.length; ei++) {
        liveAtEvent.push(newBitSet(n));
      }
      const liveCursor = copyBitSet(this.liveOut[bi]);
      for (let ei: i32 = block.events.length - 1; ei >= 0; ei--) {
        this.applyEventBackward(block.events[ei], liveCursor);
        liveAtEvent[ei] = copyBitSet(liveCursor);
      }

      // Forward scan with field-level move state and origin tracking
      const moved = copyBitSet(this.movedIn[bi]);
      const fm = this.fieldMovedIn[bi].clone();
      const origins = this.originIn[bi].clone();

      for (let ei: i32 = 0; ei < block.events.length; ei++) {
        const evt = block.events[ei];
        const liveNow = liveAtEvent[ei];

        switch (evt.kind) {
          case EVT_USE: {
            if (evt.local >= 0 && evt.local < n) {
              const loc = this.body.locals[evt.local];
              if (!loc.isCopy) {
                if (evt.field != "") {
                  // Field-specific use: check if that field is moved
                  if (fm.isMoved(evt.local, evt.field)) {
                    this.errors.push(new NllError(
                      "use of moved value: `" + loc.name + "." + evt.field + "`", evt.span));
                  }
                } else {
                  // Whole-variable use: check if whole moved or partially moved
                  if (moved[evt.local]) {
                    this.errors.push(new NllError(
                      "use of moved value: `" + loc.name + "`", evt.span));
                  } else if (fm.isPartiallyMoved(evt.local)) {
                    const fields = fm.movedFieldsOf(evt.local);
                    let fieldList = "";
                    for (let fi: i32 = 0; fi < fields.length; fi++) {
                      if (fi > 0) fieldList += ", ";
                      fieldList += loc.name + "." + fields[fi];
                    }
                    this.errors.push(new NllError(
                      "use of partially moved value: `" + loc.name +
                      "` (moved field: " + fieldList + ")", evt.span));
                  }
                }
              }
              // Check use-while-mutably-borrowed (reborrow safety)
              // If this local is mutably borrowed by an active loan, can't use it
              for (let bi2: i32 = 0; bi2 < this.borrows.length; bi2++) {
                const b = this.borrows[bi2];
                if (b.borrowed != evt.local) continue;
                if (!b.isMut) continue;
                if (b.borrower == b.borrowed) continue; // self-borrow (method receiver)
                // Polonius: check if this loan is active (held by any live local)
                if (!origins.isLoanActive(b.id, liveNow)) continue;
                // Two-phase borrows allow reads during reservation
                if (b.isTwoPhase) continue;
                // Field-sensitive: disjoint fields don't conflict
                if (evt.field != "" && !fieldsOverlap(evt.field, b.field)) continue;
                const place = evt.field != "" ? loc.name + "." + evt.field : loc.name;
                this.errors.push(new NllError(
                  "cannot use `" + place +
                  "` because it was mutably borrowed", evt.span));
                break;
              }
            }
            break;
          }

          case EVT_MOVE: {
            if (evt.local >= 0 && evt.local < n) {
              const loc = this.body.locals[evt.local];
              if (!loc.isCopy) {
                if (evt.field != "") {
                  // Partial move: check if that field already moved
                  if (fm.isMoved(evt.local, evt.field)) {
                    this.errors.push(new NllError(
                      "use of moved value: `" + loc.name + "." + evt.field + "`", evt.span));
                  }
                } else {
                  // Whole move: check if already moved
                  if (moved[evt.local]) {
                    this.errors.push(new NllError(
                      "use of moved value: `" + loc.name + "`", evt.span));
                  }
                }
                // Check: moving a borrowed variable invalidates the borrow
                for (let bi2: i32 = 0; bi2 < this.borrows.length; bi2++) {
                  const b = this.borrows[bi2];
                  if (b.borrowed != evt.local) continue;
                  if (b.borrower == evt.local) continue;
                  // Polonius: check if this loan is active
                  if (!origins.isLoanActive(b.id, liveNow)) continue;
                  if (evt.field != "" && !fieldsOverlap(evt.field, b.field)) continue;
                  if (b.isTwoPhase) continue;
                  const place = evt.field != "" ? loc.name + "." + evt.field : loc.name;
                  this.errors.push(new NllError(
                    "cannot move out of `" + place +
                    "` because it is borrowed", evt.span));
                  break;
                }
              }
              // Record the move
              if (evt.field == "") {
                moved[evt.local] = true;
              }
              fm.markMoved(evt.local, evt.field);
            }
            break;
          }

          case EVT_BORROW: {
            const borrowedLocal = evt.borrowedFrom;
            if (borrowedLocal < 0 || borrowedLocal >= n) break;
            const borrowedInfo = this.body.locals[borrowedLocal];
            const borrowField = evt.borrowField;

            // Check borrow-after-move (field-aware)
            if (!borrowedInfo.isCopy) {
              if (borrowField != "") {
                if (fm.isMoved(borrowedLocal, borrowField)) {
                  this.errors.push(new NllError(
                    "cannot borrow `" + borrowedInfo.name + "." + borrowField + "` as " +
                    (evt.isMutBorrow ? "mutable" : "immutable") +
                    ": value has been moved", evt.span));
                  break;
                }
              } else {
                if (moved[borrowedLocal]) {
                  this.errors.push(new NllError(
                    "cannot borrow `" + borrowedInfo.name + "` as " +
                    (evt.isMutBorrow ? "mutable" : "immutable") +
                    ": value has been moved", evt.span));
                  break;
                }
              }
            }

            // Check &mut requires mut (skip for reborrows — the ref already holds mutability)
            if (evt.isMutBorrow && !borrowedInfo.isMut && !evt.isReborrow) {
              this.errors.push(new NllError(
                "cannot borrow `" + borrowedInfo.name +
                "` as mutable, as it is not declared as mutable", evt.span));
              break;
            }

            // Check conflicts with active borrows (Polonius origin-based)
            for (let bi2: i32 = 0; bi2 < this.borrows.length; bi2++) {
              const other = this.borrows[bi2];
              if (other.borrowed != borrowedLocal) continue;
              if (other.borrower == other.borrowed) continue; // self-borrow (method receiver)
              if (other.blockId == bi && other.eventIdx == ei) continue;
              // Polonius: check if this loan is active (held by any live local)
              if (!origins.isLoanActive(other.id, liveNow)) continue;

              // Field-sensitive: disjoint fields don't conflict
              if (!fieldsOverlap(borrowField, other.field)) continue;

              // Two-phase borrow: a reserved (not yet activated) two-phase
              // mutable borrow doesn't conflict with shared borrows
              if (other.isTwoPhase && !other.isMut) continue;

              // Conflict check
              if (evt.isMutBorrow) {
                if (other.isMut) {
                  const place = borrowField != "" ? borrowedInfo.name + "." + borrowField : borrowedInfo.name;
                  this.errors.push(new NllError(
                    "cannot borrow `" + place +
                    "` as mutable more than once at a time", evt.span));
                } else {
                  const place = borrowField != "" ? borrowedInfo.name + "." + borrowField : borrowedInfo.name;
                  this.errors.push(new NllError(
                    "cannot borrow `" + place +
                    "` as mutable because it is also borrowed as immutable", evt.span));
                }
                break;
              } else {
                if (other.isMut) {
                  // Two-phase: if the new borrow is shared and the existing is
                  // a two-phase mutable that hasn't been activated, allow it
                  if (other.isTwoPhase) continue;
                  const place = borrowField != "" ? borrowedInfo.name + "." + borrowField : borrowedInfo.name;
                  this.errors.push(new NllError(
                    "cannot borrow `" + place +
                    "` as immutable because it is also borrowed as mutable", evt.span));
                  break;
                }
              }
            }
            break;
          }

          case EVT_ASSIGN: {
            if (evt.local >= 0 && evt.local < n) {
              // Check: assigning to a borrowed variable invalidates the borrow
              for (let bi2: i32 = 0; bi2 < this.borrows.length; bi2++) {
                const b = this.borrows[bi2];
                if (b.borrowed != evt.local) continue;
                if (b.borrower == evt.local) continue; // self-borrow OK
                // Polonius: check if this loan is active
                if (!origins.isLoanActive(b.id, liveNow)) continue;
                // Field-sensitive: disjoint fields don't conflict
                if (evt.field != "" && !fieldsOverlap(evt.field, b.field)) continue;
                // Two-phase borrows in reservation don't block assignment
                if (b.isTwoPhase) continue;
                const place = evt.field != "" ?
                  this.body.locals[evt.local].name + "." + evt.field :
                  this.body.locals[evt.local].name;
                this.errors.push(new NllError(
                  "cannot assign to `" + place +
                  "` because it is borrowed", evt.span));
                break;
              }
              moved[evt.local] = false;
              fm.unmarkMoved(evt.local);
            }
            break;
          }

          case EVT_STORAGE_LIVE: {
            if (evt.local >= 0 && evt.local < n) {
              moved[evt.local] = false;
              fm.unmarkMoved(evt.local);
            }
            break;
          }

          case EVT_STORAGE_DEAD: {
            // Check: if the dying local is currently borrowed, and the
            // loan is still active, the value does not live long enough
            if (evt.local >= 0 && evt.local < n) {
              for (let bi2: i32 = 0; bi2 < this.borrows.length; bi2++) {
                const b = this.borrows[bi2];
                if (b.borrowed != evt.local) continue;
                if (b.borrower == evt.local) continue;
                if (b.isTwoPhase) continue;
                // Polonius: check if this loan is active
                if (!origins.isLoanActive(b.id, liveNow)) continue;
                this.errors.push(new NllError(
                  "`" + this.body.locals[evt.local].name +
                  "` does not live long enough — borrowed value dropped while still in use",
                  evt.span));
                break;
              }
            }
            break;
          }
        }

        // Update origins forward (must track in sync with conflict checks)
        this.applyEventOrigin(evt, origins, bi, ei);
      }
    }
  }

  // ── Drop safety ─────────────────────────────────────────────────────────
  // When a Drop-type local is dropped (STORAGE_DEAD), any variables it
  // borrows must still be alive.  If a local with hasDrop=true holds a
  // borrow of another local that is already dead or dying at the same
  // scope exit, we have a dangling-reference-in-destructor error.
  private checkDropSafety(): void {
    const n = this.body.locals.length;
    if (n == 0) return;

    // For each block, walk events and track which locals are alive
    for (let bi: i32 = 0; bi < this.body.blocks.length; bi++) {
      const block = this.body.blocks[bi];
      const alive = newBitSet(n);
      // Start: everything live at block entry is alive
      for (let li: i32 = 0; li < n; li++) alive[li] = this.liveIn[bi][li];

      for (let ei: i32 = 0; ei < block.events.length; ei++) {
        const evt = block.events[ei];
        if (evt.kind == EVT_STORAGE_LIVE && evt.local >= 0 && evt.local < n) {
          alive[evt.local] = true;
        }
        if (evt.kind == EVT_STORAGE_DEAD && evt.local >= 0 && evt.local < n) {
          const loc = this.body.locals[evt.local];
          if (loc.hasDrop) {
            // Check: does this Drop local hold any borrows of dead locals?
            for (let j: i32 = 0; j < this.borrows.length; j++) {
              const b = this.borrows[j];
              // This borrow was created by this Drop local
              if (b.borrower != evt.local) continue;
              // Check if the borrowed local is already dead
              if (b.borrowed >= 0 && b.borrowed < n && !alive[b.borrowed]) {
                this.errors.push(new NllError(
                  "`" + loc.name + "` implements `Drop` but borrows `" +
                  this.body.locals[b.borrowed].name +
                  "` which may not live long enough",
                  evt.span
                ));
              }
            }
          }
          alive[evt.local] = false;
        }
      }
    }
  }
}

// ── Entry point: check all MIR bodies ───────────────────────────────────────

export function checkNll(bodies: Array<MirBody>): Array<NllError> {
  const allErrors = new Array<NllError>();
  for (let i: i32 = 0; i < bodies.length; i++) {
    const checker = new NllChecker(bodies[i]);
    checker.check();
    for (let j: i32 = 0; j < checker.errors.length; j++) {
      allErrors.push(checker.errors[j]);
    }
  }
  return allErrors;
}
