// token.ts — Rust token kinds and Span tracking.

// ── Token kinds ─────────────────────────────────────────────────────────────

export const TK_EOF          : i32 =  0;

// Literals
export const TK_INT_LIT      : i32 =  1; // 42, 0xFF, 0b1010, 0o77
export const TK_FLOAT_LIT    : i32 =  2; // 3.14, 1e10, 1.0f64
export const TK_STR_LIT      : i32 =  3; // "hello"
export const TK_RAW_STR_LIT  : i32 =  4; // r#"hello"#
export const TK_BYTE_LIT     : i32 =  5; // b'x'
export const TK_BYTE_STR_LIT : i32 =  6; // b"hello"
export const TK_CHAR_LIT     : i32 =  7; // 'x'
export const TK_BOOL_LIT     : i32 =  8; // true, false

// Identifiers & lifetimes
export const TK_IDENT        : i32 = 10;
export const TK_LIFETIME     : i32 = 11; // 'a

// Keywords — strict
export const TK_AS           : i32 = 20;
export const TK_ASYNC        : i32 = 21;
export const TK_AWAIT        : i32 = 22;
export const TK_BREAK        : i32 = 23;
export const TK_CONST        : i32 = 24;
export const TK_CONTINUE     : i32 = 25;
export const TK_CRATE        : i32 = 26;
export const TK_DYN          : i32 = 27;
export const TK_ELSE         : i32 = 28;
export const TK_ENUM         : i32 = 29;
export const TK_EXTERN       : i32 = 30;
export const TK_FN           : i32 = 31;
export const TK_FOR          : i32 = 32;
export const TK_IF           : i32 = 33;
export const TK_IMPL         : i32 = 34;
export const TK_IN           : i32 = 35;
export const TK_LET          : i32 = 36;
export const TK_LOOP         : i32 = 37;
export const TK_MATCH        : i32 = 38;
export const TK_MOD          : i32 = 39;
export const TK_MOVE         : i32 = 40;
export const TK_MUT          : i32 = 41;
export const TK_PUB          : i32 = 42;
export const TK_REF          : i32 = 43;
export const TK_RETURN       : i32 = 44;
export const TK_SELF_LOWER   : i32 = 45; // self
export const TK_SELF_UPPER   : i32 = 46; // Self
export const TK_STATIC       : i32 = 47;
export const TK_STRUCT       : i32 = 48;
export const TK_SUPER        : i32 = 49;
export const TK_TRAIT        : i32 = 50;
export const TK_TYPE         : i32 = 51;
export const TK_UNSAFE       : i32 = 52;
export const TK_USE          : i32 = 53;
export const TK_WHERE        : i32 = 54;
export const TK_WHILE        : i32 = 55;
export const TK_YIELD        : i32 = 56;
export const TK_TRUE         : i32 = 57;
export const TK_FALSE        : i32 = 58;

// Punctuation / operators
export const TK_PLUS         : i32 = 100; // +
export const TK_MINUS        : i32 = 101; // -
export const TK_STAR         : i32 = 102; // *
export const TK_SLASH        : i32 = 103; // /
export const TK_PERCENT      : i32 = 104; // %
export const TK_CARET        : i32 = 105; // ^
export const TK_NOT          : i32 = 106; // !
export const TK_AND          : i32 = 107; // &
export const TK_OR           : i32 = 108; // |
export const TK_ANDAND       : i32 = 109; // &&
export const TK_OROR         : i32 = 110; // ||
export const TK_SHL          : i32 = 111; // <<
export const TK_SHR          : i32 = 112; // >>
export const TK_PLUSEQ       : i32 = 113; // +=
export const TK_MINUSEQ      : i32 = 114; // -=
export const TK_STAREQ       : i32 = 115; // *=
export const TK_SLASHEQ      : i32 = 116; // /=
export const TK_PERCENTEQ    : i32 = 117; // %=
export const TK_CARETEQ      : i32 = 118; // ^=
export const TK_ANDEQ        : i32 = 119; // &=
export const TK_OREQ         : i32 = 120; // |=
export const TK_SHLEQ        : i32 = 121; // <<=
export const TK_SHREQ        : i32 = 122; // >>=
export const TK_EQ           : i32 = 123; // =
export const TK_EQEQ         : i32 = 124; // ==
export const TK_NE           : i32 = 125; // !=
export const TK_GT           : i32 = 126; // >
export const TK_LT           : i32 = 127; // <
export const TK_GE           : i32 = 128; // >=
export const TK_LE           : i32 = 129; // <=
export const TK_AT           : i32 = 130; // @
export const TK_UNDERSCORE   : i32 = 131; // _
export const TK_DOT          : i32 = 132; // .
export const TK_DOTDOT       : i32 = 133; // ..
export const TK_DOTDOTDOT    : i32 = 134; // ...
export const TK_DOTDOTEQ     : i32 = 135; // ..=
export const TK_COMMA        : i32 = 136; // ,
export const TK_SEMI         : i32 = 137; // ;
export const TK_COLON        : i32 = 138; // :
export const TK_COLONCOLON   : i32 = 139; // ::
export const TK_RARROW       : i32 = 140; // ->
export const TK_FATARROW     : i32 = 141; // =>
export const TK_HASH         : i32 = 142; // #
export const TK_DOLLAR       : i32 = 143; // $
export const TK_QUESTION     : i32 = 144; // ?
export const TK_TILDE        : i32 = 145; // ~

