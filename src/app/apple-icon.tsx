import { ImageResponse } from "next/og";

export const size = {
  width: 180,
  height: 180,
};

export const contentType = "image/png";

export default function AppleIcon() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#120F17",
          borderRadius: 40,
          position: "relative",
        }}
      >
        <div
          style={{
            position: "relative",
            width: 86,
            height: 102,
            display: "flex",
          }}
        >
          {/* Top bar */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 82,
              height: 22,
              borderRadius: 11,
              backgroundColor: "#FFFFFF",
            }}
          />
          {/* Stem */}
          <div
            style={{
              position: "absolute",
              top: 0,
              left: 0,
              width: 22,
              height: 102,
              borderRadius: 11,
              backgroundColor: "#FFFFFF",
            }}
          />
          {/* Middle bar */}
          <div
            style={{
              position: "absolute",
              top: 40,
              left: 0,
              width: 60,
              height: 22,
              borderRadius: 11,
              backgroundColor: "#FFFFFF",
            }}
          />
          {/* Signature violet dot */}
          <div
            style={{
              position: "absolute",
              bottom: 0,
              right: 0,
              width: 30,
              height: 30,
              borderRadius: 9999,
              backgroundColor: "#A963FE",
            }}
          />
        </div>
      </div>
    ),
    {
      ...size,
    },
  );
}
