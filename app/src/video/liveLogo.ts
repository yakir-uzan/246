// Temporary, reversible: hide the animated 246 logo in live match video states.
// Flip to true to restore the original animation. Other screens stay unchanged.
export const LIVE_MATCH_VIDEO_LOGO = false;
export const showVideoLogo = (liveMatch: boolean) => !liveMatch || LIVE_MATCH_VIDEO_LOGO;
