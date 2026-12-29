import assert from "node:assert/strict"
import { test } from "node:test"
import { discountPercent, formatINR, formatPricesInText, toIndianWords } from "../dist/index.js"

const text = (s, o) => formatPricesInText(s, o).text
const same = (s, o) => assert.equal(text(s, o), s)

test("full style matches the built-in en-IN grouping", () => {
    const intl = new Intl.NumberFormat("en-IN")
    for (const n of [0, 5, 999, 1000, 99999, 100000, 249999, 12345678, 1234567890, Number.MAX_SAFE_INTEGER]) {
        assert.equal(formatINR(n, { symbol: false }), intl.format(n))
    }
})

test("paise", () => {
    assert.equal(formatINR(499.5), "₹499.50")
    assert.equal(formatINR(499), "₹499")
    assert.equal(formatINR(499, { decimals: 2 }), "₹499.00")
    assert.equal(formatINR(499.5, { decimals: 0 }), "₹500")
})

test("negative and invalid values", () => {
    assert.equal(formatINR(-249999), "-₹2,49,999")
    assert.equal(formatINR(-0.001), "₹0")
    for (const n of [NaN, Infinity, 1e21]) assert.equal(formatINR(n), "")
})

test("short style", () => {
    const short = (n) => formatINR(n, { style: "short" })
    assert.equal(short(99999), "₹99,999")
    assert.equal(short(100000), "₹1 L")
    assert.equal(short(249999), "₹2.5 L")
    assert.equal(short(9999999), "₹1 Cr")
    assert.equal(short(35000000), "₹3.5 Cr")
})

test("words", () => {
    assert.equal(toIndianWords(0), "Zero")
    assert.equal(toIndianWords(249999), "Two lakh forty-nine thousand nine hundred ninety-nine")
    assert.equal(toIndianWords(12e9), "One thousand two hundred crore")
    assert.equal(formatINR(2.5, { style: "words" }), "Rupees Two and fifty paise")
    assert.equal(formatINR(1500, { style: "words", symbol: false }), "One thousand five hundred")
})

test("discount", () => {
    assert.equal(discountPercent(1499, 2999), 50)
    assert.equal(discountPercent(2999, 1499), 0)
    assert.equal(discountPercent(0, 0), 0)
})

test("finds prices with a currency marker", () => {
    assert.equal(text("Starting at Rs 249999 · MRP ₹3,49,999"), "Starting at ₹2,49,999 · MRP ₹3,49,999")
    assert.equal(text("rs. 5000, INR 249,999 and ₹ 249999"), "₹5,000, ₹2,49,999 and ₹2,49,999")
    assert.equal(text("₹249999/- only."), "₹2,49,999/- only.")
    assert.equal(text("₹100000-200000"), "₹1,00,000-200000")
})

test("reads lakh and crore, so running it twice is safe", () => {
    assert.equal(text("₹2.5 L"), "₹2,50,000")
    assert.equal(text("Rs 3.5 crore"), "₹3,50,00,000")
    for (const style of ["full", "short"]) {
        const once = text("₹249999, ₹ 2,49,999, ₹35000000, ₹499.50", { style })
        assert.equal(text(once, { style }), once)
    }
})

test("leaves things that are not prices alone", () => {
    for (const s of ["Call 9876543210", "Pincode 400001", "Since 2019", "Sizes 28,30,32", "5K run", "5 L water tank", "₹5 million",
        "₹2-3 L", "₹2 to 3 crore", "₹2-₹3 L", "₹50-60K", "₹2.5 L - 3 L", "2,00,000 L tank", "v1.2.3", "hrs 5000", "10,000+ customers"]) {
        same(s)
        same(s, { style: "short" })
    }
    same("₹2-3 L", { style: "words" })
})

test("addSymbol and plainNumbers are opt-in", () => {
    assert.equal(text("249,999"), "2,49,999")
    assert.equal(text("Now 249999", { plainNumbers: true, addSymbol: true }), "Now ₹2,49,999")
    for (const s of ["9876543210", "98765 43210", "+91 98765 43210", "2026", "999"]) same(s, { plainNumbers: true, addSymbol: true })
})

test("counts without a currency marker", () => {
    same("1,500 customers", { decimals: 2, addSymbol: true, plainNumbers: true })
    same("10,000+ customers", { decimals: 2, addSymbol: true })
    assert.equal(text("₹10000+", { decimals: 2 }), "₹10,000.00+")
})

test("units and ranges", () => {
    assert.equal(text("₹2.5 lacs"), "₹2,50,000")
    assert.equal(text("₹5 LAKH"), "₹5,00,000")
    assert.equal(text("₹50K"), "₹50,000")
    assert.equal(text("₹2 L - ₹3 L"), "₹2,00,000 - ₹3,00,000")
    assert.equal(text("₹50,000 - ₹1 L"), "₹50,000 - ₹1,00,000")
    assert.equal(text("₹5,000", { style: "short", decimals: 2 }), "₹5,000")
})

test("counts the prices it recognised", () => {
    assert.equal(formatPricesInText("₹1000 and Rs 2000, call 9876543210").count, 2)
    assert.equal(formatPricesInText("").count, 0)
})
