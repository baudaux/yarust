// index.ts — Cargo WASI Preview 2 entry point.
// Direct component model imports — no preview1 adapter needed.

import { parseToml, TomlValue } from "./toml";
import { gunzip, extractTar } from "./decompress";

// ── Embedded compiler ──────────────────────────────────────────────────────
import { compile as rustcCompile } from "../../rustc/assembly/compile";

// ── Component Model: canonical ABI ──────────────────────────────────────────

// cabi_realloc — called by the host to allocate memory for return values.
// With direct P2 imports (no adapter), this is only called after _start begins,
// so the AS stub runtime is fully initialized and heap.alloc is safe.
export function cabi_realloc(
  old_ptr: usize, old_size: usize, _align: usize, new_size: usize
): usize {
  if (new_size == 0) return 0;
  const buf = heap.alloc(new_size);
  if (old_ptr != 0 && old_size > 0) {
    memory.copy(buf, old_ptr, min<usize>(old_size, new_size));
  }
  return buf;
}

// ── WASI Preview 2 direct imports ───────────────────────────────────────────

// stdout/stderr: get-stdout/get-stderr return own<output-stream> handle
@external("wasi:cli/stdout@0.2.2", "get-stdout")
declare function __get_stdout(): i32;
@external("wasi:cli/stderr@0.2.2", "get-stderr")
declare function __get_stderr(): i32;

// CLI arguments: get-arguments() -> list<string>  (retptr: [list_ptr, list_len])
@external("wasi:cli/environment@0.2.2", "get-arguments")
declare function __get_arguments(retptr: usize): void;

// exit(status: result)  — 0=ok, 1=err
@external("wasi:cli/exit@0.2.2", "exit")
declare function __wasi_exit(is_err: i32): void;

// output-stream.blocking-write-and-flush(self, contents: list<u8>) -> result<_, stream-error>
@external("wasi:io/streams@0.2.2", "[method]output-stream.blocking-write-and-flush")
declare function __stream_write(self: i32, buf_ptr: usize, buf_len: i32, retptr: usize): void;
@external("wasi:io/streams@0.2.2", "[resource-drop]output-stream")
declare function __drop_output_stream(handle: i32): void;
@external("wasi:io/streams@0.2.2", "[resource-drop]input-stream")
declare function __drop_input_stream(handle: i32): void;
// input-stream.blocking-read(self, len: u64) -> result<list<u8>, stream-error>
@external("wasi:io/streams@0.2.2", "[method]input-stream.blocking-read")
declare function __stream_read(self: i32, len: i64, retptr: usize): void;

// filesystem preopens: get-directories() -> list<tuple<descriptor, string>>
@external("wasi:filesystem/preopens@0.2.2", "get-directories")
declare function __get_directories(retptr: usize): void;

// descriptor.open-at(self, path-flags, path, open-flags, descriptor-flags) -> result<descriptor, error-code>
@external("wasi:filesystem/types@0.2.2", "[method]descriptor.open-at")
declare function __desc_open_at(self: i32, path_flags: i32, path_ptr: usize, path_len: i32, open_flags: i32, desc_flags: i32, retptr: usize): void;

// descriptor.read(self, length: u64, offset: u64) -> result<tuple<list<u8>, bool>, error-code>
@external("wasi:filesystem/types@0.2.2", "[method]descriptor.read")
declare function __desc_read(self: i32, length: i64, offset: i64, retptr: usize): void;

// descriptor.write(self, buffer: list<u8>, offset: u64) -> result<u64, error-code>
@external("wasi:filesystem/types@0.2.2", "[method]descriptor.write")
declare function __desc_write(self: i32, buf_ptr: usize, buf_len: i32, offset: i64, retptr: usize): void;

// descriptor.create-directory-at(self, path: string) -> result<_, error-code>
@external("wasi:filesystem/types@0.2.2", "[method]descriptor.create-directory-at")
declare function __desc_mkdir(self: i32, path_ptr: usize, path_len: i32, retptr: usize): void;

@external("wasi:filesystem/types@0.2.2", "[resource-drop]descriptor")
declare function __drop_descriptor(handle: i32): void;

// ── WASI HTTP direct imports ─────────────────────────────────────────────

