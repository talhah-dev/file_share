import type { FileCategory } from "@/types/filzo";

export const ONE_MONTH_MS = 30 * 24 * 60 * 60 * 1000;
export const MOCK_USER_IP = "192.168.1.42";
export const MOCK_OTHER_IP = "203.0.113.19";

export const FILZO_STORAGE_KEY = "filzo.state.v1";

export interface SeedTextSpec {
  id: string;
  content: string;
  pinned: boolean;
  sameIpOnly: boolean;
  senderIp: string;
  ageMs: number;
}

export interface SeedFileSpec {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  extension: string;
  category: FileCategory;
  pinned: boolean;
  sameIpOnly: boolean;
  senderIp: string;
  ageMs: number;
}

const HOUR = 60 * 60 * 1000;
const DAY = 24 * HOUR;

export const SEED_TEXTS: SeedTextSpec[] = [
  {
    id: "txt-1",
    content: "Wi-Fi pass for Studio B: quiet-orbit-94",
    pinned: true,
    sameIpOnly: true,
    senderIp: MOCK_USER_IP,
    ageMs: 2 * HOUR,
  },
  {
    id: "txt-2",
    content: "https://filzo.app/room/design-review — slides ready for feedback before 4 PM.",
    pinned: false,
    sameIpOnly: false,
    senderIp: MOCK_USER_IP,
    ageMs: 9 * HOUR,
  },
  {
    id: "txt-3",
    content: "curl -I https://api.example.com/health  # check latency after DNS switch",
    pinned: false,
    sameIpOnly: false,
    senderIp: MOCK_OTHER_IP,
    ageMs: 2 * DAY,
  },
  {
    id: "txt-4",
    content: "Meeting notes: keep upload limits open, default to global sharing, expire after 30 days.",
    pinned: false,
    sameIpOnly: true,
    senderIp: MOCK_USER_IP,
    ageMs: 4 * DAY,
  },
];

export const SEED_FILES: SeedFileSpec[] = [
  {
    id: "file-1",
    name: "Filzo-Launch-Deck.pdf",
    size: 4_820_112,
    mimeType: "application/pdf",
    extension: "pdf",
    category: "pdf",
    pinned: true,
    sameIpOnly: false,
    senderIp: MOCK_USER_IP,
    ageMs: 3 * HOUR,
  },
  {
    id: "file-2",
    name: "Architecture-Brief.docx",
    size: 1_284_500,
    mimeType: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
    extension: "docx",
    category: "doc",
    pinned: false,
    sameIpOnly: true,
    senderIp: MOCK_USER_IP,
    ageMs: 14 * HOUR,
  },
  {
    id: "file-3",
    name: "Product-Roadmap-Q1.pptx",
    size: 18_402_880,
    mimeType: "application/vnd.openxmlformats-officedocument.presentationml.presentation",
    extension: "pptx",
    category: "ppt",
    pinned: false,
    sameIpOnly: false,
    senderIp: MOCK_USER_IP,
    ageMs: 2 * DAY,
  },
  {
    id: "file-4",
    name: "Budget-Tracker.xlsx",
    size: 642_310,
    mimeType: "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
    extension: "xlsx",
    category: "sheet",
    pinned: false,
    sameIpOnly: false,
    senderIp: MOCK_OTHER_IP,
    ageMs: 5 * DAY,
  },
  {
    id: "file-5",
    name: "brand-assets-bundle.zip",
    size: 142_910_400,
    mimeType: "application/zip",
    extension: "zip",
    category: "archive",
    pinned: false,
    sameIpOnly: false,
    senderIp: MOCK_USER_IP,
    ageMs: 6 * DAY,
  },
  {
    id: "file-6",
    name: "demo-walkthrough.mp4",
    size: 268_435_456,
    mimeType: "video/mp4",
    extension: "mp4",
    category: "video",
    pinned: false,
    sameIpOnly: true,
    senderIp: MOCK_USER_IP,
    ageMs: 8 * DAY,
  },
];
