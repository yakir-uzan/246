export type LiveMediaProps = {
  url: string;
  channel?: string;
  fill: boolean;
  paused: boolean;
  muted: boolean;
  onPicture: (muted: boolean) => void;
  onFailure: (permanent: boolean) => void;
};