// fields constructor: () -> own<fields>
@external("wasi:http/types@0.2.2", "[constructor]fields")
declare function __fields_new(): i32;
// outgoing-request constructor: (headers: own<fields>) -> own<outgoing-request>
@external("wasi:http/types@0.2.2", "[constructor]outgoing-request")
declare function __req_new(headers: i32): i32;
// set-method(self, method_variant) -> result  — method: get=0 ... other(string)=9
@external("wasi:http/types@0.2.2", "[method]outgoing-request.set-method")
declare function __req_set_method(self: i32, disc: i32, ptr: i32, len: i32): i32;
// set-scheme(self, option<scheme>) -> result  — scheme: HTTP=0, HTTPS=1, other(string)=2
@external("wasi:http/types@0.2.2", "[method]outgoing-request.set-scheme")
declare function __req_set_scheme(self: i32, opt: i32, disc: i32, ptr: i32, len: i32): i32;
// set-authority(self, option<string>) -> result
@external("wasi:http/types@0.2.2", "[method]outgoing-request.set-authority")
declare function __req_set_authority(self: i32, opt: i32, ptr: i32, len: i32): i32;
// set-path-with-query(self, option<string>) -> result
@external("wasi:http/types@0.2.2", "[method]outgoing-request.set-path-with-query")
declare function __req_set_path(self: i32, opt: i32, ptr: i32, len: i32): i32;
// body(self) -> result<outgoing-body>  — retptr: [disc, handle]
@external("wasi:http/types@0.2.2", "[method]outgoing-request.body")
declare function __req_body(self: i32, retptr: usize): void;
// [static]outgoing-body.finish(this, trailers: option<trailers>) -> result<_, error-code>
@external("wasi:http/types@0.2.2", "[static]outgoing-body.finish")
declare function __body_finish(body: i32, opt: i32, trailers: i32, retptr: usize): void;
// outgoing-handler.handle(request, options: option<request-options>) -> result<future, error-code>
@external("wasi:http/outgoing-handler@0.2.2", "handle")
declare function __http_handle(req: i32, opt: i32, options: i32, retptr: usize): void;
// future-incoming-response.subscribe() -> pollable
@external("wasi:http/types@0.2.2", "[method]future-incoming-response.subscribe")
declare function __future_subscribe(self: i32): i32;
// future-incoming-response.get() -> option<result<result<incoming-response, error-code>>>
@external("wasi:http/types@0.2.2", "[method]future-incoming-response.get")
declare function __future_get(self: i32, retptr: usize): void;
// incoming-response.status() -> status-code (u16)
@external("wasi:http/types@0.2.2", "[method]incoming-response.status")
declare function __resp_status(self: i32): i32;
// incoming-response.consume() -> result<incoming-body>  — retptr: [disc, handle]
@external("wasi:http/types@0.2.2", "[method]incoming-response.consume")
declare function __resp_consume(self: i32, retptr: usize): void;
// incoming-body.%stream() -> result<input-stream>  — retptr: [disc, handle]
@external("wasi:http/types@0.2.2", "[method]incoming-body.stream")
declare function __body_stream(self: i32, retptr: usize): void;
// pollable.block()
@external("wasi:io/poll@0.2.2", "[method]pollable.block")
declare function __pollable_block(self: i32): void;
// incoming-response.headers() -> headers (own<fields>)
@external("wasi:http/types@0.2.2", "[method]incoming-response.headers")
declare function __resp_headers(self: i32): i32;
// fields.get(self, name: string) -> list<field-value>  — retptr: [list_ptr, list_len]
@external("wasi:http/types@0.2.2", "[method]fields.get")
declare function __fields_get(self: i32, name_ptr: usize, name_len: i32, retptr: usize): void;
// resource drops
@external("wasi:http/types@0.2.2", "[resource-drop]fields")
declare function __drop_fields(h: i32): void;
@external("wasi:http/types@0.2.2", "[resource-drop]outgoing-request")
declare function __drop_outgoing_req(h: i32): void;
@external("wasi:http/types@0.2.2", "[resource-drop]future-incoming-response")
declare function __drop_future(h: i32): void;
@external("wasi:http/types@0.2.2", "[resource-drop]incoming-response")
declare function __drop_resp(h: i32): void;
@external("wasi:http/types@0.2.2", "[resource-drop]incoming-body")
declare function __drop_incoming_body(h: i32): void;
@external("wasi:io/poll@0.2.2", "[resource-drop]pollable")
declare function __drop_pollable(h: i32): void;

// ── I/O helpers (WASI P2) ───────────────────────────────────────────────────

let _stdoutH: i32 = -1;
let _stderrH: i32 = -1;
let _preopenDesc: i32 = -1;

function getStdout(): i32 {
  if (_stdoutH < 0) _stdoutH = __get_stdout();
  return _stdoutH;
}
function getStderr(): i32 {
  if (_stderrH < 0) _stderrH = __get_stderr();
  return _stderrH;
}

