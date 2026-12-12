import {
  AbsoluteFill,
  interpolate,
  spring,
  useCurrentFrame,
  useVideoConfig,
} from "remotion";

// A 5-second hello: a bouncing ball and a headline that pops in.
export const Starter: React.FC = () => {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();

  const pop = spring({ frame, fps, config: { damping: 12, stiffness: 120 } });
  const bounce = Math.abs(Math.sin((frame / fps) * Math.PI * 2)) * 220;
  const squash = 1 - Math.max(0, 1 - bounce / 60) * 0.25;
  const fadeOut = interpolate(frame, [fps * 4, fps * 5], [1, 0], {
    extrapolateLeft: "clamp",
    extrapolateRight: "clamp",
  });

  return (
    <AbsoluteFill
      style={{
        background: "radial-gradient(circle at 50% 30%, #1d2b64 0%, #0b1026 70%)",
        fontFamily: "Helvetica, Arial, sans-serif",
        opacity: fadeOut,
      }}
    >
      <div
        style={{
          position: "absolute",
          top: height * 0.22,
          width,
          textAlign: "center",
          color: "white",
          fontSize: 110,
          fontWeight: 800,
          letterSpacing: -2,
          transform: `scale(${pop})`,
          lineHeight: 1.05,
        }}
      >
        it works.
        <div style={{ fontSize: 44, fontWeight: 400, opacity: 0.7, marginTop: 20 }}>
          1080 × 1920 · 30 fps
        </div>
      </div>

      <div
        style={{
          position: "absolute",
          left: width / 2 - 90,
          top: height * 0.72 - bounce,
          width: 180,
          height: 180,
          borderRadius: "50%",
          background: "#ffcc33",
          boxShadow: "0 30px 60px rgba(0,0,0,0.5)",
          transform: `scaleY(${squash}) scaleX(${2 - squash})`,
          transformOrigin: "bottom center",
        }}
      />
      <div
        style={{
          position: "absolute",
          left: width / 2 - 140,
          top: height * 0.72 + 190,
          width: 280,
          height: 30,
          borderRadius: "50%",
          background: "rgba(0,0,0,0.5)",
          filter: "blur(10px)",
          transform: `scale(${1 - bounce / 500})`,
        }}
      />
    </AbsoluteFill>
  );
};
