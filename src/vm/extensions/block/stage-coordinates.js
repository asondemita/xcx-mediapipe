/**
 * Scratch stage size in stage units.
 * @type {number}
 */
const STAGE_WIDTH = 480;
const STAGE_HEIGHT = 360;

/**
 * Convert a MediaPipe normalized x (0 = left edge of the camera image) to a
 * Scratch stage x. With mirroring the image is flipped, as the stage shows it.
 * @param {number} x - normalized x.
 * @param {boolean} mirror - whether the video preview is mirrored.
 * @returns {number} - stage x (-240 .. 240).
 */
const toStageX = (x, mirror) => (mirror ? 0.5 - x : x - 0.5) * STAGE_WIDTH;

/**
 * @param {number} y - normalized y (0 = top edge of the camera image).
 * @returns {number} - stage y (180 .. -180).
 */
const toStageY = y => (0.5 - y) * STAGE_HEIGHT;

export {STAGE_WIDTH, STAGE_HEIGHT, toStageX, toStageY};
