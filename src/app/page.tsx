import DayView from "@/components/DayView";
import { latestDate } from "@/lib/data";

export default function Home() {
  return <DayView date={latestDate()} />;
}
