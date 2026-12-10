import type { RouteScheduleSlot, RouteTemplate } from "@/lib/types";
import { DESTINATIONS } from "./destinations";
import { getAirportByCode } from "./airports";

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const WEEKEND_CORE = [0, 1, 4, 5, 6]; // Sun, Mon, Thu, Fri, Sat
const FOUR_DAY_LEISURE = [0, 1, 3, 4, 5]; // Sun, Mon, Wed, Thu, Fri

/**
 * Verified 2026 direct routes from East Midlands (EMA) and Riga (RIX)
 * to all overlapping destinations (+ direct EMA -> RIX visit route).
 */
export const CORE_ROUTES: RouteTemplate[] = [
  // ================= PRAGUE (PRG) =================
  {
    originCode: "EMA",
    destAirportCode: "PRG",
    destCitySlug: "prague",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 76,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        departLocal: "07:50",
        arriveLocal: "11:00",
        durationMins: 130,
        operatingDays: [0, 1, 4, 5],
        fareMultiplier: 1.0,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "15:10",
        arriveLocal: "18:20",
        durationMins: 130,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.92,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "PRG",
    destCitySlug: "prague",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 78,
    bagFeesGbp: { cabin: 22, checked: 42 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "10:40",
        arriveLocal: "11:35",
        durationMins: 115,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.04,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "17:20",
        arriveLocal: "18:15",
        durationMins: 115,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 0.9,
      },
    ],
  },

  // ================= KRAKOW (KRK) =================
  {
    originCode: "EMA",
    destAirportCode: "KRK",
    destCitySlug: "krakow",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 58,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "08:15",
        arriveLocal: "11:45",
        durationMins: 150,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.96,
      },
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        departLocal: "14:20",
        arriveLocal: "17:55",
        durationMins: 155,
        operatingDays: [0, 1, 4, 5],
        fareMultiplier: 1.08,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "KRK",
    destCitySlug: "krakow",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 54,
    bagFeesGbp: { cabin: 20, checked: 38 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "11:05",
        arriveLocal: "11:45",
        durationMins: 100,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.95,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "17:45",
        arriveLocal: "18:25",
        durationMins: 100,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 1.02,
      },
    ],
  },

  // ================= BUDAPEST (BUD) =================
  {
    originCode: "EMA",
    destAirportCode: "BUD",
    destCitySlug: "budapest",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 68,
    bagFeesGbp: { cabin: 22, checked: 42 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "07:40",
        arriveLocal: "11:15",
        durationMins: 155,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.95,
      },
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        departLocal: "14:55",
        arriveLocal: "18:30",
        durationMins: 155,
        operatingDays: [0, 1, 4, 5],
        fareMultiplier: 1.08,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "BUD",
    destCitySlug: "budapest",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 74,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "10:15",
        arriveLocal: "11:30",
        durationMins: 135,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "17:30",
        arriveLocal: "18:45",
        durationMins: 135,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 1.06,
      },
    ],
  },

  // ================= BERLIN (BER) =================
  {
    originCode: "EMA",
    destAirportCode: "BER",
    destCitySlug: "berlin",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 64,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "08:30",
        arriveLocal: "11:20",
        durationMins: 110,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.94,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "16:25",
        arriveLocal: "19:15",
        durationMins: 110,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 1.05,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "BER",
    destCitySlug: "berlin",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 68,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "10:50",
        arriveLocal: "11:35",
        durationMins: 105,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.04,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "18:10",
        arriveLocal: "18:55",
        durationMins: 105,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.92,
      },
    ],
  },

  // ================= VIENNA (VIE) =================
  {
    originCode: "EMA",
    destAirportCode: "VIE",
    destCitySlug: "vienna",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 88,
    bagFeesGbp: { cabin: 26, checked: 48 },
    isDirect: true,
    slots: [
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        departLocal: "08:10",
        arriveLocal: "11:30",
        durationMins: 140,
        operatingDays: [0, 1, 4, 5],
        fareMultiplier: 1.0,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "15:40",
        arriveLocal: "19:00",
        durationMins: 140,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.92,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "VIE",
    destCitySlug: "vienna",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 86,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "10:55",
        arriveLocal: "11:55",
        durationMins: 120,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.02,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "18:15",
        arriveLocal: "19:15",
        durationMins: 120,
        operatingDays: FOUR_DAY_LEISURE,
        fareMultiplier: 0.91,
      },
    ],
  },

  // ================= MILAN (BGY + MXP) =================
  {
    originCode: "EMA",
    destAirportCode: "BGY",
    destCitySlug: "milan",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 56,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "08:05",
        arriveLocal: "11:15",
        durationMins: 130,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.96,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "16:30",
        arriveLocal: "19:40",
        durationMins: 130,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 1.04,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "BGY",
    destCitySlug: "milan",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 62,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "09:50",
        arriveLocal: "11:40",
        durationMins: 170,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.95,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "MXP",
    destCitySlug: "milan",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 79,
    bagFeesGbp: { cabin: 24, checked: 45 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "17:10",
        arriveLocal: "19:00",
        durationMins: 170,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
    ],
  },

  // ================= ROME (CIA from EMA vs FCO from RIX) =================
  {
    originCode: "EMA",
    destAirportCode: "CIA",
    destCitySlug: "rome",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 72,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "08:00",
        arriveLocal: "11:40",
        durationMins: 160,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.95,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "15:50",
        arriveLocal: "19:30",
        durationMins: 160,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 1.05,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "FCO",
    destCitySlug: "rome",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 89,
    bagFeesGbp: { cabin: 24, checked: 45 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "10:15",
        arriveLocal: "12:20",
        durationMins: 185,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "17:05",
        arriveLocal: "19:10",
        durationMins: 185,
        operatingDays: FOUR_DAY_LEISURE,
        fareMultiplier: 0.91,
      },
    ],
  },

  // ================= VENICE (TSF) =================
  {
    originCode: "EMA",
    destAirportCode: "TSF",
    destCitySlug: "venice",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 62,
    bagFeesGbp: { cabin: 22, checked: 42 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "08:25",
        arriveLocal: "11:35",
        durationMins: 130,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.96,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "TSF",
    destCitySlug: "venice",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 74,
    bagFeesGbp: { cabin: 22, checked: 42 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "10:30",
        arriveLocal: "12:15",
        durationMins: 165,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.98,
      },
    ],
  },

  // ================= BARCELONA (BCN) =================
  {
    originCode: "EMA",
    destAirportCode: "BCN",
    destCitySlug: "barcelona",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 78,
    bagFeesGbp: { cabin: 24, checked: 45 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "07:50",
        arriveLocal: "11:10",
        durationMins: 140,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.96,
      },
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        departLocal: "14:40",
        arriveLocal: "18:00",
        durationMins: 140,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 1.08,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "BCN",
    destCitySlug: "barcelona",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 92,
    bagFeesGbp: { cabin: 25, checked: 46 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "09:10",
        arriveLocal: "11:55",
        durationMins: 225,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.04,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "15:10",
        arriveLocal: "17:55",
        durationMins: 225,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 0.92,
      },
    ],
  },

  // ================= MALAGA (AGP) =================
  {
    originCode: "EMA",
    destAirportCode: "AGP",
    destCitySlug: "malaga",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 79,
    bagFeesGbp: { cabin: 25, checked: 46 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "07:20",
        arriveLocal: "11:15",
        durationMins: 175,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.95,
      },
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        departLocal: "14:00",
        arriveLocal: "17:55",
        durationMins: 175,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.08,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "AGP",
    destCitySlug: "malaga",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 108,
    bagFeesGbp: { cabin: 26, checked: 48 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "08:05",
        arriveLocal: "11:35",
        durationMins: 270,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.02,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "14:40",
        arriveLocal: "18:10",
        durationMins: 270,
        operatingDays: FOUR_DAY_LEISURE,
        fareMultiplier: 0.92,
      },
    ],
  },

  // ================= ALICANTE (ALC) =================
  {
    originCode: "EMA",
    destAirportCode: "ALC",
    destCitySlug: "alicante",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 68,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "07:45",
        arriveLocal: "11:25",
        durationMins: 160,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.95,
      },
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        departLocal: "14:30",
        arriveLocal: "18:10",
        durationMins: 160,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.07,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "ALC",
    destCitySlug: "alicante",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 98,
    bagFeesGbp: { cabin: 25, checked: 46 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "08:30",
        arriveLocal: "11:45",
        durationMins: 255,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "14:55",
        arriveLocal: "18:10",
        durationMins: 255,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 1.05,
      },
    ],
  },

  // ================= MALTA (MLA) =================
  {
    originCode: "EMA",
    destAirportCode: "MLA",
    destCitySlug: "malta",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 84,
    bagFeesGbp: { cabin: 25, checked: 46 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "08:10",
        arriveLocal: "12:25",
        durationMins: 195,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.95,
      },
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        departLocal: "14:40",
        arriveLocal: "18:55",
        durationMins: 195,
        operatingDays: [0, 1, 4, 5],
        fareMultiplier: 1.08,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "MLA",
    destCitySlug: "malta",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 92,
    bagFeesGbp: { cabin: 24, checked: 45 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "09:40",
        arriveLocal: "12:35",
        durationMins: 235,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.96,
      },
    ],
  },

  // ================= DUBLIN (DUB) =================
  {
    originCode: "EMA",
    destAirportCode: "DUB",
    destCitySlug: "dublin",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 42,
    bagFeesGbp: { cabin: 20, checked: 36 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "10:15",
        arriveLocal: "11:20",
        durationMins: 65,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.95,
      },
      {
        airline: "Aer Lingus",
        flightCodePrefix: "EI",
        departLocal: "17:30",
        arriveLocal: "18:35",
        durationMins: 65,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.15,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "DUB",
    destCitySlug: "dublin",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 76,
    bagFeesGbp: { cabin: 22, checked: 42 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "10:35",
        arriveLocal: "11:45",
        durationMins: 190,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.95,
      },
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "17:20",
        arriveLocal: "18:35",
        durationMins: 195,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 1.08,
      },
    ],
  },

  // ================= TENERIFE SOUTH (TFS) =================
  {
    originCode: "EMA",
    destAirportCode: "TFS",
    destCitySlug: "tenerife",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 102,
    bagFeesGbp: { cabin: 26, checked: 50 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "08:00",
        arriveLocal: "12:35",
        durationMins: 275,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.94,
      },
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        departLocal: "09:15",
        arriveLocal: "13:50",
        durationMins: 275,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.1,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "TFS",
    destCitySlug: "tenerife",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 168,
    bagFeesGbp: { cabin: 28, checked: 52 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "08:25",
        arriveLocal: "13:00",
        durationMins: 395,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
    ],
  },

  // ================= LARNACA (LCA) =================
  {
    originCode: "EMA",
    destAirportCode: "LCA",
    destCitySlug: "larnaca",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 112,
    bagFeesGbp: { cabin: 26, checked: 48 },
    isDirect: true,
    slots: [
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        departLocal: "08:15",
        arriveLocal: "14:55",
        durationMins: 280,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "LCA",
    destCitySlug: "larnaca",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 116,
    bagFeesGbp: { cabin: 26, checked: 48 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "11:15",
        arriveLocal: "15:10",
        durationMins: 235,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
    ],
  },

  // ================= PAPHOS (PFO) =================
  {
    originCode: "EMA",
    destAirportCode: "PFO",
    destCitySlug: "paphos",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 106,
    bagFeesGbp: { cabin: 25, checked: 46 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "07:50",
        arriveLocal: "14:25",
        durationMins: 275,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.96,
      },
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        departLocal: "09:10",
        arriveLocal: "15:45",
        durationMins: 275,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 1.08,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "PFO",
    destCitySlug: "paphos",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 104,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "10:45",
        arriveLocal: "14:40",
        durationMins: 235,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.97,
      },
    ],
  },

  // ================= PALMA DE MALLORCA (PMI) — SEASONAL APR–OCT =================
  {
    originCode: "EMA",
    destAirportCode: "PMI",
    destCitySlug: "palma",
    seasonalMonths: [4, 5, 6, 7, 8, 9, 10],
    baseReturnFareGbp: 74,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "07:35",
        arriveLocal: "11:05",
        durationMins: 150,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.95,
      },
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        departLocal: "14:15",
        arriveLocal: "17:45",
        durationMins: 150,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.08,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "PMI",
    destCitySlug: "palma",
    seasonalMonths: [4, 5, 6, 7, 8, 9, 10],
    baseReturnFareGbp: 112,
    bagFeesGbp: { cabin: 26, checked: 48 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "08:50",
        arriveLocal: "11:30",
        durationMins: 220,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
    ],
  },

  // ================= DUBROVNIK (DBV) — SEASONAL APR–OCT =================
  {
    originCode: "EMA",
    destAirportCode: "DBV",
    destCitySlug: "dubrovnik",
    seasonalMonths: [4, 5, 6, 7, 8, 9, 10],
    baseReturnFareGbp: 98,
    bagFeesGbp: { cabin: 25, checked: 48 },
    isDirect: true,
    slots: [
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        departLocal: "08:20",
        arriveLocal: "12:15",
        durationMins: 175,
        operatingDays: [0, 1, 4, 5, 6],
        fareMultiplier: 1.0,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "DBV",
    destCitySlug: "dubrovnik",
    seasonalMonths: [4, 5, 6, 7, 8, 9, 10],
    baseReturnFareGbp: 114,
    bagFeesGbp: { cabin: 26, checked: 48 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        departLocal: "10:40",
        arriveLocal: "12:35",
        durationMins: 175,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
    ],
  },

  // ================= RIGA HOME VISIT (RIX) =================
  {
    originCode: "EMA",
    destAirportCode: "RIX",
    destCitySlug: "riga",
    seasonalMonths: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
    baseReturnFareGbp: 56,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "07:35",
        arriveLocal: "12:15",
        durationMins: 160,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
    ],
  },
];

