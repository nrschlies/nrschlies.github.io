function Nav({ sections, onSelect, activeSection }) {
  return (
    <nav>
      {sections.map((name) => (
        <button
          key={name}
          onClick={() => onSelect(name)}
          className={activeSection === name ? 'active' : ''}
        >
          {name.charAt(0).toUpperCase() + name.slice(1)}
        </button>
      ))}
    </nav>
  );
}

export default Nav;