function getPreopenDesc(): i32 {
  if (_preopenDesc >= 0) return _preopenDesc;
  const rp = heap.alloc(8);
  __get_directories(rp);
  const lp = load<i32>(rp);
  const ll = load<i32>(rp + 4);
  heap.free(rp);
  // Each element: (descriptor_handle: i32, str_ptr: i32, str_len: i32) = 12 bytes
  if (ll > 0) _preopenDesc = load<i32>(lp);
  return _preopenDesc;
}

function streamWrite(handle: i32, data: ArrayBuffer): void {
  if (data.byteLength == 0) return;
  const rp = heap.alloc(12);
  __stream_write(handle, changetype<usize>(data), data.byteLength, rp);
  // ignore result — best effort
  heap.free(rp);
}

function println(s: string): void {
  streamWrite(getStdout(), String.UTF8.encode(s + "\n"));
}
function eprintln(s: string): void {
  streamWrite(getStderr(), String.UTF8.encode(s + "\n"));
}

function proc_exit(code: i32): void {
  __wasi_exit(code != 0 ? 1 : 0);
}

// ── Filesystem helpers (WASI P2) ────────────────────────────────────────────

// Open a file relative to the preopened directory.
// Returns descriptor handle or -1 on error.
function openFile(path: string, forWrite: bool): i32 {
  const dirDesc = getPreopenDesc();
  if (dirDesc < 0) return -1;
  const pathBuf = String.UTF8.encode(path, false);
  const rp = heap.alloc(8); // result<descriptor, error-code>
  // path-flags: 1 = symlink-follow
  // open-flags for write: create(1) | truncate(8) = 9; for read: 0
  // descriptor-flags: read=1, write=2
  __desc_open_at(
    dirDesc,
    1,  // path-flags: symlink-follow
    changetype<usize>(pathBuf), pathBuf.byteLength,
    forWrite ? 9 : 0,   // open-flags
    forWrite ? 2 : 1,   // descriptor-flags: write or read
    rp
  );
  const disc = load<i32>(rp);
  const val  = load<i32>(rp + 4);
  heap.free(rp);
  if (disc != 0) return -1; // error
  return val; // descriptor handle
}

function readFile(path: string): string | null {
  const desc = openFile(path, false);
  if (desc < 0) return null;

  let result = new ArrayBuffer(0);
  let offset: i64 = 0;
  const rp = heap.alloc(16); // result<tuple<list<u8>, bool>, error-code>

  while (true) {
    __desc_read(desc, 65536, offset, rp);
    const disc = load<i32>(rp);
    if (disc != 0) break; // error
    const listPtr  = load<i32>(rp + 4);
    const listLen  = load<i32>(rp + 8);
    const eof      = load<i32>(rp + 12);
    if (listLen == 0) break;

    const oldLen = result.byteLength;
    const newBuf = new ArrayBuffer(oldLen + listLen);
    memory.copy(changetype<usize>(newBuf), changetype<usize>(result), oldLen as usize);
    memory.copy(changetype<usize>(newBuf) + (oldLen as usize), listPtr as usize, listLen as usize);
    result = newBuf;
    offset += listLen as i64;
    if (eof != 0) break;
  }

  heap.free(rp);
  __drop_descriptor(desc);
  if (result.byteLength == 0) return null;
  return String.UTF8.decode(result);
}

function writeFileBytes(path: string, data: Array<u8>): bool {
  tryMkdirParents(path);
  const desc = openFile(path, true);
  if (desc < 0) return false;

  if (data.length > 0) {
    const buf = heap.alloc(data.length);
    for (let i = 0; i < data.length; i++) {
      store<u8>(buf + i, data[i]);
    }
    const rp = heap.alloc(16); // result<u64, error-code>
    __desc_write(desc, buf, data.length, 0, rp);
    heap.free(rp);
    heap.free(buf);
  }

  __drop_descriptor(desc);
  return true;
}

function fileExists(path: string): bool {
  const desc = openFile(path, false);
  if (desc < 0) return false;
  __drop_descriptor(desc);
  return true;
}

function tryMkdirParents(path: string): void {
  const dirDesc = getPreopenDesc();
  if (dirDesc < 0) return;
  let lastSlash = -1;
  for (let i = 0; i < path.length; i++) {
    if (path.charCodeAt(i) == 47) lastSlash = i;
  }
  if (lastSlash <= 0) return;
  const rp = heap.alloc(8);
  let pos = 0;
  while (pos < lastSlash) {
    let next = path.indexOf("/", pos);
    if (next < 0 || next > lastSlash) break;
    if (next > 0) {
      const dir = path.substring(0, next);
      const dirBuf = String.UTF8.encode(dir, false);
      __desc_mkdir(dirDesc, changetype<usize>(dirBuf), dirBuf.byteLength, rp);
    }
    pos = next + 1;
  }
  heap.free(rp);
}

