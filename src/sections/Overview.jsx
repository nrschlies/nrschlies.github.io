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
        My research is on learning directed graphs from multimodal data. When a
        system is watched by sensors that measure different things, at different
        rates and with different noise, I want to recover which signals drive which
        others, how strongly, and after what delay. Most graph learning methods
        assume a single modality and symmetric connections. I work on what changes
        when neither assumption holds, and on telling real directed influence apart
        from artifacts of mismatched sensors.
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
