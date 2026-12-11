import type { Metadata } from "next";
import { Page } from "@/components/shell/Page";
import { IntakeTool } from "./IntakeTool";

export const metadata: Metadata = { title: "Scan a filing" };

export default function IntakePage() {
  return (
    <Page
      title="Scan a filing"
      intro="Upload a scanned rejection or return as a PDF. The tracker reads what it can from the page and fills in a draft for you to check. Nothing is saved until you confirm it."
    >
      <IntakeTool />
    </Page>
  );
}
