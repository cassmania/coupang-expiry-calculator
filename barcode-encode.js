// 바코드 막대 패턴 계산(화면과 무관한 순수 함수). 1=막대, 0=빈칸. 브라우저와 Node 시험에서 함께 씁니다.
(function (root) {
    const C128 = "212222 222122 222221 121223 121322 131222 122213 122312 132212 221213 221312 231212 112232 122132 122231 113222 123122 123221 223211 221132 221231 213212 223112 312131 311222 321122 321221 312212 322112 322211 212123 212321 232121 111323 131123 131321 112313 132113 132311 211313 231113 231311 112133 112331 132131 113123 113321 133121 313121 211331 231131 213113 213311 213131 311123 311321 331121 312113 312311 332111 314111 221411 431111 111224 111422 121124 121421 141122 141221 112214 112412 122114 122411 142112 142211 241211 221114 413111 241112 134111 111242 121142 121241 114212 124112 124211 411212 421112 421211 212141 214121 412121 111143 111341 131141 114113 114311 411113 411311 113141 114131 311141 411131 211412 211214 211232 2331112".split(" ");
    const L = "0001101 0011001 0010011 0111101 0100011 0110001 0101111 0111011 0110111 0001011".split(" ");
    const G = "0100111 0110011 0011011 0100001 0011101 0111001 0000101 0010001 0001001 0010111".split(" ");
    const R = L.map((p) => p.replace(/[01]/g, (b) => (b === "0" ? "1" : "0")));
    const PARITY = "LLLLLL LLGLGG LLGGLG LLGGGL LGLLGG LGGLLG LGGGLL LGLGLG LGLGGL LGGLGL".split(" ");

    function runs(widths) {
        let bar = 1;
        return [...widths].map((w) => { const s = (bar ? "1" : "0").repeat(Number(w)); bar ^= 1; return s; }).join("");
    }

    // 코드128 세트B: 공백~~(ASCII 32~126)만 표현합니다. ponytail: 숫자 전용 세트C 압축은 생략(폭이 조금 넓어짐).
    function code128(text) {
        if (!text || ![...text].every((c) => c >= " " && c <= "~")) return null;
        const values = [...text].map((c) => c.charCodeAt(0) - 32);
        const sum = values.reduce((acc, v, i) => acc + v * (i + 1), 104);
        const seq = [104, ...values, sum % 103, 106];
        return seq.map((v) => runs(C128[v])).join("");
    }

    function ean13Check(d12) {
        const s = [...d12].reduce((a, c, i) => a + Number(c) * (i % 2 ? 3 : 1), 0);
        return String((10 - (s % 10)) % 10);
    }

    // 12자리는 검증 숫자를 붙이고, 13자리는 검증 숫자가 맞을 때만 EAN-13으로 그립니다.
    function ean13(digits) {
        if (!/^\d{12,13}$/.test(digits)) return null;
        const full = digits.length === 12 ? digits + ean13Check(digits) : digits;
        if (full[12] !== ean13Check(full.slice(0, 12))) return null;
        const par = PARITY[Number(full[0])];
        let out = "101";
        for (let i = 0; i < 6; i++) out += (par[i] === "L" ? L : G)[Number(full[i + 1])];
        out += "01010";
        for (let i = 7; i < 13; i++) out += R[Number(full[i])];
        return { bits: out + "101", code: full };
    }

    // 값에 맞는 형식을 골라 {bits, code, format}을 돌려줍니다. 그릴 수 없으면 null.
    function encode(text) {
        const e = ean13(text);
        if (e) return { bits: e.bits, code: e.code, format: "EAN-13" };
        const c = code128(text);
        return c ? { bits: c, code: text, format: "CODE128" } : null;
    }

    // 막대 패턴을 SVG 문자열로 만듭니다(양쪽 여백 10칸).
    function toSvg(bits, height) {
        const q = 10;
        let x = 0, rects = "";
        while (x < bits.length) {
            if (bits[x] === "1") {
                let w = 1;
                while (bits[x + w] === "1") w++;
                rects += `<rect x="${x + q}" y="0" width="${w}" height="${height}"/>`;
                x += w;
            } else x++;
        }
        const W = bits.length + q * 2;
        return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${W} ${height}" preserveAspectRatio="none" fill="#111" shape-rendering="crispEdges" role="img"><rect width="${W}" height="${height}" fill="#fff"/>${rects}</svg>`;
    }

    root.BarcodeEncode = { encode, toSvg, ean13Check };
    if (typeof module !== "undefined") module.exports = root.BarcodeEncode;
})(typeof window !== "undefined" ? window : globalThis);
