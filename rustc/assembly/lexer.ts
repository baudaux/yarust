// lexer.ts — Rust tokenizer. Produces a stream of Token from source text.

import {
  Token, Span, lookupKeyword,
  TK_EOF, TK_INT_LIT, TK_FLOAT_LIT, TK_STR_LIT, TK_RAW_STR_LIT,
  TK_BYTE_LIT, TK_BYTE_STR_LIT, TK_CHAR_LIT, TK_IDENT, TK_LIFETIME,
  TK_PLUS, TK_MINUS, TK_STAR, TK_SLASH, TK_PERCENT, TK_CARET,
  TK_NOT, TK_AND, TK_OR, TK_ANDAND, TK_OROR, TK_SHL, TK_SHR,
  TK_PLUSEQ, TK_MINUSEQ, TK_STAREQ, TK_SLASHEQ, TK_PERCENTEQ,
  TK_CARETEQ, TK_ANDEQ, TK_OREQ, TK_SHLEQ, TK_SHREQ,
  TK_EQ, TK_EQEQ, TK_NE, TK_GT, TK_LT, TK_GE, TK_LE,
  TK_AT, TK_UNDERSCORE, TK_DOT, TK_DOTDOT, TK_DOTDOTDOT, TK_DOTDOTEQ,
  TK_COMMA, TK_SEMI, TK_COLON, TK_COLONCOLON, TK_RARROW, TK_FATARROW,
  TK_HASH, TK_DOLLAR, TK_QUESTION, TK_TILDE,
  TK_LPAREN, TK_RPAREN, TK_LBRACE, TK_RBRACE, TK_LBRACKET, TK_RBRACKET,
  TK_TRUE, TK_FALSE,
} from "./token";

function isDigit(c: i32): bool { return c >= 48 && c <= 57; }
function isHexDigit(c: i32): bool {
  return (c >= 48 && c <= 57) || (c >= 65 && c <= 70) || (c >= 97 && c <= 102);
}
function isOctDigit(c: i32): bool { return c >= 48 && c <= 55; }
function isBinDigit(c: i32): bool { return c == 48 || c == 49; }
function isIdStart(c: i32): bool {
  return (c >= 65 && c <= 90) || (c >= 97 && c <= 122) || c == 95;
}
function isIdCont(c: i32): bool {
  return isIdStart(c) || isDigit(c);
}
function isWhitespace(c: i32): bool {
  return c == 32 || c == 9 || c == 10 || c == 13;
}

export class Lexer {
  src: string;
  file: string;
  pos: i32;
  len: i32;

  constructor(src: string, file: string) {
    this.src = src;
    this.file = file;
    this.pos = 0;
    this.len = src.length;
  }

  private ch(): i32 {
    return this.pos < this.len ? this.src.charCodeAt(this.pos) : -1;
  }

  private peek(offset: i32 = 1): i32 {
    const p = this.pos + offset;
    return p < this.len ? this.src.charCodeAt(p) : -1;
  }

  private advance(): void { this.pos++; }

  private mk(kind: i32, lo: i32): Token {
    const text = this.src.substring(lo, this.pos);
    return new Token(kind, text, new Span(this.file, lo, this.pos));
  }

  // Skip whitespace and comments
  private skipTrivia(): void {
    while (this.pos < this.len) {
      const c = this.ch();
      if (isWhitespace(c)) { this.advance(); continue; }
      // Line comment //
      if (c == 47 && this.peek() == 47) {
        // Skip until newline (but not doc comments for now — we skip all)
        while (this.pos < this.len && this.ch() != 10) this.advance();
        continue;
      }
      // Block comment /* ... */
      if (c == 47 && this.peek() == 42) {
        this.advance(); this.advance(); // skip /*
        let depth: i32 = 1;
        while (this.pos < this.len && depth > 0) {
          if (this.ch() == 47 && this.peek() == 42) { depth++; this.advance(); this.advance(); }
          else if (this.ch() == 42 && this.peek() == 47) { depth--; this.advance(); this.advance(); }
          else { this.advance(); }
        }
        continue;
      }
      break;
    }
  }

