/** Display saturation and the pitch reliability ceiling are separate signals. */
export const MIC_RMS_LIMIT = 0.95;
export const MIC_LEVEL_MAX = 10;
export function microphoneLevel(rms: number) {
  return Math.min(MIC_LEVEL_MAX, Math.round(rms * 250));
}
