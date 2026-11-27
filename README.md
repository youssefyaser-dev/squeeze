# Squeeze

Huffman compression you can see. Type some text and the page builds the code tree, lists each symbol's code, and shows how close the result gets to the entropy limit.

![Squeeze](docs/screenshots/tree.png)

## How it works
`src/huffman.js` counts bytes, builds the tree, turns it into code lengths, and assigns canonical codes so only the lengths have to be stored. `compress` writes a small header (length, symbol count, symbol and length pairs) followed by the packed bits. `decompress` rebuilds the codes from the header and reads the bits back.

## Tests
The textbook example reaches the known optimal cost of 224 bits, the lengths satisfy the Kraft equality, the codes are prefix free, average length stays within one bit of entropy, text, binary and unicode input round trip, and truncated data throws.

## Run
```
npm test
npm start   # http://localhost:8805
```
