import { createFilzoOgImage, OG_IMAGE_SIZE } from "@/lib/og-image";

export const alt = "Filzo — Share text & files globally or on the same Wi-Fi";
export const size = OG_IMAGE_SIZE;
export const contentType = "image/png";

export default function OpenGraphImage() {
  return createFilzoOgImage();
}
