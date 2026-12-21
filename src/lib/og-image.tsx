import { ImageResponse } from "next/og";

export const OG_IMAGE_SIZE = {
  width: 1200,
  height: 630,
};

export function createFilzoOgImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: "100%",
          height: "100%",
          display: "flex",
          flexDirection: "column",
          alignItems: "center",
          justifyContent: "center",
          backgroundColor: "#120F17",
          color: "#FFFFFF",
          padding: 48,
          position: "relative",
          fontFamily: "sans-serif",
        }}
      >
        {/* Minimal tonal inner card frame — flat, no gradients */}
        <div
          style={{
            width: "100%",
            height: "100%",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            justifyContent: "center",
            backgroundColor: "#0E0B13",
            border: "1px solid rgba(255, 255, 255, 0.08)",
            borderRadius: 32,
            padding: 64,
            position: "relative",
          }}
        >
          {/* Minimal Filzo mark */}
          <div
            style={{
              width: 68,
              height: 68,
              borderRadius: 18,
              backgroundColor: "#221E29",
              border: "1px solid rgba(255, 255, 255, 0.09)",
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              marginBottom: 28,
            }}
          >
            <div
              style={{
                position: "relative",
                width: 30,
                height: 36,
                display: "flex",
              }}
            >
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: 28,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: "#FFFFFF",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  top: 0,
                  left: 0,
                  width: 8,
                  height: 36,
                  borderRadius: 4,
                  backgroundColor: "#FFFFFF",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  top: 14,
                  left: 0,
                  width: 21,
                  height: 8,
                  borderRadius: 4,
                  backgroundColor: "#FFFFFF",
                }}
              />
              <div
                style={{
                  position: "absolute",
                  bottom: 0,
                  right: 0,
                  width: 10,
                  height: 10,
                  borderRadius: 9999,
                  backgroundColor: "#A963FE",
                }}
              />
            </div>
          </div>

          {/* Wordmark */}
          <div
            style={{
              display: "flex",
              alignItems: "baseline",
              fontSize: 112,
              fontWeight: 700,
              letterSpacing: "-0.045em",
              lineHeight: 1,
              color: "#FFFFFF",
            }}
          >
            <span>Filzo</span>
            <span style={{ color: "#A963FE" }}>.</span>
          </div>

          {/* Short tagline */}
          <div
            style={{
              marginTop: 22,
              fontSize: 30,
              fontWeight: 400,
              color: "#9B989F",
              letterSpacing: "-0.01em",
            }}
          >
            Share text &amp; files — global or same Wi-Fi
          </div>

          {/* Quiet capability pills */}
          <div
            style={{
              display: "flex",
              alignItems: "center",
              gap: 14,
              marginTop: 44,
            }}
          >
            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "10px 22px",
                borderRadius: 9999,
                backgroundColor: "#221E29",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                color: "#F6F4F9",
                fontSize: 20,
                fontWeight: 500,
              }}
            >
              Text &amp; Code
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "10px 22px",
                borderRadius: 9999,
                backgroundColor: "#221E29",
                border: "1px solid rgba(255, 255, 255, 0.08)",
                color: "#F6F4F9",
                fontSize: 20,
                fontWeight: 500,
              }}
            >
              Any File
            </div>
            <div
              style={{
                display: "flex",
                alignItems: "center",
                padding: "10px 22px",
                borderRadius: 9999,
                backgroundColor: "rgba(169, 99, 254, 0.16)",
                border: "1px solid rgba(169, 99, 254, 0.4)",
                color: "#E4CDFF",
                fontSize: 20,
                fontWeight: 500,
              }}
            >
              Same IP · 30d
            </div>
          </div>
        </div>
      </div>
    ),
    {
      ...OG_IMAGE_SIZE,
    },
  );
}
