import { useEffect, useRef, useState } from 'react';
import { PROJECTS } from '../projects/projects';
import SimCanvas from '../projects/SimCanvas';
import { COVERS } from '../projects/covers';
import Diagram from '../projects/Diagram';

function ProjectCard({ project, onOpen }) {
  return (
    <li className={`project-card ${project.size}`}>
      <button type="button" id={`project-${project.id}`} onClick={onOpen}>
        <SimCanvas sim={COVERS[project.id] ?? project.sim} thumb />
        <span className="project-text">
          <span className="project-name">{project.name}</span>
          <span className="project-line">{project.line}</span>
          <span className="project-context">{project.context}</span>
        </span>
      </button>
    </li>
  );
}

function ResultTable({ table }) {
  return (
    <>
      <div className="table-scroll">
        <table className="result-table">
          <thead>
            <tr>{table.head.map((h, i) => <th key={i} scope="col">{h}</th>)}</tr>
          </thead>
          <tbody>
            {table.rows.map(([name, ...cells]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                {cells.map((c, i) => <td key={i}>{c}</td>)}
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      {table.note && <p className="project-caption">{table.note}</p>}
    </>
  );
}

function ProjectDetail({ project, onBack }) {
  const heading = useRef(null);
  useEffect(() => {
    window.scrollTo(0, 0);
    heading.current.focus({ preventScroll: true });
  }, []);

  return (
    <section className="project-detail">
      <button className="back-button" onClick={onBack}>&larr; Projects</button>
      <p className="review-meta">{project.context}</p>
      <h2 ref={heading} tabIndex={-1}>{project.name}</h2>
      <p className="project-lede">{project.line}</p>

      <Diagram id={project.id} />
      <SimCanvas sim={project.sim} label={project.alt} height={project.height} />
      <p className="project-caption">{project.caption}</p>

      <p>{project.body}</p>
      {project.table && <ResultTable table={project.table} />}
      {project.image && <img className="project-photo" src={project.image.src} alt={project.image.alt} />}

      {project.pdf && (
        <a className="pdf-button" href={`/files/projects/${project.pdf}`} target="_blank" rel="noopener noreferrer">
          Report PDF
        </a>
      )}
      <details className="project-code">
        <summary>The code running above</summary>
        <pre tabIndex={0}><code>{project.code}</code></pre>
      </details>
    </section>
  );
}

function Projects() {
  const [openId, setOpenId] = useState(null);
  const lastId = useRef(null);
  const open = PROJECTS.find((p) => p.id === openId);

  // Coming back from a project, return to its card.
  useEffect(() => {
    if (openId) lastId.current = openId;
    else if (lastId.current) {
      const card = document.getElementById(`project-${lastId.current}`);
      card?.scrollIntoView({ block: 'center' });
      card?.focus({ preventScroll: true });
    }
  }, [openId]);

  if (open) return <ProjectDetail project={open} onBack={() => setOpenId(null)} />;

  return (
    <section>
      <h2>Projects</h2>
      <ul className="project-grid">
        {PROJECTS.map((p) => <ProjectCard key={p.id} project={p} onOpen={() => setOpenId(p.id)} />)}
      </ul>
    </section>
  );
}

export default Projects;
