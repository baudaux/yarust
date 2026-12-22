// parser.ts — Recursive-descent Rust parser with Pratt expression parsing.
// Produces an AST from a token stream.

import { Token, Span,
  TK_EOF, TK_INT_LIT, TK_FLOAT_LIT, TK_STR_LIT, TK_RAW_STR_LIT,
  TK_BYTE_LIT, TK_BYTE_STR_LIT, TK_CHAR_LIT, TK_IDENT, TK_LIFETIME,
  TK_PLUS, TK_MINUS, TK_STAR, TK_SLASH, TK_PERCENT, TK_CARET,
  TK_NOT, TK_AND, TK_OR, TK_ANDAND, TK_OROR, TK_SHL, TK_SHR,
  TK_PLUSEQ, TK_MINUSEQ, TK_STAREQ, TK_SLASHEQ, TK_PERCENTEQ,
  TK_CARETEQ, TK_ANDEQ, TK_OREQ, TK_SHLEQ, TK_SHREQ,
  TK_EQ, TK_EQEQ, TK_NE, TK_GT, TK_LT, TK_GE, TK_LE,
  TK_AT, TK_UNDERSCORE, TK_DOT, TK_DOTDOT, TK_DOTDOTDOT, TK_DOTDOTEQ,
  TK_COMMA, TK_SEMI, TK_COLON, TK_COLONCOLON, TK_RARROW, TK_FATARROW,
  TK_HASH, TK_QUESTION,
  TK_LPAREN, TK_RPAREN, TK_LBRACE, TK_RBRACE, TK_LBRACKET, TK_RBRACKET,
  TK_AS, TK_ASYNC, TK_BREAK, TK_CONST, TK_CONTINUE, TK_CRATE,
  TK_DYN, TK_ELSE, TK_ENUM, TK_EXTERN, TK_FN, TK_FOR, TK_IF,
  TK_IMPL, TK_IN, TK_LET, TK_LOOP, TK_MATCH, TK_MOD, TK_MOVE,
  TK_MUT, TK_PUB, TK_REF, TK_RETURN, TK_SELF_LOWER, TK_SELF_UPPER,
  TK_STATIC, TK_STRUCT, TK_SUPER, TK_TRAIT, TK_TYPE, TK_UNSAFE,
  TK_USE, TK_WHERE, TK_WHILE, TK_TRUE, TK_FALSE,
  tokenKindName,
} from "./token";
import { Lexer } from "./lexer";
import {
  AstNode, Crate, Attribute,
  Generics, GenericParam, WherePredicate,
  FnItem, FnParam, StructItem, StructField, EnumItem, EnumVariant,
  ImplItem, TraitItem, ModItem, UseItem, UseTree,
  TypeAliasItem, ConstItem, StaticItem, ExternBlock,
  USE_SIMPLE, USE_GLOB, USE_NESTED,
  VIS_INHERITED, VIS_PUB, VIS_PUB_CRATE, VIS_PUB_SUPER,
  TypeNode, PathType, PathSegment, RefType, SliceType, ArrayType,
  TupleType, FnType, InferType, NeverType, PtrType, DynType, ImplTraitType,
  ExprNode, LitExpr, IdentExpr, PathExpr, BinaryExpr, UnaryExpr,
  CallExpr, MethodCallExpr, FieldExpr, IndexExpr, BlockExpr,
  IfExpr, IfLetExpr, MatchExpr, MatchArm,
  LoopExpr, WhileExpr, WhileLetExpr, ForExpr,
  ReturnExpr, BreakExpr, ContinueExpr,
  AssignExpr, AssignOpExpr, RefExpr, CastExpr,
  ClosureExpr, ClosureParam, TupleExpr, ArrayExpr,
  StructExpr, StructFieldInit, RangeExpr, TryExpr,
  MacroCallExpr, ParenExpr, UnsafeExpr,
  LIT_INT, LIT_FLOAT, LIT_STR, LIT_CHAR, LIT_BYTE, LIT_BOOL,
  BOP_ADD, BOP_SUB, BOP_MUL, BOP_DIV, BOP_REM,
  BOP_BITAND, BOP_BITOR, BOP_BITXOR, BOP_SHL, BOP_SHR,
  BOP_AND, BOP_OR, BOP_EQ, BOP_NE, BOP_LT, BOP_GT, BOP_LE, BOP_GE,
  UOP_NEG, UOP_NOT, UOP_DEREF,
  Stmt, LetStmt, ExprStmt, ItemStmt,
  PatNode, IdentPat, WildcardPat, LitPat, RefPat, TuplePat,
  StructPat, StructFieldPat, TupleStructPat, OrPat, PathPat, SlicePat,
  RangePat,
} from "./ast";

// ── Diagnostics ─────────────────────────────────────────────────────────────

export class ParseError {
  msg: string;
  span: Span;
  constructor(msg: string, span: Span) { this.msg = msg; this.span = span; }
}

// ── Parser ──────────────────────────────────────────────────────────────────

export class Parser {
  tokens: Array<Token>;
  pos: i32;
  errors: Array<ParseError>;
  file: string;
  noStructLit: bool;

  constructor(tokens: Array<Token>, file: string) {
    this.tokens = tokens;
    this.pos = 0;
    this.errors = new Array<ParseError>();
    this.file = file;
    this.noStructLit = false;
  }

  // ── Helpers ─────────────────────────────────────────────────────────────

  private cur(): Token { return this.tokens[this.pos]; }

  private peek(offset: i32 = 1): Token {
    const p = this.pos + offset;
    return p < this.tokens.length ? this.tokens[p] : this.tokens[this.tokens.length - 1];
  }

  private at(k: i32): bool { return this.cur().kind == k; }

  private eat(k: i32): bool {
    if (this.cur().kind == k) { this.pos++; return true; }
    return false;
  }

  private bump(): Token {
    const t = this.cur();
    if (t.kind != TK_EOF) this.pos++;
    return t;
  }

  private expect(k: i32): Token {
    if (this.cur().kind == k) return this.bump();
    this.err("expected " + tokenKindName(k) + ", found " + tokenKindName(this.cur().kind));
    return this.cur();
  }

  private err(msg: string): void {
    this.errors.push(new ParseError(msg, this.cur().span));
  }

  private span(): Span { return this.cur().span; }

  private spanFrom(lo: Span): Span {
    return new Span(lo.file, lo.lo, this.tokens[this.pos > 0 ? this.pos - 1 : 0].span.hi);
  }

  // ── Entry point ─────────────────────────────────────────────────────────

  parseCrate(): Crate {
    const c = new Crate();
    // Parse inner attributes
    while (this.at(TK_HASH) && this.peek().kind == TK_NOT) {
      c.attrs.push(this.parseInnerAttribute());
    }
    while (!this.at(TK_EOF)) {
      const item = this.parseItem();
      if (item != null) c.items.push(item!);
      else { this.bump(); } // skip unrecognized token for recovery
    }
    return c;
  }

  // ── Attributes ──────────────────────────────────────────────────────────

  private parseOuterAttributes(): Array<Attribute> {
    const attrs = new Array<Attribute>();
    while (this.at(TK_HASH) && this.peek().kind != TK_NOT) {
      attrs.push(this.parseOuterAttribute());
    }
    return attrs;
  }

  private parseOuterAttribute(): Attribute {
    const lo = this.span();
    this.expect(TK_HASH);
    this.expect(TK_LBRACKET);
    const path = this.parseSimplePath();
    let tokens = "";
    if (this.at(TK_LPAREN)) {
      tokens = this.collectBalancedTokens(TK_LPAREN, TK_RPAREN);
    } else if (this.at(TK_EQ)) {
      this.bump();
      tokens = this.cur().text;
      this.bump();
    }
    this.expect(TK_RBRACKET);
    return new Attribute(path, tokens, false, this.spanFrom(lo));
  }

  private parseInnerAttribute(): Attribute {
    const lo = this.span();
    this.expect(TK_HASH);
    this.expect(TK_NOT);
    this.expect(TK_LBRACKET);
    const path = this.parseSimplePath();
    let tokens = "";
    if (this.at(TK_LPAREN)) {
      tokens = this.collectBalancedTokens(TK_LPAREN, TK_RPAREN);
    } else if (this.at(TK_EQ)) {
      this.bump();
      tokens = this.cur().text;
      this.bump();
    }
    this.expect(TK_RBRACKET);
    return new Attribute(path, tokens, true, this.spanFrom(lo));
  }

  private parseSimplePath(): string {
    let p = this.cur().text;
    this.bump();
    while (this.eat(TK_COLONCOLON)) {
      p += "::" + this.cur().text;
      this.bump();
    }
    return p;
  }

  private collectBalancedTokens(open: i32, close: i32): string {
    let depth: i32 = 0;
    let result = "";
    while (!this.at(TK_EOF)) {
      if (this.cur().kind == open) {
        depth++;
        if (depth == 1) { this.bump(); continue; } // skip opening delimiter
      } else if (this.cur().kind == close) {
        depth--;
        if (depth == 0) { this.bump(); break; }
      }
      result += this.cur().text + " ";
      this.bump();
    }
    let end = result.length;
    while (end > 0 && result.charCodeAt(end - 1) == 32) end--;
    return result.substring(0, end);
  }

  // ── Visibility ──────────────────────────────────────────────────────────

