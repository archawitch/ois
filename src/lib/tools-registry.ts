export type ToolCategoryId = "money" | "time" | "text" | "files" | "work";

export interface ToolCategory {
  id: ToolCategoryId;
  label: string;
}

export interface ToolDefinition {
  slug: string;
  title: string;
  shortTitle: string;
  description: string;
  category: ToolCategoryId;
  icon:
    | "clock"
    | "wallet"
    | "scale"
    | "landmark"
    | "users"
    | "receipt"
    | "banknote"
    | "calendar"
    | "globe"
    | "timer"
    | "message-square"
    | "notebook"
    | "shapes"
    | "type"
    | "file-text"
    | "image"
    | "stamp"
    | "pen-tool"
    | "qr-code";
  keywords: string[];
}

export const TOOL_CATEGORIES: ToolCategory[] = [
  { id: "money", label: "เงินเดือน & ภาษี" },
  { id: "time", label: "เวลา & วันทำงาน" },
  { id: "work", label: "สื่อสาร & งานประชุม" },
  { id: "text", label: "ข้อความ & ตาราง" },
  { id: "files", label: "ไฟล์ & เครื่องมือด่วน" },
];

export const TOOLS: ToolDefinition[] = [
  {
    slug: "ot",
    title: "คำนวณโอที & บันทึกรายเดือน",
    shortTitle: "คำนวณโอที",
    description: "คำนวณค่าล่วงเวลา 1.5x / 1.0x / 3.0x พร้อมตารางบันทึก",
    category: "money",
    icon: "clock",
    keywords: ["ot", "overtime", "โอที", "ล่วงเวลา", "1.5", "3.0", "ค่าแรง", "ชั่วโมง", "hr"],
  },
  {
    slug: "salary-tax",
    title: "เงินเดือนสุทธิ & ภาษี ภ.ง.ด.91",
    shortTitle: "ภาษี & เงินเดือน",
    description: "คิดขั้นบันไดภาษี ค่าลดหย่อน และลองเพิ่ม RMF/ThaiESG",
    category: "money",
    icon: "wallet",
    keywords: ["tax", "salary", "pnd91", "ภาษี", "เงินเดือน", "ลดหย่อน", "ประกันสังคม", "pvd", "rmf", "thaiesg"],
  },
  {
    slug: "offer-compare",
    title: "เปรียบเทียบข้อเสนองาน",
    shortTitle: "เทียบข้อเสนองาน",
    description: "เทียบรายได้สุทธิ ค่าเดินทาง และค่าแรงจริงต่อชั่วโมง",
    category: "money",
    icon: "scale",
    keywords: ["offer", "job", "compare", "ย้ายงาน", "เทียบเงินเดือน", "โบนัส", "เดินทาง", "wfh"],
  },
  {
    slug: "loan",
    title: "คำนวณผ่อนบ้าน & ผ่อนรถ",
    shortTitle: "ผ่อนบ้าน & รถ",
    description: "ลดต้นลดดอกพร้อมลองโปะเพิ่ม และดอกเบี้ยคงที่พร้อม EIR",
    category: "money",
    icon: "landmark",
    keywords: ["loan", "mortgage", "car", "installment", "ผ่อนบ้าน", "ผ่อนรถ", "โปะบ้าน", "ดอกเบี้ย", "eir"],
  },
  {
    slug: "bill-split",
    title: "หารบิล & PromptPay QR",
    shortTitle: "หารบิล",
    description: "หารเท่าหรือตามรายการ รวม SC/VAT พร้อมสร้าง QR รายคน",
    category: "money",
    icon: "users",
    keywords: ["bill", "split", "promptpay", "หารบิล", "ค่าข้าว", "พร้อมเพย์", "qr", "vat", "service charge"],
  },
  {
    slug: "vat-wht",
    title: "คำนวณ VAT & หัก ณ ที่จ่าย",
    shortTitle: "VAT & หัก ณ ที่จ่าย",
    description: "ถอด/บวก VAT 7% หัก 1% / 3% / 5% พร้อมคำอ่านเงินบาท",
    category: "money",
    icon: "receipt",
    keywords: ["vat", "wht", "tax", "แวต", "หัก ณ ที่จ่าย", "ใบเสนอราคา", "ใบเสร็จ", "3%", "5%"],
  },
  {
    slug: "baht-text",
    title: "แปลงตัวเลขเป็นบาทไทย / อังกฤษ",
    shortTitle: "บาทไทย / อังกฤษ",
    description: "แปลงเดี่ยวหรือวางหลายบรรทัดจาก Excel ได้ทันที",
    category: "money",
    icon: "banknote",
    keywords: ["bahttext", "baht", "excel", "บาทไทย", "คำอ่าน", "ตัวหนังสือ", "สตางค์"],
  },
  {
    slug: "workdays",
    title: "นับวันทำงาน & วางแผนลาหยุดยาว",
    shortTitle: "วันทำงาน & วันหยุด",
    description: "นับวันทำการ หาวันครบ 119/30 วัน และแปลง พ.ศ. ↔ ค.ศ.",
    category: "time",
    icon: "calendar",
    keywords: ["workday", "holiday", "ทดลองงาน", "ลาออก", "วันหยุด", "ลาหยุดยาว", "พ.ศ.", "ค.ศ.", "119"],
  },
  {
    slug: "timezone",
    title: "เทียบเวลาต่างประเทศ",
    shortTitle: "เทียบเวลาโลก",
    description: "ดูช่วงเวลาทำงานที่ซ้อนกันเพื่อนัดประชุมข้ามประเทศ",
    category: "time",
    icon: "globe",
    keywords: ["timezone", "time", "meeting", "เวลา", "ต่างประเทศ", "ญี่ปุ่น", "อังกฤษ", "อเมริกา", "สิงคโปร์"],
  },
  {
    slug: "timer",
    title: "จับเวลาโฟกัส & พักสายตา",
    shortTitle: "จับเวลาโฟกัส",
    description: "Pomodoro 25/5, Deep Work 50/10 และนาฬิกาจับเวลา",
    category: "time",
    icon: "timer",
    keywords: ["timer", "pomodoro", "focus", "stopwatch", "จับเวลา", "โฟกัส", "พัก"],
  },
  {
    slug: "templates",
    title: "ข้อความสำเร็จรูปออฟฟิศ",
    shortTitle: "ข้อความสำเร็จรูป",
    description: "ลาป่วย พักร้อน WFH ตามงาน และเก็บเทมเพลตส่วนตัว",
    category: "work",
    icon: "message-square",
    keywords: ["template", "email", "line", "ลาป่วย", "ลากิจ", "wfh", "ติดตามงาน", "ลาออก", "เมล"],
  },
  {
    slug: "meeting-notes",
    title: "จดสรุปประชุม & Action Items",
    shortTitle: "สรุปประชุม",
    description: "เก็บรายการงานค้าง คัดลอกส่ง LINE/MD หรือสั่งพิมพ์ PDF",
    category: "work",
    icon: "notebook",
    keywords: ["meeting", "notes", "mom", "action", "ประชุม", "จดบันทึก", "สรุป"],
  },
  {
    slug: "quick-notes",
    title: "จดด่วน & รายการวันนี้",
    shortTitle: "จดด่วน",
    description: "กระดานจดข้อความชั่วคราวและรายการงานประจำวันในเครื่อง",
    category: "work",
    icon: "notebook",
    keywords: ["note", "notes", "scratchpad", "todo", "จดด่วน", "บันทึก", "รายการวันนี้", "โน้ต"],
  },
  {
    slug: "whiteboard",
    title: "กระดานไวท์บอร์ด",
    shortTitle: "ไวท์บอร์ด",
    description: "วาดไดอะแกรม โฟลว์ชาร์ต และสเก็ตช์ไอเดีย พร้อมส่งออก PNG/SVG",
    category: "work",
    icon: "shapes",
    keywords: ["whiteboard", "excalidraw", "draw", "diagram", "flowchart", "sketch", "ไวท์บอร์ด", "วาดรูป", "โฟลว์ชาร์ต"],
  },
  {
    slug: "text-tools",
    title: "จัดการข้อความ & แก้ลืมเปลี่ยนภาษา",
    shortTitle: "ข้อความ & ตาราง",
    description: "สลับ EN↔TH เกษมณี นับคำไทย และแปลง Excel/CSV/MD/JSON",
    category: "text",
    icon: "type",
    keywords: ["text", "kedmanee", "csv", "tsv", "json", "markdown", "ข้อความ", "ลืมเปลี่ยนภาษา", "นับคำ", "ซ้ำ"],
  },
  {
    slug: "markdown-reader",
    title: "อ่านไฟล์ Markdown (.md)",
    shortTitle: "อ่าน Markdown",
    description: "เปิดหรือวางไฟล์ Markdown อ่านง่าย รองรับตาราง โค้ด สารบัญ และพิมพ์ PDF",
    category: "text",
    icon: "file-text",
    keywords: ["markdown", "md", "readme", "reader", "preview", "อ่าน", "มาร์กดาวน์", "เอกสาร"],
  },
  {
    slug: "pdf-tools",
    title: "รวม / แยก / หมุน PDF",
    shortTitle: "จัดการ PDF",
    description: "รวมหลายไฟล์ ดึงเฉพาะหน้า หมุนหน้า และแปลงรูปเป็น PDF",
    category: "files",
    icon: "file-text",
    keywords: ["pdf", "merge", "split", "rotate", "รวมไฟล์", "แยกหน้า", "หมุน", "รูปเป็นpdf"],
  },
  {
    slug: "image-tools",
    title: "ย่อขนาด & แปลงไฟล์รูปภาพ",
    shortTitle: "ย่อ & แปลงรูป",
    description: "บีบอัด JPG/WebP/PNG ทีละหลายรูป ปรับความกว้างสูงสุด",
    category: "files",
    icon: "image",
    keywords: ["image", "compress", "resize", "webp", "jpg", "png", "ย่อรูป", "ลดขนาด"],
  },
  {
    slug: "watermark",
    title: "เซ็นสำเนาถูกต้อง & ปิดบังข้อมูล",
    shortTitle: "สำเนาถูกต้อง",
    description: "ขีดคร่อมหมึกน้ำเงิน ใส่ชื่อ/วันที่ และปิดทับข้อมูลสำคัญ",
    category: "files",
    icon: "stamp",
    keywords: ["watermark", "id card", "สำเนาถูกต้อง", "บัตรประชาชน", "คาดทับ", "เบลอ", "ปิดบัง", "หมึกน้ำเงิน"],
  },
  {
    slug: "signature",
    title: "เซ็นลายเซ็นพื้นหลังโปร่งใส",
    shortTitle: "ลายเซ็น PNG",
    description: "เซ็นด้วยเมาส์/นิ้ว แล้วโหลด PNG ตัดขอบขาวอัตโนมัติ",
    category: "files",
    icon: "pen-tool",
    keywords: ["signature", "sign", "png", "ลายเซ็น", "เซ็นชื่อ", "โปร่งใส", "transparent"],
  },
  {
    slug: "qr-tools",
    title: "สร้าง QR Code (ลิงก์ / Wi-Fi / PromptPay)",
    shortTitle: "สร้าง QR Code",
    description: "ดาวน์โหลด PNG/SVG หรือคัดลอกภาพวางในเอกสารได้ทันที",
    category: "files",
    icon: "qr-code",
    keywords: ["qr", "qrcode", "wifi", "promptpay", "คิวอาร์", "พร้อมเพย์", "ไวไฟ"],
  },
];

export function getToolBySlug(slug: string): ToolDefinition | undefined {
  return TOOLS.find((t) => t.slug === slug);
}

export function getToolsByCategory(category: ToolCategoryId): ToolDefinition[] {
  return TOOLS.filter((t) => t.category === category);
}
