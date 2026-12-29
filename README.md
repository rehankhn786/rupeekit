# rupeekit

Find Indian Rupee prices inside text and format them properly.

```js
import { formatPricesInText } from "rupeekit"

formatPricesInText("Was Rs 349999, now ₹249999. Call 9876543210").text
// "Was ₹3,49,999, now ₹2,49,999. Call 9876543210"
```

Phone numbers, pincodes and years stay as they are. No dependencies, no network calls, TypeScript types included.

If you only need commas on a number you already have, JavaScript's built-in `Intl.NumberFormat("en-IN")` does that. Use rupeekit for prices mixed into text, `₹2.5 L` / `₹3.5 Cr`, or amounts in words.

## Install

```sh
npm install rupeekit
```

## Usage

### `formatPricesInText(text, options?)`

Returns `{ text, count }`, where `count` is the number of prices it recognised.

```js
formatPricesInText("Flats from INR 7500000", { style: "short" }).text // "Flats from ₹75 L"
formatPricesInText("Budget: ₹2.5 lakh").text                          // "Budget: ₹2,50,000"
```

| Option | Default | What it does |
|---|---|---|
| `style` | `"full"` | `"full"` (2,49,999), `"short"` (2.5 L) or `"words"` |
| `decimals` | `"auto"` | `"auto"` shows paise only when there are any. Or `0`, `1`, `2`, for prices with a currency sign |
| `addSymbol` | `false` | Add ₹ to the bare numbers that `plainNumbers` changes |
| `plainNumbers` | `false` | Also change bare numbers like `249999`. This can catch pincodes and order numbers |

### `formatINR(value, options?)`

```js
formatINR(249999)                     // "₹2,49,999"
formatINR(249999, { style: "short" }) // "₹2.5 L"
formatINR(1500, { style: "words" })   // "Rupees One thousand five hundred"
formatINR(249999, { symbol: false })  // "2,49,999"
```

Takes `style`, `decimals` and `symbol` (default `true`).

### `toIndianWords(value)` and `discountPercent(price, mrp)`

```js
toIndianWords(250000)       // "Two lakh fifty thousand"
discountPercent(1499, 2999) // 50
```

## Good to know

- Short style rounds to two decimals, so ₹2,49,999 becomes ₹2.5 L.
- `₹5 million` and shared ranges like `₹2-3 L` are left unchanged. So are `5 L` and `5K` without a currency sign, because they may be litres or a run.
- Numbers beyond `Number.MAX_SAFE_INTEGER` return an empty string, because JavaScript can't hold them exactly.

## Contributing

Found a price it misses, or a number it shouldn't touch? Open an issue with the exact text. To work on the code, run `npm install`, then `npm test`.

## Framer

Using Framer? The [RupeeKit plugin](https://www.framer.com/marketplace/plugins/rupeekit/) does this on the canvas.

## Licence

MIT
