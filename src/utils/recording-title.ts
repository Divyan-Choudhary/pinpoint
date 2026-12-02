type TitleInput = {
  title: string;
  titleSource?: "auto" | "manual";
  summary: string;
  notes: string[];
  transcript?: string;
  createdAt?: string;
  date: string;
};

const timeTitle =
  /^Recording · \p{Nd}{1,2}[:.：]\p{Nd}{2}(?:\s*[ap]\.?m\.?)?$/iu;
const common = new Set(
  "a an the this that is was are were be been I we it they my our your you to for at by on from in of and or so then today meeting team recording hi hey hello everyone guys yeah okay ok um uh thanks thank thankyou please need will would can going send talk discuss hai hain hum aaj ke ki ka ko aur ek yeh toh haan जी है हैं और की का को के आज हम"
    .toLowerCase()
    .split(" "),
);
const greeting =
  /^(?:(?:hi|hello|hey|okay|ok|um+|uh+|alright|haan|achha|namaste|नमस्ते|अच्छा)(?:\s+(?:everyone|guys|team|friends|दोस्तों))?[,.!\s]+)+/iu;
const topicIntro =
  /^(?:(?:today\s+)?(?:we(?:'re| are) going to (?:talk about|discuss)|we(?:'ll| will) (?:talk about|discuss)|let['’]s (?:talk about|discuss)|this (?:recording|note) is about)|(?:the )?(?:main )?topic (?:is|for today is))\s+(?:the\s+)?/iu;

const hindiTopic =
  /^(?:(?:aaj\s+)?hum(?:\s+log)?|(?:आज\s+)?हम(?:\s+लोग)?)\s+(.+?)\s+(?:ke baare? (?:mein|me)|के बारे में)\s+(?:baat (?:karenge|kar rahe (?:hai|hain))|बात (?:करेंगे|कर रहे हैं))$/iu;

function choosePhrase(input: string): string | undefined {
  const phrases = input
    .normalize("NFC")
    .replace(
      /\[(?:music|silence|noise|applause)\]|\((?:music|silence|noise|applause)\)/giu,
      " ",
    )
    .split(/[!?।॥\n]+|\.(?=\s|$)/u)
    .map((s) => s.trim().replace(greeting, "").trim())
    .filter(Boolean);
  const candidates = phrases.map((phrase) => {
    const topic = hindiTopic.exec(phrase);
    const text = (topic?.[1] ?? phrase.replace(topicIntro, ""))
      .replace(/^please (?:send|share|review) (?:the\s+)?/iu, "")
      .replace(/\s+/gu, " ")
      .trim();
    const words = text.match(/[\p{L}\p{N}][\p{L}\p{M}\p{N}'’.-]*/gu) ?? [];
    const terms = [
      ...new Set(
        words.map((w) => w.toLowerCase()).filter((w) => !common.has(w)),
      ),
    ];
    return {
      text,
      terms,
      words,
      explicitTopic: !!topic || topicIntro.test(phrase),
    };
  });
  const frequency = new Map<string, number>();
  for (const { terms } of candidates) {
    for (const term of terms)
      frequency.set(term, (frequency.get(term) ?? 0) + 1);
  }
  let bestScore = 0;
  let best: string | undefined;
  for (const { text, terms, words, explicitTopic } of candidates) {
    if (!terms.length || !/\p{L}/u.test(text)) continue;
    let score = Math.min(terms.length, 5) + (explicitTopic ? 6 : 0);
    for (const term of terms.slice(0, 8))
      score += Math.min(2, (frequency.get(term) ?? 1) - 1);
    score -= Math.max(0, words.length - 10) * 0.12;
    // A long unpunctuated recording can still supply a usable opening phrase.
    score = Math.max(0.1, score);
    if (score <= bestScore) continue;
    const clipped = text.split(/\s+/u).slice(0, 10).join(" ");
    const title = (
      clipped.length > 72
        ? clipped.slice(0, 72).replace(/\s+\S*$/u, "")
        : clipped
    ).replace(/[,;:.!?–—\s]+$/u, "");
    if (!title) continue;
    best = title.replace(/^\p{Ll}/u, (char) => char.toLocaleUpperCase());
    bestScore = score;
  }
  return best;
}

export function applyRecordingTitle<T extends TitleInput>(record: T): T {
  if (
    record.titleSource === "manual" ||
    (!record.titleSource && !timeTitle.test(record.title))
  )
    return record;
  const title =
    choosePhrase(record.summary) ??
    choosePhrase(record.transcript ?? "") ??
    choosePhrase(record.notes.join("\n"));
  if (title) return { ...record, title, titleSource: "auto" };
  if (!record.titleSource || timeTitle.test(record.title)) return record;
  const created = record.createdAt ? new Date(record.createdAt) : undefined;
  const label =
    created && Number.isFinite(created.valueOf())
      ? created.toLocaleTimeString([], { hour: "2-digit", minute: "2-digit" })
      : record.date;
  return { ...record, title: "Recording · " + label };
}
