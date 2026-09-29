import { readFile } from "node:fs/promises";
import path from "node:path";
import { ImageResponse } from "next/og";
import { siteConfig } from "@/lib/site";

export const alt = `${siteConfig.legalName} | ${siteConfig.tagline}`;
export const size = { width: 1200, height: 630 };
export const contentType = "image/png";

/** Link-preview card in the midnight glass style, with the unchanged Avero mark. */
export default async function OpengraphImage() {
  const mark = await readFile(path.join(process.cwd(), "public/brand/avero-logo-mark.png"));
  const markSrc = `data:image/jpeg;base64,${mark.toString("base64")}`;

  return new ImageResponse(
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        flexDirection: "column",
        alignItems: "center",
        justifyContent: "center",
        backgroundColor: "#05060f",
        backgroundImage:
          "radial-gradient(ellipse 60% 55% at 50% 0%, rgba(124,145,182,0.35), transparent 70%)",
        color: "#d8ecf8",
      }}
    >
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={markSrc} width={112} height={112} alt="" style={{ borderRadius: 24 }} />
      <div
        style={{
          marginTop: 40,
          fontSize: 132,
          fontWeight: 500,
          letterSpacing: -2,
          backgroundImage: "linear-gradient(180deg, #d8ecf8, #98c0ef)",
          backgroundClip: "text",
          color: "transparent",
        }}
      >
        {siteConfig.name}
      </div>
      <div style={{ marginTop: 12, fontSize: 40, color: "#c7d3ea" }}>{siteConfig.tagline}</div>
    </div>,
    { ...size },
  );
}
