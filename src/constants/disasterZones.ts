/**
 * Civic Pulse - Modul LBS & Geofencing
 * Constants: Daftar Zona Rawan Bencana Malang Raya (SDG 11)
 * Role: Anggota 1 (Lead System Architect)
 */

import type { DisasterHazardZone } from "../types/geofence";

// Foto representasi riil mitigasi bencana & kerusakan infrastruktur publik (High Resolution)
export const DISASTER_CATEGORY_PHOTOS = {
  "road-damage":
    "https://images.unsplash.com/photo-1515162816999-a0c47dc192f7?w=800&auto=format&fit=crop&q=80",
  flood:
    "https://images.unsplash.com/photo-1547683905-f686c993aae5?w=800&auto=format&fit=crop&q=80",
  landslide:
    "https://images.unsplash.com/photo-1590682680695-43b964a3ae17?w=800&auto=format&fit=crop&q=80",
  "street-light":
    "https://images.unsplash.com/photo-1513694203232-719a280e022f?w=800&auto=format&fit=crop&q=80",
};

export const MALANG_DISASTER_ZONES: DisasterHazardZone[] = [
  {
    id: "zone_das_brantas_jodipan",
    name: "Zona Rawan Banjir DAS Brantas (Jodipan - Muharto)",
    category: "flood",
    hazardLevel: "high",
    center: {
      latitude: -7.9835,
      longitude: 112.6375,
    },
    radiusMeters: 400,
    description:
      "Wilayah bantaran Sungai Brantas padat penduduk dengan risiko kenaikan debit air mendadak saat hujan deras di hulu Batu.",
    mitigationGuideline:
      "Jauhi tepian sungai, amankan dokumen berharga ke tempat tinggi, dan pantau sirine EWS banjir BPBD.",
    emergencyContact: "BPBD Kota Malang: (0341) 714888",
    fillColor: "rgba(239, 68, 68, 0.22)", // Red transparent
    strokeColor: "#EF4444",
    photoUri: DISASTER_CATEGORY_PHOTOS.flood,
  },
  {
    id: "zone_payung_pujon_longsor",
    name: "Zona Rawan Longsor Jalur Payung - Pujon",
    category: "landslide",
    hazardLevel: "critical",
    center: {
      latitude: -7.8522,
      longitude: 112.4831,
    },
    radiusMeters: 600,
    description:
      "Tebing curam rawan runtuh batuan dan tanah longsor di jalur penghubung Malang - Kediri saat intensitas hujan tinggi.",
    mitigationGuideline:
      "Hindari berhenti di bawah lereng tebing. Putar balik jika terdapat retakan tanah atau material batu berjatuhan.",
    emergencyContact: "Posko Siaga Pujon: (0341) 591113",
    fillColor: "rgba(220, 38, 38, 0.28)", // Dark Red transparent
    strokeColor: "#DC2626",
    photoUri: DISASTER_CATEGORY_PHOTOS.landslide,
  },
  {
    id: "zone_soehat_genangan",
    name: "Zona Rawan Genangan Air Jl. Soekarno-Hatta",
    category: "flood",
    hazardLevel: "medium",
    center: {
      latitude: -7.9431,
      longitude: 112.6158,
    },
    radiusMeters: 350,
    description:
      "Titik rawan genangan air setinggi 30-50 cm akibat luapan saluran drainase perkotaan di depan bundaran pesawat hingga RS UB.",
    mitigationGuideline:
      "Gunakan rute alternatif via Jl. Cengger Ayam atau Jl. Veteran. Hindari menerobos genangan dengan kendaraan roda dua.",
    emergencyContact: "Dinas PU Kota Malang: (0341) 560000",
    fillColor: "rgba(245, 158, 11, 0.22)", // Orange transparent
    strokeColor: "#F59E0B",
    photoUri: DISASTER_CATEGORY_PHOTOS.flood,
  },
  {
    id: "zone_tlogomas_erosi",
    name: "Zona Rawan Amblesan & Erosi Sungai Tlogomas",
    category: "road_subsidence",
    hazardLevel: "high",
    center: {
      latitude: -7.9298,
      longitude: 112.5975,
    },
    radiusMeters: 450,
    description:
      "Area tebing dan bibir jalan dekat jembatan tunggulwulung-tlogomas rawan pergeseran tanah dan retakan jalan.",
    mitigationGuideline:
      "Kurangi kecepatan kendaraan, perhatikan rambu peringatan retakan tanah, dan lapor segera jika ada pergeseran aspal.",
    emergencyContact: "Call Center 112 Kota Malang",
    fillColor: "rgba(234, 88, 12, 0.24)", // Dark Orange transparent
    strokeColor: "#EA580C",
    photoUri: DISASTER_CATEGORY_PHOTOS["road-damage"],
  },
  {
    id: "zone_veteran_pohon_tumbang",
    name: "Zona Rawan Pohon Tumbang Koridor Veteran - Ijen",
    category: "fallen_tree",
    hazardLevel: "medium",
    center: {
      latitude: -7.9625,
      longitude: 112.6185,
    },
    radiusMeters: 300,
    description:
      "Kawasan koridor pepohonan tua dan lebat yang rentan patah dahan atau roboh saat angin puting beliung / hujan angin kencang.",
    mitigationGuideline:
      "Jangan parkir atau berteduh di bawah pepohonan besar saat angin kencang. Cari bangunan beton yang kokoh.",
    emergencyContact: "DLH Kota Malang: (0341) 366385",
    fillColor: "rgba(234, 179, 8, 0.22)", // Amber transparent
    strokeColor: "#EAB308",
    photoUri: DISASTER_CATEGORY_PHOTOS["street-light"],
  },
];
