import type { Metadata } from "next";
import { ApiReference } from "@/components/api-docs/api-reference";
import { openApiSpec } from "@/lib/openapi";

export const metadata: Metadata = {
  title: "API reference · Task Manager",
  description: "Interactive reference for the Task Manager HTTP API.",
};

export default function DocsPage() {
  return <ApiReference spec={openApiSpec} />;
}
