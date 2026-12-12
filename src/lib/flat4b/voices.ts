import type { Who } from "./Puppet";

/** Kokoro voice per character (from scripts/flat-4b-cast.md). Put these in script.json as each line's "voice". */
export const VOICES: Record<Who, string> = {
  rohan: "am_adam", // flat, anxious American
  tia: "af_sky", // bright, fast American
  max: "am_puck", // young, easy American
  priya: "bf_emma", // dry, precise British
  batra: "am_onyx", // deep, slow
  benny: "am_echo", // quick, cheerful
  kapoor: "bf_alice", // warm, older British
  jarvo: "bm_lewis", // robotic drag — run at VOICE_SPEED.jarvo
};

/** speech-rate overrides (1 = normal) */
export const VOICE_SPEED: Partial<Record<Who, number>> = { jarvo: 0.88 };

/** reverse lookup: which character speaks with this voice id */
export const whoSpeaks = (voice: string): Who | undefined => (Object.keys(VOICES) as Who[]).find((w) => VOICES[w] === voice);
