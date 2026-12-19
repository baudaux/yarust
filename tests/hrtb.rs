// Test: higher-ranked trait bounds — for<'a> syntax parses correctly
// HRTB requires generics + trait solver to fully execute; this test verifies
// that for<'a> in trait bounds and where clauses parses without error,
// and that a concrete lifetime-polymorphic function works.
// expect: val=10

// These generic declarations are parsed but skipped by codegen (no monomorphization yet).
// They exercise the HRTB parser path: for<'a> in bounds and where clauses.
fn with_hrtb_bound<F: for<'a> Fn(&'a i32) -> &'a i32>(f: F) -> i32 { 0 }
fn with_hrtb_where<F>(f: F) -> i32 where F: for<'a, 'b> Fn(&'a i32, &'b i32) -> &'a i32 { 0 }

// Concrete lifetime-polymorphic function (works for any caller lifetime)
fn identity<'a>(x: &'a i32) -> &'a i32 {
    x
}

fn main() {
    let x = 10;
    let r = identity(&x);
    println!("val={}", *r);
}
