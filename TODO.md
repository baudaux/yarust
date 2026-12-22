# Rust Compiler (rustc) & Cargo — AssemblyScript / WASI P1

## Completed
- [x] Project scaffolding (rustc + cargo AssemblyScript projects)
- [x] Token definitions (all Rust keywords, operators, literals)
- [x] Lexer (tokenizer)
- [x] AST node definitions (items, types, expressions, statements, patterns, generics)
- [x] Parser (recursive-descent + Pratt expression parsing)
- [x] Type system representation (primitives, compounds, layout helpers)
- [x] WASM binary encoder (sections, LEB128, imports, exports, memory, data)
- [x] WASM code generation (functions, locals, control flow, calls, macros)
- [x] rustc WASI entry point (arg parsing, file I/O, compilation pipeline)
- [x] End-to-end tests passing:
  - hello.rs — `println!("Hello, world!")`
  - minimal.rs — empty main
  - vars.rs — `let` bindings, arithmetic
  - ifelse.rs — `if`/`else` with comparisons
  - loop.rs — `while` loop with mutation
  - functions.rs — multiple functions, void + returning calls
  - fib.rs — recursive fibonacci, `println!("fib(10) = {}", result)` → `55`
  - return.rs — early `return`, `println!("a = {}", a)`
  - format.rs — `println!("{} + {} = {}", x, y, z)` with multi-arg formatting
  - structs.rs — struct definition, construction, field access
  - struct_mut.rs — struct field assignment/mutation
  - struct_fn.rs — passing structs to functions
  - match.rs — `match` with integer literal patterns and wildcard `_`
  - bool.rs — boolean literals, logical ops `&&` `||` `!`
  - enum.rs — C-like enum definitions, variant construction, match on variants
  - impl.rs — `impl` blocks, methods (`r.area()`), associated functions (`Rect::new(...)`)
  - loop_break.rs — `loop { if cond { break; } }` with correct nested break
- [x] Integer-to-string conversion (`__itoa` builtin) for `println!("{}", val)`
- [x] Negative integer and zero formatting
- [x] Unary negation operator (`-x`)
- [x] Heap allocator (`__alloc` bump allocator with WASM global)
- [x] Struct definition, layout, construction (heap-allocated), field access, field assignment
- [x] `match` expressions with integer literal patterns and wildcard `_`
- [x] Format args compiled as expressions (supports `p.x`, arithmetic, function calls)
- [x] `parseExprNoStruct` properly inhibits struct literals in if/while/match scrutinees

- [x] `bool` codegen (true/false literals, logical ops `&&` `||` `!`)
- [x] Enum definitions with auto-incrementing discriminants
- [x] Enum variant constructors via path expressions (`Color::Red`)
- [x] `match` on enum variants via path patterns

- [x] `impl` blocks — methods (`&self`), associated functions, `Self` type resolution
- [x] `loop { break; }` — depth-based break/continue labels for correct nesting
- [x] Reference-aware field access (unwrap `&T` to find struct fields)

- [x] `&str` string variables — fat pointer (ptr, len) on heap, `println!("{}", s)` for strings
- [x] `for i in lo..hi` and `for i in lo..=hi` range-based loops
- [x] String return type detection in `println!("{}", fn_call())`
- [x] Compound assignment operators (`+=`, `-=`, `*=`, etc.)
  - string.rs — string variables and formatting
  - str_fn.rs — passing `&str` to functions
  - compound.rs — compound assignment operators
  - for_loop.rs — `for i in 0..5`, `for i in 1..=10`
  - combined.rs — enums + structs + impl + match + loop + strings

- [x] `break` with values from `loop` expressions
- [x] Array literals `[a, b, c]` and `[val; count]`, index access `a[i]`, index assignment `a[i] = v`
- [x] Tuple literals `(a, b)` and tuple field access `t.0`, `t.1`
- [x] `const` items (integer constants, inlined at use sites)
- [x] `if`/`else if`/`else` as value expressions
- [x] Basic type inference for `let` (from literals, function calls, struct constructors, methods)
  - break_val.rs — `break` with value from `loop`
  - array.rs — array literals, repeat syntax, indexing, mutation, iteration
  - tuple.rs — tuple construction, field access, function return
  - const.rs — `const` items used in expressions and functions
  - if_expr.rs — `if`/`else if`/`else` as expressions with values
  - infer.rs — type inference: `let x = 42`, `let s = "hello"`, `let r = func()`
  - method.rs — `impl` methods with return values
  - fizzbuzz.rs — combined for+if+return+string+int test