  next(): Token {
    this.skipTrivia();
    if (this.pos >= this.len) return this.mk(TK_EOF, this.pos);

    const lo = this.pos;
    const c = this.ch();

    // ── Identifiers & keywords ──────────────────────────────────────
    if (isIdStart(c)) {
      return this.lexIdent(lo);
    }

    // ── Numeric literals ────────────────────────────────────────────
    if (isDigit(c)) {
      return this.lexNumber(lo);
    }

    // ── String literals ─────────────────────────────────────────────
    if (c == 34) { // "
      return this.lexString(lo);
    }

    // ── Char literals ───────────────────────────────────────────────
    if (c == 39) { // '
      return this.lexCharOrLifetime(lo);
    }

    // ── Byte / raw string prefixes ──────────────────────────────────
    if (c == 98) { // b
      if (this.peek() == 34) return this.lexByteString(lo);  // b"..."
      if (this.peek() == 39) return this.lexByteLiteral(lo); // b'x'
      if (this.peek() == 114 && this.pos + 2 < this.len) {   // br
        const c3 = this.src.charCodeAt(this.pos + 2);
        if (c3 == 34 || c3 == 35) return this.lexRawString(lo, true);
      }
      return this.lexIdent(lo);
    }
    if (c == 114 && this.peek() == 35) { // r#
      return this.lexRawString(lo, false);
    }
    if (c == 114 && this.peek() == 34) { // r"
      return this.lexRawString(lo, false);
    }

    // ── Punctuation & operators ─────────────────────────────────────
    return this.lexPunct(lo, c);
  }

  // Tokenize all at once
  tokenize(): Array<Token> {
    const tokens = new Array<Token>();
    while (true) {
      const t = this.next();
      tokens.push(t);
      if (t.kind == TK_EOF) break;
    }
    return tokens;
  }

  // ── Identifier / keyword ────────────────────────────────────────────────────

  private lexIdent(lo: i32): Token {
    while (this.pos < this.len && isIdCont(this.ch())) this.advance();
    const text = this.src.substring(lo, this.pos);

    // Check if it's a raw identifier r#ident
    // (handled upstream if 'r' prefix detected)

    const kw = lookupKeyword(text);
    if (kw == TK_TRUE || kw == TK_FALSE) {
      const t = this.mk(kw, lo);
      t.text = text;
      return t;
    }
    if (text == "_") return new Token(TK_UNDERSCORE, "_", new Span(this.file, lo, this.pos));
    const t = new Token(kw, text, new Span(this.file, lo, this.pos));
    return t;
  }

  // ── Number ──────────────────────────────────────────────────────────────────

  private lexNumber(lo: i32): Token {
    let isFloat = false;
    const c0 = this.ch();

    if (c0 == 48 && this.pos + 1 < this.len) { // 0
      const c1 = this.peek();
      if (c1 == 120 || c1 == 88) { // 0x
        this.advance(); this.advance();
        while (this.pos < this.len && (isHexDigit(this.ch()) || this.ch() == 95)) this.advance();
        return this.finishNumberSuffix(lo, isFloat);
      }
      if (c1 == 111 || c1 == 79) { // 0o
        this.advance(); this.advance();
        while (this.pos < this.len && (isOctDigit(this.ch()) || this.ch() == 95)) this.advance();
        return this.finishNumberSuffix(lo, isFloat);
      }
      if (c1 == 98 || c1 == 66) { // 0b
        this.advance(); this.advance();
        while (this.pos < this.len && (isBinDigit(this.ch()) || this.ch() == 95)) this.advance();
        return this.finishNumberSuffix(lo, isFloat);
      }
    }

    // Decimal
    while (this.pos < this.len && (isDigit(this.ch()) || this.ch() == 95)) this.advance();

    // Fractional part
    if (this.ch() == 46 && this.peek() != 46 && !isIdStart(this.peek())) {
      isFloat = true;
      this.advance(); // skip .
      while (this.pos < this.len && (isDigit(this.ch()) || this.ch() == 95)) this.advance();
    }

    // Exponent
    if (this.ch() == 101 || this.ch() == 69) { // e or E
      isFloat = true;
      this.advance();
      if (this.ch() == 43 || this.ch() == 45) this.advance(); // + or -
      while (this.pos < this.len && (isDigit(this.ch()) || this.ch() == 95)) this.advance();
    }

    return this.finishNumberSuffix(lo, isFloat);
  }

  private finishNumberSuffix(lo: i32, isFloat: bool): Token {
    let suffix = "";
    // Check for type suffix: i8, i16, i32, i64, i128, isize, u8, u16, u32, u64, u128, usize, f32, f64
    const suffStart = this.pos;
    if (this.pos < this.len && isIdStart(this.ch())) {
      while (this.pos < this.len && isIdCont(this.ch())) this.advance();
      suffix = this.src.substring(suffStart, this.pos);
      if (suffix == "f32" || suffix == "f64") isFloat = true;
    }

    const kind = isFloat ? TK_FLOAT_LIT : TK_INT_LIT;
    const t = this.mk(kind, lo);
    t.suffix = suffix;

    // Parse the numeric value (strip underscores)
    const numText = this.src.substring(lo, suffStart).replaceAll("_", "");
    if (isFloat) {
      t.floatVal = parseFloat(numText);
    } else {
      t.intVal = this.parseIntLiteral(numText);
    }
    return t;
  }

