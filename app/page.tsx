import Workspace from "./workspace";

export default function Page() {
  return <Workspace hasAI={!!process.env.GEMINI_API_KEY?.trim()} />;
}
