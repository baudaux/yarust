//@ run-pass
// Test: string escape sequences including \xNN and \u{NNNN}

fn main() {
    println!("tab:\tend");
    println!("\x41");
    println!("\u{1F980}");
}