// Delimiters
export const TK_LPAREN       : i32 = 150; // (
export const TK_RPAREN       : i32 = 151; // )
export const TK_LBRACE       : i32 = 152; // {
export const TK_RBRACE       : i32 = 153; // }
export const TK_LBRACKET     : i32 = 154; // [
export const TK_RBRACKET     : i32 = 155; // ]

// ── Span ────────────────────────────────────────────────────────────────────

export class Span {
  file: string;
  lo: i32; // byte offset start
  hi: i32; // byte offset end
  constructor(file: string, lo: i32, hi: i32) {
    this.file = file; this.lo = lo; this.hi = hi;
  }
}

// ── Source map — byte offset to line:col ────────────────────────────────────

export class SourceMap {
  private sources: Map<string, string>;
  private lineStarts: Map<string, Array<i32>>;

  constructor() {
    this.sources = new Map<string, string>();
    this.lineStarts = new Map<string, Array<i32>>();
  }

  addSource(file: string, src: string): void {
    this.sources.set(file, src);
    const starts = new Array<i32>();
    starts.push(0); // line 1 starts at byte 0
    for (let i = 0; i < src.length; i++) {
      if (src.charCodeAt(i) == 10) { // '\n'
        starts.push(i + 1);
      }
    }
    this.lineStarts.set(file, starts);
  }

  lookup(file: string, offset: i32): string {
    if (!this.lineStarts.has(file)) return file + ":?";
    const starts = this.lineStarts.get(file);
    // Binary search for the line
    let lo: i32 = 0;
    let hi: i32 = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    const line = lo + 1; // 1-indexed
    const col = offset - starts[lo] + 1; // 1-indexed
    return file + ":" + line.toString() + ":" + col.toString();
  }

  getLine(file: string, offset: i32): string {
    if (!this.sources.has(file)) return "";
    const src = this.sources.get(file);
    if (!this.lineStarts.has(file)) return "";
    const starts = this.lineStarts.get(file);
    // Find line index
    let lo: i32 = 0;
    let hi: i32 = starts.length - 1;
    while (lo < hi) {
      const mid = (lo + hi + 1) >> 1;
      if (starts[mid] <= offset) lo = mid;
      else hi = mid - 1;
    }
    const lineStart = starts[lo];
    let lineEnd = src.length;
    if (lo + 1 < starts.length) lineEnd = starts[lo + 1] - 1;
    if (lineEnd > lineStart && src.charCodeAt(lineEnd - 1) == 13) lineEnd--; // strip \r
    return src.substring(lineStart, lineEnd);
  }

  formatError(category: string, message: string, span: Span): string {
    const loc = this.lookup(span.file, span.lo);
    const line = this.getLine(span.file, span.lo);
    let out = "error[" + category + "]: " + loc + ": " + message;
    if (line != "") {
      out += "\n  |\n  | " + line + "\n  |";
    }
    return out;
  }
}

// ── Token ───────────────────────────────────────────────────────────────────

export class Token {
  kind: i32;
  text: string;
  span: Span;

  // For numeric literals: parsed suffix type (e.g. "i32", "u64", "f32", "")
  suffix: string;
  // For int literals: parsed value
  intVal: i64;
  // For float literals: parsed value
  floatVal: f64;

  constructor(kind: i32, text: string, span: Span) {
    this.kind = kind;
    this.text = text;
    this.span = span;
    this.suffix = "";
    this.intVal = 0;
    this.floatVal = 0.0;
  }
}

// ── Keyword lookup ──────────────────────────────────────────────────────────

const _kwMap = new Map<string, i32>();

