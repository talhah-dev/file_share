import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: "Filzo — Share text & files",
    short_name: "Filzo",
    description:
      "Minimal, fast text and file sharing — share globally or restrict to your same Wi-Fi IP.",
    start_url: "/",
    display: "standalone",
    background_color: "#120F17",
    theme_color: "#120F17",
    icons: [
      {
        src: "/icon.svg",
        sizes: "any",
        type: "image/svg+xml",
      },
      {
        src: "/apple-icon",
        sizes: "180x180",
        type: "image/png",
      },
    ],
  };
}
