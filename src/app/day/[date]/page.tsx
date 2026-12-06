import { notFound } from "next/navigation";
import DayView from "@/components/DayView";
import { allDates, longDate } from "@/lib/data";

export const dynamicParams = false;

export function generateStaticParams() {
  return allDates().map((date) => ({ date }));
}

export async function generateMetadata({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  return { title: longDate(date) };
}

export default async function DayPage({ params }: { params: Promise<{ date: string }> }) {
  const { date } = await params;
  if (!allDates().includes(date)) notFound();
  return <DayView date={date} />;
}
