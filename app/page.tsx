import { connection } from "next/server";
import { providerFromEnv } from "@/agent/provider";
import { Stage } from "@/stage/stage";
import "@/stage/stage.css";

export default async function Home() {
  await connection();
  return <Stage savedModel={providerFromEnv()?.model} />;
}
