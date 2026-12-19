// index.ts — rustc WASI entry point.
// Reads a Rust source file, parses it, compiles to WASM, and writes the binary.

import { fd_read, fd_write, args_sizes_get, args_get, proc_exit, environ_sizes_get, environ_get } from "@assemblyscript/wasi-shim/assembly/bindings/wasi_snapshot_preview1";
import { FileSystem, Descriptor } from "as-wasi/assembly";
import { Lexer } from "./lexer";
import { Parser, parseSource } from "./parser";
import { AstNode, ModItem, ND_MOD_ITEM } from "./ast";
import { SourceMap } from "./token";
import { Codegen } from "./codegen";
import { Resolver } from "./resolve";
import { buildMir } from "./mir_build";
import { checkNll } from "./nll";
import { checkLifetimes } from "./regions";

// ── WASI file helpers ───────────────────────────────────────────────────────

function readPreopened(path: string): string | null {
  const fd = FileSystem.open(path, "r");
  if (fd == null) return null;
  const content = fd!.readString();
  if (content == null) return null;
  return content;
}

function writeFile(path: string, data: Array<u8>): bool {
  const fd = FileSystem.open(path, "w");
  if (fd == null) return false;
  fd!.write(data);
  return true;
}

// ── Argument parsing ────────────────────────────────────────────────────────

function getArgs(): Array<string> {
  const countBuf = memory.data(8);
  const sizeBuf = memory.data(8);
  args_sizes_get(countBuf, sizeBuf);
  const count = load<u32>(countBuf);
  const totalSize = load<u32>(sizeBuf);

  if (count == 0) return new Array<string>();

  const ptrs = new ArrayBuffer(count * 4);
  const dataBuf = new ArrayBuffer(totalSize);
  args_get(changetype<usize>(ptrs), changetype<usize>(dataBuf));

  const args = new Array<string>();
  for (let i: u32 = 0; i < count; i++) {
    const ptr = load<u32>(changetype<usize>(ptrs) + i * 4);
    // Find null terminator
    let len: u32 = 0;
    while (load<u8>(ptr + len) != 0) len++;
    const str = String.UTF8.decodeUnsafe(ptr, len);
    args.push(str);
  }
  return args;
}

// ── Print helpers ───────────────────────────────────────────────────────────

function writeStr(fd: i32, s: string): void {
  const encoded = String.UTF8.encode(s);
  const iovBuf = memory.data(16);
  store<u32>(iovBuf, changetype<u32>(encoded));
  store<u32>(iovBuf + 4, encoded.byteLength as u32);
  const nwritten = memory.data(4);
  fd_write(fd, iovBuf, 1, nwritten);
}

function println(s: string): void {
  writeStr(1, s + "\n");
}

function eprintln(s: string): void {
  writeStr(2, s + "\n");
}

// ── Module loading ─────────────────────────────────────────────────────────

let _srcMap: SourceMap = new SourceMap();

function loadModules(items: Array<AstNode>, dir: string): void {
  for (let i = 0; i < items.length; i++) {
    if (items[i].nd == ND_MOD_ITEM) {
      const m = items[i] as ModItem;
      if (m.items == null) {
        // mod foo; — load from foo.rs or foo/mod.rs
        let filePath = dir + m.name + ".rs";
        let source = readPreopened(filePath);
        if (source == null) {
          filePath = dir + m.name + "/mod.rs";
          source = readPreopened(filePath);
        }
        if (source != null) {
          _srcMap.addSource(filePath, source!);
          const modCrate = parseSource(source!, filePath);
          m.items = modCrate.items;
        }
      }
      // Recurse into loaded or inline module items
      if (m.items != null) {
        const subDir = dir + m.name + "/";
        loadModules(m.items!, subDir);
      }
    }
  }
}

// ── Main ────────────────────────────────────────────────────────────────────