- [x] Tuple destructuring (`let (a, b) = expr`)
- [x] `static mut` items (mutable globals, assignment, compound ops)
- [x] `impl` for enums (methods on enum types, `&str`-returning methods)
- [x] OR patterns in `match` (`1 | 2 | 3 => ...`)
- [x] Range patterns in `match` (`4..=10 => ...`)
- [x] Variable binding in `match` (`x => x * 10`)
- [x] Array type annotations (`[T; N]`) resolved correctly in struct fields
- [x] Structs with inline array/tuple fields (pointer-based layout)
  - destruct.rs — tuple destructuring, swap, min_max
  - static.rs — `static mut` read/write/compound assign
  - enum_impl.rs — `impl` for enums with `&str` and `i32` methods
  - match2.rs — OR patterns, range patterns, combined classify
  - match_bind.rs — variable binding in match arms
  - nested.rs — nested expressions, method chaining, struct returns
  - mut_self.rs — mutable self field updates through methods
  - bitwise.rs — bitwise ops, shifts, div, rem
  - sieve.rs — Sieve of Eratosthenes (array mutation in loops)
  - sorting.rs — bubble sort (array in function params)
  - stack.rs — struct with array field, push/pop/peek via impl
  - stderr.rs — `eprintln!` macro

- [x] Type casting (`as`) with narrowing masks (`u8`, `i8`, `u16`, `i16`, `bool`)
- [x] Closures / anonymous functions (inline expansion, variable capture)
- [x] `if let` with enum variant and literal patterns
  - cast.rs — `as u8`, `as bool` narrowing casts
  - closure.rs — closures, capture, nested calls
  - if_let.rs — `if let` with enum and literal patterns
  - negative.rs — negative literals, unary minus
  - recursion.rs — recursive GCD and power functions

- [x] `while let` loops
- [x] Match guards (`n if n > 0 => ...`)
- [x] `assert!` and `assert_eq!` macros (with failure messages on stderr)
- [x] `panic!` with message output
- [x] `.len()` for arrays (compile-time) and `&str` (runtime)
- [x] `for i in 0..arr.len()` array iteration
- [x] Compound assignment on array indices (`arr[i] += val`)
- [x] Compound assignment on struct fields (`s.field += val`)
- [x] Enum variant type inference (`let s = State::Idle`)
  - while_let.rs — `while let` with literals and enums
  - guard.rs — match guards with bound variables
  - assert.rs — `assert!`, `assert_eq!` with pass/fail
  - arr_len.rs — `.len()`, `for` over arrays
  - for_arr.rs — `for i in 0..arr.len()` iteration
  - closure2.rs — multi-statement closures, chaining
  - compound2.rs — `+=` on array elements and struct fields
  - matrix.rs — struct with array, 2D indexing, trace
  - state.rs — enum state machine with methods

- [x] Traits and `impl Trait for Type` (static dispatch, multiple traits per type)
  - trait.rs — `Shape` trait with `area`, `perimeter`, `describe` on `Rect` and `Square`
  - trait2.rs — multiple traits on one type, associated constructors
  - panic.rs — `panic!` with message, expected exit code 1

- [x] Nested pattern matching (struct/tuple destructuring in let and match)
  - destruct2.rs — `let Point { x, y } = expr`, tuple match, struct match

- [x] `String` type (heap-backed, growable)
  - string2.rs — `String::from`, `.len()`, `.push_str()`, println
  - string3.rs — `String::new()`, incremental `push_str`

- [x] Generics (monomorphization)
  - generic.rs — `identity<T>`, `first<T>`, `second<T>`, `max<T>`
  - generic2.rs — `double<T>`, `swap<A, B>`, multiple type params

- [x] Data-carrying enums, `Option<T>`, `Result<T, E>`
  - option.rs — `Some(x)`, `None`, match, if-let
  - result.rs — `Ok(v)`, `Err(e)`, match, if-let, function returning Result

- [x] `Vec<T>` (heap-backed, growable)
  - vec.rs — `Vec::new()`, `.push()`, `.len()`, indexing, while loop
  - vec2.rs — `vec![1, 2, 3, 4, 5]`, push after init, iteration

- [x] `for x in collection` iteration (Vec, arrays)
  - for_vec.rs — `for x in vec`, `for x in array`, accumulation

- [x] Option/Result methods: `.unwrap()`, `.unwrap_or()`, `.is_some()`, `.is_none()`, `.is_ok()`, `.is_err()`
  - option2.rs — unwrap, unwrap_or, is_some, is_none, is_ok, is_err

- [x] General receiver type inference for method calls, field indexing
  - integration.rs — struct wrapping Vec, generics, for-in, if-let, all combined

