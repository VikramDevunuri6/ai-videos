export type VOWord = { w: string; start: number; end: number };
export type VOLine = { id: string; text: string; start: number; end: number; words: VOWord[] };
export type VO = { voice: string; duration: number; lines: VOLine[] };

/** Frame range of a voiceover line. */
export const lineFrames = (vo: VO, id: string, fps: number) => {
  const l = vo.lines.find((x) => x.id === id);
  if (!l) throw new Error(`vo line "${id}" not found`);
  return { start: Math.round(l.start * fps), end: Math.round(l.end * fps), line: l };
};
/** Frame where a line starts; use it to time scene changes to the voice. */
export const at = (vo: VO, id: string, fps: number) => lineFrames(vo, id, fps).start;
/** Total frames the reel needs to cover the whole voiceover plus a tail. */
export const voDuration = (vo: VO, fps: number, tailSeconds = 1) => Math.ceil((vo.duration + tailSeconds) * fps);
