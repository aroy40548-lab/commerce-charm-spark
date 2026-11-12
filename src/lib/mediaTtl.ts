// How long signed links to private photos/videos stay valid.
// Kept short so hiding a post/review/reel or suspending an account cuts off
// access quickly (a link that was already handed out can't be revoked early).
export const PHOTO_URL_TTL = 15 * 60; // 15 minutes
export const VIDEO_URL_TTL = 30 * 60; // 30 minutes