function _initKw(): void {
  _kwMap.set("as",       TK_AS);
  _kwMap.set("async",    TK_ASYNC);
  _kwMap.set("await",    TK_AWAIT);
  _kwMap.set("break",    TK_BREAK);
  _kwMap.set("const",    TK_CONST);
  _kwMap.set("continue", TK_CONTINUE);
  _kwMap.set("crate",    TK_CRATE);
  _kwMap.set("dyn",      TK_DYN);
  _kwMap.set("else",     TK_ELSE);
  _kwMap.set("enum",     TK_ENUM);
  _kwMap.set("extern",   TK_EXTERN);
  _kwMap.set("fn",       TK_FN);
  _kwMap.set("for",      TK_FOR);
  _kwMap.set("if",       TK_IF);
  _kwMap.set("impl",     TK_IMPL);
  _kwMap.set("in",       TK_IN);
  _kwMap.set("let",      TK_LET);
  _kwMap.set("loop",     TK_LOOP);
  _kwMap.set("match",    TK_MATCH);
  _kwMap.set("mod",      TK_MOD);
  _kwMap.set("move",     TK_MOVE);
  _kwMap.set("mut",      TK_MUT);
  _kwMap.set("pub",      TK_PUB);
  _kwMap.set("ref",      TK_REF);
  _kwMap.set("return",   TK_RETURN);
  _kwMap.set("self",     TK_SELF_LOWER);
  _kwMap.set("Self",     TK_SELF_UPPER);
  _kwMap.set("static",   TK_STATIC);
  _kwMap.set("struct",   TK_STRUCT);
  _kwMap.set("super",    TK_SUPER);
  _kwMap.set("trait",    TK_TRAIT);
  _kwMap.set("type",     TK_TYPE);
  _kwMap.set("unsafe",   TK_UNSAFE);
  _kwMap.set("use",      TK_USE);
  _kwMap.set("where",    TK_WHERE);
  _kwMap.set("while",    TK_WHILE);
  _kwMap.set("yield",    TK_YIELD);
  _kwMap.set("true",     TK_TRUE);
  _kwMap.set("false",    TK_FALSE);
}

let _kwInited = false;

export function lookupKeyword(name: string): i32 {
  if (!_kwInited) { _initKw(); _kwInited = true; }
  if (_kwMap.has(name)) return _kwMap.get(name);
  return TK_IDENT;
}

// ── Token kind name (for diagnostics) ───────────────────────────────────────

export function tokenKindName(k: i32): string {
  switch (k) {
    case TK_EOF:          return "EOF";
    case TK_INT_LIT:      return "integer literal";
    case TK_FLOAT_LIT:    return "float literal";
    case TK_STR_LIT:      return "string literal";
    case TK_RAW_STR_LIT:  return "raw string literal";
    case TK_BYTE_LIT:     return "byte literal";
    case TK_BYTE_STR_LIT: return "byte string literal";
    case TK_CHAR_LIT:     return "char literal";
    case TK_BOOL_LIT:     return "bool literal";
    case TK_IDENT:        return "identifier";
    case TK_LIFETIME:     return "lifetime";
    case TK_PLUS:         return "+";
    case TK_MINUS:        return "-";
    case TK_STAR:         return "*";
    case TK_SLASH:        return "/";
    case TK_PERCENT:      return "%";
    case TK_CARET:        return "^";
    case TK_NOT:          return "!";
    case TK_AND:          return "&";
    case TK_OR:           return "|";
    case TK_ANDAND:       return "&&";
    case TK_OROR:         return "||";
    case TK_SHL:          return "<<";
    case TK_SHR:          return ">>";
    case TK_EQ:           return "=";
    case TK_EQEQ:        return "==";
    case TK_NE:           return "!=";
    case TK_GT:           return ">";
    case TK_LT:           return "<";
    case TK_GE:           return ">=";
    case TK_LE:           return "<=";
    case TK_RARROW:       return "->";
    case TK_FATARROW:     return "=>";
    case TK_DOT:          return ".";
    case TK_DOTDOT:       return "..";
    case TK_DOTDOTDOT:    return "...";
    case TK_DOTDOTEQ:     return "..=";
    case TK_COMMA:        return ",";
    case TK_SEMI:         return ";";
    case TK_COLON:        return ":";
    case TK_COLONCOLON:   return "::";
    case TK_HASH:         return "#";
    case TK_DOLLAR:       return "$";
    case TK_QUESTION:     return "?";
    case TK_LPAREN:       return "(";
    case TK_RPAREN:       return ")";
    case TK_LBRACE:       return "{";
    case TK_RBRACE:       return "}";
    case TK_LBRACKET:     return "[";
    case TK_RBRACKET:     return "]";
    case TK_UNDERSCORE:   return "_";
    default: {
      if (k >= TK_AS && k <= TK_FALSE) return "keyword";
      return "unknown";
    }
  }
}
