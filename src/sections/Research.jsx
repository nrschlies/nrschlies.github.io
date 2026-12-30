import SimCanvas from '../projects/SimCanvas';
import graphSim from '../research/graphSim';

const APPLICATIONS = [
  ['Neuroscience', 'Map how brain regions drive each other.'],
  ['Energy', 'Track disturbances through a power grid.'],
  ['Radar and sonar', 'Relate echoes across a sensor array.'],
  ['Climate', 'Follow weather systems between stations.'],
  ['Manufacturing', 'Trace a machine fault to its source.'],
  ['Finance', 'Find which markets lead and which follow.'],
  ['Genomics', 'Infer which genes regulate others.'],
  ['Transportation', 'See how delays spread between hubs.'],
  ['Telecommunications', 'Find where network congestion begins.'],
  ['Wireless chips', 'Map interference between radio channels.'],
];

const PAPERS = [
  ['K. Donoghue and A. Ashrafi', 'Learning Graph Structures With Autoregressive Graph Signal Models', 'IEEE Open Journal of Signal Processing', 2025, '10.1109/OJSP.2025.3588447'],
  ['A. Ortega, P. Frossard, J. Kovačević, J. M. F. Moura and P. Vandergheynst', 'Graph Signal Processing: Overview, Challenges, and Applications', 'Proceedings of the IEEE', 2018, '10.1109/JPROC.2018.2820126'],
  ['X. Dong, D. Thanou, M. Rabbat and P. Frossard', 'Learning Graphs From Data: A Signal Representation Perspective', 'IEEE Signal Processing Magazine', 2019, '10.1109/MSP.2018.2887284'],
  ['G. Mateos, S. Segarra, A. G. Marques and A. Ribeiro', 'Connecting the Dots: Identifying Network Structure via Graph Signal Processing', 'IEEE Signal Processing Magazine', 2019, '10.1109/MSP.2018.2890143'],
  ['A. Sandryhaila and J. M. F. Moura', 'Discrete Signal Processing on Graphs', 'IEEE Transactions on Signal Processing', 2013, '10.1109/TSP.2013.2238935'],
  ['R. A. Davis, P. Zang and T. Zheng', 'Sparse Vector Autoregressive Modeling', 'Journal of Computational and Graphical Statistics', 2016, '10.1080/10618600.2015.1092978'],
  ['C. A. Sims', 'Macroeconomics and Reality', 'Econometrica', 1980, '10.2307/1912017'],
  ['C. W. J. Granger', 'Investigating Causal Relations by Econometric Models and Cross-spectral Methods', 'Econometrica', 1969, '10.2307/1912791'],
];

function Research() {
  return (
    <section className="research">
      <h2>Research</h2>
      <p className="project-lede">Which signals influence each other?</p>
      <p>
        Many systems are measured by many sensors (e.g., weather stations, power
        grids, brain recordings). The connections between them are often unknown. I am
        developing graph estimation methods for causal processes. They recover directed
        connections from multivariate time series.
      </p>

      <SimCanvas
        sim={graphSim}
        height={300}
        label="Five noisy signals on the left and a directed graph connecting them on the right."
      />
      <p className="project-caption">Illustration only.</p>

      <h3>Applications</h3>
      <ul className="application-list">
        {APPLICATIONS.map(([name, use]) => (
          <li key={name}><strong>{name}:</strong> {use}</li>
        ))}
      </ul>

      <h3>Status</h3>
      <p>This is my ongoing master&rsquo;s thesis. Details will follow publication.</p>

      <h3>Background reading</h3>
      <ul className="paper-refs">
        {PAPERS.map(([authors, title, venue, year, doi]) => (
          <li key={doi}>
            {authors}.{' '}
            <a className="text-link" href={`https://doi.org/${doi}`} target="_blank" rel="noopener noreferrer">{title}</a>.{' '}
            <em>{venue}</em>, {year}.
          </li>
        ))}
      </ul>
    </section>
  );
}

export default Research;
