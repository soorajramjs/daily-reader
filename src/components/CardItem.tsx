import Link from "next/link";
import { Card, THEMES, TYPE_NAME, shortDate, readingSlugFor } from "@/lib/data";

export default function CardItem({
  card,
  showDate = false,
  showTheme = true,
  showReading = true,
}: {
  card: Card;
  showDate?: boolean;
  showTheme?: boolean;
  showReading?: boolean;
}) {
  if (card.theme === "my-notes") return <NoteItem card={card} showDate={showDate} showReading={showReading} />;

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
      {card.connects && (
        <p className="connects">
          <span>Connects to my notes:</span> {card.connects}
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

function NoteItem({ card, showDate, showReading }: { card: Card; showDate: boolean; showReading: boolean }) {
  return (
    <article className="item note-item">
      <h3>{card.headline}</h3>
      <blockquote>{card.body}</blockquote>
      {card.meaning && (
        <p>
          <b>What it means:</b> {card.meaning}
        </p>
      )}
      {card.take && (
        <p className="take">
          <span>Why it matters:</span> {card.take}
        </p>
      )}
      <div className="src">
        {showReading && card.source && (
          <>
            From <Link href={`/readings/${readingSlugFor(card.source)}`}>{card.source}</Link>
          </>
        )}
        {card.tags && card.tags.length > 0 && <> · {card.tags.slice(0, 3).join(", ")}</>}
        {showDate && (
          <>
            {" · "}
            <Link href={`/day/${card.date}`}>{shortDate(card.date)}</Link>
          </>
        )}
      </div>
    </article>
  );
}
