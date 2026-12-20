export function articleSections(text: string) {
  const blocks: { title: string | null; paragraphs: string[] }[] = [
    { title: null, paragraphs: [] },
  ];
  for (const piece of text.split(/(^={2,6}\s*.*?\s*={2,6}\s*$)/m)) {
    const heading = piece.trim().match(/^={2,6}\s*(.*?)\s*={2,6}$/);
    if (heading) blocks.push({ title: heading[1] ?? '', paragraphs: [] });
    else
      blocks[blocks.length - 1]!.paragraphs.push(
        ...piece
          .split(/\n\s*\n/)
          .map((value) => value.trim())
          .filter(Boolean),
      );
  }
  return blocks.filter((block) => block.paragraphs.length > 0);
}