- [x] `HashMap<K, V>` (open-addressing, linear probing)
  - hashmap.rs — `HashMap::new()`, `.insert()`, `.get()`, `.contains_key()`, `.len()`, update
  - hashmap2.rs — `.remove()`, len after remove, key absence check

- [x] Vec `.pop()` returns `Option<T>` (heap-allocated `[tag, payload]`), `.is_empty()`
  - vec3.rs — pop with `while let Some(val)` and `match`, is_empty check

- [x] Error handling (`?` operator)
  - try_op.rs — `divide(a, b)?`, nested `?`, early return on Err, Ok propagation

- [x] Enum `impl` blocks with custom methods
  - enum_method.rs — `map_double`, `or_else` on Option, mixed with built-in methods

- [x] `println!` bool formatting (`true`/`false`), `String` formatting, `String::is_empty()`
  - bool_fmt.rs — `println!("{}", bool_var)` prints `true`/`false`
  - string4.rs — `println!("{}", string_var)`, `.is_empty()`, `.push_str()`

- [x] Type aliases (`type Name = Type`)
  - type_alias.rs — `type Int = i32`, `type Pair = (i32, i32)`, function params/returns

- [x] Integer methods: `.abs()`, `.min()`, `.max()`, `.pow()`
  - int_methods.rs — abs, min, max, pow, chained calls

- [x] `format!` macro (builds heap-backed `String` with interpolation)
  - format2.rs — literal, integer args, multi-arg, `.len()` on result

- [x] Collection extras: `Vec::clear()`, `HashMap::is_empty()`, `HashMap::clear()`

- [x] String/&str methods: `.starts_with()`, `.ends_with()`, `.contains()`
  - str_methods.rs — runtime helper functions `__str_starts_with`, `__str_ends_with`, `__str_contains`

- [x] Fixed WASM opcode bugs: corrected `i32.le_s`→0x4C, `i32.ge_s`→0x4E (were wrong throughout)

- [x] String equality: `==` and `!=` on `&str` and `String` via runtime `__str_eq`
  - str_eq.rs — same/different strings, empty strings, `!=`, owned `String` equality

- [x] Closures as function arguments (`impl Fn(T) -> U`)
  - WASM `call_indirect` via function table, `Fn(T) -> U` type parsing, `compileClosure` to real WASM functions
  - higher_order.rs — `apply`, `apply_twice`, multi-param closures
  - higher_order2.rs — `fold`, void closures (`impl Fn(i32)`)

- [x] Capturing closures — heap-allocated env `[table_idx, cap0, cap1, ...]`
  - closure_capture.rs — single/multiple captures, fold with capture

- [x] Function pointers (`fn(T) -> U` params, `call_indirect` without closure env)
  - Function names as values emit WASM table indices
  - `fn(T) -> U` type syntax in `resolveTypeSyntax`
  - `isFnPtr` flag distinguishes plain fn pointers from closure env pointers
  - closure_arg.rs — `fn apply(f: fn(i32) -> i32, x: i32)`, plain fn pointer call
  - fn_ptr_higher.rs — higher-order fn pointer passing
  - fn_ptr_eq.rs — fn pointer result equality

- [x] `while let Some(x) = expr` with `ND_TUPLE_STRUCT_PAT` handling
  - Resolves `Some`/`None` and enum variant discriminants
  - Loads tag from offset 0, breaks on mismatch, binds payload fields
  - while_let_option.rs — `while let Some(top) = stack.pop()` summing `vec![1,2,3]` → 6

- [x] Built-in trait qualified calls: `Add::add(&x, &y)`, `Sub::sub`, `Mul::mul`, `Div::div`, `Rem::rem`
  - Auto-deref `&x` reference args for primitive types
  - trait_add.rs — `Add::add(&x, &y)` → 65

- [x] Intrinsics: `std::mem::transmute` (identity for same-size types)
  - transmute.rs — `transmute(Color::Red)` → 23
  - enum_transmute.rs — `transmute(Foo::C)` → 2

- [x] Raw pointer type syntax (`*const T`, `*mut T`) in `resolveTypeSyntax`
  - fn_as_ptr.rs — fn-as-value with call

- [x] `std::mem::size_of::<T>()` for structs, enums, nested structs
  - size_of_struct.rs — `Point`(8), `Wrapper`(4), `Tri`(12), `Color` enum(4)
  - size_of_nested.rs — `Point`(8), `Rect` with nested `Point`(16)

- [x] Vec iterator methods: `.iter().for_each()`, `.iter().fold()`, `.iter().map().collect()`, `.iter().filter().collect()`
  - vec_iter.rs — for_each, fold, map+collect, filter+collect

