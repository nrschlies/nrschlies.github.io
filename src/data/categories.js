// Reading categories. Colors live in App.css (.cat-ml / .cat-sp) so the deck
// cards, paper list and review page all pick them up from one place.

export const CATEGORY_ORDER = ['Machine Learning', 'Signal Processing'];

export const CATEGORY_META = {
  'Machine Learning': {
    className: 'cat-ml',
    short: 'ML',
    blurb: "Rosenblatt's perceptron through the Transformer.",
  },
  'Signal Processing': {
    className: 'cat-sp',
    short: 'SP',
    blurb: 'Kalman filtering, n-gram smoothing, bidirectional RNNs.',
  },
};

export const DEFAULT_CATEGORY = 'Machine Learning';

export const categoryOf = (paper) =>
  paper && CATEGORY_META[paper.category] ? paper.category : DEFAULT_CATEGORY;

export const categoryClass = (paper) => CATEGORY_META[categoryOf(paper)].className;
