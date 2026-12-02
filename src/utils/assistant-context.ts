type Source = {
  id: string;
  title: string;
  date: string;
  transcript?: string;
  summary: string;
  notes: string[];
  deleted?: boolean;
};

export const emptyAudioSummary = "Audio saved. Open Transcript to turn speech into text, or add your own summary here.";

const commonWords = new Set(
  "the and for are was were what when where which who how did does this that from with have should about recording my".split(" "),
);

function findPassage(text: string, terms: string[]) {
  const lower = text.toLocaleLowerCase();
  let score = 0;
  let start = 0;
  // Overlap windows so a question can match words on either side of a boundary.
  for (let offset = 0; terms.length && offset < lower.length; offset += 120) {
    const window = lower.slice(offset, offset + 240);
    const hits = terms.map(term => window.indexOf(term)).filter(at => at >= 0);
    if (hits.length <= score) continue;
    score = hits.length;
    const first = offset + Math.min(...hits);
    const lead = text.slice(Math.max(first - 90, 0), first);
    const boundary = Math.max(...[".", "!", "?", "।", "\n"].map(mark => lead.lastIndexOf(mark)));
    start = first - lead.length + boundary + 1;
    if (score === terms.length) break;
  }
  return { score, start: text.length <= 350 ? 0 : start };
}

export function selectContext(records: Source[], question: string) {
  const words = question.slice(0, 500).toLocaleLowerCase().match(/[\p{L}\p{M}\p{N}]+/gu) || [];
  const terms = [...new Set(words.filter(word => !commonWords.has(word)))].slice(0, 32);
  const ranked = records.filter(record => !record.deleted).map(record => {
    const summary = record.summary === emptyAudioSummary ? "" : record.summary;
    const text = [record.transcript, summary, ...record.notes].filter(Boolean).join("\n").trim();
    const { score, start } = findPassage(text, terms);
    const title = record.title.toLocaleLowerCase();
    const titleHits = terms.filter(term => title.includes(term)).length;
    return { record, text, start, score: score * 2 + titleHits };
  }).filter(entry => entry.text).sort((a, b) => b.score - a.score);

  let remaining = 8000;
  const context = [];
  for (const { record, text, start } of ranked.slice(0, 8)) {
    const excerpt = text.slice(start, start + Math.min(remaining, 2000)).trim();
    context.push({ id: record.id, title: record.title.slice(0, 200), date: record.date, text: excerpt });
    remaining -= excerpt.length;
    if (!remaining) break;
  }
  return context;
}
