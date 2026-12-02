// A readable phonetic rendering for the compact browser speech engine.
// Keep foreign words, numbers and punctuation, and retain the source separately.
const consonants: Record<string, string> = {
  क: "k",
  ख: "kh",
  ग: "g",
  घ: "gh",
  ङ: "ng",
  च: "ch",
  छ: "chh",
  ज: "j",
  झ: "jh",
  ञ: "ny",
  ट: "t",
  ठ: "th",
  ड: "d",
  ढ: "dh",
  ण: "n",
  त: "t",
  थ: "th",
  द: "d",
  ध: "dh",
  न: "n",
  प: "p",
  फ: "ph",
  ब: "b",
  भ: "bh",
  म: "m",
  य: "y",
  र: "r",
  ल: "l",
  व: "v",
  श: "sh",
  ष: "sh",
  स: "s",
  ह: "h",
  ळ: "l",
};
const nukta: Record<string, string> = {
  क: "q",
  ख: "kh",
  ग: "gh",
  ज: "z",
  ड: "r",
  ढ: "rh",
  फ: "f",
  य: "y",
};
const signs: Record<string, string> = {
  "ा": "aa",
  "ि": "i",
  "ी": "ee",
  "ु": "u",
  "ू": "oo",
  "े": "e",
  "ै": "ai",
  "ो": "o",
  "ौ": "au",
  "ृ": "ri",
  "ॅ": "ai",
  "ॉ": "o",
  "्": "",
};
const other: Record<string, string> = {
  अ: "a",
  आ: "aa",
  इ: "i",
  ई: "ee",
  उ: "u",
  ऊ: "oo",
  ऋ: "ri",
  ए: "e",
  ऐ: "ai",
  ओ: "o",
  औ: "au",
  ऑ: "o",
  "ं": "n",
  "ँ": "n",
  "ः": "h",
  "।": ".",
  "॥": ".",
};

export function romanHindi(text: string): string {
  const chars = Array.from(text.normalize("NFC"));
  let output = "";
  for (let i = 0; i < chars.length; i++) {
    const ch = chars[i];
    if (ch in consonants) {
      let stem = consonants[ch];
      if (chars[i + 1] === "़") {
        stem = nukta[ch] || stem;
        i++;
      }
      const following = chars[i + 1];
      output += stem;
      if (following in signs) output += signs[chars[++i]];
      else if (following && /[\u0900-\u094f]/.test(following)) {
        // Hindi verb stems generally drop their last schwa before the infinitive suffix.
        const beforeInfinitive =
          i > 0 &&
          /[\u0900-\u094f]/.test(chars[i - 1]) &&
          following === "न" &&
          chars[i + 2] === "ा";
        if (!beforeInfinitive) output += "a";
      }
    } else if (/[०-९]/.test(ch)) output += String(ch.charCodeAt(0) - 0x0966);
    else output += other[ch] ?? ch;
  }
  return output;
}
