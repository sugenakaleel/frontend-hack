export function record(value: unknown): Record<string, unknown> {
  return value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : {};
}
export const text = (v: unknown) => typeof v === 'string' ? v.trim() : '';
export const rows = (v: unknown) => Array.isArray(v) ? v.map(record) : [];
export const lines = (v: unknown) => Array.isArray(v) ? v.map(text).filter(Boolean) : [];

export function reportContent(value: unknown) {
  const c = record(value);
  return {
    overview: text(c.overview), summary: text(c.summary), objectives: lines(c.objectives), mistakes: lines(c.common_mistakes),
    sections: rows(c.sections).map(s => ({ title: text(s.title), explanation: text(s.explanation), steps: lines(s.steps), examples: lines(s.examples) }))
      .filter(s => s.title || s.explanation || s.steps.length || s.examples.length),
    glossary: rows(c.glossary).map(d => ({ term: text(d.term), definition: text(d.definition) })).filter(d => d.term && d.definition),
    outcomes: rows(c.lesson_outcomes).map(l => ({ title: text(l.title), outcome: text(l.outcome), assessment: text(l.assessment) })).filter(l => l.outcome),
  };
}

export function flashcards(value: unknown) {
  return rows(value).map(c => ({ front: text(c.front), back: text(c.back) })).filter(c => c.front && c.back);
}

export function conceptChatRoute(id: string, prompt: string, materialTopic: string, modules: { topics: { id: string }[] }[]) {
  const isLesson = modules.some(m => m.topics.some(t => t.id === materialTopic));
  return { pathname: '/(app)/learning-journey' as const, params: { id, tab: 'chat', prompt, ...(isLesson ? { topic: materialTopic } : {}) } };
}

export function conceptMap(value: unknown) {
  const graph = record(value);
  const nodes = rows(graph.nodes).filter(n => text(n.id) && text(n.label));
  const edges = rows(graph.edges);
  const root = nodes.find(n => n.kind === 'main_topic');
  return {
    title: text(graph.central_concept) || text(root?.label),
    prerequisites: nodes.filter(n => n.kind === 'prerequisite').map(n => text(n.label)),
    branches: nodes.filter(n => n.kind === 'core_concept').map(n => ({
      title: text(n.label),
      examples: nodes.filter(child => child.kind === 'example' && edges.some(e => e.source === n.id && e.target === child.id)).map(child => text(child.label)),
    })),
    next: nodes.filter(n => n.kind === 'further_learning').map(n => text(n.label)),
  };
}
