import { useState } from 'react';
import readingList from '../data/readingList.json';
import ReviewDetail from './ReviewDetail';
import { CATEGORY_ORDER, CATEGORY_META, categoryOf } from '../data/categories';

const yearOf = (d) => parseInt(String(d).match(/\d{4}/)?.[0] ?? '0', 10);
const sortedReadingList = [...readingList].sort((a, b) => yearOf(a.date) - yearOf(b.date));

const decks = CATEGORY_ORDER.map((name) => {
  const papers = sortedReadingList.filter((p) => categoryOf(p) === name);
  const years = papers.map((p) => yearOf(p.date));
  return {
    name,
    ...CATEGORY_META[name],
    papers,
    span: `${Math.min(...years)}–${Math.max(...years)}`,
  };
}).filter((d) => d.papers.length > 0);

function Deck({ deck, onOpen }) {
  return (
    <button type="button" className={`deck ${deck.className}`} onClick={onOpen}>
      <div className="playing-card" aria-hidden="true">
        <span className="card-corner top">{deck.short}</span>
        <div className="card-center">
          <span className="card-count">{deck.papers.length}</span>
          <span className="card-unit">papers</span>
        </div>
        <span className="card-corner bottom">{deck.short}</span>
      </div>
      <h3 className="deck-name">{deck.name}</h3>
      <span className="deck-years">{deck.span}</span>
      <p className="deck-blurb">{deck.blurb}</p>
    </button>
  );
}

function PaperRow({ paper, onSelect }) {
  return (
    <li>
      <button type="button" className="paper-row" onClick={() => onSelect(paper)}>
        <span className="paper-year">{yearOf(paper.date)}</span>
        <span>
          <span className="paper-title">{paper.title}</span>
          <span className="paper-byline">{paper.authors}, <em>{paper.venue}</em></span>
        </span>
        <span className="paper-tag">{paper.tag}</span>
      </button>
    </li>
  );
}

function Reading({ onEdit }) {
  const [openDeckName, setOpenDeckName] = useState(null);
  const [selectedPaper, setSelectedPaper] = useState(null);

  const openDeck = decks.find((d) => d.name === openDeckName) || null;

  if (selectedPaper) {
    return (
      <section>
        <ReviewDetail paper={selectedPaper} onBack={() => setSelectedPaper(null)} onEdit={onEdit} />
      </section>
    );
  }

  if (openDeck) {
    return (
      <section className={openDeck.className}>
        <button className="back-button" onClick={() => setOpenDeckName(null)}>
          &larr; Readings
        </button>
        <div className="deck-header">
          <h2>{openDeck.name}</h2>
          <span className="deck-years">
            {openDeck.papers.length} papers, {openDeck.span}
          </span>
        </div>
        <ul className="paper-list">
          {openDeck.papers.map((paper) => (
            <PaperRow key={paper.id} paper={paper} onSelect={setSelectedPaper} />
          ))}
        </ul>
      </section>
    );
  }

  return (
    <section>
      <h2>Readings</h2>
      <p className="section-intro">
        Papers I've read closely, with my notes on each and a copy of the
        original PDF.
      </p>
      <div className="deck-picker">
        {decks.map((deck) => (
          <Deck key={deck.name} deck={deck} onOpen={() => setOpenDeckName(deck.name)} />
        ))}
      </div>
    </section>
  );
}

export default Reading;
