import { notFound } from "next/navigation";
import { TOOLS, getToolBySlug } from "@/lib/tools-registry";
import { ToolHeader } from "@/components/ToolHeader";
import { OtCalculatorTool } from "@/components/tools/OtCalculatorTool";
import { SalaryTaxTool } from "@/components/tools/SalaryTaxTool";
import { OfferCompareTool } from "@/components/tools/OfferCompareTool";
import { LoanCalculatorTool } from "@/components/tools/LoanCalculatorTool";
import { BillSplitTool } from "@/components/tools/BillSplitTool";
import { VatWhtTool } from "@/components/tools/VatWhtTool";
import { BahtTextTool } from "@/components/tools/BahtTextTool";
import { WorkdayPlannerTool } from "@/components/tools/WorkdayPlannerTool";
import { TimezonePlannerTool } from "@/components/tools/TimezonePlannerTool";
import { FocusTimerTool } from "@/components/tools/FocusTimerTool";
import { OfficeTemplatesTool } from "@/components/tools/OfficeTemplatesTool";
import { MeetingNotesTool } from "@/components/tools/MeetingNotesTool";
import { QuickNotesTool } from "@/components/tools/QuickNotesTool";
import { WhiteboardTool } from "@/components/tools/WhiteboardTool";
import { TextToolsTool } from "@/components/tools/TextToolsTool";
import { MarkdownReaderTool } from "@/components/tools/MarkdownReaderTool";
import { PdfToolsTool } from "@/components/tools/PdfToolsTool";
import { ImageToolsTool } from "@/components/tools/ImageToolsTool";
import { WatermarkTool } from "@/components/tools/WatermarkTool";
import { SignaturePadTool } from "@/components/tools/SignaturePadTool";
import { QrToolsTool } from "@/components/tools/QrToolsTool";

export function generateStaticParams() {
  return TOOLS.map((t) => ({ slug: t.slug }));
}

function renderTool(slug: string) {
  switch (slug) {
    case "ot":
      return <OtCalculatorTool />;
    case "salary-tax":
      return <SalaryTaxTool />;
    case "offer-compare":
      return <OfferCompareTool />;
    case "loan":
      return <LoanCalculatorTool />;
    case "bill-split":
      return <BillSplitTool />;
    case "vat-wht":
      return <VatWhtTool />;
    case "baht-text":
      return <BahtTextTool />;
    case "workdays":
      return <WorkdayPlannerTool />;
    case "timezone":
      return <TimezonePlannerTool />;
    case "timer":
      return <FocusTimerTool />;
    case "templates":
      return <OfficeTemplatesTool />;
    case "meeting-notes":
      return <MeetingNotesTool />;
    case "quick-notes":
      return <QuickNotesTool />;
    case "whiteboard":
      return <WhiteboardTool />;
    case "text-tools":
      return <TextToolsTool />;
    case "markdown-reader":
      return <MarkdownReaderTool />;
    case "pdf-tools":
      return <PdfToolsTool />;
    case "image-tools":
      return <ImageToolsTool />;
    case "watermark":
      return <WatermarkTool />;
    case "signature":
      return <SignaturePadTool />;
    case "qr-tools":
      return <QrToolsTool />;
    default:
      return null;
  }
}

export default async function ToolPage({ params }: { params: Promise<{ slug: string }> }) {
  const { slug } = await params;
  const tool = getToolBySlug(slug);
  if (!tool) notFound();

  return (
    <div>
      <ToolHeader slug={slug} />
      {renderTool(slug)}
    </div>
  );
}