  private parseVis(): i32 {
    if (!this.at(TK_PUB)) return VIS_INHERITED;
    this.bump();
    if (this.at(TK_LPAREN)) {
      this.bump();
      if (this.at(TK_CRATE)) { this.bump(); this.expect(TK_RPAREN); return VIS_PUB_CRATE; }
      if (this.at(TK_SUPER)) { this.bump(); this.expect(TK_RPAREN); return VIS_PUB_SUPER; }
      this.expect(TK_RPAREN);
    }
    return VIS_PUB;
  }

  // ── Generics ────────────────────────────────────────────────────────────

  private parseGenerics(): Generics {
    const g = new Generics(this.span());
    if (!this.eat(TK_LT)) return g;
    while (!this.at(TK_GT) && !this.at(TK_EOF)) {
      if (this.at(TK_LIFETIME)) {
        const lt = new GenericParam(this.cur().text, this.span());
        lt.isLifetime = true;
        this.bump();
        // lifetime bounds: 'a: 'b + 'c
        if (this.eat(TK_COLON)) {
          while (this.at(TK_LIFETIME)) {
            lt.lifetimeBounds.push(this.cur().text);
            this.bump();
            if (!this.eat(TK_PLUS)) break;
          }
        }
        g.params.push(lt);
      } else {
        const name = this.cur().text;
        const pSpan = this.span();
        this.bump();
        const gp = new GenericParam(name, pSpan);
        if (this.eat(TK_COLON)) {
          gp.bounds = this.parseTypeBounds();
        }
        if (this.eat(TK_EQ)) {
          gp.defaultType = this.parseType();
        }
        g.params.push(gp);
      }
      if (!this.eat(TK_COMMA)) break;
    }
    this.expect(TK_GT);
    return g;
  }

  private parseWhereClause(g: Generics): void {
    if (!this.eat(TK_WHERE)) return;
    while (!this.at(TK_LBRACE) && !this.at(TK_SEMI) && !this.at(TK_EOF)) {
      // Lifetime predicate: 'a: 'b + 'c
      if (this.at(TK_LIFETIME)) {
        const ltName = this.cur().text;
        const ltSpan = this.span();
        this.bump();
        this.expect(TK_COLON);
        const dummyTy = new PathType(this.spanFrom(ltSpan));
        const wp = new WherePredicate(dummyTy, ltSpan);
        wp.isLifetimePredicate = true;
        wp.lifetimeName = ltName;
        while (this.at(TK_LIFETIME)) {
          wp.lifetimeBounds.push(this.cur().text);
          this.bump();
          if (!this.eat(TK_PLUS)) break;
        }
        g.whereClause.push(wp);
      } else {
        // Type predicate: T: Trait + 'a
        const ty = this.parseType();
        this.expect(TK_COLON);
        const wp = new WherePredicate(ty, ty.span);
        this.parseTypeAndLifetimeBounds(wp);
        g.whereClause.push(wp);
      }
      if (!this.eat(TK_COMMA)) break;
    }
  }

  // Parse mixed type+lifetime bounds: Trait + 'a + OtherTrait
  private parseTypeAndLifetimeBounds(wp: WherePredicate): void {
    while (!this.at(TK_COMMA) && !this.at(TK_LBRACE) && !this.at(TK_SEMI) && !this.at(TK_EOF)) {
      if (this.at(TK_LIFETIME)) {
        wp.lifetimeBounds.push(this.cur().text);
        this.bump();
      } else {
        wp.bounds.push(this.parseType());
      }
      if (!this.eat(TK_PLUS)) break;
    }
  }

  private parseTypeBounds(): Array<TypeNode> {
    const bounds = new Array<TypeNode>();
    // Skip lifetime bounds in type-bound position (e.g. T: 'a + Clone)
    while (this.at(TK_LIFETIME)) {
      this.bump(); // skip lifetime bound here (handled separately)
      if (!this.eat(TK_PLUS)) return bounds;
    }
    if (this.at(TK_LBRACE) || this.at(TK_SEMI) || this.at(TK_COMMA) || this.at(TK_GT) || this.at(TK_WHERE)) return bounds;
    // HRTB: for<'a> Fn(&'a T)
    this.skipForLifetimes();
    bounds.push(this.parseType());
    while (this.eat(TK_PLUS)) {
      if (this.at(TK_LBRACE) || this.at(TK_SEMI) || this.at(TK_COMMA) || this.at(TK_GT) || this.at(TK_WHERE)) break;
      if (this.at(TK_LIFETIME)) {
        this.bump(); // skip lifetime bound
        continue;
      }
      this.skipForLifetimes();
      bounds.push(this.parseType());
    }
    return bounds;
  }