function main(): void {
  const args = getArgs();

  // Parse command line
  let inputFile = "";
  let outputFile = "";
  let emitWat = false;

  let i = 1; // skip argv[0]
  while (i < args.length) {
    const arg = args[i];
    if (arg == "-o" && i + 1 < args.length) {
      outputFile = args[i + 1];
      i += 2;
      continue;
    }
    if (arg == "--emit" && i + 1 < args.length) {
      if (args[i + 1] == "wat") emitWat = true;
      i += 2;
      continue;
    }
    if (arg == "-h" || arg == "--help") {
      println("Usage: rustc [OPTIONS] <INPUT>");
      println("");
      println("Options:");
      println("  -o <FILE>       Output file path");
      println("  --emit wat      Emit WAT text format instead of WASM binary");
      println("  -h, --help      Print help");
      println("  --version       Print version");
      proc_exit(0);
      return;
    }
    if (arg == "--version") {
      println("rustc 0.1.0 (exa-wasm)");
      proc_exit(0);
      return;
    }
    if (arg.charAt(0) != "-") {
      inputFile = arg;
    }
    i++;
  }

  if (inputFile == "") {
    eprintln("error: no input file specified");
    eprintln("Usage: rustc [OPTIONS] <INPUT>");
    proc_exit(1);
    return;
  }

  // Read source file
  const source = readPreopened(inputFile);
  if (source == null) {
    eprintln("error: could not read file: " + inputFile);
    proc_exit(1);
    return;
  }

  // Determine output file
  if (outputFile == "") {
    // Default: replace .rs with .wasm
    if (inputFile.endsWith(".rs")) {
      outputFile = inputFile.substring(0, inputFile.length - 3) + ".wasm";
    } else {
      outputFile = inputFile + ".wasm";
    }
  }

  // Compile
  println("   Compiling " + inputFile);

  // Parse
  const crate = parseSource(source!, inputFile);

  // Set up source map for error reporting
  _srcMap = new SourceMap();
  _srcMap.addSource(inputFile, source!);

  // Load module files (mod foo;) into the AST before any pass
  const lastSlash = inputFile.lastIndexOf("/");
  const sourceDir = lastSlash >= 0 ? inputFile.substring(0, lastSlash + 1) : "./";
  loadModules(crate.items, sourceDir);

  // Name resolution & type checking
  const resolver = new Resolver();
  resolver.resolve(crate);

  if (resolver.errors.length > 0) {
    for (let j = 0; j < resolver.errors.length; j++) {
      eprintln(_srcMap.formatError("resolve", resolver.errors[j].message, resolver.errors[j].span));
    }
    proc_exit(1);
    return;
  }

  // Lifetime checking (explicit lifetime annotations)
  const ltErrors = checkLifetimes(crate);
  if (ltErrors.length > 0) {
    for (let j = 0; j < ltErrors.length; j++) {
      eprintln(_srcMap.formatError("lifetime", ltErrors[j].message, ltErrors[j].span));
    }
    proc_exit(1);
    return;
  }

  // NLL borrow checking via MIR
  const structNames = new Set<string>();
  const enumNames = new Set<string>();
  const skeys = resolver.structs.keys();
  for (let j = 0; j < skeys.length; j++) structNames.add(skeys[j]);
  const ekeys = resolver.enums.keys();
  for (let j = 0; j < ekeys.length; j++) enumNames.add(ekeys[j]);
  const mirBodies = buildMir(crate, structNames, enumNames);
  const nllErrors = checkNll(mirBodies);
  if (nllErrors.length > 0) {
    for (let j = 0; j < nllErrors.length; j++) {
      eprintln(_srcMap.formatError("borrow", nllErrors[j].message, nllErrors[j].span));
    }
    proc_exit(1);
    return;
  }

  // Generate WASM
  const codegen = new Codegen();
  // Set up module support: source directory and file reader
  codegen.sourceDir = sourceDir;
  codegen.fileReader = (path: string): string | null => {
    return readPreopened(path);
  };
  const wasmModule = codegen.generate(crate);

  if (codegen.errors.length > 0) {
    for (let j = 0; j < codegen.errors.length; j++) {
      eprintln("error: " + codegen.errors[j]);
    }
  }

  // Encode to binary
  const binary = wasmModule.encode();

  // Write output
  if (writeFile(outputFile, binary)) {
    println("    Finished " + outputFile + " (" + binary.length.toString() + " bytes)");
  } else {
    eprintln("error: could not write output file: " + outputFile);
    proc_exit(1);
  }
}

// WASI entry point
main();