// Secondary UK / Baltic / European origin hubs that can swap in for EMA or RIX
const SECONDARY_UK_ORIGINS = [
  "BHX",
  "MAN",
  "STN",
  "LGW",
  "LHR",
  "LTN",
  "EDI",
  "BRS",
  "LBA",
  "DUB",
];
const SECONDARY_EU_ORIGINS = [
  "VNO",
  "TLL",
  "AMS",
  "BER",
  "CDG",
  "PRG",
  "WAW",
  "CPH",
];

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function addMinutesToTime(hhmm: string, addMins: number): string {
  const [h, m] = hhmm.split(":").map(Number);
  const total = (((h * 60 + m + addMins) % 1440) + 1440) % 1440;
  return `${pad2(Math.floor(total / 60))}:${pad2(total % 60)}`;
}

function haversineKm(
  lat1: number,
  lng1: number,
  lat2: number,
  lng2: number
): number {
  const R = 6371;
  const dLat = ((lat2 - lat1) * Math.PI) / 180;
  const dLng = ((lng2 - lng1) * Math.PI) / 180;
  const a =
    Math.sin(dLat / 2) * Math.sin(dLat / 2) +
    Math.cos((lat1 * Math.PI) / 180) *
      Math.cos((lat2 * Math.PI) / 180) *
      Math.sin(dLng / 2) *
      Math.sin(dLng / 2);
  return 2 * R * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));
}

