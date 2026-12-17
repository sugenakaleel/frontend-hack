// Keep each utterance short for device engines while preserving word boundaries.
export function speechQueue(chapters: string[][], start: number, limit = 300) {
  const queue: { chapter: number; text: string }[] = [];
  for (let chapter = start; chapter < chapters.length; chapter++) {
    for (const line of chapters[chapter] ?? []) {
      let rest = line.trim();
      while (rest.length > limit) {
        let cut = rest.lastIndexOf(' ', limit);
        if (cut <= 0) cut = limit;
        queue.push({ chapter, text: rest.slice(0, cut) });
        rest = rest.slice(cut).trimStart();
      }
      if (rest) queue.push({ chapter, text: rest });
    }
  }
  return queue;
}
