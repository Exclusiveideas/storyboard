// An empty caption asks the question that this part of a story usually answers.
const questions = [
  "Where are we?",
  "Who is here, and what do they want?",
  "What gets in the way?",
  "What do they try?",
  "What does it cost them?",
  "How has everything changed?",
];
export const ask = (at: number) => questions[at] ?? "And then?";

export const count = (n: number, one: string, many = `${one}s`) => `${n} ${n === 1 ? one : many}`;

export function length(seconds: number) {
  const m = Math.floor(seconds / 60);
  return m ? `${m} min ${seconds % 60} s` : `${seconds} s`;
}
