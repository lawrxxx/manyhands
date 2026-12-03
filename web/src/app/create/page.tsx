import type { Metadata } from "next";
import { CreateForm } from "./create-form";

export const metadata: Metadata = { title: "Fund a milestone" };

export default function Page() {
  return <CreateForm />;
}
