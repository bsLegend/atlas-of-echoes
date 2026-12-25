// Who sees tutorials. The profile keeps the master switch and whether the first run was ever claimed.
// Each character keeps the lessons it has finished.
import { state } from './store';

export interface TutorialSave { on: boolean; done: string[] }
export const createTutorial = (on: boolean): TutorialSave => ({ on, done: [] });
export function restoreTutorial(raw: any): TutorialSave {
  if (!raw || typeof raw !== 'object') return createTutorial(false);
  return { on: raw.on === true, done: Array.isArray(raw.done) ? [...new Set<string>(raw.done.filter(id => typeof id === 'string'))] : [] };
}

/** `claimed` turns true with the first character and never back, even if that character is deleted. */
export const guidance = { on: true, claimed: false };
export const storedGuidance = () => ({ ...guidance });
export function restoreGuidance(raw: any) {
  guidance.on = raw?.on !== false;
  guidance.claimed = raw?.claimed === true;
}

/** Only the first character of a fresh profile starts with tutorials. */
export const tutorialDefault = (characters: number) => guidance.on && !guidance.claimed && characters === 0;
export function claimFirstRun(on: boolean) {
  guidance.claimed = true;
  if (on) guidance.on = true;
  return createTutorial(on);
}

export const tutorialsOn = () => guidance.on && !!state?.tutorial?.on;
/** Turning them off counts for the whole profile. Turning them on is an explicit choice for this character. */
export function setTutorials(on: boolean) {
  guidance.on = on;
  guidance.claimed = true;
  if (state?.tutorial) state.tutorial = { ...state.tutorial, on };
}
export const lessonDone = (id: string) => !!state?.tutorial?.done.includes(id);
export function finishLesson(id: string) {
  if (state?.tutorial && !lessonDone(id)) state.tutorial = { ...state.tutorial, done: [...state.tutorial.done, id] };
}