// ── HTTP fetch (direct wasi:http) ───────────────────────────────────────────

function parseUrl(url: string): Array<string> {
  let scheme = "https";
  let rest = url;
  if (url.startsWith("https://")) { scheme = "https"; rest = url.substring(8); }
  else if (url.startsWith("http://")) { scheme = "http"; rest = url.substring(7); }
  const slashIdx = rest.indexOf("/");
  let authority: string;
  let path: string;
  if (slashIdx >= 0) { authority = rest.substring(0, slashIdx); path = rest.substring(slashIdx); }
  else { authority = rest; path = "/"; }
  const r = new Array<string>(3);
  r[0] = scheme; r[1] = authority; r[2] = path;
  return r;
}

function fetchUrl(url: string): Array<u8> | null {
  return fetchUrlInner(url, 0);
}

function fetchUrlInner(url: string, redirects: i32): Array<u8> | null {
  const parts = parseUrl(url);
  const scheme = parts[0];
  const authority = parts[1];
  const path = parts[2];
  const rp = heap.alloc(64);

  // 1. Create request with empty headers
  const fields = __fields_new();
  const req = __req_new(fields);

  // 2. Method = GET (disc=0)
  __req_set_method(req, 0, 0, 0);

  // 3. Scheme: option=some(1), HTTP=0 / HTTPS=1
  __req_set_scheme(req, 1, scheme == "https" ? 1 : 0, 0, 0);

  // 4. Authority
  const authBuf = String.UTF8.encode(authority, false);
  __req_set_authority(req, 1, changetype<usize>(authBuf), authBuf.byteLength);

  // 5. Path
  const pathBuf = String.UTF8.encode(path, false);
  __req_set_path(req, 1, changetype<usize>(pathBuf), pathBuf.byteLength);

  // 6. Get body and finish it (empty GET body)
  __req_body(req, rp);
  if (load<u8>(rp) != 0) { heap.free(rp); return null; }
  const bodyH = load<i32>(rp + 4);
  __body_finish(bodyH, 0, 0, rp);

  // 7. Send request
  __http_handle(req, 0, 0, rp);
  const handleDisc = load<u8>(rp);
  if (handleDisc != 0) {
    heap.free(rp); return null;
  }
  const futureH = load<i32>(rp + 8);

  // 8. Wait for response
  const pollH = __future_subscribe(futureH);
  __pollable_block(pollH);
  __drop_pollable(pollH);

  // 9. Get response: option<result<result<incoming-response, error-code>>>
  // Success layout: @0=1(some), @8=0(ok), @16=0(ok), @24=handle
  __future_get(futureH, rp);
  __drop_future(futureH);
  const optDisc = load<u8>(rp);
  const outerDisc = load<u8>(rp + 8);
  const innerDisc = load<u8>(rp + 16);
  if (optDisc != 1 || outerDisc != 0 || innerDisc != 0) {
    heap.free(rp); return null;
  }
  const respH = load<i32>(rp + 24);

  // 10. Check status — follow redirects
  const status = __resp_status(respH);
  if (status >= 300 && status < 400) {
    // Read Location header
    const hdrs = __resp_headers(respH);
    const locName = String.UTF8.encode("location", false);
    __fields_get(hdrs, changetype<usize>(locName), locName.byteLength, rp);
    const locListPtr = load<i32>(rp);
    const locListLen = load<i32>(rp + 4);
    let location = "";
    if (locListLen > 0) {
      // Each field-value is list<u8>: (ptr: i32, len: i32) = 8 bytes
      const valPtr = load<i32>(locListPtr);
      const valLen = load<i32>(locListPtr + 4);
      if (valLen > 0) location = String.UTF8.decodeUnsafe(valPtr, valLen);
    }
    __drop_fields(hdrs);
    __drop_resp(respH);
    heap.free(rp);
    if (location.length > 0 && redirects < 5) {
      return fetchUrlInner(location, redirects + 1);
    }
    return null;
  }
  if (status < 200 || status >= 400) {
    __drop_resp(respH); heap.free(rp); return null;
  }

  // 11. Consume body → incoming-body
  __resp_consume(respH, rp);
  __drop_resp(respH);
  if (load<u8>(rp) != 0) { heap.free(rp); return null; }
  const inBodyH = load<i32>(rp + 4);

  // 12. Get stream
  __body_stream(inBodyH, rp);
  if (load<u8>(rp) != 0) { __drop_incoming_body(inBodyH); heap.free(rp); return null; }
  const streamH = load<i32>(rp + 4);

  // 13. Read all data
  let resultBuf = new ArrayBuffer(0);
  const readRp = heap.alloc(16);
  while (true) {
    __stream_read(streamH, 65536, readRp);
    const disc = load<u8>(readRp);
    if (disc != 0) break;
    const dataPtr = load<i32>(readRp + 4);
    const dataLen = load<i32>(readRp + 8);
    if (dataLen == 0) break;
    const oldLen = resultBuf.byteLength;
    const newBuf = new ArrayBuffer(oldLen + dataLen);
    memory.copy(changetype<usize>(newBuf), changetype<usize>(resultBuf), oldLen as usize);
    memory.copy(changetype<usize>(newBuf) + (oldLen as usize), dataPtr as usize, dataLen as usize);
    resultBuf = newBuf;
  }
  heap.free(readRp);
  __drop_input_stream(streamH);
  __drop_incoming_body(inBodyH);
  heap.free(rp);

  if (resultBuf.byteLength == 0) return null;
  const arr = new Array<u8>(resultBuf.byteLength);
  for (let i = 0; i < resultBuf.byteLength; i++) {
    arr[i] = load<u8>(changetype<usize>(resultBuf) + i);
  }
  return arr;
}