- [x] Slices (`&[T]`) — fat pointer `[data_ptr, len]`, indexing, `.len()`, `for` loop, `&arr`, `Vec::as_slice()`
  - slice.rs — array slicing, Vec slicing, function params, iteration

- [x] `use` / `mod` / module system — file-based `mod foo;`, inline `mod`, `use mod::item`, qualified `mod::fn()` calls
  - use_mod.rs — external module, inline module, use imports, qualified paths

- [x] Operator overloading via traits — `impl Add/Sub/Mul/PartialEq for Struct`, binary op dispatch to `Type::method`
  - ops.rs — Point arithmetic, scalar mul, equality

- [x] References (`&`, `&mut`) — heap-backed pointers for primitives, `*ptr` deref, `*ptr = val` assign-through, `&mut` writeback on function calls
  - refs.rs — `&x`, `*r`, `&mut`, `increment(&mut a)`, `swap(&mut x, &mut y)`, `sum_ref(&a, &b, &c)`

- [x] `Box<T>` — heap allocation, `Box::new(expr)`, `*b` deref, `*b = val`, auto-deref for field access
  - boxing.rs — `Box::new`, deref, mutation, pass to function, `Box<Struct>` field access

- [x] Name resolution & type checking pass — `resolve.ts` pre-pass: undefined variables, undefined functions, unknown types, wrong arity, unknown struct fields, scope-aware let/param binding
  - Catches: `cannot find value`, `cannot find function`, `cannot find type`, `has no field named`, `takes N argument(s) but M were supplied`

- [x] Lifetime elision — parse `&'a T`, propagate lifetimes to `RefTy`, auto-fill via elision rules (single-input, `&self` output)
  - lifetimes.rs — explicit `'a`, elided single-input, `&self` method return, multi-lifetime `pick_first`

- [x] Borrow checker with MIR + NLL — CFG-based liveness analysis, borrows end at last use (not scope end)
  - `mir.ts` — MIR data structures: locals, events (use/move/borrow/assign/storage), basic blocks, terminators, field tracking
  - `mir_build.ts` — AST → MIR lowering: CFG, field-specific move/borrow events, struct type tracking, Copy/Drop trait collection, method signature collection, closure capture analysis, reborrow detection, pattern-match borrows, tail-expression lowering
  - `nll.ts` — backward liveness, forward move tracking (whole + field-level), NLL borrow conflict checking, two-phase borrows, use-while-mutably-borrowed, drop safety, loop-move fixpoint
  - borrow.rs — Copy reuse, multiple shared refs, Box move, scope-based release, sequential `&mut`
  - borrow_fail.rs — use-after-move, `&mut` + `&` conflict (NLL-aware), double `&mut`, `&mut` of non-`mut`, borrow-after-move
  - nll.rs — borrows die at last use: `&mut` after unused `&`, shared-then-mut after last use, sequential `&mut` without scope boundary
  - partial_move.rs — move one field, keep using the other; partial move via function argument
  - partial_move_fail.rs — use of already-moved field
  - field_borrow.rs — `&mut p.a` + `&mut p.b` simultaneously (disjoint fields OK), same-field shared borrows
  - field_borrow_fail.rs — `&mut p.a` + `&mut p.a` conflict (same field)
  - derive_copy.rs — `#[derive(Copy)]` makes struct Copy, can reuse after pass-by-value
  - derive_copy_fail.rs — struct without `#[derive(Copy)]` is non-Copy, use-after-move
  - method_borrow.rs — `&self` / `&mut self` / `self` method signatures, proper receiver borrow/move
  - closure_move_fail.rs — `move` closure captures non-Copy value, use-after-move on outer variable
  - reborrow.rs — `let r2 = &mut *r1` reborrow, NLL releases r2 before r1 reuse
  - reborrow_fail.rs — using `r1` while reborrow `r2` is live
  - loop_move.rs — Copy types OK in loop iterations
  - loop_move_fail.rs — non-Copy value moved in loop body, detected on second iteration
  - match_borrow.rs — scrutinee borrows through match arms
  - temp_lifetime.rs — reference to local keeps temp alive through scope
  - Catches: `use of moved value`, `use of partially moved value`, `cannot borrow as mutable because also borrowed as immutable`, `cannot borrow as mutable more than once`, `not declared as mutable`, `value has been moved`, `cannot use ... because it was mutably borrowed`

