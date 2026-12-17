export function replyLines(text: string) {
  return text.split(/\r?\n/).filter(line => line.trim()).map(raw => {
    const line = raw.trim();
    const heading = /^#{1,6}\s+/.test(line) || /^\*\*[^*]+\*\*:?$/.test(line);
    const bullet = /^[-*+]\s+/.test(line);
    const body = line.replace(/^#{1,6}\s+|^[-*+]\s+|^>\s?/, '').replace(/\*\*(.+?)\*\*|__(.+?)__/g, (_, a, b) => a ?? b)
      .replace(/(?:^|(?<=\s))\*([^*\n]+?)\*(?=\s|[.,:;!?]|$)/g, '$1')
      .replace(/\[([^\]]+)\]\(https?:\/\/[^\s)]+\)/g, '$1');
    return { heading, bullet, body, rtl: /^[^\p{L}]*\p{Script=Arabic}/u.test(body) };
  });
}
