export type LiveMediaProps = {
  url: string;
  channel?: string;
  fill: boolean;
  paused: boolean;
  muted: boolean;
  /** An embedded provider player is visible but its video cannot be verified. */
  onSurface?: () => void;
  onPicture: (muted: boolean) => void;
  onFailure: (permanent: boolean) => void;
};
