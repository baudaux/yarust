# exa/rust — Rust Compiler & Cargo in WebAssembly

A Rust compiler (`rustc`) and package manager (`cargo`) written in AssemblyScript, targeting WebAssembly (WASI). The compiler reads `.rs` source files and emits `.wasm` binaries — entirely from within a WebAssembly sandbox.

## Features

### Compiler (`rustc`)
- **Full Rust syntax**: functions, structs, enums, traits, impls, generics, closures, pattern matching
- **All primitive types**: `i8`–`i64`, `u8`–`u64`, `f32`, `f64`, `bool`, `char`, `isize`, `usize`
- **Ownership & borrowing**: move semantics, `Copy`/`Drop` traits, `&T` and `&mut T` references
- **NLL borrow checker**: Polonius-style origin tracking, two-phase borrows, field-level moves
- **Lifetime checking**: explicit lifetime annotations, variance enforcement, dangling reference detection
- **Standard types**: `String`, `Vec<T>`, `HashMap<K,V>`, `Option<T>`, `Result<T,E>`, `Box<T>`
- **Function pointers**: `fn(T) -> U` params, `call_indirect`, function table, higher-order functions
- **Intrinsics**: `std::mem::size_of::<T>()`, `std::mem::transmute`, `i32::to_string()`
- **Trait qualified calls**: `Add::add(&x, &y)`, `Sub::sub`, `Mul::mul`, `Div::div`, `Rem::rem`
- **Multi-file modules**: `mod foo;` loads from `foo.rs` or `foo/mod.rs`
- **Formatted output**: `println!`, `print!`, `eprintln!` with `{}` placeholders for all types
- **Literals**: decimal, hex (`0xFF`), binary (`0b1010`), octal (`0o77`), underscore separators, float exponents
- **UTF-8 strings**: full Unicode support including `\xNN` and `\u{NNNN}` escapes, byte strings `b"..."`
- **Error reporting**: source-location diagnostics with file, line, column, and code snippets

### Cargo
- **TOML parser**: reads `Cargo.toml` with `[package]`, `[dependencies]`, nested tables
- **`cargo build`**: compiles `src/main.rs` to `target/debug/<name>.wasm`
- **`cargo new`** / **`cargo init`**: project scaffolding
- **Full WASI P2 component**: direct `wasi:http`, `wasi:filesystem`, `wasi:cli` imports — no preview1 adapter
- **HTTP fetch with redirects**: downloads `.crate` files from crates.io via native `wasi:http`
- **`cargo fetch`**: downloads dependencies from the registry

### Test suite
- **271 tests** covering arithmetic, control flow, closures, generics, borrow checking, lifetime errors, structs, enums, traits, pattern matching, modules, function pointers, intrinsics, and more

## Prerequisites

