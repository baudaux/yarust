// compile.ts — single entry point for the full rustc pipeline.
// Cargo (and other tools) import this instead of individual pipeline stages.

import { parseSource } from "./parser";
import { AstNode, ModItem, ND_MOD_ITEM } from "./ast";
import { SourceMap } from "./token";
import { Codegen } from "./codegen";
import { Resolver } from "./resolve";
import { buildMir } from "./mir_build";
import { checkNll } from "./nll";
import { checkLifetimes } from "./regions";

export class CompileResult {
  wasm: Array<u8> | null = null;
  errors: Array<string> = new Array<string>();
  ok: bool = false;
}

export function compile(
  source: string,
  inputFile: string,
  sourceDir: string,
  fileReader: (path: string) => string | null
): CompileResult {
  const result = new CompileResult();
  const srcMap = new SourceMap();
  srcMap.addSource(inputFile, source);

  // Parse
  const crate = parseSource(source, inputFile);

  // Load module files (mod foo;)
  loadModules(crate.items, sourceDir, srcMap, fileReader);

  // Resolve
  const resolver = new Resolver();
  resolver.resolve(crate);
  if (resolver.errors.length > 0) {
    for (let j = 0; j < resolver.errors.length; j++) {
      result.errors.push(srcMap.formatError("resolve", resolver.errors[j].message, resolver.errors[j].span));
    }
    return result;
  }

  // Lifetime checking
  const ltErrors = checkLifetimes(crate);
  if (ltErrors.length > 0) {
    for (let j = 0; j < ltErrors.length; j++) {
      result.errors.push(srcMap.formatError("lifetime", ltErrors[j].message, ltErrors[j].span));
    }
    return result;
  }

  // NLL borrow checking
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
      result.errors.push(srcMap.formatError("borrow", nllErrors[j].message, nllErrors[j].span));
    }
    return result;
  }

  // Codegen
  const codegen = new Codegen();
  codegen.sourceDir = sourceDir;
  codegen.fileReader = fileReader;
  const wasmModule = codegen.generate(crate);

  if (codegen.errors.length > 0) {
    for (let j = 0; j < codegen.errors.length; j++) {
      result.errors.push("error: " + codegen.errors[j]);
    }
  }

  // Encode
  result.wasm = wasmModule.encode();
  result.ok = result.errors.length == 0;
  return result;
}

function loadModules(
  items: Array<AstNode>,
  dir: string,
  srcMap: SourceMap,
  fileReader: (path: string) => string | null
): void {
  for (let i = 0; i < items.length; i++) {
    if (items[i].nd == ND_MOD_ITEM) {
      const m = items[i] as ModItem;
      if (m.items == null) {
        let filePath = dir + m.name + ".rs";
        let source = fileReader(filePath);
        if (source == null) {
          filePath = dir + m.name + "/mod.rs";
          source = fileReader(filePath);
        }
        if (source != null) {
          srcMap.addSource(filePath, source!);
          const modCrate = parseSource(source!, filePath);
          m.items = modCrate.items;
        }
      }
      if (m.items != null) {
        const subDir = dir + m.name + "/";
        loadModules(m.items!, subDir, srcMap, fileReader);
      }
    }
  }
}
