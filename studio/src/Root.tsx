import React from "react";
import { Composition, Still } from "remotion";
import "./fonts";
import { Banner, ClipCard, Profile, Thumb } from "./Art";
import { EMPTY, VideoComp } from "./Video";
const art = { data: { text: "*Kaise* bana?", name: "Channel", tagline: "Tagline", scene: { place: "field", things: [{ kind: "ship" }] } } };
export const Root: React.FC = () => <>
  <Composition id="Video" component={VideoComp} width={1920} height={1080} fps={24} durationInFrames={48} defaultProps={EMPTY} calculateMetadata={({ props }) => ({ durationInFrames: Math.max(1, props.frames), fps: props.fps || 24 })} />
  <Still id="Thumb" component={Thumb} width={1280} height={720} defaultProps={art} />
  <Still id="Profile" component={Profile} width={800} height={800} defaultProps={art} />
  <Still id="Banner" component={Banner} width={2560} height={1440} defaultProps={art} />
  <Still id="ClipCard" component={ClipCard} width={1080} height={1920} defaultProps={art} />
</>;
