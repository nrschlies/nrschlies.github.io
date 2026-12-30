import headshot from '../assets/headshot.jpg';

function Overview() {
  return (
    <section>
      <img src={headshot} alt="Noah Schliesman" className="headshot" />
      <h2>Overview</h2>
      <p>
        I'm Noah Schliesman, a Master's student in Electrical Engineering at{' '}
        <a
          href="https://electrical.sdsu.edu/research"
          target="_blank"
          rel="noopener noreferrer"
          className="text-link"
        >
          San Diego State University
        </a>
        , advised by Professor Ashrafi.
      </p>
      <p>
        My research is on causal graph learning. I estimate which signals drive
        others and the fractional delays between them. I focus on dynamic graphs and
        nonstationary noise, which are common in real sensor data. Applications
        include neuroscience, energy, radar and finance.
      </p>
      <p>
        I received my BA/BS in Electrical Engineering from the{' '}
        <a
          href="https://www.sandiego.edu/engineering/undergraduate/electrical-engineering/"
          target="_blank"
          rel="noopener noreferrer"
          className="text-link"
        >
          University of San Diego
        </a>{' '}
        with minors in Computer Science and Mathematics.
      </p>
    </section>
  );
}

export default Overview;