  private parseIntLiteral(s: string): i64 {
    if (s.length > 2) {
      const pfx = s.substring(0, 2);
      if (pfx == "0x" || pfx == "0X") return i64.parse(s.substring(2), 16);
      if (pfx == "0o" || pfx == "0O") return i64.parse(s.substring(2), 8);
      if (pfx == "0b" || pfx == "0B") return i64.parse(s.substring(2), 2);
    }
    return i64.parse(s);
  }

  // ── String literal ──────────────────────────────────────────────────────────

  private lexString(lo: i32): Token {
    this.advance(); // skip opening "
    while (this.pos < this.len) {
      const c = this.ch();
      if (c == 92) { this.advance(); this.advance(); continue; } // backslash escape
      if (c == 34) { this.advance(); break; } // closing "
      this.advance();
    }
    return this.mk(TK_STR_LIT, lo);
  }

  // ── Raw string literal ──────────────────────────────────────────────────────

  private lexRawString(lo: i32, isByte: bool): Token {
    if (isByte) this.advance(); // skip 'b'
    this.advance(); // skip 'r'
    let hashes: i32 = 0;
    while (this.ch() == 35) { hashes++; this.advance(); }
    if (this.ch() == 34) this.advance(); // skip opening "

    while (this.pos < this.len) {
      if (this.ch() == 34) {
        this.advance();
        let closeHashes: i32 = 0;
        while (closeHashes < hashes && this.ch() == 35) { closeHashes++; this.advance(); }
        if (closeHashes == hashes) break;
      } else {
        this.advance();
      }
    }
    return this.mk(isByte ? TK_BYTE_STR_LIT : TK_RAW_STR_LIT, lo);
  }

  // ── Char literal or lifetime ────────────────────────────────────────────────

  private lexCharOrLifetime(lo: i32): Token {
    this.advance(); // skip opening '

    // Check if this is a lifetime: 'a, 'static, '_
    if (this.pos < this.len && (isIdStart(this.ch()))) {
      const idLo = this.pos;
      while (this.pos < this.len && isIdCont(this.ch())) this.advance();
      // If not followed by closing ', it's a lifetime
      if (this.ch() != 39) {
        const t = this.mk(TK_LIFETIME, lo);
        t.text = this.src.substring(lo, this.pos);
        return t;
      }
      // Could be a char literal like 'a'
      // Check if exactly one char
      if (this.pos - idLo == 1) {
        this.advance(); // skip closing '
        return this.mk(TK_CHAR_LIT, lo);
      }
      // Multi-char without closing ' — lifetime
      const t = this.mk(TK_LIFETIME, lo);
      t.text = this.src.substring(lo, this.pos);
      return t;
    }

    // Escape sequence char literal
    if (this.ch() == 92) { // backslash
      this.advance(); // skip backslash
      if (this.ch() == 120) { // \x
        this.advance(); this.advance(); this.advance(); // \xNN
      } else if (this.ch() == 117) { // \u{...}
        this.advance(); // u
        if (this.ch() == 123) { // {
          this.advance();
          while (this.pos < this.len && this.ch() != 125) this.advance();
          this.advance(); // }
        }
      } else {
        this.advance(); // single escaped char: \n, \t, \0, etc.
      }
    } else {
      this.advance(); // the character
    }

    if (this.ch() == 39) this.advance(); // closing '
    return this.mk(TK_CHAR_LIT, lo);
  }

  // ── Byte literal ────────────────────────────────────────────────────────────

  private lexByteLiteral(lo: i32): Token {
    this.advance(); // skip 'b'
    this.advance(); // skip opening '
    if (this.ch() == 92) { // backslash
      this.advance(); this.advance();
    } else {
      this.advance();
    }
    if (this.ch() == 39) this.advance(); // closing '
    return this.mk(TK_BYTE_LIT, lo);
  }

  // ── Byte string literal ─────────────────────────────────────────────────────

  private lexByteString(lo: i32): Token {
    this.advance(); // skip 'b'
    this.advance(); // skip opening "
    while (this.pos < this.len) {
      const c = this.ch();
      if (c == 92) { this.advance(); this.advance(); continue; }
      if (c == 34) { this.advance(); break; }
      this.advance();
    }
    return this.mk(TK_BYTE_STR_LIT, lo);
  }

