export type Style = "full" | "short" | "words"

export interface FormatOptions {
    /** "full" = 2,49,999 · "short" = 2.5 L / 3.5 Cr · "words" = Two lakh ... Default "full". */
    style?: Style
    /** Decimal places. "auto" shows paise only when there are any. Whole numbers stay whole in "short". Default "auto". */
    decimals?: "auto" | 0 | 1 | 2
    /** Add ₹ (or "Rupees" in words). Default true. */
    symbol?: boolean
}

export interface TextOptions {
    style?: Style
    decimals?: "auto" | 0 | 1 | 2
    /** Add ₹ to the plain numbers that `plainNumbers` changes. Default false. */
    addSymbol?: boolean
    /** Also change plain numbers like 249999. Can catch pincodes and order numbers. Default false. */
    plainNumbers?: boolean
}

export interface TextResult {
    text: string
    /** How many prices were recognised, including any that were already formatted correctly. */
    count: number
}

const LAKH = 1e5
const CRORE = 1e7

const ONES = ["", "one", "two", "three", "four", "five", "six", "seven", "eight", "nine", "ten", "eleven", "twelve",
    "thirteen", "fourteen", "fifteen", "sixteen", "seventeen", "eighteen", "nineteen"]
const TENS = ["", "", "twenty", "thirty", "forty", "fifty", "sixty", "seventy", "eighty", "ninety"]

function under100(n: number): string {
    if (n < 20) return ONES[n]
    return TENS[Math.floor(n / 10)] + (n % 10 ? "-" + ONES[n % 10] : "")
}

function under1000(n: number): string {
    const h = Math.floor(n / 100)
    const r = n % 100
    return [h ? ONES[h] + " hundred" : "", r ? under100(r) : ""].filter(Boolean).join(" ")
}

function words(n: number): string {
    if (n === 0) return "zero"
    const crore = Math.floor(n / CRORE)
    const lakh = Math.floor((n % CRORE) / LAKH)
    const thousand = Math.floor((n % LAKH) / 1000)
    const rest = n % 1000
    const parts: string[] = []
    if (crore) parts.push(words(crore) + " crore")
    if (lakh) parts.push(under100(lakh) + " lakh")
    if (thousand) parts.push(under100(thousand) + " thousand")
    if (rest) parts.push(under1000(rest))
    return parts.join(" ")
}

const capitalise = (s: string) => s.charAt(0).toUpperCase() + s.slice(1)

const isSafe = (n: number) => Number.isFinite(n) && Math.abs(n) <= Number.MAX_SAFE_INTEGER

function groupIndian(int: string): string {
    if (int.length <= 3) return int
    return int.slice(0, -3).replace(/\B(?=(\d{2})+(?!\d))/g, ",") + "," + int.slice(-3)
}

/** 249999 -> "Two lakh forty-nine thousand nine hundred ninety-nine". Drops any fraction. */
export function toIndianWords(value: number): string {
    if (!isSafe(value)) return ""
    const n = Math.floor(Math.abs(value))
    return capitalise((value < 0 && n > 0 ? "minus " : "") + words(n))
}

/** 249999 -> "₹2,49,999". Returns "" for NaN, Infinity and numbers too large to be exact. */
export function formatINR(value: number, options: FormatOptions = {}): string {
    if (!isSafe(value)) return ""
    const { style = "full", decimals = "auto", symbol = true } = options
    const v = Math.abs(value)

    if (style === "words") {
        const [rupees, paise] = v.toFixed(2).split(".").map(Number)
        const sign = value < 0 && (rupees || paise) ? "minus " : ""
        const body = capitalise(sign + words(rupees) + (paise ? ` and ${under100(paise)} paise` : ""))
        return symbol ? "Rupees " + body : body
    }

    let body: string
    if (style === "short" && v >= LAKH) {
        const lakhs = Number((v / LAKH).toFixed(2))
        // 99,99,999 rounds to 100 lakh, which should read as 1 crore.
        body = lakhs >= 100 ? Number((v / CRORE).toFixed(2)) + " Cr" : lakhs + " L"
    } else {
        const whole = v.toFixed(2).endsWith(".00")
        const places = whole && (decimals === "auto" || style === "short") ? 0 : decimals === "auto" ? 2 : decimals
        const [int, fraction] = v.toFixed(places).split(".")
        body = groupIndian(int) + (fraction ? "." + fraction : "")
    }
    const sign = value < 0 && /[1-9]/.test(body) ? "-" : ""
    return sign + (symbol ? "₹" : "") + body
}

