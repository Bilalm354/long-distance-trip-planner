import { getAirportByCode } from "@/data/airports";
import type { DestinationMatch } from "@/lib/types";

/** Drawing area of the meeting map. Labels are placed as a % of this. */
export const VIEW_W = 600;
export const VIEW_H = 480;

const WEST_LNG = -28;
const NORTH_LAT = 69;
const UNITS_PER_DEG = 20;
const PADDING = { top: 96, right: 95, bottom: 85, left: 95 };
const MAX_SCALE = 1.1;

export interface Point {
  x: number;
  y: number;
}

export interface MapRoute {
  travelerId: string;
  travelerName: string;
  originCode: string;
  fareGbp: number;
  isHome: boolean;
  origin: Point;
  /** Put the name tag above the pin, clear of a route heading south. */
  labelAbove: boolean;
  /** Quadratic curve from the traveller's home to the meeting city. */
  path: string;
}

export interface MeetingMapLayout {
  camera: { x: number; y: number; scale: number };
  meeting: Point;
  routes: MapRoute[];
}

function mercatorDeg(lat: number): number {
  return (180 / Math.PI) * Math.log(Math.tan(Math.PI / 4 + (lat * Math.PI) / 360));
}

/** Web Mercator, matching the outline in data/europeMap.ts. */
export function projectToMap(lat: number, lng: number): Point {
  return {
    x: (lng - WEST_LNG) * UNITS_PER_DEG,
    y: (mercatorDeg(NORTH_LAT) - mercatorDeg(lat)) * UNITS_PER_DEG,
  };
}

/** Bow each route towards the north, like a real flight path. */
function controlPoint(from: Point, to: Point): Point {
  const dx = to.x - from.x;
  const dy = to.y - from.y;
  const side = dx >= 0 ? 1 : -1;
  return {
    x: (from.x + to.x) / 2 + dy * 0.24 * side,
    y: (from.y + to.y) / 2 - dx * 0.24 * side,
  };
}

const round = (n: number) => Math.round(n * 10) / 10;

export function buildMeetingMapLayout(match: DestinationMatch): MeetingMapLayout {
  const { lat, lng } = match.destination.coords;
  const meetingWorld = projectToMap(lat, lng);

  const legs = match.bestPairing.legs.flatMap((leg) => {
    const airport = getAirportByCode(leg.originCode);
    if (!airport) return [];
    const isHome = Boolean(leg.isHomeBaseZeroFlight);
    const origin = isHome ? meetingWorld : projectToMap(airport.lat, airport.lng);
    return [{ leg, isHome, origin, control: controlPoint(origin, meetingWorld) }];
  });

  const points = [
    meetingWorld,
    ...legs.flatMap(({ origin, control }) => [
      origin,
      // Highest point of the curve, so arcs are never cropped.
      {
        x: (origin.x + 2 * control.x + meetingWorld.x) / 4,
        y: (origin.y + 2 * control.y + meetingWorld.y) / 4,
      },
    ]),
  ];
  const xs = points.map((p) => p.x);
  const ys = points.map((p) => p.y);
  const [minX, maxX] = [Math.min(...xs), Math.max(...xs)];
  const [minY, maxY] = [Math.min(...ys), Math.max(...ys)];
  const innerW = VIEW_W - PADDING.left - PADDING.right;
  const innerH = VIEW_H - PADDING.top - PADDING.bottom;
  const scale = Math.min(
    MAX_SCALE,
    innerW / Math.max(1, maxX - minX),
    innerH / Math.max(1, maxY - minY)
  );
  const camera = {
    scale: Math.round(scale * 1000) / 1000,
    x: round(PADDING.left + innerW / 2 - ((minX + maxX) / 2) * scale),
    y: round(PADDING.top + innerH / 2 - ((minY + maxY) / 2) * scale),
  };
  const toView = (p: Point): Point => ({
    x: round(p.x * camera.scale + camera.x),
    y: round(p.y * camera.scale + camera.y),
  });

  const meeting = toView(meetingWorld);
  const pins = legs.map((l) => toView(l.origin));
  const hasRoomAbove = (pin: Point) =>
    !pins.some(
      (other) =>
        other.y < pin.y &&
        pin.y - other.y < 90 &&
        Math.abs(pin.x - other.x) < 120
    );
  return {
    camera,
    meeting,
    routes: legs.map(({ leg, isHome, origin, control }) => {
      const from = toView(origin);
      const via = toView(control);
      return {
        travelerId: leg.travelerId,
        travelerName: leg.travelerName,
        originCode: leg.originCode,
        fareGbp: leg.totalFlightGbp,
        isHome,
        origin: from,
        labelAbove: from.y < meeting.y && hasRoomAbove(from),
        path: `M${from.x} ${from.y}Q${via.x} ${via.y} ${meeting.x} ${meeting.y}`,
      };
    }),
  };
}