function fetchUrlString(url: string): string | null {
  const bytes = fetchUrl(url);
  if (bytes == null || bytes!.length == 0) return null;
  const buf = new ArrayBuffer(bytes!.length);
  for (let i = 0; i < bytes!.length; i++) {
    store<u8>(changetype<usize>(buf) + i, bytes![i]);
  }
  return String.UTF8.decode(buf);
}

// ── Argument parsing ────────────────────────────────────────────────────────

function getArgs(): Array<string> {
  const rp = heap.alloc(8);
  __get_arguments(rp);
  const listPtr = load<i32>(rp);
  const listLen = load<i32>(rp + 4);
  heap.free(rp);
  const args = new Array<string>();
  // Each string element: (str_ptr: i32, str_len: i32) = 8 bytes
  for (let i: i32 = 0; i < listLen; i++) {
    const sp = load<i32>(listPtr + i * 8);
    const sl = load<i32>(listPtr + i * 8 + 4);
    args.push(String.UTF8.decodeUnsafe(sp, sl));
  }
  return args;
}

let _depPaths: Map<string, string> = new Map<string, string>();

// ── Compile a single .rs file ───────────────────────────────────────────────

function compile(inputFile: string, outputFile: string, sourceDir: string): bool {
  const source = readFile(inputFile);
  if (source == null) {
    eprintln("error: could not read file: " + inputFile);
    return false;
  }

  // File reader that also checks dependency paths
  const fileReader = (path: string): string | null => {
    const content = readFile(path);
    if (content != null) return content;
    // Check if the basename matches a dependency
    const lastSlash = path.lastIndexOf("/");
    const name = lastSlash >= 0 ? path.substring(lastSlash + 1) : path;
    const baseName = name.endsWith(".rs") ? name.substring(0, name.length - 3) : name;
    if (_depPaths.has(baseName)) {
      return readFile(_depPaths.get(baseName) + "lib.rs");
    }
    return null;
  };

  const result = rustcCompile(source!, inputFile, sourceDir, fileReader);

  for (let j = 0; j < result.errors.length; j++) {
    eprintln(result.errors[j]);
  }

  if (result.wasm == null) return false;

  if (writeFileBytes(outputFile, result.wasm!)) {
    return true;
  } else {
    eprintln("error: could not write output file: " + outputFile);
    return false;
  }
}

// ── Cargo.toml parsing ──────────────────────────────────────────────────────

class DepSpec {
  name: string;
  version: string;
  path: string;
  constructor(name: string, version: string = "", path: string = "") {
    this.name = name;
    this.version = version;
    this.path = path;
  }
  isPath(): bool { return this.path.length > 0; }
}

class CargoManifest {
  name: string = "";
  version: string = "0.1.0";
  edition: string = "2021";
  authors: Array<string> = new Array<string>();
  deps: Array<DepSpec> = new Array<DepSpec>();
  srcDir: string = "src";
  mainFile: string = "src/main.rs";
  libFile: string = "src/lib.rs";
  isLib: bool = false;
}

function parseManifest(toml: TomlValue): CargoManifest {
  const m = new CargoManifest();
  const pkg = toml.getTable("package");
  if (pkg != null) {
    m.name = pkg!.getString("name");
    m.version = pkg!.getString("version", "0.1.0");
    m.edition = pkg!.getString("edition", "2021");
  }

  // Dependencies
  const deps = toml.getTable("dependencies");
  if (deps != null) {
    const keys = deps!.tblVal.keys();
    for (let i = 0; i < keys.length; i++) {
      const key = keys[i];
      const val = deps!.tblVal.get(key);
      if (val.isStr()) {
        m.deps.push(new DepSpec(key, val.strVal));
      } else if (val.isTbl()) {
        const ver = val.getString("version");
        const path = val.getString("path");
        m.deps.push(new DepSpec(key, ver, path));
      }
    }
  }

  return m;
}