/** discountPercent(1499, 2999) -> 50. Returns 0 when there is no discount. */
export function discountPercent(price: number, mrp: number): number {
    if (!Number.isFinite(price) || !Number.isFinite(mrp) || price < 0 || mrp <= price) return 0
    return Math.round(((mrp - price) / mrp) * 100)
}

const SPACE = "[^\\S\\r\\n]*"
const UNIT = "(?:lakhs?|lacs?|crores?|cr|l|k)\\b"
const PRICE = new RegExp(
    // A currency marker, or a number that is not glued to a word or another number.
    `(?:(₹|(?<![\\p{L}\\p{N}_])(?:Rs\\.?|INR))${SPACE}|(?<![\\p{L}\\p{N}_.,]))` +
        // 2,49,999 / 249,999 (the last group must have 3 digits, so "28,30,32" is a list) or 249999.
        `(\\d{1,3}(?:,\\d{2,3})*,\\d{3}|\\d+)(\\.\\d+)?(?![\\d]|[.,]\\d)` +
        `(?:${SPACE}(${UNIT}))?`,
    "giu"
)
// Ranges. In "₹2-3 L" the 2 also means lakh, so converting either side alone would change the meaning.
const TO = `${SPACE}(?:[-–—]|to\\b)${SPACE}`
const MARKER = "(?:₹|Rs\\.?|INR)"
const THEN_UNMARKED_UNIT = new RegExp(`^${TO}\\d[\\d,.]*${SPACE}${UNIT}`, "iu")
const THEN_MARKED_UNIT = new RegExp(`^${TO}${MARKER}${SPACE}\\d[\\d,.]*${SPACE}${UNIT}`, "iu")
const AFTER_BARE_AMOUNT = new RegExp(`${MARKER}${SPACE}\\d{1,3}(?:\\.\\d+)?${TO}$`, "iu")
// Units we don't convert ("₹5 million").
const OTHER_UNIT = /^[^\S\r\n]*(?:thousand|mn?|million|bn?|billion)\b/i

/** Finds prices inside a sentence and rewrites them, leaving other numbers alone. */
export function formatPricesInText(text: string, options: TextOptions = {}): TextResult {
    const { style = "full", decimals = "auto", addSymbol = false, plainNumbers = false } = options
    let count = 0

    const out = text.replace(PRICE, (match: string, marker: string | undefined, int: string, fraction = "", unit: string | undefined, offset: number) => {
        const after = text.slice(offset + match.length)
        if (OTHER_UNIT.test(after) || THEN_UNMARKED_UNIT.test(after)) return match
        if (marker && !unit && int.length <= 3 && THEN_MARKED_UNIT.test(after)) return match
        if (marker && unit && AFTER_BARE_AMOUNT.test(text.slice(0, offset))) return match

        if (!marker) {
            // "5 L" may be litres and "5K" a run.
            if (unit) return match
            // "10,000+ customers" is a count.
            if (after.startsWith("+")) return match
            if (!int.includes(",")) {
                if (!plainNumbers || int.length < 4 || int.length >= 10) return match
                if (!fraction && /^(19|20)\d{2}$/.test(int)) return match
                // Part of a phone number, date or code: "98765 43210", "+91 98765".
                if (/[\d+][ -]$/.test(text.slice(0, offset)) || /^[ -]\d/.test(after)) return match
            }
        }

        let value = Number(int.replace(/,/g, "") + fraction)
        if (unit) value = Number((value * (/^c/i.test(unit) ? CRORE : /^l/i.test(unit) ? LAKH : 1000)).toFixed(2))
        // Without a currency sign it may be a count: "1,500 customers" gets no ₹ and no ".00".
        const formatted = marker
            ? formatINR(value, { style, decimals, symbol: true })
            : formatINR(value, { style, decimals: Math.min(2, Math.max(0, fraction.length - 1)) as 0 | 1 | 2, symbol: addSymbol && !int.includes(",") })
        if (!formatted) return match
        count++
        return formatted
    })
    return { text: out, count }
}