function buildGeneratedHubRoutes(): RouteTemplate[] {
  const generated: RouteTemplate[] = [];

  for (const originCode of [...SECONDARY_UK_ORIGINS, ...SECONDARY_EU_ORIGINS]) {
    const originAirport = getAirportByCode(originCode);
    if (!originAirport) continue;
    const isUkOrIe = originAirport.region === "UK" || originCode === "DUB";

    for (const dest of DESTINATIONS) {
      // Skip if user already lives at the destination airport or this is covered by home-visit logic
      if (originCode === dest.primaryAirportCode) continue;

      const destAirport = getAirportByCode(dest.primaryAirportCode);
      if (!destAirport) continue;

      // Mirror EMA or RIX seasonal & airport structure
      const referenceOrigin = isUkOrIe ? "EMA" : "RIX";
      const refRoute = CORE_ROUTES.find(
        (r) => r.originCode === referenceOrigin && r.destCitySlug === dest.slug
      );
      if (!refRoute) continue;

      const distKm = haversineKm(
        originAirport.lat,
        originAirport.lng,
        destAirport.lat,
        destAirport.lng
      );
      const durationMins = Math.max(60, Math.round((distKm / 760) * 60 + 30));
      const fareAdjustment =
        originCode === "LHR" || originCode === "CDG" || originCode === "AMS"
          ? 24
          : originCode === "STN" || originCode === "LTN" || originCode === "VNO"
            ? -6
            : 4;
      const baseReturnFareGbp = Math.max(
        38,
        Math.round(refRoute.baseReturnFareGbp + fareAdjustment)
      );

      const morningArrive = isUkOrIe ? "11:30" : "11:50";
      const eveningArrive = isUkOrIe ? "18:35" : "18:55";

      const slots: RouteScheduleSlot[] = [
        {
          airline: isUkOrIe
            ? originCode === "LHR"
              ? "British Airways"
              : originCode === "LGW" || originCode === "BRS" || originCode === "LTN"
                ? "easyJet"
                : "Ryanair"
            : originCode === "VNO" || originCode === "TLL"
              ? "airBaltic"
              : "Ryanair",
          flightCodePrefix: isUkOrIe
            ? originCode === "LHR"
              ? "BA"
              : originCode === "LGW" || originCode === "BRS" || originCode === "LTN"
                ? "U2"
                : "FR"
            : originCode === "VNO" || originCode === "TLL"
              ? "BT"
              : "FR",
          departLocal: addMinutesToTime(morningArrive, -durationMins),
          arriveLocal: morningArrive,
          durationMins,
          operatingDays: ALL_DAYS,
          fareMultiplier: 0.98,
        },
        {
          airline: isUkOrIe ? "easyJet" : "Wizz Air",
          flightCodePrefix: isUkOrIe ? "U2" : "W6",
          departLocal: addMinutesToTime(eveningArrive, -durationMins),
          arriveLocal: eveningArrive,
          durationMins,
          operatingDays: WEEKEND_CORE,
          fareMultiplier: 1.04,
        },
      ];

      generated.push({
        originCode,
        destAirportCode: refRoute.destAirportCode,
        destCitySlug: dest.slug,
        seasonalMonths: refRoute.seasonalMonths,
        baseReturnFareGbp,
        bagFeesGbp: refRoute.bagFeesGbp,
        isDirect: true,
        slots,
      });
    }
  }

  return generated;
}

export const ALL_ROUTES: RouteTemplate[] = [
  ...CORE_ROUTES,
  ...buildGeneratedHubRoutes(),
];

export function getRoutesForOriginAndDestination(
  originCode: string,
  destCitySlug: string
): RouteTemplate[] {
  const upper = originCode.toUpperCase();
  return ALL_ROUTES.filter(
    (r) => r.originCode === upper && r.destCitySlug === destCitySlug
  );
}
