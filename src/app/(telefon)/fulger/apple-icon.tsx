import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Iconița de pe ecranul principal al iPhone-ului.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#C6FF4A" }}>
        <svg width="96" height="96" viewBox="0 0 24 24">
          <path fill="#0E0E0D" d="M13.2 2 4.6 13.4h6.1L9.8 22l8.6-11.6h-6.1L13.2 2z" />
        </svg>
      </div>
    ),
    size,
  );
}
