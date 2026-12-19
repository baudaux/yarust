// Test: string escape sequences including \xNN and \u{NNNN}
// expect: tab:	end
// expect: A
// expect: 🦀

fn main() {
    println!("tab:\tend");
    println!("\x41");
    println!("\u{1F980}");
}
