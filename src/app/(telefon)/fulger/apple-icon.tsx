import { ImageResponse } from "next/og";

export const size = { width: 180, height: 180 };
export const contentType = "image/png";

// Iconița de pe ecranul principal al iPhone-ului.
export default function AppleIcon() {
  return new ImageResponse(
    (
      <div style={{ width: "100%", height: "100%", display: "flex", alignItems: "center", justifyContent: "center", background: "#141413" }}>
        <svg width="104" height="104" viewBox="0 0 24 24">
          <path fill="#C6FF4A" d="M15.6 1 4.4 13.6h6.9L8.6 23l11.1-12.7h-6.9z" />
        </svg>
      </div>
    ),
    size,
  );
}
