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
    share_target: {
      action: "/api/share-target",
      method: "POST",
      enctype: "multipart/form-data",
      params: {
        title: "title",
        text: "text",
        url: "url",
        files: [
          {
            name: "files",
            accept: ["*/*"],
          },
        ],
      },
    },
  };
}