// ── Registry / dependency resolution ────────────────────────────────────────

const REGISTRY_DIR = ".cargo-wasm/registry";

function resolveDepSource(dep: DepSpec, root: string): string {
  // Path dependency: resolve relative to project root
  if (dep.isPath()) {
    const depDir = root + "/" + dep.path;
    const libFile = depDir + "/src/lib.rs";
    if (fileExists(libFile)) return depDir;
    // Also check for a single-file dep
    const singleFile = depDir + ".rs";
    if (fileExists(singleFile)) return depDir;
    return "";
  }

  // Registry dependency: look in local registry cache
  const regDir = root + "/" + REGISTRY_DIR + "/" + dep.name + "-" + dep.version;
  if (fileExists(regDir + "/src/lib.rs")) return regDir;

  // Also check without version (latest)
  const regDirAny = root + "/" + REGISTRY_DIR + "/" + dep.name;
  if (fileExists(regDirAny + "/src/lib.rs")) return regDirAny;

  return "";
}

function resolveDeps(deps: Array<DepSpec>, root: string): Map<string, string> {
  // Returns map of dep_name → source_dir for module resolution
  const depPaths = new Map<string, string>();
  for (let i = 0; i < deps.length; i++) {
    const dep = deps[i];
    const depDir = resolveDepSource(dep, root);
    if (depDir == "") {
      eprintln("error: could not find dependency `" + dep.name + "`");
      if (!dep.isPath()) {
        eprintln("  hint: run `cargo fetch` to download dependencies");
      }
      continue;
    }
    depPaths.set(dep.name, depDir + "/src/");
  }
  return depPaths;
}

// ── Commands ────────────────────────────────────────────────────────────────

function findProjectRoot(): string {
  // Look for Cargo.toml in current directory
  if (fileExists("Cargo.toml")) return ".";
  if (fileExists("./Cargo.toml")) return ".";
  return "";
}

function cmdBuild(release: bool): void {
  const root = findProjectRoot();
  if (root == "") {
    eprintln("error: could not find `Cargo.toml` in current directory");
    proc_exit(1);
    return;
  }

  const tomlSrc = readFile(root + "/Cargo.toml");
  if (tomlSrc == null) {
    eprintln("error: could not read Cargo.toml");
    proc_exit(1);
    return;
  }

  const toml = parseToml(tomlSrc!);
  const manifest = parseManifest(toml);

  if (manifest.name == "") {
    eprintln("error: [package] name is missing in Cargo.toml");
    proc_exit(1);
    return;
  }

  // Determine input file
  let inputFile = root + "/src/main.rs";
  if (!fileExists(inputFile)) {
    inputFile = root + "/src/lib.rs";
    if (!fileExists(inputFile)) {
      eprintln("error: could not find `src/main.rs` or `src/lib.rs`");
      proc_exit(1);
      return;
    }
    manifest.isLib = true;
  }

  // Output directory
  const targetDir = root + "/target";
  const profile = release ? "release" : "debug";
  const outDir = targetDir + "/" + profile;
  const outputFile = outDir + "/" + manifest.name + ".wasm";

  // Resolve dependencies
  if (manifest.deps.length > 0) {
    println("    Resolving " + manifest.deps.length.toString() + " dependencies");
    _depPaths = resolveDeps(manifest.deps, root);
  }

  println("   Compiling " + manifest.name + " v" + manifest.version);

  const sourceDir = root + "/src/";
  if (compile(inputFile, outputFile, sourceDir)) {
    println("    Finished `" + profile + "` profile [target: " + outputFile + "]");
  } else {
    eprintln("error: compilation failed");
    proc_exit(1);
  }
}

function cmdRun(release: bool, extraArgs: Array<string>): void {
  // Build first
  cmdBuild(release);

  // We cannot exec a subprocess in WASM, so we inform the user
  const root = findProjectRoot();
  const tomlSrc = readFile(root + "/Cargo.toml");
  if (tomlSrc == null) return;
  const toml = parseToml(tomlSrc!);
  const manifest = parseManifest(toml);
  const profile = release ? "release" : "debug";
  const wasmPath = root + "/target/" + profile + "/" + manifest.name + ".wasm";

  println("     Running `wasmtime " + wasmPath + "`");
  println("");
  println("Note: WASM cannot launch subprocesses.");
  println("Run manually: wasmtime " + wasmPath);
}

