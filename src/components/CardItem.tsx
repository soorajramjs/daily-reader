import Link from "next/link";
import { Card, THEMES, TYPE_NAME, shortDate } from "@/lib/data";

export default function CardItem({
  card,
  showDate = false,
  showTheme = true,
}: {
  card: Card;
  showDate?: boolean;
  showTheme?: boolean;
}) {
  const label = [
    showTheme ? THEMES[card.theme] : null,
    card.section && card.section !== THEMES[card.theme] ? card.section : null,
  ]
    .filter(Boolean)
    .join(" · ");
  return (
    <article className="item">
      {label && <div className="lab">{label}</div>}
      <h3>
        {card.url ? (
          <a href={card.url} target="_blank" rel="noreferrer" className="plain">
            {card.headline}
          </a>
        ) : (
          card.headline
        )}
      </h3>
      {card.body && <p>{card.body}</p>}
      {card.take && (
        <p className="take">
          <span>Why it matters:</span> {card.take}
        </p>
      )}
      <div className="src">
        {[card.source, card.figure && card.theme !== "funding" ? card.figure : null].filter(Boolean).join(" · ")}
        {showDate && (
          <>
            {" · "}
            <Link href={`/day/${card.date}`}>
              {shortDate(card.date)}, {TYPE_NAME[card.type]}
            </Link>
          </>
        )}
        {card.url && (
          <>
            {" · "}
            <a href={card.url} target="_blank" rel="noreferrer">
              {card.theme === "research" ? "read the paper" : "read the story"}
            </a>
          </>
        )}
      </div>
    </article>
  );
}