  // Skip `for<'a, 'b>` HRTB prefix if present
  private skipForLifetimes(): void {
    if (!this.at(TK_FOR)) return;
    // Check if next token is < (distinguishes HRTB from for-loop)
    if (this.peek().kind != TK_LT) return;
    this.bump(); // for
    this.bump(); // <
    while (!this.at(TK_GT) && !this.at(TK_EOF)) {
      this.bump(); // skip lifetime params
      if (!this.eat(TK_COMMA)) break;
    }
    this.expect(TK_GT);
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── ITEMS ─────────────────────────────────────────────────────────────────
  // ══════════════════════════════════════════════════════════════════════════

  private parseItem(): AstNode | null {
    const attrs = this.parseOuterAttributes();
    const vis = this.parseVis();
    const lo = this.span();

    // Check for unsafe prefix
    let isUnsafe = false;
    if (this.at(TK_UNSAFE)) {
      isUnsafe = true;
      this.bump();
    }

    // Check for async prefix
    let isAsync = false;
    if (this.at(TK_ASYNC)) {
      isAsync = true;
      this.bump();
    }

    if (this.at(TK_FN)) return this.parseFnItem(attrs, vis, isAsync, isUnsafe, lo);
    if (this.at(TK_STRUCT)) return this.parseStructItem(attrs, vis, lo);
    if (this.at(TK_ENUM)) return this.parseEnumItem(attrs, vis, lo);
    if (this.at(TK_IMPL)) return this.parseImplItem(attrs, isUnsafe, lo);
    if (this.at(TK_TRAIT)) return this.parseTraitItem(attrs, vis, isUnsafe, lo);
    if (this.at(TK_MOD)) return this.parseModItem(attrs, vis, lo);
    if (this.at(TK_USE)) return this.parseUseItem(attrs, vis, lo);
    if (this.at(TK_TYPE)) return this.parseTypeAlias(attrs, vis, lo);
    if (this.at(TK_CONST)) return this.parseConstItem(attrs, vis, lo);
    if (this.at(TK_STATIC)) return this.parseStaticItem(attrs, vis, lo);
    if (this.at(TK_EXTERN)) return this.parseExternBlock(attrs, lo);

    // Macro invocation at item level: ident!(...)
    if (this.at(TK_IDENT) && this.peek().kind == TK_NOT) {
      return this.parseMacroCallItem(attrs, lo);
    }

    if (attrs.length > 0 || vis != VIS_INHERITED) {
      this.err("expected item after attributes/visibility");
    }
    return null;
  }

  // ── fn ──────────────────────────────────────────────────────────────────

  private parseFnItem(attrs: Array<Attribute>, vis: i32, isAsync: bool, isUnsafe: bool, lo: Span): FnItem {
    this.expect(TK_FN);
    const name = this.cur().text;
    this.bump();
    const fn_ = new FnItem(name, lo);
    fn_.attrs = attrs;
    fn_.vis = vis;
    fn_.isAsync = isAsync;
    fn_.isUnsafe = isUnsafe;
    fn_.generics = this.parseGenerics();
    this.expect(TK_LPAREN);
    fn_.params = this.parseFnParams();
    this.expect(TK_RPAREN);
    if (this.eat(TK_RARROW)) {
      fn_.retType = this.parseType();
    }
    this.parseWhereClause(fn_.generics);
    if (this.at(TK_LBRACE)) {
      fn_.body = this.parseBlock();
    } else {
      this.expect(TK_SEMI);
    }
    fn_.span = this.spanFrom(lo);
    return fn_;
  }

  private parseFnParams(): Array<FnParam> {
    const params = new Array<FnParam>();
    while (!this.at(TK_RPAREN) && !this.at(TK_EOF)) {
      // Handle self parameter
      if (this.at(TK_AND) || this.at(TK_MUT) || this.at(TK_SELF_LOWER)) {
        const sp = this.parseSelfParam();
        if (sp != null) {
          params.push(sp!);
          if (!this.eat(TK_COMMA)) break;
          continue;
        }
      }
      const pLo = this.span();
      const pat = this.parsePattern();
      this.expect(TK_COLON);
      const ty = this.parseType();
      params.push(new FnParam(pat, ty, this.spanFrom(pLo)));
      if (!this.eat(TK_COMMA)) break;
    }
    return params;
  }

  private parseSelfParam(): FnParam | null {
    const lo = this.span();
    // &self, &mut self
    if (this.at(TK_AND)) {
      this.bump();
      let lt = "";
      if (this.at(TK_LIFETIME)) { lt = this.cur().text; this.bump(); }
      const isMut = this.eat(TK_MUT);
      if (this.at(TK_SELF_LOWER)) {
        this.bump();
        const pat = new IdentPat("self", lo);
        // Build a reference type for &self / &mut self
        const selfTy = new PathType(lo);
        const seg = new PathSegment("Self", lo);
        selfTy.segments.push(seg);
        const refTy = new RefType(selfTy, isMut, lo);
        refTy.lifetime = lt;
        return new FnParam(pat, refTy, this.spanFrom(lo));
      }
      // Not a self param — backtrack (this is a simplification; would need save/restore)
      this.pos--; if (lt != "") this.pos--; if (isMut) this.pos--;
      return null;
    }
    // mut self
    if (this.at(TK_MUT) && this.peek().kind == TK_SELF_LOWER) {
      this.bump(); this.bump();
      const pat = new IdentPat("self", lo);
      pat.isMut = true;
      const selfTy = new PathType(lo);
      selfTy.segments.push(new PathSegment("Self", lo));
      return new FnParam(pat, selfTy, this.spanFrom(lo));
    }
    // self
    if (this.at(TK_SELF_LOWER)) {
      this.bump();
      const pat = new IdentPat("self", lo);
      const selfTy = new PathType(lo);
      selfTy.segments.push(new PathSegment("Self", lo));
      return new FnParam(pat, selfTy, this.spanFrom(lo));
    }
    return null;
  }

  // ── struct ──────────────────────────────────────────────────────────────

  private parseStructItem(attrs: Array<Attribute>, vis: i32, lo: Span): StructItem {
    this.expect(TK_STRUCT);
    const name = this.cur().text;
    this.bump();
    const s = new StructItem(name, lo);
    s.attrs = attrs;
    s.vis = vis;
    s.generics = this.parseGenerics();
    this.parseWhereClause(s.generics);

    if (this.at(TK_LPAREN)) {
      // Tuple struct: struct Foo(pub i32, String);
      s.isTuple = true;
      this.bump();
      let idx: i32 = 0;
      while (!this.at(TK_RPAREN) && !this.at(TK_EOF)) {
        const fVis = this.parseVis();
        const fTy = this.parseType();
        const f = new StructField(idx.toString(), fTy, fTy.span);
        f.vis = fVis;
        s.fields.push(f);
        idx++;
        if (!this.eat(TK_COMMA)) break;
      }
      this.expect(TK_RPAREN);
      this.expect(TK_SEMI);
    } else if (this.at(TK_LBRACE)) {
      this.bump();
      while (!this.at(TK_RBRACE) && !this.at(TK_EOF)) {
        const fAttrs = this.parseOuterAttributes();
        const fVis = this.parseVis();
        const fName = this.cur().text;
        const fSpan = this.span();
        this.bump();
        this.expect(TK_COLON);
        const fTy = this.parseType();
        const f = new StructField(fName, fTy, fSpan);
        f.vis = fVis;
        f.attrs = fAttrs;
        s.fields.push(f);
        if (!this.eat(TK_COMMA)) break;
      }
      this.expect(TK_RBRACE);
    } else {
      // Unit struct
      this.expect(TK_SEMI);
    }
    s.span = this.spanFrom(lo);
    return s;
  }

  // ── enum ────────────────────────────────────────────────────────────────

  private parseEnumItem(attrs: Array<Attribute>, vis: i32, lo: Span): EnumItem {
    this.expect(TK_ENUM);
    const name = this.cur().text;
    this.bump();
    const e = new EnumItem(name, lo);
    e.attrs = attrs;
    e.vis = vis;
    e.generics = this.parseGenerics();
    this.parseWhereClause(e.generics);
    this.expect(TK_LBRACE);
    while (!this.at(TK_RBRACE) && !this.at(TK_EOF)) {
      const vAttrs = this.parseOuterAttributes();
      const vName = this.cur().text;
      const vSpan = this.span();
      this.bump();
      const v = new EnumVariant(vName, vSpan);
      v.attrs = vAttrs;

      if (this.at(TK_LPAREN)) {
        // Tuple variant
        v.isTuple = true;
        this.bump();
        let idx: i32 = 0;
        while (!this.at(TK_RPAREN) && !this.at(TK_EOF)) {
          const fTy = this.parseType();
          v.fields.push(new StructField(idx.toString(), fTy, fTy.span));
          idx++;
          if (!this.eat(TK_COMMA)) break;
        }
        this.expect(TK_RPAREN);
      } else if (this.at(TK_LBRACE)) {
        // Struct variant
        this.bump();
        while (!this.at(TK_RBRACE) && !this.at(TK_EOF)) {
          const fName = this.cur().text;
          const fSpan = this.span();
          this.bump();
          this.expect(TK_COLON);
          const fTy = this.parseType();
          v.fields.push(new StructField(fName, fTy, fSpan));
          if (!this.eat(TK_COMMA)) break;
        }
        this.expect(TK_RBRACE);
      }

      if (this.eat(TK_EQ)) {
        v.discriminant = this.parseExpr();
      }
      e.variants.push(v);
      if (!this.eat(TK_COMMA)) break;
    }
    this.expect(TK_RBRACE);
    e.span = this.spanFrom(lo);
    return e;
  }

  // ── impl ────────────────────────────────────────────────────────────────

  private parseImplItem(attrs: Array<Attribute>, isUnsafe: bool, lo: Span): ImplItem {
    this.expect(TK_IMPL);
    const generics = this.parseGenerics();

    // We need to parse the type, then check for `for` to distinguish
    // `impl Type` vs `impl Trait for Type`
    const firstTy = this.parseType();
    let selfType: TypeNode;
    let traitRef: TypeNode | null = null;

    if (this.eat(TK_FOR)) {
      traitRef = firstTy;
      selfType = this.parseType();
    } else {
      selfType = firstTy;
    }

    const impl_ = new ImplItem(selfType, lo);
    impl_.attrs = attrs;
    impl_.generics = generics;
    impl_.traitRef = traitRef;
    impl_.isUnsafe = isUnsafe;

    this.parseWhereClause(impl_.generics);
    this.expect(TK_LBRACE);
    while (!this.at(TK_RBRACE) && !this.at(TK_EOF)) {
      const item = this.parseItem();
      if (item != null) impl_.items.push(item!);
      else this.bump();
    }
    this.expect(TK_RBRACE);
    impl_.span = this.spanFrom(lo);
    return impl_;
  }

  // ── trait ───────────────────────────────────────────────────────────────

  private parseTraitItem(attrs: Array<Attribute>, vis: i32, isUnsafe: bool, lo: Span): TraitItem {
    this.expect(TK_TRAIT);
    const name = this.cur().text;
    this.bump();
    const tr = new TraitItem(name, lo);
    tr.attrs = attrs;
    tr.vis = vis;
    tr.isUnsafe = isUnsafe;
    tr.generics = this.parseGenerics();

    // Supertraits: trait Foo: Bar + Baz
    if (this.eat(TK_COLON)) {
      tr.superTraits = this.parseTypeBounds();
    }

    this.parseWhereClause(tr.generics);
    this.expect(TK_LBRACE);
    while (!this.at(TK_RBRACE) && !this.at(TK_EOF)) {
      const item = this.parseItem();
      if (item != null) tr.items.push(item!);
      else this.bump();
    }
    this.expect(TK_RBRACE);
    tr.span = this.spanFrom(lo);
    return tr;
  }

  // ── mod ─────────────────────────────────────────────────────────────────

  private parseModItem(attrs: Array<Attribute>, vis: i32, lo: Span): ModItem {
    this.expect(TK_MOD);
    const name = this.cur().text;
    this.bump();
    const m = new ModItem(name, lo);
    m.attrs = attrs;
    m.vis = vis;
    if (this.at(TK_LBRACE)) {
      this.bump();
      m.items = new Array<AstNode>();
      while (!this.at(TK_RBRACE) && !this.at(TK_EOF)) {
        const item = this.parseItem();
        if (item != null) m.items!.push(item!);
        else this.bump();
      }
      this.expect(TK_RBRACE);
    } else {
      this.expect(TK_SEMI);
    }
    m.span = this.spanFrom(lo);
    return m;
  }

  // ── use ─────────────────────────────────────────────────────────────────

  private parseUseItem(attrs: Array<Attribute>, vis: i32, lo: Span): UseItem {
    this.expect(TK_USE);
    const tree = this.parseUseTree();
    this.expect(TK_SEMI);
    const u = new UseItem(tree, this.spanFrom(lo));
    u.vis = vis;
    u.attrs = attrs;
    return u;
  }

  private parseUseTree(): UseTree {
    const tree = new UseTree(this.span());

    // Leading ::
    if (this.eat(TK_COLONCOLON)) {
      tree.prefix.push("");
    }

    while (this.at(TK_IDENT) || this.at(TK_SELF_LOWER) || this.at(TK_SUPER) || this.at(TK_CRATE)) {
      tree.prefix.push(this.cur().text);
      this.bump();
      if (!this.eat(TK_COLONCOLON)) break;

      // Check for glob or nested after ::
      if (this.at(TK_STAR)) {
        tree.kind = USE_GLOB;
        this.bump();
        return tree;
      }
      if (this.at(TK_LBRACE)) {
        tree.kind = USE_NESTED;
        this.bump();
        while (!this.at(TK_RBRACE) && !this.at(TK_EOF)) {
          tree.nested.push(this.parseUseTree());
          if (!this.eat(TK_COMMA)) break;
        }
        this.expect(TK_RBRACE);
        return tree;
      }
    }

    // Alias: use foo as bar
    if (this.eat(TK_AS)) {
      tree.alias = this.cur().text;
      this.bump();
    }
    tree.kind = USE_SIMPLE;
    return tree;
  }

  // ── type alias ──────────────────────────────────────────────────────────

  private parseTypeAlias(attrs: Array<Attribute>, vis: i32, lo: Span): TypeAliasItem {
    this.expect(TK_TYPE);
    const name = this.cur().text;
    this.bump();
    const ta = new TypeAliasItem(name, lo);
    ta.attrs = attrs;
    ta.vis = vis;
    ta.generics = this.parseGenerics();
    if (this.eat(TK_EQ)) {
      ta.ty = this.parseType();
    }
    this.expect(TK_SEMI);
    ta.span = this.spanFrom(lo);
    return ta;
  }

  // ── const ───────────────────────────────────────────────────────────────

  private parseConstItem(attrs: Array<Attribute>, vis: i32, lo: Span): ConstItem {
    this.expect(TK_CONST);
    const name = this.cur().text;
    this.bump();
    this.expect(TK_COLON);
    const ty = this.parseType();
    const c = new ConstItem(name, ty, lo);
    c.attrs = attrs;
    c.vis = vis;
    if (this.eat(TK_EQ)) {
      c.value = this.parseExpr();
    }
    this.expect(TK_SEMI);
    c.span = this.spanFrom(lo);
    return c;
  }

  // ── static ──────────────────────────────────────────────────────────────

  private parseStaticItem(attrs: Array<Attribute>, vis: i32, lo: Span): StaticItem {
    this.expect(TK_STATIC);
    const isMut = this.eat(TK_MUT);
    const name = this.cur().text;
    this.bump();
    this.expect(TK_COLON);
    const ty = this.parseType();
    const s = new StaticItem(name, ty, lo);
    s.attrs = attrs;
    s.vis = vis;
    s.isMut = isMut;
    if (this.eat(TK_EQ)) {
      s.value = this.parseExpr();
    }
    this.expect(TK_SEMI);
    s.span = this.spanFrom(lo);
    return s;
  }

  // ── extern block ────────────────────────────────────────────────────────

  private parseExternBlock(attrs: Array<Attribute>, lo: Span): ExternBlock {
    this.expect(TK_EXTERN);
    let abi = "C";
    if (this.at(TK_STR_LIT)) {
      // Strip quotes
      const raw = this.cur().text;
      abi = raw.substring(1, raw.length - 1);
      this.bump();
    }

    // extern fn — a single extern function, not a block
    if (this.at(TK_FN)) {
      const eb = new ExternBlock(abi, lo);
      eb.attrs = attrs;
      const fn_ = this.parseFnItem(new Array<Attribute>(), VIS_INHERITED, false, false, this.span());
      eb.items.push(fn_);
      eb.span = this.spanFrom(lo);
      return eb;
    }

    const eb = new ExternBlock(abi, lo);
    eb.attrs = attrs;
    this.expect(TK_LBRACE);
    while (!this.at(TK_RBRACE) && !this.at(TK_EOF)) {
      const item = this.parseItem();
      if (item != null) eb.items.push(item!);
      else this.bump();
    }
    this.expect(TK_RBRACE);
    eb.span = this.spanFrom(lo);
    return eb;
  }

  // ── Macro call at item level ────────────────────────────────────────────

  private parseMacroCallItem(attrs: Array<Attribute>, lo: Span): AstNode {
    const path = this.cur().text;
    this.bump();
    this.expect(TK_NOT); // !
    let tokens = "";
    if (this.at(TK_LPAREN)) {
      tokens = this.collectBalancedTokens(TK_LPAREN, TK_RPAREN);
      this.eat(TK_SEMI);
    } else if (this.at(TK_LBRACKET)) {
      tokens = this.collectBalancedTokens(TK_LBRACKET, TK_RBRACKET);
      this.eat(TK_SEMI);
    } else if (this.at(TK_LBRACE)) {
      tokens = this.collectBalancedTokens(TK_LBRACE, TK_RBRACE);
    }
    const mc = new MacroCallExpr(path, tokens, this.spanFrom(lo));
    return mc;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── TYPES ─────────────────────────────────────────────────────────────────
  // ══════════════════════════════════════════════════════════════════════════

  parseType(): TypeNode {
    const lo = this.span();

    // Reference: &T, &mut T, &'a T
    if (this.at(TK_AND) || this.at(TK_ANDAND)) {
      return this.parseRefType(lo);
    }

    // Pointer: *const T, *mut T
    if (this.at(TK_STAR)) {
      this.bump();
      let isMut = false;
      if (this.at(TK_MUT)) { isMut = true; this.bump(); }
      else if (this.at(TK_CONST)) { this.bump(); } // *const
      else { this.err("expected `const` or `mut` after `*`"); }
      const inner = this.parseType();
      return new PtrType(inner, isMut, this.spanFrom(lo));
    }

    // Slice or array: [T] or [T; N]
    if (this.at(TK_LBRACKET)) {
      return this.parseSliceOrArrayType(lo);
    }

    // Tuple or grouped: (T, U) or (T)
    if (this.at(TK_LPAREN)) {
      return this.parseTupleType(lo);
    }

    // fn type: fn(A, B) -> C
    if (this.at(TK_FN)) {
      return this.parseFnPtrType(lo);
    }

    // Infer: _
    if (this.at(TK_UNDERSCORE)) {
      this.bump();
      return new InferType(this.spanFrom(lo));
    }

    // Never: !
    if (this.at(TK_NOT)) {
      this.bump();
      return new NeverType(this.spanFrom(lo));
    }

    // dyn Trait
    if (this.at(TK_DYN)) {
      this.bump();
      const dt = new DynType(this.spanFrom(lo));
      dt.bounds = this.parseTypeBounds();
      return dt;
    }

    // impl Trait
    if (this.at(TK_IMPL)) {
      this.bump();
      const it = new ImplTraitType(this.spanFrom(lo));
      it.bounds = this.parseTypeBounds();
      return it;
    }

    // Path type (including primitives like i32, String, Vec<T>, etc.)
    return this.parsePathType(lo);
  }

  private parseRefType(lo: Span): RefType {
    // Handle && (double reference) — treat first & only
    if (this.at(TK_ANDAND)) {
      this.bump();
      let lt = "";
      if (this.at(TK_LIFETIME)) { lt = this.cur().text; this.bump(); }
      const isMut = this.eat(TK_MUT);
      const inner = this.parseType();
      const outer = new RefType(new RefType(inner, isMut, this.spanFrom(lo)), false, this.spanFrom(lo));
      outer.lifetime = lt;
      return outer;
    }
    this.bump(); // &
    let lt = "";
    if (this.at(TK_LIFETIME)) { lt = this.cur().text; this.bump(); }
    const isMut = this.eat(TK_MUT);
    const inner = this.parseType();
    const r = new RefType(inner, isMut, this.spanFrom(lo));
    r.lifetime = lt;
    return r;
  }

  private parseSliceOrArrayType(lo: Span): TypeNode {
    this.bump(); // [
    const elem = this.parseType();
    if (this.eat(TK_SEMI)) {
      const len = this.parseExpr();
      this.expect(TK_RBRACKET);
      return new ArrayType(elem, len, this.spanFrom(lo));
    }
    this.expect(TK_RBRACKET);
    return new SliceType(elem, this.spanFrom(lo));
  }

  private parseTupleType(lo: Span): TypeNode {
    this.bump(); // (
    if (this.at(TK_RPAREN)) {
      this.bump();
      const tt = new TupleType(this.spanFrom(lo));
      return tt; // unit type ()
    }
    const first = this.parseType();
    if (this.at(TK_RPAREN)) {
      this.bump();
      return first; // grouped type (T)
    }
    // Tuple type (T, U, ...)
    const tt = new TupleType(this.spanFrom(lo));
    tt.elems.push(first);
    while (this.eat(TK_COMMA)) {
      if (this.at(TK_RPAREN)) break;
      tt.elems.push(this.parseType());
    }
    this.expect(TK_RPAREN);
    return tt;
  }

  private parseFnPtrType(lo: Span): FnType {
    this.bump(); // fn
    this.expect(TK_LPAREN);
    const ft = new FnType(this.spanFrom(lo));
    while (!this.at(TK_RPAREN) && !this.at(TK_EOF)) {
      ft.paramTypes.push(this.parseType());
      if (!this.eat(TK_COMMA)) break;
    }
    this.expect(TK_RPAREN);
    if (this.eat(TK_RARROW)) {
      ft.retType = this.parseType();
    }
    return ft;
  }

  private parsePathType(lo: Span): PathType {
    const pt = new PathType(lo);
    if (this.eat(TK_COLONCOLON)) pt.isAbsolute = true;
    pt.segments.push(this.parsePathSegment());
    while (this.eat(TK_COLONCOLON)) {
      pt.segments.push(this.parsePathSegment());
    }
    return pt;
  }

  private parsePathSegment(): PathSegment {
    const name = this.cur().text;
    const sp = this.span();
    this.bump();
    const seg = new PathSegment(name, sp);

    // Fn(T, U) -> V syntax for closure trait bounds
    if ((name == "Fn" || name == "FnMut" || name == "FnOnce") && this.at(TK_LPAREN)) {
      this.bump(); // (
      seg.fnParamTypes = new Array<TypeNode>();
      while (!this.at(TK_RPAREN) && !this.at(TK_EOF)) {
        seg.fnParamTypes!.push(this.parseType());
        if (!this.eat(TK_COMMA)) break;
      }
      this.expect(TK_RPAREN);
      if (this.eat(TK_RARROW)) {
        seg.fnRetType = this.parseType();
      }
      return seg;
    }

    // Turbofish / type arguments: ::<T, U> or <T, U> in type position
    if (this.at(TK_LT) || (this.at(TK_COLONCOLON) && this.peek().kind == TK_LT)) {
      if (this.at(TK_COLONCOLON)) this.bump(); // skip :: in turbofish
      this.bump(); // <
      while (!this.at(TK_GT) && !this.at(TK_EOF)) {
        // Could be a lifetime
        if (this.at(TK_LIFETIME)) {
          seg.lifetimeArgs.push(this.cur().text);
          this.bump();
        } else {
          seg.typeArgs.push(this.parseType());
        }
        if (!this.eat(TK_COMMA)) break;
      }
      this.expect(TK_GT);
    }
    return seg;
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── EXPRESSIONS ───────────────────────────────────────────────────────────
  // ══════════════════════════════════════════════════════════════════════════

  parseExpr(): ExprNode {
    return this.parseExprBP(0);
  }

  // Pratt parser: binding power based expression parsing
  private parseExprBP(minBP: i32): ExprNode {
    let lhs = this.parsePrefixExpr();

    while (true) {
      // Postfix operators: ?, ., method call, index, call, as, field
      lhs = this.parsePostfix(lhs);

      const tk = this.cur().kind;

      // Assignment operators
      if (tk == TK_EQ) {
        if (minBP > 1) break;
        this.bump();
        const rhs = this.parseExprBP(1);
        lhs = new AssignExpr(lhs, rhs, this.spanFrom(lhs.span));
        continue;
      }

      // Compound assignment: +=, -=, etc.
      const aop = this.assignOpBP(tk);
      if (aop >= 0) {
        if (minBP > 1) break;
        this.bump();
        const rhs = this.parseExprBP(1);
        lhs = new AssignOpExpr(aop, lhs, rhs, this.spanFrom(lhs.span));
        continue;
      }

      // Range operators (low precedence)
      if (tk == TK_DOTDOT || tk == TK_DOTDOTEQ) {
        if (minBP > 2) break;
        const inclusive = tk == TK_DOTDOTEQ;
        this.bump();
        const range = new RangeExpr(this.spanFrom(lhs.span));
        range.lo = lhs;
        range.inclusive = inclusive;
        if (!this.isExprEnd()) {
          range.hi = this.parseExprBP(3);
        }
        lhs = range;
        continue;
      }

      // Binary operators
      const bp = this.infixBP(tk);
      if (bp < 0 || bp < minBP) break;
      const op = this.infixOp(tk);
      this.bump();
      const rhs = this.parseExprBP(bp + 1);
      lhs = new BinaryExpr(op, lhs, rhs, this.spanFrom(lhs.span));
    }

    return lhs;
  }

  private isExprEnd(): bool {
    const k = this.cur().kind;
    return k == TK_SEMI || k == TK_COMMA || k == TK_RPAREN ||
           k == TK_RBRACE || k == TK_RBRACKET || k == TK_EOF ||
           k == TK_FATARROW;
  }

  // ── Prefix expressions ──────────────────────────────────────────────────

  private parsePrefixExpr(): ExprNode {
    const lo = this.span();

    // Negation: -expr
    if (this.at(TK_MINUS)) {
      this.bump();
      const operand = this.parseExprBP(100); // high precedence for prefix
      return new UnaryExpr(UOP_NEG, operand, this.spanFrom(lo));
    }

    // Logical/bitwise NOT: !expr
    if (this.at(TK_NOT)) {
      this.bump();
      const operand = this.parseExprBP(100);
      return new UnaryExpr(UOP_NOT, operand, this.spanFrom(lo));
    }

    // Dereference: *expr
    if (this.at(TK_STAR)) {
      this.bump();
      const operand = this.parseExprBP(100);
      return new UnaryExpr(UOP_DEREF, operand, this.spanFrom(lo));
    }

    // Reference: &expr, &mut expr
    if (this.at(TK_AND) || this.at(TK_ANDAND)) {
      return this.parseRefExpr(lo);
    }

    // return
    if (this.at(TK_RETURN)) {
      this.bump();
      const r = new ReturnExpr(this.spanFrom(lo));
      if (!this.isExprEnd()) r.value = this.parseExpr();
      return r;
    }

    // break
    if (this.at(TK_BREAK)) {
      this.bump();
      const b = new BreakExpr(this.spanFrom(lo));
      if (this.at(TK_LIFETIME)) { b.label = this.cur().text; this.bump(); }
      if (!this.isExprEnd()) b.value = this.parseExpr();
      return b;
    }

    // continue
    if (this.at(TK_CONTINUE)) {
      this.bump();
      const c = new ContinueExpr(this.spanFrom(lo));
      if (this.at(TK_LIFETIME)) { c.label = this.cur().text; this.bump(); }
      return c;
    }

    // Block: { ... }
    if (this.at(TK_LBRACE)) return this.parseBlock();

    // If expression
    if (this.at(TK_IF)) return this.parseIfExpr();

    // Match expression
    if (this.at(TK_MATCH)) return this.parseMatchExpr();

    // Loop expressions
    if (this.at(TK_LOOP)) return this.parseLoopExpr();
    if (this.at(TK_WHILE)) return this.parseWhileExpr();
    if (this.at(TK_FOR)) return this.parseForExpr();

    // unsafe { ... }
    if (this.at(TK_UNSAFE) && this.peek().kind == TK_LBRACE) {
      this.bump();
      const body = this.parseBlock();
      return new UnsafeExpr(body, this.spanFrom(lo));
    }

    // Closure: |args| expr  or  move |args| expr
    if (this.at(TK_OR) || this.at(TK_OROR) || (this.at(TK_MOVE) && (this.peek().kind == TK_OR || this.peek().kind == TK_OROR))) {
      return this.parseClosureExpr(lo);
    }

    // Range without lhs: ..expr, ..=expr
    if (this.at(TK_DOTDOT) || this.at(TK_DOTDOTEQ)) {
      const inclusive = this.at(TK_DOTDOTEQ);
      this.bump();
      const range = new RangeExpr(this.spanFrom(lo));
      range.inclusive = inclusive;
      if (!this.isExprEnd()) range.hi = this.parseExprBP(3);
      return range;
    }

    // Tuple or parenthesized: (expr) or (expr, expr, ...)
    if (this.at(TK_LPAREN)) return this.parseTupleOrParenExpr(lo);

    // Array: [expr, ...] or [expr; count]
    if (this.at(TK_LBRACKET)) return this.parseArrayExpr(lo);

    // Literal or label+loop
    if (this.at(TK_LIFETIME) && (this.peek().kind == TK_COLON)) {
      return this.parseLabeledExpr(lo);
    }

    return this.parseAtomExpr(lo);
  }

  // ── Postfix ─────────────────────────────────────────────────────────────

  private parsePostfix(lhs: ExprNode): ExprNode {
    while (true) {
      // Try operator: expr?
      if (this.at(TK_QUESTION)) {
        this.bump();
        lhs = new TryExpr(lhs, this.spanFrom(lhs.span));
        continue;
      }

      // Cast: expr as Type
      if (this.at(TK_AS)) {
        this.bump();
        const ty = this.parseType();
        lhs = new CastExpr(lhs, ty, this.spanFrom(lhs.span));
        continue;
      }

      // Field access or method call: expr.field, expr.method(args)
      if (this.at(TK_DOT)) {
        this.bump();
        // Tuple field: expr.0
        if (this.at(TK_INT_LIT)) {
          const field = this.cur().text;
          this.bump();
          lhs = new FieldExpr(lhs, field, this.spanFrom(lhs.span));
          continue;
        }
        const name = this.cur().text;
        this.bump();
        // Check for turbofish: .method::<T>(args)
        if (this.at(TK_COLONCOLON) && this.peek().kind == TK_LT) {
          const mc = new MethodCallExpr(lhs, name, this.spanFrom(lhs.span));
          this.bump(); // ::
          this.bump(); // <
          while (!this.at(TK_GT) && !this.at(TK_EOF)) {
            mc.typeArgs.push(this.parseType());
            if (!this.eat(TK_COMMA)) break;
          }
          this.expect(TK_GT);
          this.expect(TK_LPAREN);
          while (!this.at(TK_RPAREN) && !this.at(TK_EOF)) {
            mc.args.push(this.parseExpr());
            if (!this.eat(TK_COMMA)) break;
          }
          this.expect(TK_RPAREN);
          lhs = mc;
          continue;
        }
        // Method call: .method(args)
        if (this.at(TK_LPAREN)) {
          const mc = new MethodCallExpr(lhs, name, this.spanFrom(lhs.span));
          this.bump(); // (
          while (!this.at(TK_RPAREN) && !this.at(TK_EOF)) {
            mc.args.push(this.parseExpr());
            if (!this.eat(TK_COMMA)) break;
          }
          this.expect(TK_RPAREN);
          lhs = mc;
          continue;
        }
        // Plain field access
        lhs = new FieldExpr(lhs, name, this.spanFrom(lhs.span));
        continue;
      }

      // Function call: expr(args)
      if (this.at(TK_LPAREN)) {
        const call = new CallExpr(lhs, this.spanFrom(lhs.span));
        this.bump();
        while (!this.at(TK_RPAREN) && !this.at(TK_EOF)) {
          call.args.push(this.parseExpr());
          if (!this.eat(TK_COMMA)) break;
        }
        this.expect(TK_RPAREN);
        lhs = call;
        continue;
      }

      // Index: expr[index]
      if (this.at(TK_LBRACKET)) {
        this.bump();
        const idx = this.parseExpr();
        this.expect(TK_RBRACKET);
        lhs = new IndexExpr(lhs, idx, this.spanFrom(lhs.span));
        continue;
      }

      // Try operator: expr?
      if (this.at(TK_QUESTION)) {
        this.bump();
        lhs = new TryExpr(lhs, this.spanFrom(lhs.span));
        continue;
      }

      break;
    }
    return lhs;
  }

  // ── Atom expressions ────────────────────────────────────────────────────

  private parseAtomExpr(lo: Span): ExprNode {
    // Integer literal
    if (this.at(TK_INT_LIT)) {
      const t = this.bump();
      const e = new LitExpr(LIT_INT, this.spanFrom(lo));
      e.intVal = t.intVal;
      e.suffix = t.suffix;
      return e;
    }

    // Float literal
    if (this.at(TK_FLOAT_LIT)) {
      const t = this.bump();
      const e = new LitExpr(LIT_FLOAT, this.spanFrom(lo));
      e.floatVal = t.floatVal;
      e.suffix = t.suffix;
      return e;
    }

    // String literal
    if (this.at(TK_STR_LIT) || this.at(TK_RAW_STR_LIT)) {
      const t = this.bump();
      const e = new LitExpr(LIT_STR, this.spanFrom(lo));
      e.strVal = t.text;
      return e;
    }

    // Byte string
    if (this.at(TK_BYTE_STR_LIT)) {
      const t = this.bump();
      const e = new LitExpr(LIT_STR, this.spanFrom(lo));
      e.strVal = t.text;
      return e;
    }

    // Char literal
    if (this.at(TK_CHAR_LIT)) {
      const t = this.bump();
      const e = new LitExpr(LIT_CHAR, this.spanFrom(lo));
      e.strVal = t.text;
      // Extract codepoint from char literal: 'x' or '\n' etc.
      const inner = t.text.slice(1, t.text.length - 1); // strip quotes
      if (inner.length == 1) {
        e.intVal = i64(inner.charCodeAt(0));
      } else if (inner.length > 1 && inner.charCodeAt(0) == 0x5C) { // backslash
        const esc = inner.charCodeAt(1);
        if (esc == 0x6E) e.intVal = 10;        // \n
        else if (esc == 0x72) e.intVal = 13;    // \r
        else if (esc == 0x74) e.intVal = 9;     // \t
        else if (esc == 0x5C) e.intVal = 0x5C;  // \\
        else if (esc == 0x27) e.intVal = 0x27;  // \'
        else if (esc == 0x30) e.intVal = 0;     // \0
        else if (esc == 0x78) {                  // \xNN
          e.intVal = i64(parseInt(inner.slice(2), 16));
        } else if (esc == 0x75) {                // \u{NNNN}
          const hex = inner.slice(3, inner.length - 1); // strip \u{ and }
          e.intVal = i64(parseInt(hex, 16));
        } else {
          e.intVal = i64(inner.charCodeAt(1));
        }
      }
      return e;
    }

    // Byte literal
    if (this.at(TK_BYTE_LIT)) {
      const t = this.bump();
      const e = new LitExpr(LIT_BYTE, this.spanFrom(lo));
      e.strVal = t.text;
      return e;
    }

    // Bool literal
    if (this.at(TK_TRUE) || this.at(TK_FALSE)) {
      const v = this.at(TK_TRUE);
      const t = this.bump();
      const e = new LitExpr(LIT_BOOL, this.spanFrom(lo));
      e.intVal = v ? 1 : 0;
      return e;
    }

    // Self
    if (this.at(TK_SELF_LOWER)) {
      const t = this.bump();
      return new IdentExpr("self", this.spanFrom(lo));
    }

    // Identifier or path
    if (this.at(TK_IDENT) || this.at(TK_SELF_UPPER) || this.at(TK_CRATE) || this.at(TK_SUPER) || this.at(TK_COLONCOLON)) {
      return this.parsePathOrStructExpr(lo);
    }

    this.err("expected expression, found " + tokenKindName(this.cur().kind));
    this.bump();
    return new LitExpr(LIT_INT, this.spanFrom(lo)); // error recovery
  }

  // ── Path / struct literal / macro call ──────────────────────────────────

  private parsePathOrStructExpr(lo: Span): ExprNode {
    const segments = new Array<PathSegment>();
    let isAbsolute = false;

    if (this.eat(TK_COLONCOLON)) isAbsolute = true;

    segments.push(this.parseExprPathSegment());
    while (this.at(TK_COLONCOLON) && this.peek().kind != TK_LT) {
      this.bump();
      segments.push(this.parseExprPathSegment());
    }
    // Turbofish path: path::<T>
    if (this.at(TK_COLONCOLON) && this.peek().kind == TK_LT) {
      this.bump(); // ::
      const lastSeg = segments[segments.length - 1];
      this.bump(); // <
      while (!this.at(TK_GT) && !this.at(TK_EOF)) {
        if (this.at(TK_LIFETIME)) { lastSeg.lifetimeArgs.push(this.cur().text); this.bump(); }
        else { lastSeg.typeArgs.push(this.parseType()); }
        if (!this.eat(TK_COMMA)) break;
      }
      this.expect(TK_GT);
    }

    // Macro call: path!(...)
    if (this.at(TK_NOT) && this.peek().kind != TK_EQ) {
      const macroName = this.segmentsToString(segments);
      this.bump(); // !
      let tokens = "";
      if (this.at(TK_LPAREN)) {
        tokens = this.collectBalancedTokens(TK_LPAREN, TK_RPAREN);
      } else if (this.at(TK_LBRACKET)) {
        tokens = this.collectBalancedTokens(TK_LBRACKET, TK_RBRACKET);
      } else if (this.at(TK_LBRACE)) {
        tokens = this.collectBalancedTokens(TK_LBRACE, TK_RBRACE);
      }
      return new MacroCallExpr(macroName, tokens, this.spanFrom(lo));
    }

    // Struct literal: Path { field: value, ... }
    // Only in certain contexts (not after if/while condition, etc.)
    if (this.at(TK_LBRACE) && this.canBeStructLiteral()) {
      return this.parseStructLiteral(segments, lo);
    }

    // Simple path expression
    if (segments.length == 1 && !isAbsolute && segments[0].typeArgs.length == 0) {
      return new IdentExpr(segments[0].name, this.spanFrom(lo));
    }

    const pe = new PathExpr(this.spanFrom(lo));
    pe.segments = segments;
    pe.isAbsolute = isAbsolute;
    return pe;
  }

  private parseExprPathSegment(): PathSegment {
    const name = this.cur().text;
    const sp = this.span();
    this.bump();
    return new PathSegment(name, sp);
  }

  private segmentsToString(segs: Array<PathSegment>): string {
    let s = "";
    for (let i = 0; i < segs.length; i++) {
      if (i > 0) s += "::";
      s += segs[i].name;
    }
    return s;
  }

  private canBeStructLiteral(): bool {
    return !this.noStructLit;
  }

  private parseStructLiteral(segments: Array<PathSegment>, lo: Span): StructExpr {
    const se = new StructExpr(this.spanFrom(lo));
    se.path = segments;
    this.expect(TK_LBRACE);
    while (!this.at(TK_RBRACE) && !this.at(TK_EOF)) {
      // Rest: ..other
      if (this.at(TK_DOTDOT)) {
        this.bump();
        se.rest = this.parseExpr();
        break;
      }
      const fName = this.cur().text;
      const fSpan = this.span();
      this.bump();
      if (this.eat(TK_COLON)) {
        const val = this.parseExpr();
        se.fields.push(new StructFieldInit(fName, val, fSpan));
      } else {
        // Shorthand: { x } means { x: x }
        se.fields.push(new StructFieldInit(fName, new IdentExpr(fName, fSpan), fSpan));
      }
      if (!this.eat(TK_COMMA)) break;
    }
    this.expect(TK_RBRACE);
    return se;
  }

  // ── Ref expression ──────────────────────────────────────────────────────

  private parseRefExpr(lo: Span): RefExpr {
    this.bump(); // &
    const isMut = this.eat(TK_MUT);
    const operand = this.parseExprBP(100);
    return new RefExpr(operand, isMut, this.spanFrom(lo));
  }

  // ── Block ───────────────────────────────────────────────────────────────

  parseBlock(): BlockExpr {
    const lo = this.span();
    this.expect(TK_LBRACE);
    const block = new BlockExpr(lo);

    while (!this.at(TK_RBRACE) && !this.at(TK_EOF)) {
      // Inner attributes
      if (this.at(TK_HASH) && this.peek().kind == TK_NOT) {
        this.parseInnerAttribute(); // skip for now
        continue;
      }

      // Let statement
      if (this.at(TK_LET)) {
        block.stmts.push(this.parseLetStmt());
        continue;
      }

      // Item in block
      if (this.isItemStart()) {
        const item = this.parseItem();
        if (item != null) {
          block.stmts.push(new ItemStmt(item!, item!.span));
          continue;
        }
      }

      // Expression (possibly with semicolon)
      const expr = this.parseExpr();
      if (this.eat(TK_SEMI)) {
        block.stmts.push(new ExprStmt(expr, true, expr.span));
      } else if (this.at(TK_RBRACE)) {
        // Last expression without semicolon — tail expression
        block.tailExpr = expr;
      } else {
        // Expression without semicolon but not at end — treat as stmt
        block.stmts.push(new ExprStmt(expr, false, expr.span));
      }
    }
    this.expect(TK_RBRACE);
    block.span = this.spanFrom(lo);
    return block;
  }

  private isItemStart(): bool {
    const k = this.cur().kind;
    if (k == TK_FN || k == TK_STRUCT || k == TK_ENUM || k == TK_IMPL ||
        k == TK_TRAIT || k == TK_MOD || k == TK_USE || k == TK_TYPE ||
        k == TK_CONST || k == TK_STATIC || k == TK_EXTERN || k == TK_UNSAFE ||
        k == TK_ASYNC || k == TK_PUB) return true;
    if (k == TK_HASH) return true;
    return false;
  }

  // ── Let statement ───────────────────────────────────────────────────────

  private parseLetStmt(): LetStmt {
    const lo = this.span();
    this.expect(TK_LET);
    const isMut = this.eat(TK_MUT);
    const pat = this.parsePattern();
    const ls = new LetStmt(pat, lo);
    ls.isMut = isMut;
    if (this.eat(TK_COLON)) {
      ls.ty = this.parseType();
    }
    if (this.eat(TK_EQ)) {
      ls.init = this.parseExpr();
    }
    this.expect(TK_SEMI);
    ls.span = this.spanFrom(lo);
    return ls;
  }

  // ── If expression ───────────────────────────────────────────────────────

  private parseIfExpr(): ExprNode {
    const lo = this.span();
    this.expect(TK_IF);

    // if let
    if (this.at(TK_LET)) {
      this.bump();
      const pat = this.parsePattern();
      this.expect(TK_EQ);
      const scrutinee = this.parseExprNoStruct();
      const thenBlock = this.parseBlock();
      const e = new IfLetExpr(pat, scrutinee, thenBlock, this.spanFrom(lo));
      if (this.eat(TK_ELSE)) {
        if (this.at(TK_IF)) e.elseExpr = this.parseIfExpr();
        else e.elseExpr = this.parseBlock();
      }
      return e;
    }

    const cond = this.parseExprNoStruct();
    const thenBlock = this.parseBlock();
    const e = new IfExpr(cond, thenBlock, this.spanFrom(lo));
    if (this.eat(TK_ELSE)) {
      if (this.at(TK_IF)) e.elseExpr = this.parseIfExpr();
      else e.elseExpr = this.parseBlock();
    }
    return e;
  }

  // Parse expression without struct literals (for if/while/for/match conditions)
  private parseExprNoStruct(): ExprNode {
    const prev = this.noStructLit;
    this.noStructLit = true;
    const expr = this.parseExpr();
    this.noStructLit = prev;
    return expr;
  }

  // ── Match expression ────────────────────────────────────────────────────

  private parseMatchExpr(): MatchExpr {
    const lo = this.span();
    this.expect(TK_MATCH);
    const scrutinee = this.parseExprNoStruct();
    this.expect(TK_LBRACE);
    const m = new MatchExpr(scrutinee, this.spanFrom(lo));
    while (!this.at(TK_RBRACE) && !this.at(TK_EOF)) {
      const armLo = this.span();
      const pat = this.parsePattern();
      let guard: ExprNode | null = null;
      if (this.eat(TK_IF)) {
        guard = this.parseExprNoStruct();
      }
      this.expect(TK_FATARROW);
      const body = this.parseExpr();
      const arm = new MatchArm(pat, body, this.spanFrom(armLo));
      arm.guard = guard;
      m.arms.push(arm);
      this.eat(TK_COMMA); // optional trailing comma
    }
    this.expect(TK_RBRACE);
    m.span = this.spanFrom(lo);
    return m;
  }

  // ── Loop expressions ────────────────────────────────────────────────────

  private parseLoopExpr(): LoopExpr {
    const lo = this.span();
    this.expect(TK_LOOP);
    const body = this.parseBlock();
    return new LoopExpr(body, this.spanFrom(lo));
  }

  private parseWhileExpr(): ExprNode {
    const lo = this.span();
    this.expect(TK_WHILE);

    // while let
    if (this.at(TK_LET)) {
      this.bump();
      const pat = this.parsePattern();
      this.expect(TK_EQ);
      const scrutinee = this.parseExprNoStruct();
      const body = this.parseBlock();
      return new WhileLetExpr(pat, scrutinee, body, this.spanFrom(lo));
    }

    const cond = this.parseExprNoStruct();
    const body = this.parseBlock();
    return new WhileExpr(cond, body, this.spanFrom(lo));
  }

  private parseForExpr(): ForExpr {
    const lo = this.span();
    this.expect(TK_FOR);
    const pat = this.parsePattern();
    this.expect(TK_IN);
    const iter = this.parseExprNoStruct();
    const body = this.parseBlock();
    return new ForExpr(pat, iter, body, this.spanFrom(lo));
  }

  // ── Labeled expression ──────────────────────────────────────────────────

  private parseLabeledExpr(lo: Span): ExprNode {
    const label = this.cur().text;
    this.bump(); // lifetime
    this.expect(TK_COLON);
    if (this.at(TK_LOOP)) {
      const e = this.parseLoopExpr();
      e.label = label;
      return e;
    }
    if (this.at(TK_WHILE)) {
      const e = this.parseWhileExpr();
      if (e instanceof WhileExpr) (e as WhileExpr).label = label;
      if (e instanceof WhileLetExpr) (e as WhileLetExpr).label = label;
      return e;
    }
    if (this.at(TK_FOR)) {
      const e = this.parseForExpr();
      e.label = label;
      return e;
    }
    this.err("expected loop after label");
    return new LitExpr(LIT_INT, lo);
  }

  // ── Closure ─────────────────────────────────────────────────────────────

  private parseClosureExpr(lo: Span): ClosureExpr {
    const isMove = this.eat(TK_MOVE);
    const params = new Array<ClosureParam>();

    if (this.eat(TK_OROR)) {
      // ||  — empty params
    } else {
      this.expect(TK_OR);
      while (!this.at(TK_OR) && !this.at(TK_EOF)) {
        const pLo = this.span();
        const pat = this.parseSinglePattern();
        const cp = new ClosureParam(pat, pLo);
        if (this.eat(TK_COLON)) cp.ty = this.parseType();
        params.push(cp);
        if (!this.eat(TK_COMMA)) break;
      }
      this.expect(TK_OR);
    }

    let retType: TypeNode | null = null;
    if (this.eat(TK_RARROW)) retType = this.parseType();

    const body = this.at(TK_LBRACE) ? this.parseBlock() as ExprNode : this.parseExpr();
    const cl = new ClosureExpr(body, this.spanFrom(lo));
    cl.params = params;
    cl.retType = retType;
    cl.isMove = isMove;
    return cl;
  }

  // ── Tuple / paren ───────────────────────────────────────────────────────

  private parseTupleOrParenExpr(lo: Span): ExprNode {
    this.bump(); // (
    if (this.at(TK_RPAREN)) {
      this.bump();
      const te = new TupleExpr(this.spanFrom(lo));
      return te; // unit ()
    }
    const first = this.parseExpr();
    if (this.at(TK_RPAREN)) {
      this.bump();
      return new ParenExpr(first, this.spanFrom(lo));
    }
    // Tuple
    const te = new TupleExpr(this.spanFrom(lo));
    te.elems.push(first);
    while (this.eat(TK_COMMA)) {
      if (this.at(TK_RPAREN)) break;
      te.elems.push(this.parseExpr());
    }
    this.expect(TK_RPAREN);
    return te;
  }

  // ── Array ───────────────────────────────────────────────────────────────

  private parseArrayExpr(lo: Span): ArrayExpr {
    this.bump(); // [
    const ae = new ArrayExpr(this.spanFrom(lo));
    if (this.at(TK_RBRACKET)) { this.bump(); return ae; }

    const first = this.parseExpr();
    if (this.eat(TK_SEMI)) {
      // Repeat: [expr; count]
      ae.repeatValue = first;
      ae.repeatCount = this.parseExpr();
      this.expect(TK_RBRACKET);
      return ae;
    }
    ae.elems.push(first);
    while (this.eat(TK_COMMA)) {
      if (this.at(TK_RBRACKET)) break;
      ae.elems.push(this.parseExpr());
    }
    this.expect(TK_RBRACKET);
    return ae;
  }

  // ── Operator binding powers ─────────────────────────────────────────────

  private infixBP(tk: i32): i32 {
    switch (tk) {
      case TK_OROR:    return 3;
      case TK_ANDAND:  return 4;
      case TK_EQEQ: case TK_NE: case TK_LT: case TK_GT: case TK_LE: case TK_GE: return 5;
      case TK_OR:      return 6;
      case TK_CARET:   return 7;
      case TK_AND:     return 8;
      case TK_SHL: case TK_SHR: return 9;
      case TK_PLUS: case TK_MINUS: return 10;
      case TK_STAR: case TK_SLASH: case TK_PERCENT: return 11;
      default: return -1;
    }
  }

  private infixOp(tk: i32): i32 {
    switch (tk) {
      case TK_PLUS:    return BOP_ADD;
      case TK_MINUS:   return BOP_SUB;
      case TK_STAR:    return BOP_MUL;
      case TK_SLASH:   return BOP_DIV;
      case TK_PERCENT: return BOP_REM;
      case TK_AND:     return BOP_BITAND;
      case TK_OR:      return BOP_BITOR;
      case TK_CARET:   return BOP_BITXOR;
      case TK_SHL:     return BOP_SHL;
      case TK_SHR:     return BOP_SHR;
      case TK_ANDAND:  return BOP_AND;
      case TK_OROR:    return BOP_OR;
      case TK_EQEQ:    return BOP_EQ;
      case TK_NE:      return BOP_NE;
      case TK_LT:      return BOP_LT;
      case TK_GT:      return BOP_GT;
      case TK_LE:      return BOP_LE;
      case TK_GE:      return BOP_GE;
      default: return -1;
    }
  }

  private assignOpBP(tk: i32): i32 {
    switch (tk) {
      case TK_PLUSEQ:    return BOP_ADD;
      case TK_MINUSEQ:   return BOP_SUB;
      case TK_STAREQ:    return BOP_MUL;
      case TK_SLASHEQ:   return BOP_DIV;
      case TK_PERCENTEQ: return BOP_REM;
      case TK_ANDEQ:     return BOP_BITAND;
      case TK_OREQ:      return BOP_BITOR;
      case TK_CARETEQ:   return BOP_BITXOR;
      case TK_SHLEQ:     return BOP_SHL;
      case TK_SHREQ:     return BOP_SHR;
      default: return -1;
    }
  }

  // ══════════════════════════════════════════════════════════════════════════
  // ── PATTERNS ──────────────────────────────────────────────────────────────
  // ══════════════════════════════════════════════════════════════════════════

  parsePattern(): PatNode {
    let pat = this.parseSinglePattern();

    // Or-pattern: pat | pat
    if (this.at(TK_OR)) {
      const orPat = new OrPat(pat.span);
      orPat.pats.push(pat);
      while (this.eat(TK_OR)) {
        orPat.pats.push(this.parseSinglePattern());
      }
      pat = orPat;
    }
    return pat;
  }

  private parseSinglePattern(): PatNode {
    const lo = this.span();

    // Wildcard: _
    if (this.at(TK_UNDERSCORE)) {
      this.bump();
      return new WildcardPat(this.spanFrom(lo));
    }

    // Reference pattern: &pat, &mut pat
    if (this.at(TK_AND)) {
      this.bump();
      const isMut = this.eat(TK_MUT);
      const inner = this.parseSinglePattern();
      return new RefPat(inner, isMut, this.spanFrom(lo));
    }

    // Tuple pattern: (pat, pat)
    if (this.at(TK_LPAREN)) {
      return this.parseTuplePattern(lo);
    }

    // Slice pattern: [pat, pat]
    if (this.at(TK_LBRACKET)) {
      return this.parseSlicePattern(lo);
    }

    // Literal patterns: numbers, strings, booleans
    if (this.at(TK_INT_LIT) || this.at(TK_FLOAT_LIT) || this.at(TK_STR_LIT) ||
        this.at(TK_CHAR_LIT) || this.at(TK_BYTE_LIT) || this.at(TK_TRUE) || this.at(TK_FALSE)) {
      return this.parseLitPattern(lo);
    }

    // Negative literal: -42
    if (this.at(TK_MINUS) && (this.peek().kind == TK_INT_LIT || this.peek().kind == TK_FLOAT_LIT)) {
      this.bump();
      const lp = this.parseLitPattern(lo);
      if (lp instanceof LitPat) {
        (lp as LitPat).isNeg = true;
      } else if (lp instanceof RangePat) {
        // -7..=5: the minus applies to the lo bound
        const rp = lp as RangePat;
        if (rp.lo != null && rp.lo! instanceof LitPat) {
          (rp.lo! as LitPat).isNeg = true;
        }
      }
      return lp;
    }

    // ref pat, mut pat
    if (this.at(TK_REF)) {
      this.bump();
      const isMut = this.eat(TK_MUT);
      const name = this.cur().text;
      this.bump();
      const ip = new IdentPat(name, this.spanFrom(lo));
      ip.isRef = true;
      ip.isMut = isMut;
      return ip;
    }
    if (this.at(TK_MUT)) {
      this.bump();
      const name = this.cur().text;
      this.bump();
      const ip = new IdentPat(name, this.spanFrom(lo));
      ip.isMut = true;
      // @ binding
      if (this.eat(TK_AT)) ip.binding = this.parseSinglePattern();
      return ip;
    }

    // Path-based patterns: Enum::Variant, Struct { ... }, TupleStruct(...)
    if (this.at(TK_IDENT) || this.at(TK_SELF_UPPER) || this.at(TK_CRATE) || this.at(TK_SUPER) || this.at(TK_COLONCOLON)) {
      return this.parsePathPattern(lo);
    }

    // Range start with ..
    if (this.at(TK_DOTDOT)) {
      this.bump();
      return new WildcardPat(this.spanFrom(lo)); // .. rest pattern
    }

    this.err("expected pattern");
    this.bump();
    return new WildcardPat(this.spanFrom(lo));
  }

  private parseLitPattern(lo: Span): PatNode {
    const expr = this.parseAtomExpr(lo);
    const lp = new LitPat(expr, this.spanFrom(lo));

    // Range patterns: 0..=9, 'a'..='z'
    if (this.at(TK_DOTDOTEQ) || this.at(TK_DOTDOT)) {
      const inclusive = this.at(TK_DOTDOTEQ);
      this.bump();
      // Handle negative hi bound: -101i8
      let hiNeg = false;
      if (this.at(TK_MINUS) && (this.peek().kind == TK_INT_LIT || this.peek().kind == TK_FLOAT_LIT)) {
        hiNeg = true;
        this.bump();
      }
      const hiExpr = this.parseAtomExpr(this.span());
      const rp = new RangePat(this.spanFrom(lo));
      rp.lo = lp;
      const hiPat = new LitPat(hiExpr, hiExpr.span);
      if (hiNeg) hiPat.isNeg = true;
      rp.hi = hiPat;
      rp.inclusive = inclusive;
      return rp;
    }

    return lp;
  }

  private parseTuplePattern(lo: Span): TuplePat {
    this.bump(); // (
    const tp = new TuplePat(lo);
    while (!this.at(TK_RPAREN) && !this.at(TK_EOF)) {
      tp.elems.push(this.parsePattern());
      if (!this.eat(TK_COMMA)) break;
    }
    this.expect(TK_RPAREN);
    tp.span = this.spanFrom(lo);
    return tp;
  }

  private parseSlicePattern(lo: Span): SlicePat {
    this.bump(); // [
    const sp = new SlicePat(lo);
    while (!this.at(TK_RBRACKET) && !this.at(TK_EOF)) {
      sp.elems.push(this.parsePattern());
      if (!this.eat(TK_COMMA)) break;
    }
    this.expect(TK_RBRACKET);
    sp.span = this.spanFrom(lo);
    return sp;
  }

  private parsePathPattern(lo: Span): PatNode {
    const segments = new Array<PathSegment>();
    if (this.eat(TK_COLONCOLON)) { /* absolute path */ }

    segments.push(new PathSegment(this.cur().text, this.span()));
    this.bump();
    while (this.eat(TK_COLONCOLON)) {
      segments.push(new PathSegment(this.cur().text, this.span()));
      this.bump();
    }

    // Tuple struct pattern: Path(pat, pat)
    if (this.at(TK_LPAREN)) {
      this.bump();
      const tsp = new TupleStructPat(this.spanFrom(lo));
      tsp.path = segments;
      while (!this.at(TK_RPAREN) && !this.at(TK_EOF)) {
        tsp.elems.push(this.parsePattern());
        if (!this.eat(TK_COMMA)) break;
      }
      this.expect(TK_RPAREN);
      return tsp;
    }

    // Struct pattern: Path { field: pat, ... }
    if (this.at(TK_LBRACE)) {
      this.bump();
      const sp = new StructPat(this.spanFrom(lo));
      sp.path = segments;
      while (!this.at(TK_RBRACE) && !this.at(TK_EOF)) {
        if (this.at(TK_DOTDOT)) {
          sp.hasRest = true;
          this.bump();
          break;
        }
        // Handle ref/ref mut/mut modifiers before field name
        let fIsRef = false;
        let fIsMut = false;
        if (this.at(TK_REF)) {
          fIsRef = true;
          this.bump();
        }
        if (this.at(TK_MUT)) {
          fIsMut = true;
          this.bump();
        }
        const fName = this.cur().text;
        const fSpan = this.span();
        this.bump();
        if (this.eat(TK_COLON)) {
          const fPat = this.parsePattern();
          sp.fields.push(new StructFieldPat(fName, fPat, fSpan));
        } else {
          // Shorthand: { x } or { ref mut x } means { x: x }
          const ip = new IdentPat(fName, fSpan);
          ip.isRef = fIsRef;
          ip.isMut = fIsMut;
          sp.fields.push(new StructFieldPat(fName, ip, fSpan));
        }
        if (!this.eat(TK_COMMA)) break;
      }
      this.expect(TK_RBRACE);
      return sp;
    }

    // Simple identifier or path pattern
    if (segments.length == 1) {
      const ip = new IdentPat(segments[0].name, this.spanFrom(lo));
      // @ binding
      if (this.eat(TK_AT)) ip.binding = this.parseSinglePattern();
      return ip;
    }

    const pp = new PathPat(this.spanFrom(lo));
    pp.segments = segments;
    return pp;
  }
}

// ── Convenience ─────────────────────────────────────────────────────────────

export function parseSource(src: string, file: string): Crate {
  const lexer = new Lexer(src, file);
  const tokens = lexer.tokenize();
  const parser = new Parser(tokens, file);
  return parser.parseCrate();
}
