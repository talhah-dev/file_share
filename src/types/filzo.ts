export type FilzoTab = "text" | "files";

export type ViewMode = "list" | "card" | "pack";

export type ShareScope = "global" | "same-ip";

export type FileCategory =
  | "image"
  | "pdf"
  | "doc"
  | "ppt"
  | "sheet"
  | "archive"
  | "video"
  | "audio"
  | "code"
  | "binary"
  | "other";

export interface SharedTextItem {
  id: string;
  content: string;
  pinned: boolean;
  sameIpOnly: boolean;
  roomCode?: string | null;
  senderIp: string;
  createdAt: number;
  expiresAt: number;
}

export interface SharedFileItem {
  id: string;
  name: string;
  size: number;
  mimeType: string;
  extension: string;
  category: FileCategory;
  previewUrl?: string;
  downloadUrl?: string;
  pinned: boolean;
  sameIpOnly: boolean;
  roomCode?: string | null;
  groupId?: string | null;
  groupLabel?: string | null;
  senderIp: string;
  createdAt: number;
  expiresAt: number;
}

export type PreviewTarget =
  | { kind: "text"; item: SharedTextItem }
  | { kind: "file"; item: SharedFileItem };

export interface FilzoToastState {
  id: number;
  message: string;
  tone: "default" | "success" | "destructive";
  action?: {
    label: string;
    onClick: () => void;
  };
}