  // ── Punctuation ─────────────────────────────────────────────────────────────

  private lexPunct(lo: i32, c: i32): Token {
    this.advance();
    const c2 = this.ch();

    switch (c) {
      case 43: // +
        if (c2 == 61) { this.advance(); return this.mk(TK_PLUSEQ, lo); }
        return this.mk(TK_PLUS, lo);
      case 45: // -
        if (c2 == 62) { this.advance(); return this.mk(TK_RARROW, lo); }
        if (c2 == 61) { this.advance(); return this.mk(TK_MINUSEQ, lo); }
        return this.mk(TK_MINUS, lo);
      case 42: // *
        if (c2 == 61) { this.advance(); return this.mk(TK_STAREQ, lo); }
        return this.mk(TK_STAR, lo);
      case 47: // /
        if (c2 == 61) { this.advance(); return this.mk(TK_SLASHEQ, lo); }
        return this.mk(TK_SLASH, lo);
      case 37: // %
        if (c2 == 61) { this.advance(); return this.mk(TK_PERCENTEQ, lo); }
        return this.mk(TK_PERCENT, lo);
      case 94: // ^
        if (c2 == 61) { this.advance(); return this.mk(TK_CARETEQ, lo); }
        return this.mk(TK_CARET, lo);
      case 33: // !
        if (c2 == 61) { this.advance(); return this.mk(TK_NE, lo); }
        return this.mk(TK_NOT, lo);
      case 38: // &
        if (c2 == 38) { this.advance(); return this.mk(TK_ANDAND, lo); }
        if (c2 == 61) { this.advance(); return this.mk(TK_ANDEQ, lo); }
        return this.mk(TK_AND, lo);
      case 124: // |
        if (c2 == 124) { this.advance(); return this.mk(TK_OROR, lo); }
        if (c2 == 61) { this.advance(); return this.mk(TK_OREQ, lo); }
        return this.mk(TK_OR, lo);
      case 60: // <
        if (c2 == 60) {
          this.advance();
          if (this.ch() == 61) { this.advance(); return this.mk(TK_SHLEQ, lo); }
          return this.mk(TK_SHL, lo);
        }
        if (c2 == 61) { this.advance(); return this.mk(TK_LE, lo); }
        return this.mk(TK_LT, lo);
      case 62: // >
        if (c2 == 62) {
          this.advance();
          if (this.ch() == 61) { this.advance(); return this.mk(TK_SHREQ, lo); }
          return this.mk(TK_SHR, lo);
        }
        if (c2 == 61) { this.advance(); return this.mk(TK_GE, lo); }
        return this.mk(TK_GT, lo);
      case 61: // =
        if (c2 == 61) { this.advance(); return this.mk(TK_EQEQ, lo); }
        if (c2 == 62) { this.advance(); return this.mk(TK_FATARROW, lo); }
        return this.mk(TK_EQ, lo);
      case 46: // .
        if (c2 == 46) {
          this.advance();
          const c3 = this.ch();
          if (c3 == 46) { this.advance(); return this.mk(TK_DOTDOTDOT, lo); }
          if (c3 == 61) { this.advance(); return this.mk(TK_DOTDOTEQ, lo); }
          return this.mk(TK_DOTDOT, lo);
        }
        return this.mk(TK_DOT, lo);
      case 44: return this.mk(TK_COMMA, lo);
      case 59: return this.mk(TK_SEMI, lo);
      case 58: // :
        if (c2 == 58) { this.advance(); return this.mk(TK_COLONCOLON, lo); }
        return this.mk(TK_COLON, lo);
      case 35: return this.mk(TK_HASH, lo);
      case 36: return this.mk(TK_DOLLAR, lo);
      case 63: return this.mk(TK_QUESTION, lo);
      case 126: return this.mk(TK_TILDE, lo);
      case 64: return this.mk(TK_AT, lo);
      case 40: return this.mk(TK_LPAREN, lo);
      case 41: return this.mk(TK_RPAREN, lo);
      case 123: return this.mk(TK_LBRACE, lo);
      case 125: return this.mk(TK_RBRACE, lo);
      case 91: return this.mk(TK_LBRACKET, lo);
      case 93: return this.mk(TK_RBRACKET, lo);
      default:
        // Unknown character — emit as single-char ident for error recovery
        return this.mk(TK_EOF, lo);
    }
  }
}
