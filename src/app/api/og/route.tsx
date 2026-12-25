import { readFile } from "node:fs/promises";
import { join } from "node:path";
import { ImageResponse } from "next/og";
import type { NextRequest } from "next/server";
import { EUROPE_LAND } from "@/data/europeMap";
import { formatMoney } from "@/lib/currency";
import { buildMeetingMapLayout, VIEW_H, VIEW_W } from "@/lib/meetingMap";
import { formatDisplayDate } from "@/lib/searchEngine";
import { getSharePreview, type SharePreview } from "@/lib/sharePreview";

const WIDTH = 1200;
const HEIGHT = 630;
const MAP_LEFT = 420;
const MAP_SCALE = (WIDTH - MAP_LEFT) / VIEW_W;

// The site's default theme. CSS variables are not available in image rendering.
const INK = "#12163a";
const SLATE = "#50567a";
const ARCS = ["#2448e6", "#db1f70", "#0b8a9c", "#7a4bd8"];

const fontFile = (name: string) =>
  readFile(join(process.cwd(), "assets/fonts", name));
const fonts = Promise.all([
  fontFile("bricolage-grotesque-latin-800-normal.woff"),
  fontFile("plus-jakarta-sans-latin-600-normal.woff"),
]);

/** GET /api/og?<same parameters as a shared trip link> */
export async function GET(request: NextRequest) {
  const search = request.nextUrl.search;
  const todayIso = new Date().toISOString().slice(0, 10);
  const preview =
    getSharePreview(search, todayIso) ?? getSharePreview("", todayIso);
  if (!preview) return new Response("No trip to show", { status: 404 });

  const [display, sans] = await fonts;
  return new ImageResponse(<ShareImage preview={preview} />, {
    width: WIDTH,
    height: HEIGHT,
    fonts: [
      { name: "Bricolage", data: display, weight: 800, style: "normal" },
      { name: "Jakarta", data: sans, weight: 600, style: "normal" },
    ],
    headers: {
      "Cache-Control": "public, max-age=3600, s-maxage=86400",
    },
  });
}

function ShareImage({ preview }: { preview: SharePreview }) {
  const { match, query, city, covers } = preview;
  const { camera, meeting, routes } = buildMeetingMapLayout(match);
  const flights = routes
    .map((route, i) => ({ ...route, color: ARCS[i % ARCS.length] }))
    .filter((route) => !route.isHome);
  const mapTop = (HEIGHT - VIEW_H * MAP_SCALE) / 2;
  const place = (p: { x: number; y: number }) => ({
    left: MAP_LEFT + p.x * MAP_SCALE,
    top: mapTop + p.y * MAP_SCALE,
  });

  return (
    <div
      style={{
        width: "100%",
        height: "100%",
        display: "flex",
        position: "relative",
        fontFamily: "Jakarta",
        color: INK,
        backgroundImage:
          "linear-gradient(100deg, #cfdcff 8%, #dcd9ff 52%, #ffd3e6 96%)",
      }}
    >
      <svg
        width={WIDTH}
        height={HEIGHT}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <g transform={`translate(${MAP_LEFT} ${mapTop}) scale(${MAP_SCALE})`}>
          <g
            transform={`translate(${camera.x} ${camera.y}) scale(${camera.scale})`}
          >
            <path
              d={EUROPE_LAND}
              fill="#ffffff"
              stroke="#b3bfee"
              strokeWidth={1.2 / camera.scale}
            />
          </g>
        </g>
      </svg>

      {/* Keeps the words readable where the map runs underneath. */}
      <div
        style={{
          position: "absolute",
          left: 0,
          top: 0,
          width: 620,
          height: HEIGHT,
          backgroundImage:
            "linear-gradient(90deg, #d2dbff 62%, rgba(210, 219, 255, 0))",
        }}
      />

      <svg
        width={WIDTH}
        height={HEIGHT}
        viewBox={`0 0 ${WIDTH} ${HEIGHT}`}
        style={{ position: "absolute", left: 0, top: 0 }}
      >
        <g transform={`translate(${MAP_LEFT} ${mapTop}) scale(${MAP_SCALE})`}>
          {flights.map((route) => (
            <path
              key={route.travelerId}
              d={route.path}
              fill="none"
              stroke={route.color}
              strokeWidth="5"
              strokeLinecap="round"
            />
          ))}
          {flights.map((route) => (
            <circle
              key={route.travelerId}
              cx={route.origin.x}
              cy={route.origin.y}
              r="7"
              fill="#ffffff"
              stroke={route.color}
              strokeWidth="5"
            />
          ))}
          <circle
            cx={meeting.x}
            cy={meeting.y}
            r="11"
            fill={INK}
            stroke="#ffffff"
            strokeWidth="4"
          />
        </g>
      </svg>

      {flights.map((route) => (
        <div
          key={route.travelerId}
          style={{
            position: "absolute",
            ...place(route.origin),
            transform: route.labelAbove
              ? "translate(-50%, -128%)"
              : "translate(-50%, 24%)",
            display: "flex",
            flexDirection: "column",
            alignItems: "center",
            padding: "8px 18px 10px",
            borderRadius: 16,
            background: "#ffffff",
            fontSize: 25,
            lineHeight: 1.25,
            boxShadow: "0 8px 24px rgba(18, 22, 58, 0.14)",
          }}
        >
          <span style={{ color: route.color }}>
            {route.travelerName || route.originCode}
          </span>
          <span>
            {route.originCode} {formatMoney(route.fareGbp, query.currency)}
          </span>
        </div>
      ))}

      <div
        style={{
          position: "absolute",
          left: 60,
          top: 56,
          bottom: 56,
          width: 420,
          display: "flex",
          flexDirection: "column",
        }}
      >
        <span style={{ fontFamily: "Bricolage", fontSize: 36 }}>TwoWay</span>
        <span style={{ marginTop: "auto", fontSize: 32, color: SLATE }}>
          Meet in
        </span>
        <span
          style={{
            fontFamily: "Bricolage",
            fontSize: city.length > 8 ? 74 : 104,
            lineHeight: 1,
            letterSpacing: "-0.04em",
          }}
        >
          {city}
        </span>
        <span
          style={{ marginTop: 30, fontFamily: "Bricolage", fontSize: 64, lineHeight: 1 }}
        >
          {formatMoney(match.combinedTotalGbp, query.currency)}
        </span>
        <span style={{ marginTop: 10, fontSize: 26, color: SLATE }}>
          estimated, {covers}
        </span>
        <span style={{ marginTop: "auto", fontSize: 28 }}>
          {formatDisplayDate(match.departDate)} to{" "}
          {formatDisplayDate(match.returnDate)}
        </span>
      </div>
    </div>
  );
}
