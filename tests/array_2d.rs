//@ run-pass
// Test: 2D array (array of arrays)

fn main() {
    let grid = [[1, 2, 3], [4, 5, 6], [7, 8, 9]];

    assert_eq!(grid[0][0], 1);
    assert_eq!(grid[1][1], 5);
    assert_eq!(grid[2][2], 9);

    // Sum all elements
    let mut total = 0;
    let mut r = 0;
    while r < 3 {
        let mut c = 0;
        while c < 3 {
            total += grid[r][c];
            c += 1;
        }
        r += 1;
    }
    assert_eq!(total, 45);

    // Diagonal sum
    let diag = grid[0][0] + grid[1][1] + grid[2][2];
    assert_eq!(diag, 15);
}