- [x] `Copy` / `Drop` trait-based semantics — `#[derive(Copy)]`, `impl Copy for T`, `impl Drop for T` detected from crate; replaces hardcoded heuristics
- [x] Closure capture analysis — scans closure body for free variables, determines capture mode (read/mutate/move), emits borrow/move events at closure creation
- [x] Method signature awareness — collects `&self` / `&mut self` / `self` from impl blocks, emits proper receiver borrows (two-phase `&mut self`, move for `self`)
- [x] Reborrow modeling — `let r2 = &mut *r1` detects reborrow through reference, blocks use of `r1` while `r2` is live
- [x] Drop checking — Drop-type locals checked at scope exit for dangling borrows
- [x] Pattern-match borrows — scrutinee tracked as used through match arms
- [x] Loop-conditional move precision — fixpoint propagation detects moves across loop back-edges; also fixed tail-expression lowering
- [x] Temporary lifetime extension — `let r = &x;` borrows tracked through NLL liveness
- [x] Use-while-mutably-borrowed — using a variable while it's reborrowed produces an error
- [x] Conditional move precision — if-else CFG: move in one branch doesn't block the other; both-branches-move correctly errors after merge
- [x] While-let loop CFG — proper header/body/exit blocks with back-edge, break/continue support
- [x] Mutable closure captures — `&mut` capture emits mutable borrow event, enforces `mut` binding on captured variable
- [x] Deref-assign tracking — `*r = val` emits use of `r`; `p.field = val` emits field-level use
  - cond_move.rs — moved in one if-branch, used in other (OK)
  - cond_move_fail.rs — moved in both branches, used after merge
  - closure_mut_capture_fail.rs — closure mutably captures non-`mut` variable
  - deref_assign.rs — `*r = val` through mutable ref parameter

- [x] Lifetime subtyping / outlives (`'a: 'b` constraints) — region infrastructure in `regions.ts`, outlives constraint collection from generic bounds and where clauses, transitive constraint solving, return lifetime coercion checking
- [x] Variance analysis — per-struct per-lifetime-param variance computation (covariant for `&'a T`, invariant for `&'a mut T`), composition and join rules
- [x] Lifetime bounds on generics (`T: 'a`) — where-clause parsing of mixed trait+lifetime bounds, lifetime predicates in where clauses
- [x] Higher-ranked trait bounds (`for<'a>`) — HRTB parsing in type bounds (`for<'a> Fn(&'a T)`), skips universally-quantified lifetime params
- [x] Lifetime-only generic functions — functions with only lifetime params (no type params) now pass through resolve, MIR, NLL, and codegen (`hasTypeParams()` guard)
- [x] Lifetime argument storage — `PathSegment.lifetimeArgs` stores lifetime args in types like `Wrapper<'a>`
- [x] Undeclared lifetime detection — lifetimes used in types checked against declared generic params
- [x] Return lifetime validation — output lifetimes must appear in inputs or be reachable via outlives constraints
  - lifetime_subtype.rs — `'b: 'a` bound in generics, returning `&'a` from compatible input
  - lifetime_subtype_fail.rs — returning `&'b` where `&'a` expected without outlives bound
  - lifetime_undeclared_fail.rs — using `'b` without declaring it
  - lifetime_outlives.rs — returning shorter-lived ref from longer-lived input via bound
  - lifetime_transitive.rs — transitive outlives `'c: 'b: 'a`
  - lifetime_where.rs — outlives bound via where clause
  - lifetime_bound.rs — `where i32: 'a` lifetime bound on type
  - struct_lifetime.rs — struct with lifetime parameter `Wrapper<'a>`
  - hrtb.rs — `for<'a> Fn(&'a T)` HRTB parsing

- [x] Dangling reference detection — AST-level check in `regions.ts` rejects returning `&local_var` from functions that return reference types
  - dangling_ref.rs — returning reference to parameter (OK)
  - dangling_ref_fail.rs — returning reference to local variable
- [x] Call-site aliasing — two-phase call arg evaluation in `mir_build.ts` creates all borrow temps before using them, so `foo(&mut a, &a)` correctly detects conflicting borrows
  - call_alias_fail.rs — `&mut a` and `&a` passed to same function call
- [x] Mutation while borrowed — `&mut self` method call on shared-borrowed variable correctly detected by existing two-phase borrow + NLL conflict check
  - mut_while_borrowed_fail.rs — `b.set(10)` while `&b` is live
- [x] Assignment while borrowed — `x = val` or `x += val` while `&x` or `&mut x` is live, with field-sensitive disjoint tracking
  - assign_while_borrowed_fail.rs — `x = 10` while `&x` live
  - assign_while_mut_borrowed_fail.rs — `x = 10` while `&mut x` live
  - assign_op_borrowed_fail.rs — `x += 1` while `&x` live
  - nll_assign_ok.rs — NLL: borrow dead before assign (OK)
  - field_assign_borrow_fail.rs — `p.a = 10` while `&p.a` live
  - field_assign_disjoint.rs — `p.a = 10` while `&p.b` live (OK, disjoint)