function cmdNew(name: string): void {
  if (name == "") {
    eprintln("error: missing project name");
    eprintln("Usage: cargo new <name>");
    proc_exit(1);
    return;
  }

  // Create Cargo.toml
  const tomlContent = '[package]\nname = "' + name + '"\nversion = "0.1.0"\nedition = "2021"\n\n[dependencies]\n';
  const mainContent = 'fn main() {\n    println!("Hello, world!");\n}\n';

  const dir = name;
  const srcDir = dir + "/src";

  // We just write the files — directories are created by WASI
  if (!writeFileBytes(dir + "/Cargo.toml", toStringBytes(tomlContent))) {
    eprintln("error: could not create " + dir + "/Cargo.toml");
    proc_exit(1);
    return;
  }
  if (!writeFileBytes(srcDir + "/main.rs", toStringBytes(mainContent))) {
    eprintln("error: could not create " + srcDir + "/main.rs");
    proc_exit(1);
    return;
  }

  println("     Created binary (application) `" + name + "` package");
}

function cmdInit(): void {
  if (fileExists("Cargo.toml")) {
    eprintln("error: `Cargo.toml` already exists in this directory");
    proc_exit(1);
    return;
  }

  // Determine project name from current directory
  const name = "project";
  const tomlContent = '[package]\nname = "' + name + '"\nversion = "0.1.0"\nedition = "2021"\n\n[dependencies]\n';

  if (!writeFileBytes("Cargo.toml", toStringBytes(tomlContent))) {
    eprintln("error: could not create Cargo.toml");
    proc_exit(1);
    return;
  }

  if (!fileExists("src/main.rs")) {
    const mainContent = 'fn main() {\n    println!("Hello, world!");\n}\n';
    writeFileBytes("src/main.rs", toStringBytes(mainContent));
  }

  println("     Created binary (application) package");
}

function toStringBytes(s: string): Array<u8> {
  const encoded = String.UTF8.encode(s);
  const arr = new Array<u8>();
  for (let i = 0; i < encoded.byteLength; i++) {
    arr.push(load<u8>(changetype<usize>(encoded) + i));
  }
  return arr;
}

// ── Version / help ──────────────────────────────────────────────────────────

function cmdAdd(name: string, version: string): void {
  const root = findProjectRoot();
  if (root == "") {
    eprintln("error: could not find `Cargo.toml` in current directory");
    proc_exit(1);
    return;
  }
  if (name == "") {
    eprintln("error: missing package name");
    eprintln("Usage: cargo add <name> [--version <ver>]");
    proc_exit(1);
    return;
  }

  const tomlSrc = readFile(root + "/Cargo.toml");
  if (tomlSrc == null) { eprintln("error: could not read Cargo.toml"); proc_exit(1); return; }

  // Append dependency to Cargo.toml
  let content = tomlSrc!;
  if (version == "") version = "*";
  const depLine = name + ' = "' + version + '"\n';

  // Find [dependencies] section or add it
  const depsIdx = content.indexOf("[dependencies]");
  if (depsIdx >= 0) {
    // Find end of line after [dependencies]
    let insertPos = content.indexOf("\n", depsIdx);
    if (insertPos < 0) insertPos = content.length;
    insertPos++;
    content = content.substring(0, insertPos) + depLine + content.substring(insertPos);
  } else {
    content += "\n[dependencies]\n" + depLine;
  }

  if (writeFileBytes(root + "/Cargo.toml", toStringBytes(content))) {
    println("      Adding " + name + " v" + version);
  } else {
    eprintln("error: could not write Cargo.toml");
    proc_exit(1);
  }
}

const DEFAULT_REGISTRY = "https://crates.io/api/v1";

function fetchCrate(name: string, version: string, root: string): bool {
  const registryDir = root + "/" + REGISTRY_DIR;
  const destDir = registryDir + "/" + name + "-" + version;

  // Already cached?
  if (fileExists(destDir + "/src/lib.rs")) return true;

  // Download .crate (tar.gz) from registry
  const url = DEFAULT_REGISTRY + "/crates/" + name + "/" + version + "/download";
  println("  Downloading " + name + " v" + version + " ...");

  const data = fetchUrl(url);
  if (data == null || data!.length == 0) {
    eprintln("error: failed to download `" + name + "` from " + url);
    return false;
  }

  // Decompress gzip → tar
  const gzData = new Uint8Array(data!.length);
  for (let i = 0; i < data!.length; i++) gzData[i] = data![i];
  const tarData = gunzip(gzData);
  if (tarData.length == 0) {
    eprintln("error: failed to decompress `" + name + "` archive");
    return false;
  }

  // Extract tar entries
  const entries = extractTar(tarData);
  // .crate files have entries like: name-version/src/lib.rs
  // Strip the first path component
  const prefix = name + "-" + version + "/";
  let extracted = 0;
  for (let i = 0; i < entries.length; i++) {
    let entryName = entries[i].name;
    if (entryName.startsWith(prefix)) {
      entryName = entryName.substring(prefix.length);
    }
    if (entries[i].isDir) continue;
    if (entryName.length == 0) continue;
    const destPath = destDir + "/" + entryName;
    const bytes = new Array<u8>(entries[i].data.length);
    for (let j = 0; j < entries[i].data.length; j++) bytes[j] = entries[i].data[j];
    writeFileBytes(destPath, bytes);
    extracted++;
  }

  println("       Fetched " + name + " v" + version + " (" + extracted.toString() + " files)");
  return true;
}

