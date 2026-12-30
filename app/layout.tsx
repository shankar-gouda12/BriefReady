import "@fontsource-variable/inter/index.css";
import "./style.css";
export const metadata = {
  title: "BriefReady · Project review",
  description:
    "Turn a client request into a traceable, editable project brief.",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="en">
      <body>{children}</body>
    </html>
  );
}
