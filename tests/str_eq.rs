// expect: eq same: true
// expect: eq diff: false
// expect: ne: true
// expect: match hello: yes
// expect: empty eq: true
// expect: String eq: true

fn main() {
    let a = "hello";
    let b = "hello";
    let c = "world";

    if a == b {
        println!("eq same: true");
    } else {
        println!("eq same: false");
    }

    if a == c {
        println!("eq diff: true");
    } else {
        println!("eq diff: false");
    }

    if a != c {
        println!("ne: true");
    } else {
        println!("ne: false");
    }

    // String equality in match-like if chains
    let greeting = "hello";
    if greeting == "hello" {
        println!("match hello: yes");
    } else {
        println!("match hello: no");
    }

    // Empty strings
    let e1 = "";
    let e2 = "";
    if e1 == e2 {
        println!("empty eq: true");
    }

    // String type
    let s1 = String::from("test");
    let s2 = String::from("test");
    if s1 == s2 {
        println!("String eq: true");
    }
}
