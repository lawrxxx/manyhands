import type { Metadata } from "next";
import { DeployClient } from "./deploy-client";

export const metadata: Metadata = {
  title: "Deploy to mainnet",
  robots: { index: false },
};

export default function DeployPage() {
  return <DeployClient />;
}
