import { useCallback, useState } from 'react';
import ReviewArticle from '../reviews/ReviewArticle';
import { categoryOf, categoryClass } from '../data/categories';

function ReviewDetail({ paper, onBack, onEdit }) {
  const [editable, setEditable] = useState(false);
  const onLoad = useCallback((info) => setEditable(info.editable), []);

  const category = categoryOf(paper);

  return (
    <div className={categoryClass(paper)}>
      <button onClick={onBack} className="back-button">
        &larr; {category}
      </button>

      <article>
        <header>
          <p className="review-meta">
            <span className="review-category">{category}</span>
            {paper.tag && paper.tag !== category && <> / {paper.tag}</>}
            {' · '}{paper.date}
          </p>
          <h2 className="review-title">{paper.title}</h2>
          <p className="review-authors">{paper.authors}, {paper.venue}</p>
        </header>

        <div className="review-actions">
          {paper.link && (
            <a href={paper.link} target="_blank" rel="noopener noreferrer" className="pdf-button">
              Original PDF
            </a>
          )}
          {onEdit && editable && (
            <button className="btn" onClick={() => onEdit(paper.id)}>Edit</button>
          )}
        </div>

        <div className="review-body">
          <h3>Summary</h3>
          <p>{paper.summary}</p>

          <h3>Notes</h3>
          <ReviewArticle id={paper.id} onLoad={onLoad} />
        </div>
      </article>
    </div>
  );
}

export default ReviewDetail;