- [Node.js](https://nodejs.org/) (v18+)
- [wasmtime](https://wasmtime.dev/) (v20+)
- [wasm-tools](https://github.com/bytecodealliance/wasm-tools) (optional, for WASIP2)

## Getting Started

```bash
git clone <repo-url> exa-rust
cd exa-rust
```

### Install dependencies

```bash
cd rustc && npm install && cd ..
cd cargo && npm install && cd ..
```

### Build everything

```bash
# Build both rustc and cargo + WASIP2 component (release)
bash build.sh

# Or build individually
cd rustc && npm run build      # builds rustc/dist/rustc.wasm
cd cargo && npm run build      # builds cargo/dist/cargo.wasm (WASIP1)
cd cargo && npm run build:p2   # builds cargo.wasm + cargo.component.wasm (WASIP2)
```

The build produces:
- `rustc/dist/rustc.wasm` — the standalone compiler (WASIP1)
- `cargo/dist/cargo.wasm` — the package manager core module (raw WASM with direct WASI P2 imports)
- `cargo/dist/cargo.component.wasm` — cargo as a self-contained WASIP2 component (requires `wasm-tools`)

> **Note:** `cargo.wasm` embeds the full rustc compiler pipeline — it does **not** depend on `rustc.wasm` at runtime. Building cargo compiles all of rustc's AssemblyScript sources into a single WASM module.
>
> **No adapter needed.** Cargo uses direct WASI Preview 2 imports via `@external` decorators — no `wasi_snapshot_preview1` adapter and no separate fetch adapter. HTTP is built in.

## Usage

### Compile a Rust file directly

```bash
# Compile
wasmtime --dir . rustc/dist/rustc.wasm hello.rs -o hello.wasm

# Run
wasmtime hello.wasm
```

### Use Cargo (WASIP2 component)

```bash
# Create a new project
wasmtime --wasi http --dir . cargo/dist/cargo.component.wasm new myproject

# Build it
cd myproject
wasmtime --wasi http --dir . ../cargo/dist/cargo.component.wasm build

# Fetch dependencies from crates.io
wasmtime --wasi http --dir . ../cargo/dist/cargo.component.wasm fetch

# Run the output
wasmtime target/debug/myproject.wasm
```

### Example

Create `hello.rs`:

```rust
fn main() {
    let name = "world";
    println!("Hello, {}!", name);

    let nums = vec![1, 2, 3, 4, 5];
    let sum: i32 = 0;
    for n in &nums {
        sum += *n;
    }
    println!("Sum: {}", sum);
}
```

```bash
wasmtime --dir . rustc/dist/rustc.wasm hello.rs -o hello.wasm
wasmtime hello.wasm
# Hello, world!
# Sum: 15
```

### Run the test suite

```bash
# All tests
bash test.sh

# A specific test
bash test.sh hello
bash test.sh f64_arith
```

## Project Structure

```
exa-rust/
├── rustc/                    # Rust compiler
│   ├── assembly/             # AssemblyScript source (14 files)
│   │   ├── index.ts          # Entry point (WASI CLI)
│   │   ├── compile.ts        # Reusable compiler pipeline entry
│   │   ├── lexer.ts          # Tokenizer
│   │   ├── token.ts          # Token definitions & source map
│   │   ├── parser.ts         # Parser → AST
│   │   ├── ast.ts            # AST node definitions
│   │   ├── types.ts          # Type system
│   │   ├── resolve.ts        # Name resolution
│   │   ├── regions.ts        # Lifetime checking
│   │   ├── mir_build.ts      # AST → MIR lowering
│   │   ├── mir.ts            # MIR data structures
│   │   ├── nll.ts            # NLL borrow checker
│   │   ├── codegen.ts        # WASM code generation
│   │   └── wasm.ts           # WASM binary builder
│   └── dist/                 # Build output
├── cargo/                    # Package manager (WASI P2)
│   ├── assembly/
│   │   ├── index.ts          # Entry point (embeds rustc, direct WASI P2 + HTTP)
│   │   ├── toml.ts           # TOML parser
│   │   └── decompress.ts     # .crate decompression (gzip + tar)
│   ├── wit/                  # WIT world (CLI, filesystem, HTTP imports)
│   └── dist/                 # Build output
├── tests/                    # Test suite (271 .rs files)
├── build.sh                  # Build rustc + cargo
├── test.sh                   # Test runner
└── TODO.md                   # Roadmap
```

## Compiler Pipeline

```
source.rs → Lexer → Parser → AST
                                ↓
                            Resolver (name resolution, type checking)
                                ↓
                            LifetimeChecker (explicit lifetimes, variance)
                                ↓
                            MIR Builder (control flow graph, borrow events)
                                ↓
                            NLL Checker (Polonius origins, move tracking)
                                ↓
                            Codegen → WASM binary
```

## Supported Rust Features

| Category | Features |
|---|---|
| **Types** | `i8`–`i64`, `u8`–`u64`, `f32`, `f64`, `bool`, `char`, `&str`, `String` |
| **Collections** | `Vec<T>`, `HashMap<K,V>`, arrays, tuples, slices |
| **Ownership** | move semantics, `Copy`, `Clone`, `Drop`, `Box<T>`, `#[derive(Debug, Clone, Copy)]` |
| **References** | `&T`, `&mut T`, `*const T`, `*mut T`, reborrowing, two-phase borrows |
| **Lifetimes** | `'a` annotations, elision, `where` bounds, variance |
| **Control flow** | `if`/`else`, `loop`, `while`, `while let`, `for`, `match`, `if let`, `break` with values |
| **Functions** | closures, higher-order functions, `fn(T)->U` pointers, `call_indirect`, recursion, mutual recursion, generics |
| **Structs** | fields, methods, `impl`, nested structs, tuple structs, functional update (`..base`), `#[derive(...)]` |
| **Enums** | variants with data, struct-like variants, pattern matching, `Option<T>`, `Result<T,E>`, `while let Some(x)` |
| **Traits** | `impl Trait for Type`, operator overloading, trait bounds, default methods |
| **Modules** | `mod`, `use`, multi-file compilation |
| **Macros** | `println!`, `print!`, `eprintln!`, `vec!`, `format!`, `assert!`, `panic!` |
| **Error handling** | `?` operator, `Result<T,E>`, `Option<T>` |
| **Casts** | `as` between all primitive types, `*const T` / `*mut T` raw pointers |
| **Intrinsics** | `size_of::<T>()`, `transmute`, `to_string()`, trait-qualified calls |
| **Literals** | decimal, hex, binary, octal, float, string with escapes, byte strings, UTF-8 |

## License

MIT
