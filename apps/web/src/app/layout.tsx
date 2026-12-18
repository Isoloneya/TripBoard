import "./style.css";
import "maplibre-gl/dist/maplibre-gl.css";
export const metadata = {
  title: "TripBoard · Планувальник подорожей",
  description: "Маршрут, витрати та речі для вашої подорожі",
  referrer: "no-referrer",
};
export default function Layout({ children }: { children: React.ReactNode }) {
  return (
    <html lang="uk">
      <body>{children}</body>
    </html>
  );
}
