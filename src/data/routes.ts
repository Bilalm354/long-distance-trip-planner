import type { RouteScheduleSlot, RouteTemplate } from "@/lib/types";
import { DESTINATIONS } from "./destinations";
import { getAirportByCode } from "./airports";

const ALL_DAYS = [0, 1, 2, 3, 4, 5, 6];
const WEEKEND_CORE = [0, 1, 4, 5, 6]; // Sun, Mon, Thu, Fri, Sat
const YEAR_ROUND = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12];
const SUMMER_MONTHS = [4, 5, 6, 7, 8, 9, 10]; // Apr–Oct

/**
 * Audited 2026/2027 direct & connecting routes from East Midlands (EMA), Riga (RIX),
 * and curated UK/Baltic visit-home corridors.
 */
export const CORE_ROUTES: RouteTemplate[] = [
  // ================= PRAGUE (PRG) =================
  // Ryanair discontinued EMA -> PRG on 2026-09-30; Jet2 operates year-round (Mon & Fri)
  {
    originCode: "EMA",
    destAirportCode: "PRG",
    destCitySlug: "prague",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 78,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        typicalFlightCode: "LS667",
        departLocal: "14:40",
        arriveLocal: "17:50",
        durationMins: 130,
        operatingDays: [1, 5],
        fareMultiplier: 1.0,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "PRG",
    destCitySlug: "prague",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 78,
    bagFeesGbp: { cabin: 22, checked: 42 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        typicalFlightCode: "BT483",
        departLocal: "10:40",
        arriveLocal: "11:35",
        durationMins: 115,
        operatingDays: [0, 1, 3, 5],
        fareMultiplier: 1.04,
      },
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        typicalFlightCode: "BT481",
        departLocal: "16:25",
        arriveLocal: "17:20",
        durationMins: 115,
        operatingDays: [0, 1, 2, 3, 4, 5],
        fareMultiplier: 1.0,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR8257",
        departLocal: "17:20",
        arriveLocal: "18:15",
        durationMins: 115,
        operatingDays: [0, 2], // Sun, Tue
        fareMultiplier: 0.92,
      },
    ],
  },

  // ================= KRAKOW (KRK) =================
  {
    originCode: "EMA",
    destAirportCode: "KRK",
    destCitySlug: "krakow",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 58,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR1724",
        departLocal: "08:15",
        arriveLocal: "11:45",
        durationMins: 150,
        operatingDays: [0, 1, 4, 5, 6],
        fareMultiplier: 0.96,
      },
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        typicalFlightCode: "LS3011",
        departLocal: "14:20",
        arriveLocal: "17:55",
        durationMins: 155,
        operatingDays: [0, 4],
        fareMultiplier: 1.08,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "KRK",
    destCitySlug: "krakow",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 54,
    bagFeesGbp: { cabin: 20, checked: 38 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR5429",
        departLocal: "11:05",
        arriveLocal: "11:45",
        durationMins: 100,
        operatingDays: [0, 2, 4, 6], // Sun, Tue, Thu, Sat
        fareMultiplier: 0.96,
      },
    ],
  },

  // ================= BUDAPEST (BUD) =================
  {
    originCode: "EMA",
    destAirportCode: "BUD",
    destCitySlug: "budapest",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 68,
    bagFeesGbp: { cabin: 22, checked: 42 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR220",
        departLocal: "07:40",
        arriveLocal: "11:10",
        durationMins: 150,
        operatingDays: [0, 5],
        fareMultiplier: 0.95,
      },
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        typicalFlightCode: "LS3041",
        departLocal: "14:55",
        arriveLocal: "18:35",
        durationMins: 160,
        operatingDays: [1, 5],
        fareMultiplier: 1.06,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "BUD",
    destCitySlug: "budapest",
    seasonalMonths: SUMMER_MONTHS, // airBaltic seasonal Mar 28 – Oct
    baseReturnFareGbp: 74,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        typicalFlightCode: "BT491",
        departLocal: "10:15",
        arriveLocal: "11:10",
        durationMins: 115,
        operatingDays: [0, 1, 3, 5],
        fareMultiplier: 1.0,
      },
    ],
  },

  // ================= BERLIN (BER) =================
  // Ryanair discontinued EMA -> BER on 2026-10-24; Jet2 runs seasonal Christmas market dates Nov–Dec
  {
    originCode: "EMA",
    destAirportCode: "BER",
    destCitySlug: "berlin",
    seasonalMonths: [11, 12],
    baseReturnFareGbp: 76,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        typicalFlightCode: "LS697",
        departLocal: "08:25",
        arriveLocal: "11:30",
        durationMins: 125,
        operatingDays: [0, 4],
        fareMultiplier: 1.0,
      },
    ],
  },
  // Only airBaltic operates RIX -> BER (no Ryanair route)
  {
    originCode: "RIX",
    destAirportCode: "BER",
    destCitySlug: "berlin",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 74,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        typicalFlightCode: "BT211",
        departLocal: "07:50",
        arriveLocal: "08:35",
        durationMins: 105,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        typicalFlightCode: "BT213",
        departLocal: "17:45",
        arriveLocal: "18:30",
        durationMins: 105,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.04,
      },
    ],
  },

  // ================= VIENNA (VIE) =================
  // Only Jet2 operates EMA -> VIE (Mon & Fri); only airBaltic operates RIX -> VIE
  {
    originCode: "EMA",
    destAirportCode: "VIE",
    destCitySlug: "vienna",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 88,
    bagFeesGbp: { cabin: 26, checked: 48 },
    isDirect: true,
    slots: [
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        typicalFlightCode: "LS3087",
        departLocal: "06:40",
        arriveLocal: "10:05",
        durationMins: 145,
        operatingDays: [1, 5],
        fareMultiplier: 1.0,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "VIE",
    destCitySlug: "vienna",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 86,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        typicalFlightCode: "BT271",
        departLocal: "09:15",
        arriveLocal: "10:15",
        durationMins: 120,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        typicalFlightCode: "BT273",
        departLocal: "17:30",
        arriveLocal: "18:30",
        durationMins: 120,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.04,
      },
    ],
  },

  // ================= MILAN (BGY + MXP) =================
  {
    originCode: "EMA",
    destAirportCode: "BGY",
    destCitySlug: "milan",
    seasonalMonths: SUMMER_MONTHS, // Ryanair resumes late Mar
    baseReturnFareGbp: 58,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "08:05",
        arriveLocal: "11:15",
        durationMins: 130,
        operatingDays: WEEKEND_CORE,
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
    seasonalMonths: YEAR_ROUND,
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
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 79,
    bagFeesGbp: { cabin: 24, checked: 45 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        typicalFlightCode: "BT629",
        departLocal: "17:10",
        arriveLocal: "18:55",
        durationMins: 165,
        operatingDays: [0, 2, 4, 5, 6],
        fareMultiplier: 1.0,
      },
    ],
  },

  // ================= ROME (CIA from EMA vs FCO from RIX) =================
  {
    originCode: "EMA",
    destAirportCode: "CIA",
    destCitySlug: "rome",
    seasonalMonths: SUMMER_MONTHS, // Ryanair resumes late Mar
    baseReturnFareGbp: 74,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "08:00",
        arriveLocal: "11:40",
        durationMins: 160,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 0.95,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "FCO",
    destCitySlug: "rome",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 89,
    bagFeesGbp: { cabin: 24, checked: 45 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        typicalFlightCode: "BT633",
        departLocal: "10:15",
        arriveLocal: "12:25",
        durationMins: 190,
        operatingDays: [0, 1, 3, 5],
        fareMultiplier: 1.0,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR4438",
        departLocal: "17:05",
        arriveLocal: "19:10",
        durationMins: 185,
        operatingDays: [1, 4, 6],
        fareMultiplier: 0.92,
      },
    ],
  },

  // ================= VENICE (TSF) =================
  {
    originCode: "EMA",
    destAirportCode: "TSF",
    destCitySlug: "venice",
    seasonalMonths: SUMMER_MONTHS,
    baseReturnFareGbp: 64,
    bagFeesGbp: { cabin: 22, checked: 42 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "08:25",
        arriveLocal: "11:35",
        durationMins: 130,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 0.96,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "TSF",
    destCitySlug: "venice",
    seasonalMonths: SUMMER_MONTHS,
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
        operatingDays: [0, 1, 4, 5],
        fareMultiplier: 0.98,
      },
    ],
  },

  // ================= BARCELONA (BCN) =================
  // Only Ryanair operates EMA -> BCN (seasonal Apr–Oct; Jet2 flies GRO/REU instead)
  {
    originCode: "EMA",
    destAirportCode: "BCN",
    destCitySlug: "barcelona",
    seasonalMonths: SUMMER_MONTHS,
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
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 0.96,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "BCN",
    destCitySlug: "barcelona",
    seasonalMonths: YEAR_ROUND,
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
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 1.04,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "BCN",
    destCitySlug: "barcelona",
    seasonalMonths: [1, 2, 3, 11, 12],
    baseReturnFareGbp: 84,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "15:10",
        arriveLocal: "17:55",
        durationMins: 225,
        operatingDays: [2, 4, 5, 6],
        fareMultiplier: 0.92,
      },
    ],
  },

  // ================= MALAGA (AGP) =================
  {
    originCode: "EMA",
    destAirportCode: "AGP",
    destCitySlug: "malaga",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 79,
    bagFeesGbp: { cabin: 25, checked: 46 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR4458",
        departLocal: "07:20",
        arriveLocal: "11:15",
        durationMins: 175,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 0.95,
      },
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        typicalFlightCode: "LS605",
        departLocal: "14:00",
        arriveLocal: "17:55",
        durationMins: 175,
        operatingDays: [0, 1, 5, 6],
        fareMultiplier: 1.08,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "AGP",
    destCitySlug: "malaga",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 108,
    bagFeesGbp: { cabin: 26, checked: 48 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        typicalFlightCode: "BT677",
        departLocal: "08:05",
        arriveLocal: "11:45",
        durationMins: 280,
        operatingDays: [0, 3, 5],
        fareMultiplier: 1.02,
      },
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR3294",
        departLocal: "14:40",
        arriveLocal: "18:15",
        durationMins: 275,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.92,
      },
    ],
  },

  // ================= ALICANTE (ALC) =================
  {
    originCode: "EMA",
    destAirportCode: "ALC",
    destCitySlug: "alicante",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 68,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR4818",
        departLocal: "07:45",
        arriveLocal: "11:30",
        durationMins: 165,
        operatingDays: ALL_DAYS,
        fareMultiplier: 0.95,
      },
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        typicalFlightCode: "LS641",
        departLocal: "14:30",
        arriveLocal: "18:15",
        durationMins: 165,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 1.07,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "ALC",
    destCitySlug: "alicante",
    seasonalMonths: YEAR_ROUND,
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
        operatingDays: [0, 1, 3, 5],
        fareMultiplier: 1.0,
      },
    ],
  },

  // ================= MALTA (MLA) =================
  // Jet2 operates year-round (Thu & Sun); Ryanair operates seasonal Apr–Oct
  {
    originCode: "EMA",
    destAirportCode: "MLA",
    destCitySlug: "malta",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 92,
    bagFeesGbp: { cabin: 25, checked: 46 },
    isDirect: true,
    slots: [
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        departLocal: "14:40",
        arriveLocal: "18:55",
        durationMins: 195,
        operatingDays: [0, 4],
        fareMultiplier: 1.06,
      },
    ],
  },
  {
    originCode: "EMA",
    destAirportCode: "MLA",
    destCitySlug: "malta",
    seasonalMonths: SUMMER_MONTHS,
    baseReturnFareGbp: 82,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "08:10",
        arriveLocal: "12:25",
        durationMins: 195,
        operatingDays: [0, 1, 4, 5],
        fareMultiplier: 0.95,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "MLA",
    destCitySlug: "malta",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 92,
    bagFeesGbp: { cabin: 24, checked: 45 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR8753",
        departLocal: "09:40",
        arriveLocal: "12:25",
        durationMins: 225,
        operatingDays: [0, 4],
        fareMultiplier: 0.96,
      },
    ],
  },

  // ================= DUBLIN (DUB) =================
  // Only Ryanair operates EMA -> DUB (Aer Lingus EMA flies BHD only)
  {
    originCode: "EMA",
    destAirportCode: "DUB",
    destCitySlug: "dublin",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 42,
    bagFeesGbp: { cabin: 20, checked: 36 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR535",
        departLocal: "10:15",
        arriveLocal: "11:20",
        durationMins: 65,
        operatingDays: [0, 1, 3, 4, 5, 6],
        fareMultiplier: 0.95,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "DUB",
    destCitySlug: "dublin",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 76,
    bagFeesGbp: { cabin: 22, checked: 42 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR1977",
        departLocal: "10:35",
        arriveLocal: "11:55",
        durationMins: 200,
        operatingDays: [0, 1, 2, 3, 4, 6],
        fareMultiplier: 0.95,
      },
    ],
  },

  // ================= TENERIFE SOUTH (TFS) =================
  {
    originCode: "EMA",
    destAirportCode: "TFS",
    destCitySlug: "tenerife",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 102,
    bagFeesGbp: { cabin: 26, checked: 50 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR3152",
        departLocal: "08:00",
        arriveLocal: "12:30",
        durationMins: 270,
        operatingDays: [0, 1, 2, 3, 6],
        fareMultiplier: 0.94,
      },
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        typicalFlightCode: "LS633",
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
    seasonalMonths: [1, 2, 3, 4, 5, 9, 10, 11, 12],
    baseReturnFareGbp: 168,
    bagFeesGbp: { cabin: 28, checked: 52 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        typicalFlightCode: "BT761",
        departLocal: "08:25",
        arriveLocal: "13:00",
        durationMins: 395,
        operatingDays: [0, 3, 4, 6],
        fareMultiplier: 1.0,
      },
    ],
  },

  // ================= LARNACA (LCA) =================
  {
    originCode: "EMA",
    destAirportCode: "LCA",
    destCitySlug: "larnaca",
    seasonalMonths: SUMMER_MONTHS, // Jet2 resumes late Mar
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
        operatingDays: [0, 3, 4, 6],
        fareMultiplier: 1.0,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "LCA",
    destCitySlug: "larnaca",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 116,
    bagFeesGbp: { cabin: 26, checked: 48 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        typicalFlightCode: "BT657",
        departLocal: "11:15",
        arriveLocal: "15:15",
        durationMins: 240,
        operatingDays: [0, 3, 6],
        fareMultiplier: 1.0,
      },
    ],
  },

  // ================= PAPHOS (PFO) =================
  // Only Jet2 (+ TUI summer) operates EMA -> PFO; no Ryanair route
  {
    originCode: "EMA",
    destAirportCode: "PFO",
    destCitySlug: "paphos",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 110,
    bagFeesGbp: { cabin: 25, checked: 46 },
    isDirect: true,
    slots: [
      {
        airline: "Jet2",
        flightCodePrefix: "LS",
        typicalFlightCode: "LS655",
        departLocal: "09:10",
        arriveLocal: "15:50",
        durationMins: 280,
        operatingDays: [0, 3, 4],
        fareMultiplier: 1.04,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "PFO",
    destCitySlug: "paphos",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 104,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR3337",
        departLocal: "10:45",
        arriveLocal: "14:50",
        durationMins: 245,
        operatingDays: [0, 3],
        fareMultiplier: 0.97,
      },
    ],
  },

  // ================= PALMA DE MALLORCA (PMI) — SEASONAL APR–OCT =================
  {
    originCode: "EMA",
    destAirportCode: "PMI",
    destCitySlug: "palma",
    seasonalMonths: SUMMER_MONTHS,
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
    seasonalMonths: SUMMER_MONTHS,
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
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 1.0,
      },
    ],
  },

  // ================= DUBROVNIK (DBV) =================
  // EMA -> DBV is seasonal Jet2 Apr–Oct; RIX -> DBV has NO non-stop flights (discontinued Oct 2025)
  {
    originCode: "EMA",
    destAirportCode: "DBV",
    destCitySlug: "dubrovnik",
    seasonalMonths: SUMMER_MONTHS,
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
        operatingDays: [0, 4, 6],
        fareMultiplier: 1.0,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "DBV",
    destCitySlug: "dubrovnik",
    seasonalMonths: SUMMER_MONTHS,
    baseReturnFareGbp: 146,
    bagFeesGbp: { cabin: 26, checked: 48 },
    isDirect: false,
    isEstimatedHubFallback: true,
    slots: [
      {
        airline: "1-stop via Europe (check live)",
        flightCodePrefix: "",
        departLocal: "07:30",
        arriveLocal: "11:45",
        durationMins: 315,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
    ],
  },

  // ================= RIGA HOME VISIT (RIX) — UK/IE -> RIX =================
  {
    originCode: "EMA",
    destAirportCode: "RIX",
    destCitySlug: "riga",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 56,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR1664",
        departLocal: "07:35",
        arriveLocal: "12:15",
        durationMins: 160,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 1.0,
      },
    ],
  },
  {
    originCode: "STN",
    destAirportCode: "RIX",
    destCitySlug: "riga",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 58,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR2642",
        departLocal: "08:15",
        arriveLocal: "12:55",
        durationMins: 160,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
    ],
  },
  {
    originCode: "LGW",
    destAirportCode: "RIX",
    destCitySlug: "riga",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 84,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        typicalFlightCode: "BT652",
        departLocal: "09:30",
        arriveLocal: "14:15",
        durationMins: 165,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.0,
      },
    ],
  },
  {
    originCode: "MAN",
    destAirportCode: "RIX",
    destCitySlug: "riga",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 64,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR1162",
        departLocal: "08:40",
        arriveLocal: "13:30",
        durationMins: 170,
        operatingDays: [0, 1, 4, 5],
        fareMultiplier: 1.0,
      },
    ],
  },
  {
    originCode: "LBA",
    destAirportCode: "RIX",
    destCitySlug: "riga",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 66,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        departLocal: "09:10",
        arriveLocal: "13:55",
        durationMins: 165,
        operatingDays: [0, 4],
        fareMultiplier: 1.0,
      },
    ],
  },
  {
    originCode: "DUB",
    destAirportCode: "RIX",
    destCitySlug: "riga",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 78,
    bagFeesGbp: { cabin: 22, checked: 42 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR1978",
        departLocal: "12:30",
        arriveLocal: "17:50",
        durationMins: 200,
        operatingDays: [0, 1, 2, 3, 4, 6],
        fareMultiplier: 1.0,
      },
    ],
  },

  // ================= EAST MIDLANDS REVERSE HOME VISIT — RIX -> UK =================
  {
    originCode: "RIX",
    destAirportCode: "EMA",
    destCitySlug: "east-midlands",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 56,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR1665",
        departLocal: "09:10",
        arriveLocal: "10:10",
        durationMins: 180,
        operatingDays: WEEKEND_CORE,
        fareMultiplier: 1.0,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "STN",
    destCitySlug: "east-midlands",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 62,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR1136",
        departLocal: "09:50",
        arriveLocal: "10:40",
        durationMins: 170,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.05,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "LGW",
    destCitySlug: "east-midlands",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 88,
    bagFeesGbp: { cabin: 24, checked: 44 },
    isDirect: true,
    slots: [
      {
        airline: "airBaltic",
        flightCodePrefix: "BT",
        typicalFlightCode: "BT651",
        departLocal: "07:20",
        arriveLocal: "08:20",
        durationMins: 180,
        operatingDays: ALL_DAYS,
        fareMultiplier: 1.15,
      },
    ],
  },
  {
    originCode: "RIX",
    destAirportCode: "MAN",
    destCitySlug: "east-midlands",
    seasonalMonths: YEAR_ROUND,
    baseReturnFareGbp: 66,
    bagFeesGbp: { cabin: 22, checked: 40 },
    isDirect: true,
    slots: [
      {
        airline: "Ryanair",
        flightCodePrefix: "FR",
        typicalFlightCode: "FR1163",
        departLocal: "10:05",
        arriveLocal: "11:05",
        durationMins: 180,
        operatingDays: [0, 1, 4, 5],
        fareMultiplier: 1.08,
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

// Standard winter UTC offsets (hours) for consistent modeled local departure times
const STANDARD_UTC_OFFSET: Record<string, number> = {
  "Europe/London": 0,
  "Europe/Dublin": 0,
  "Atlantic/Canary": 0,
  "Europe/Amsterdam": 1,
  "Europe/Berlin": 1,
  "Europe/Paris": 1,
  "Europe/Prague": 1,
  "Europe/Warsaw": 1,
  "Europe/Copenhagen": 1,
  "Europe/Budapest": 1,
  "Europe/Vienna": 1,
  "Europe/Madrid": 1,
  "Europe/Rome": 1,
  "Europe/Zagreb": 1,
  "Europe/Riga": 2,
  "Europe/Vilnius": 2,
  "Europe/Tallinn": 2,
  "Asia/Nicosia": 2,
};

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
    const origOffsetHrs = STANDARD_UTC_OFFSET[originAirport.timezone] ?? 1;

    for (const dest of DESTINATIONS) {
      // Home-visit destinations rely strictly on verified curated CORE_ROUTES
      if (dest.homeVisitAirportCode) continue;
      // Skip if traveler already lives at the destination airport
      if (dest.airportCodes.includes(originCode)) continue;
      // Skip if curated CORE_ROUTES already defines this exact origin -> destination pair
      if (
        CORE_ROUTES.some(
          (r) => r.originCode === originCode && r.destCitySlug === dest.slug
        )
      ) {
        continue;
      }

      const destAirport = getAirportByCode(dest.primaryAirportCode);
      if (!destAirport) continue;
      const destOffsetHrs = STANDARD_UTC_OFFSET[destAirport.timezone] ?? 1;
      const tzShiftMins = (destOffsetHrs - origOffsetHrs) * 60;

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

      // Do not fabricate specific airline names or flight codes for unverified secondary hub pairs
      const slots: RouteScheduleSlot[] = [
        {
          airline: "Estimated carriers (check live)",
          flightCodePrefix: "",
          departLocal: addMinutesToTime(
            morningArrive,
            -(durationMins + tzShiftMins)
          ),
          arriveLocal: morningArrive,
          durationMins,
          operatingDays: ALL_DAYS,
          fareMultiplier: 0.98,
        },
        {
          airline: "Estimated carriers (check live)",
          flightCodePrefix: "",
          departLocal: addMinutesToTime(
            eveningArrive,
            -(durationMins + tzShiftMins)
          ),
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
        isDirect: refRoute.isDirect,
        isEstimatedHubFallback: true,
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