- [x] Move while borrowed — moving a borrowed variable is rejected
  - move_while_borrowed_fail.rs — `take(s)` while `&s` live

- [x] Lifetime elision ambiguity — rejects functions returning references with 2+ ref inputs and no explicit lifetime annotations (Rust elision rules)
  - elision_ambiguous_fail.rs — `fn longest(x: &i32, y: &i32) -> &i32` rejected
  - lifetimes.rs — updated `longest` to use proper `<'a>` annotation
- [x] Struct dangling reference detection — catches `Struct { field: &local }` in return position
  - struct_dangling_fail.rs — `Ref { r: &x }` where `x` is local
  - struct_ref_param.rs — `Ref { r: x }` where `x` is a parameter (OK)
- [x] Scope-based region checking — `STORAGE_DEAD` of a borrowed local while borrower is live emits "does not live long enough"
  - scope_escape_fail.rs — `r = &x` in inner block, `x` dropped, `r` used after
  - scope_borrow_ok.rs — borrow within inner scope, does not escape (OK)
- [x] Return coercion through structs — lifetime mismatch detected when struct fields carry wrong lifetime
  - struct_lifetime_mismatch_fail.rs — `Ref<'b>` returned with `'a`-lifetime field
- [x] Variance analysis infrastructure — computes covariant/invariant/contravariant/bivariant for struct lifetime params (used by return coercion)
- [x] Closure capture borrows — shared closure captures emit proper `EVT_BORROW` with closure variable as borrower; `x = 10` while `|| x` is live rejected
  - closure_capture_fail.rs — `x = 10` while closure capturing `&x` is live
  - Local callees (closures) now emit `EVT_USE` so NLL liveness extends to call site
- [x] Nested closure transitive capture — inner closures propagate captured variables to outer closure
  - nested_closure_fail.rs — `x = 10` while outer closure transitively captures `x` through inner closure
- [x] For-loop iterator borrowing — `for x in &v` creates a borrow that spans the loop body
  - for_mutate_fail.rs — `v.push(*x)` inside `for x in &v` rejected (mutable borrow while immutably borrowed)
- [x] Built-in method signatures — Vec/String/HashMap methods registered with correct `&self`/`&mut self` modes
- [x] Type::new() constructor recognition — `let v = Vec::new()` sets structType for method resolution
- [x] Self-borrow skip in conflict checks — method receiver self-borrows excluded from persistent borrow tracking
- [x] Compound-assignment closure capture — `x += 1` inside closure detected as mutable capture via `ND_ASSIGN_OP_EXPR`
  - closure_mut_borrow_fail.rs — closure with `x += 1` prevents shared borrow of `x`
- [x] Method return value borrowing — `let val = v.get(0)` creates a borrow from `val` to `v`, preventing mutation while `val` is live
  - method_return_borrow_fail.rs — `v.push(2)` while `v.get(0)` result is live
  - method_return_borrow_ok.rs — NLL: shared borrow dead before push (OK)
  - Known borrow-returning methods: `get`, `first`, `last`, `iter`, `as_str`, etc.

- [x] Polonius-style origin tracking — per-local loan sets with forward dataflow
  - Each borrow creates a loan; each reference-holding local tracks which loans it holds (its "origin")
  - `EVT_BORROW` sets origin; `EVT_ASSIGN` clears origin (unless just set by borrow/copyFrom)
  - `copyFrom` on `EVT_STORAGE_LIVE` propagates origins for reference copies (`let r2 = r`)
  - Forward fixed-point dataflow with union at join points (loop/branch merging)
  - Loan is active at a point if **any** live local holds it — replaces simple borrower-liveness
  - Fixes: rebinding ref drops old loan; ref copy preserves loan; conditional borrows at joins
  - polonius_rebind_ok.rs — `r = &y` drops old `&x` loan, allowing `x = 20`
  - polonius_ref_copy_fail.rs — `let r2 = r` copies origin; `x = 20` rejected while `r2` live
  - polonius_copy_rebind_fail.rs — rebind `r` doesn't affect `r2`'s copy of old origin
  - polonius_conditional_fail.rs — at join `r` might hold `&x`; assign rejected

