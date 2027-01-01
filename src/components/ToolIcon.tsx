import {
  Clock,
  Wallet,
  Scale,
  Landmark,
  Users,
  Receipt,
  Banknote,
  Calendar,
  Globe,
  Timer,
  MessageSquare,
  NotebookPen,
  Shapes,
  Type,
  FileText,
  Image as ImageIcon,
  Stamp,
  PenTool,
  QrCode,
} from "lucide-react";
import type { ToolDefinition } from "@/lib/tools-registry";

export function ToolIcon({ name, className = "w-4 h-4" }: { name: ToolDefinition["icon"]; className?: string }) {
  switch (name) {
    case "clock":
      return <Clock className={className} />;
    case "wallet":
      return <Wallet className={className} />;
    case "scale":
      return <Scale className={className} />;
    case "landmark":
      return <Landmark className={className} />;
    case "users":
      return <Users className={className} />;
    case "receipt":
      return <Receipt className={className} />;
    case "banknote":
      return <Banknote className={className} />;
    case "calendar":
      return <Calendar className={className} />;
    case "globe":
      return <Globe className={className} />;
    case "timer":
      return <Timer className={className} />;
    case "message-square":
      return <MessageSquare className={className} />;
    case "notebook":
      return <NotebookPen className={className} />;
    case "shapes":
      return <Shapes className={className} />;
    case "type":
      return <Type className={className} />;
    case "file-text":
      return <FileText className={className} />;
    case "image":
      return <ImageIcon className={className} />;
    case "stamp":
      return <Stamp className={className} />;
    case "pen-tool":
      return <PenTool className={className} />;
    case "qr-code":
      return <QrCode className={className} />;
  }
}
