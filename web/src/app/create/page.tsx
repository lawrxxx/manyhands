import type { Metadata } from "next";
import { CreateForm } from "./create-form";

export const metadata: Metadata = { title: "Create a workflow" };

export default function Page() {
  return <CreateForm />;
}