- [x] Variance enforcement at coercion sites — lifetime checks at let-assignments, call return, and call-site arguments
  - `let r: &'a T = y` where `y: &'b T` requires `'b: 'a`
  - Call return: `id(y)` where `id<'a>(x: &'a) -> &'a` maps callee return lifetime to concrete arg lifetime
  - Call constraints: callee's `'b: 'a` bounds checked with caller's concrete lifetimes
  - Callee resolved via `fnMap` (IdentExpr and PathExpr callees)
  - variance_let_assign_fail.rs — `let r: &'a = y` where `y: &'b` without bound
  - variance_call_return_fail.rs — `id(y)` returns `'b` but `'a` expected
  - variance_shorten_ok.rs — `'b: 'a` bound allows shortening
  - variance_call_bound_ok.rs — call with satisfied bounds compiles

- [x] Multi-lifetime struct coercion — positional lifetime checking for structs with multiple lifetime params
  - `collectExprLifetimes` extracts per-field lifetimes from struct constructors
  - `checkLetCoercion` checks all lifetime positions pairwise
  - variance_multi_lt_fail.rs — `Pair<'a,'b>` with wrong `'c` in second field
  - variance_multi_lt_ok.rs — matching lifetimes compile

- [x] Expression lifetime inference — deref, nested calls, blocks, if-exprs, struct constructors
  - `exprLifetime` handles: `ND_UNARY_EXPR`+`UOP_DEREF`, `ND_CALL_EXPR`, `ND_BLOCK_EXPR`, `ND_IF_EXPR`, `ND_STRUCT_EXPR`, `ND_FIELD_EXPR`
  - `callResultLifetime` handles both `IdentExpr` and `PathExpr` callees
  - variance_call_let_fail.rs — `let r: &'a = id(y)` without bound
  - variance_deref_fail.rs — `*y` propagates inner lifetime
  - variance_block_fail.rs — `{ y }` propagates tail lifetime
  - variance_call_let_ok.rs — call result with bound satisfied

- [x] Drop trait / destructor support
  - codegen detects `impl Drop for T` and `#[derive(Copy)]` types in `collectDefs`
  - `emitScopeDrops()` calls `Type::drop(&mut self)` for Drop locals at scope exit
  - locals dropped in reverse declaration order (matching MIR `EVT_STORAGE_DEAD` order)
  - inner-block locals dropped before outer scope continues
  - NLL `checkDropSafety` validates destructor borrow safety
  - drop_basic.rs — destructor called at scope exit
  - drop_order.rs — reverse declaration order verified
  - drop_scope.rs — inner block drops before outer continues

- [x] Derive macros (`Debug`, `Clone`, `Copy`)
  - `#[derive(Debug)]` — `{:?}` format prints `StructName { field: val, ... }`
  - `#[derive(Clone)]` — generates `Type::clone(&self) -> Self` that allocates + copies fields
  - `#[derive(Copy)]` — marks struct as Copy type (no move semantics in MIR/NLL)
  - `hasDeriveAttr` parses comma-separated derive names from attribute tokens
  - `inferStructType` propagates struct type through clone() method calls
  - derive_debug.rs — `{:?}` prints struct fields
  - derive_clone.rs — clone creates independent copy
  - derive_copy.rs — Copy struct usable after pass-by-value

- [x] Byte string literals (`b"..."`) and byte string indexing
  - byte_string.rs — `b"hello"[1]` → 101

- [x] Integer `.to_string()` method (via `__itoa` + heap `String` allocation)
  - to_string.rs — `42.to_string()` → "42"
  - autobind.rs — `x.to_string()` with println

- [x] Const-to-const evaluation — recursive compile-time expression evaluation (`const RANGE: i32 = MAX - MIN`)
  - `constEval()` handles literals, ident references to other consts, binary/unary ops, parens
  - const_expr.rs — const arithmetic, clamping with const bounds

- [x] Variable shadowing — `let x = x + 1` reads old binding, defines new one
  - Reordered let codegen: generate init before defining binding in scope
  - shadowing.rs — same-scope and nested-block shadowing

- [x] Forward function references / mutual recursion
  - Pre-declare WASM function stubs during `collectItem` via `mod.addFunc()`
  - `WasmModule.addFunc()` returns existing stub if already declared
  - recursion_mutual.rs — `is_even`/`is_odd` mutual recursion

- [x] Consuming-self method chaining (`Builder::new().set_x(10).set_y(20)`)
  - Method call receiver type inference for `ND_CALL_EXPR` and `ND_METHOD_EXPR` receivers
  - impl_method_chain.rs — builder pattern with by-value self

- [x] Functional struct update syntax (`Point { x: 10, ..p1 }`)
  - `genStructLit` copies all fields from `se.rest` base expression before explicit overrides
  - struct_update.rs — partial and full struct updates

- [x] Default trait methods
  - `traitItems` map stores trait AST nodes; `genImpl` injects default methods not overridden
  - Pre-declares default methods during `collectItem` for forward references
  - trait_default.rs — inherited and overridden default methods

