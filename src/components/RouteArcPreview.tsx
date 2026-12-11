"use client";

import { getAirportByCode } from "@/data/airports";
import type { Destination, FlightLegOption } from "@/lib/types";

interface RouteArcPreviewProps {
  legs: FlightLegOption[];
  destination: Destination;
}

const MIN_LNG = -18;
const MAX_LNG = 36;
const MIN_LAT = 27;
const MAX_LAT = 61;

function project(lat: number, lng: number): { x: number; y: number } {
  const x = ((lng - MIN_LNG) / (MAX_LNG - MIN_LNG)) * 280 + 40;
  const y = (1 - (lat - MIN_LAT) / (MAX_LAT - MIN_LAT)) * 110 + 22;
  return { x, y };
}

export function RouteArcPreview({ legs, destination }: RouteArcPreviewProps) {
  const destPoint = project(destination.coords.lat, destination.coords.lng);
  const destPlaceBelow = destPoint.y < 105;
  const destLabelY = destPlaceBelow ? destPoint.y + 18 : destPoint.y - 12;

  const flyingXs = legs
    .filter((l) => !l.isHomeBaseZeroFlight)
    .map((l) => getAirportByCode(l.originCode))
    .filter((a): a is NonNullable<typeof a> => Boolean(a))
    .map((a) => project(a.lat, a.lng).x);
  const avgFlyingX = flyingXs.length
    ? flyingXs.reduce((sum, x) => sum + x, 0) / flyingXs.length
    : destPoint.x;

  return (
    <svg
      viewBox="0 0 360 156"
      role="img"
      aria-label={`Flight routes converging at ${destination.city}`}
      style={{
        width: "100%",
        height: "140px",
        backgroundColor: "var(--bg-sand)",
        borderRadius: "10px",
        border: "1px solid #E3DDD1",
        display: "block",
      }}
    >
      <line
        x1="16"
        y1="52"
        x2="344"
        y2="52"
        stroke="var(--border-hairline)"
        strokeDasharray="3 4"
      />
      <line
        x1="16"
        y1="104"
        x2="344"
        y2="104"
        stroke="var(--border-hairline)"
        strokeDasharray="3 4"
      />

      {legs.map((leg, idx) => {
        const airport = getAirportByCode(leg.originCode);
        if (!airport) return null;
        const orig = project(airport.lat, airport.lng);
        const midX = (orig.x + destPoint.x) / 2;
        const arcLift = Math.max(18, Math.abs(orig.x - destPoint.x) * 0.22);
        const midY = Math.min(orig.y, destPoint.y) - arcLift;
        const isFirst = idx === 0;
        const strokeColor = isFirst ? "var(--arc-a)" : "var(--arc-b)";

        const anchor = leg.isHomeBaseZeroFlight
          ? avgFlyingX >= destPoint.x
            ? "end"
            : "start"
          : orig.x < destPoint.x - 15
            ? "end"
            : orig.x > destPoint.x + 15
              ? "start"
              : "middle";
        const labelX =
          anchor === "end"
            ? Math.max(10, orig.x - 10)
            : anchor === "start"
              ? Math.min(350, orig.x + 10)
              : orig.x;
        const labelY = leg.isHomeBaseZeroFlight
          ? orig.y + 3
          : orig.y < 30
            ? orig.y + 13
            : orig.y - 7;

        return (
          <g key={leg.travelerId}>
            {!leg.isHomeBaseZeroFlight && (
              <path
                d={`M ${orig.x.toFixed(1)} ${orig.y.toFixed(1)} Q ${midX.toFixed(1)} ${Math.max(10, midY).toFixed(1)} ${destPoint.x.toFixed(1)} ${destPoint.y.toFixed(1)}`}
                fill="none"
                stroke={strokeColor}
                strokeWidth="2.2"
                strokeDasharray={leg.isDirect ? undefined : "4 3"}
              />
            )}
            <circle
              cx={orig.x}
              cy={orig.y}
              r="4.5"
              fill={strokeColor}
              stroke="#FFFFFF"
              strokeWidth="1.5"
            />
            <text
              x={labelX}
              y={labelY}
              textAnchor={anchor}
              fontSize="10"
              fontWeight="600"
              fontFamily="var(--font-mono)"
              fill="#181A1F"
              stroke="var(--bg-sand)"
              strokeWidth="3"
              paintOrder="stroke"
            >
              {leg.originCode} · {leg.travelerName}
            </text>
          </g>
        );
      })}

      {/* Destination pin */}
      <circle
        cx={destPoint.x}
        cy={destPoint.y}
        r="6.5"
        fill="#181A1F"
        stroke="#FFFFFF"
        strokeWidth="2"
      />
      <text
        x={destPoint.x}
        y={destLabelY}
        textAnchor="middle"
        fontSize="11"
        fontWeight="700"
        fontFamily="var(--font-sans)"
        fill="#181A1F"
        stroke="var(--bg-sand)"
        strokeWidth="4"
        paintOrder="stroke"
      >
        {destination.city} ({destination.primaryAirportCode})
      </text>
    </svg>
  );
}
