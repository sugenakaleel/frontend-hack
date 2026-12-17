export function materialNames(kind: string, kindLabel: string, title: string, hasPdf: boolean) {
  const formats = kind === 'slides' ? (hasPdf ? ['pptx', 'pdf'] : ['pptx']) : [kind === 'video' ? 'mp4' : ''];
  return formats.map(format => ({
    format,
    title: format ? `${title}.${format}` : title === kindLabel || kind === 'bookmark' ? title : `${title} · ${kindLabel}`,
  }));
}