- [x] Built-in `Result<T,E>` enum with `Ok`/`Err` constructors
  - Registered in both codegen and resolver prelude (like `Option`)
  - `is_ok()`, `is_err()` methods
  - enum_option_result.rs — Option chaining, Result construction and status checks

- [x] Struct-like enum variants (`Circle { radius: i32 }`)
  - `genStructEnumVariant()` for construction with named fields
  - Struct-like enum variant pattern matching in `genMatchArms`
  - struct_in_enum.rs — struct-like variant construction and pattern matching

- [x] Unit struct type inference — `inferExprType` recognizes unit struct idents (e.g., `Dog`) as `StructTy`

## In Progress / Next

## Pending — Borrow Checker / Lifetimes (deeper architecture)
- [ ] Full region inference — auto-infer lifetime parameters without explicit annotations
- [ ] Lifetime elision at call sites with generic lifetime substitution
- [ ] Mutable reference reborrow coercion in nested positions (e.g. `&mut &mut T`)
- [ ] Variance-aware coercion for struct fields (covariant `&'a T` inside struct, invariant `&'a mut T`)
- [ ] Lifetime bounds on trait/impl methods (currently only free functions and impl methods resolved by name)
- [ ] Higher-ranked trait bounds (HRTB) lifetime checking (`for<'a> Fn(&'a T)`)

## Pending — Language Features

- [x] Multi-file compilation
  - `loadModules` in index.ts recursively loads `mod foo;` files before any pass
  - All passes (resolve, regions, mir_build, codegen) traverse `ND_MOD_ITEM` items
  - Module-qualified struct/function names (`mod::Type`, `mod::fn`)
  - `impl` methods correctly qualified inside modules
  - Supports `name.rs` and `name/mod.rs` file patterns
  - test.sh skips `_` prefixed helper/module files
  - mod_inline.rs — inline `mod { }` with path-qualified calls
  - multi_file.rs — `mod _math;` loads functions from `_math.rs`
  - multi_file_struct.rs — struct + impl from external module file

## Pending — Tooling
- [x] Cargo: TOML parser
  - `cargo/assembly/toml.ts`: strings, integers, floats, booleans, arrays, tables, inline tables
  - Handles `[section]`, `[[array-of-tables]]`, dotted keys, inline comments
- [x] Cargo: `cargo build` / `cargo run`
  - Embeds full rustc pipeline (parse → resolve → lifetime → NLL → codegen)
  - Reads `Cargo.toml`, compiles `src/main.rs` to `target/debug/<name>.wasm`
  - `cargo new <name>` / `cargo init` scaffolding
  - `--release` flag support
- [ ] Cargo: WASIP2 HTTP client for crate registry
- [ ] Cargo: dependency resolution (local path deps)
- [ ] Minimal `std` library stubs (`std::io`, `std::fmt`, `std::process`)
- [ ] `--emit wat` real WAT output
- [x] Error reporting with source locations
  - `SourceMap` class in token.ts: byte offset → `file:line:col` with binary search
  - `formatError()` renders `error[category]: file:line:col: message` + source snippet
  - `ResolveError` class with message + span (replaces plain strings)
  - All 3 error passes (resolve, lifetime, borrow) use SourceMap formatting
  - Module sources registered in SourceMap during `loadModules()`

## Architecture
- **Compiler**: `rust/rustc/assembly/` (AssemblyScript → WASI WASM) — parse → resolve → MIR build → NLL check → codegen
- **Cargo**: `rust/cargo/assembly/` (AssemblyScript → WASI WASM, embeds rustc)
  - WASIP1 core module: `cargo/dist/cargo.wasm`
  - WASIP2 component: `cargo/dist/cargo.component.wasm` (via `wasm-tools component new` + adapter)
  - Build: `cd cargo && npm run build` (WASIP1) or `npm run build:p2` (WASIP2)
- **Tests**: `rust/tests/*.rs`
- **Build rustc**: `cd rustc && npm run build`
- **Compile**: `wasmtime --dir . rustc/dist/rustc.wasm -- tests/hello.rs -o tests/hello.wasm`
- **Cargo build**: `wasmtime --dir <project> cargo/dist/cargo.wasm build`
- **Run**: `wasmtime tests/hello.wasm`

## Known Issues
- IDE shows TypeScript lint errors for AssemblyScript types (`i32`, `u8`, `Map`, etc.) — these are harmless; `npm run build` succeeds via the AssemblyScript compiler.
- Writes through mutable references (`*r = val`) don't always persist in codegen (inner-scope writeback limitation).
- Capturing closures copy values at creation time in codegen (borrow checker now tracks captures, but codegen still copies).
