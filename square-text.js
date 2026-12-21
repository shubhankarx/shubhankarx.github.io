// Only translated homepages carry a dictionary. Other views use the English labels.
const words = JSON.parse(document.getElementById('square-words')?.textContent || '{}');

export function tr(english) {
  return words[english] || english;
}