function cmdFetch(): void {
  const root = findProjectRoot();
  if (root == "") {
    eprintln("error: could not find `Cargo.toml` in current directory");
    proc_exit(1);
    return;
  }

  const tomlSrc = readFile(root + "/Cargo.toml");
  if (tomlSrc == null) { eprintln("error: could not read Cargo.toml"); proc_exit(1); return; }

  const toml = parseToml(tomlSrc!);
  const manifest = parseManifest(toml);

  let fetched = 0;
  for (let i = 0; i < manifest.deps.length; i++) {
    const dep = manifest.deps[i];
    if (dep.isPath()) continue;
    const depDir = resolveDepSource(dep, root);
    if (depDir == "") {
      if (fetchCrate(dep.name, dep.version, root)) {
        fetched++;
      } else {
        proc_exit(1);
        return;
      }
    }
  }

  if (fetched == 0) {
    println("    All dependencies are already cached");
  } else {
    println("    Fetched " + fetched.toString() + " crate(s)");
  }
}

function printHelp(): void {
  println("cargo-wasm — Rust package manager (WASM-embedded)");
  println("");
  println("Usage: cargo <COMMAND> [OPTIONS]");
  println("");
  println("Commands:");
  println("  build         Compile the current package");
  println("  run           Build and run the current package");
  println("  new <name>    Create a new Cargo package");
  println("  init          Create a new Cargo package in current directory");
  println("  add <name>    Add a dependency to Cargo.toml");
  println("  fetch         Download dependencies");
  println("  version       Print version info");
  println("");
  println("Options:");
  println("  --release     Build with optimizations");
  println("  --version V   Specify version (for `add`)");
  println("  -h, --help    Print help");
}

function printVersion(): void {
  println("cargo-wasm 0.1.0 (exa)");
}

// ── Main ────────────────────────────────────────────────────────────────────

function main(): void {
  const args = getArgs();

  if (args.length < 2) {
    printHelp();
    proc_exit(0);
    return;
  }

  const cmd = args[1];
  let release = false;
  const extraArgs = new Array<string>();

  for (let i = 2; i < args.length; i++) {
    if (args[i] == "--release") release = true;
    else if (args[i] == "-h" || args[i] == "--help") {
      printHelp();
      proc_exit(0);
      return;
    }
    else extraArgs.push(args[i]);
  }

  // Parse --version flag for `add`
  let addVersion = "";
  const filteredArgs = new Array<string>();
  for (let i = 0; i < extraArgs.length; i++) {
    if (extraArgs[i] == "--version" && i + 1 < extraArgs.length) {
      addVersion = extraArgs[i + 1];
      i++;
    } else {
      filteredArgs.push(extraArgs[i]);
    }
  }

  if (cmd == "build") {
    cmdBuild(release);
  } else if (cmd == "run") {
    cmdRun(release, filteredArgs);
  } else if (cmd == "new") {
    const name = filteredArgs.length > 0 ? filteredArgs[0] : "";
    cmdNew(name);
  } else if (cmd == "init") {
    cmdInit();
  } else if (cmd == "add") {
    const name = filteredArgs.length > 0 ? filteredArgs[0] : "";
    cmdAdd(name, addVersion);
  } else if (cmd == "fetch") {
    cmdFetch();
  } else if (cmd == "version" || cmd == "--version" || cmd == "-V") {
    printVersion();
  } else if (cmd == "help" || cmd == "-h" || cmd == "--help") {
    printHelp();
  } else {
    eprintln("error: unknown command `" + cmd + "`");
    printHelp();
    proc_exit(1);
  }
}

// Component model entry point: wasi:cli/run@0.2.2#run
// Exported as "run", then post-processed to canonical name.
// Returns 0 for ok, 1 for err.
export function run(): i32 {
  main();
  return 0;
}
