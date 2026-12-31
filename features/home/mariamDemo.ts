export const MARIAM_DEMO_STORAGE_KEY = 'masari.mariam.demo.v1';

export interface MariamDemoProfile {
  readonly name: string;
  readonly age: number;
  readonly education: string;
  readonly emirate: string;
  readonly interests: readonly string[];
  readonly familyExpectation: string;
  readonly maxCommuteMinutes: number;
  readonly careerPreference: string;
}

export const MARIAM_DEMO_PROFILE: MariamDemoProfile = {
  name: 'Mariam',
  age: 17,
  education: 'Grade 12',
  emirate: 'Ras Al Khaimah',
  interests: ['Biology', 'Computers'],
  familyExpectation: 'Government job',
  maxCommuteMinutes: 30,
  careerPreference: 'Health Data',
};

export interface MariamDemoState {
  readonly active: boolean;
  readonly startedAt: string | null;
}

export const initialMariamDemoState = (): MariamDemoState => ({
  active: false,
  startedAt: null,
});

export function mariamDemoRepository(storage: {
  getItem(k: string): Promise<string | null>;
  setItem(k: string, v: string): Promise<void>;
}) {
  return {
    async load(): Promise<MariamDemoState> {
      const raw = await storage.getItem(MARIAM_DEMO_STORAGE_KEY);
      if (!raw) return initialMariamDemoState();
      try {
        const parsed = JSON.parse(raw) as Partial<MariamDemoState>;
        return {
          active: parsed.active === true,
          startedAt: typeof parsed.startedAt === 'string' ? parsed.startedAt : null,
        };
      } catch {
        return initialMariamDemoState();
      }
    },
    async start(nowIso = new Date().toISOString()): Promise<MariamDemoState> {
      const next: MariamDemoState = {
        active: true,
        startedAt: nowIso,
      };
      await storage.setItem(MARIAM_DEMO_STORAGE_KEY, JSON.stringify(next));
      return next;
    },
    /**
     * Resets ONLY the isolated Mariam Demo state key (`masari.mariam.demo.v1`).
     * Real student accounts, backend profiles, Parent Portal, and consent records
     * are never touched.
     */
    async reset(): Promise<MariamDemoState> {
      const next = initialMariamDemoState();
      await storage.setItem(MARIAM_DEMO_STORAGE_KEY, JSON.stringify(next));
      return next;
    },
  };
}
