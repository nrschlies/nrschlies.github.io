// Still diagrams for the projects whose idea needs a picture.
import data from './data/minphase.json';
import { C, range } from './kit';
import { design, Qt } from './sims/eigen';

const line = (pts) => pts.map((p) => p.map((v) => +v.toFixed(2)).join()).join(' ');

// A wire through the given points, with an optional arrowhead at the end.
function Wire({ pts, arrow, color = C.muted }) {
  const [x1, y1] = pts.at(-1), [x0, y0] = pts.at(-2);
  const d = Math.hypot(x1 - x0, y1 - y0), ux = (x1 - x0) / d, uy = (y1 - y0) / d;
  return (
    <>
      <polyline points={line(pts)} fill="none" stroke={color} strokeWidth="2" strokeLinejoin="round" />
      {arrow && <polygon points={line([[x1, y1], [x1 - 9 * ux - 4.5 * uy, y1 - 9 * uy + 4.5 * ux], [x1 - 9 * ux + 4.5 * uy, y1 - 9 * uy - 4.5 * ux]])} fill={color} />}
    </>
  );
}

function Label({ x, y, children, anchor = 'middle', size = 14 }) {
  return <text x={x} y={y} textAnchor={anchor} fontSize={size}>{children}</text>;
}

function Node({ x, y, type, color = C.muted }) {
  const k = type === '×' ? 7.8 : 11;
  return (
    <g stroke={color} strokeWidth="2" fill={C.bg}>
      <circle cx={x} cy={y} r="11" />
      <path d={type === '×' ? `M${x - k} ${y - k}L${x + k} ${y + k}M${x - k} ${y + k}L${x + k} ${y - k}` : `M${x - k} ${y}H${x + k}M${x} ${y - k}V${y + k}`} />
    </g>
  );
}

function Box({ x, y, children, color = C.muted }) {
  return (
    <>
      <rect x={x - 20} y={y - 14} width="40" height="28" rx="2" fill={C.bg} stroke={color} strokeWidth="2" />
      <Label x={x} y={y + 5}>{children}</Label>
    </>
  );
}

const delay = <>z<tspan fontSize="10" dy="-5">−1</tspan></>;

function NoiseDiagram() {
  return (
    <figure className="diagram">
      <div className="diagram-single">
        <svg viewBox="-8 0 456 320" className="block-diagram" role="img" aria-label="Block diagram of a first-order filter. The error across the quantizer Q is delayed, negated and added to the next sample.">
          <Wire pts={[[42, 170], [83, 170]]} arrow />
          <Wire pts={[[94, 112], [94, 159]]} arrow />
          <Wire pts={[[105, 170], [173, 170]]} arrow />
          <Wire pts={[[195, 170], [270, 170]]} arrow />
          <Wire pts={[[310, 170], [396, 170]]} arrow />
          <Wire pts={[[350, 170], [350, 238], [310, 238]]} arrow />
          <Wire pts={[[270, 238], [195, 238]]} arrow />
          <Wire pts={[[184, 227], [184, 181]]} arrow />
          <Wire pts={[[184, 290], [184, 249]]} arrow />

          <Wire pts={[[230, 170], [230, 118], [279, 118]]} arrow color={C.ice} />
          <Wire pts={[[350, 170], [350, 118], [301, 118]]} arrow color={C.ice} />
          <Wire pts={[[290, 107], [290, 80]]} arrow color={C.ice} />
          <Wire pts={[[290, 52], [290, 18], [184, 18], [184, 55]]} arrow color={C.ice} />
          <Wire pts={[[148, 66], [173, 66]]} arrow color={C.ice} />
          <Wire pts={[[184, 77], [184, 159]]} arrow color={C.ice} />

          <Node x={94} y={170} type="×" />
          <Node x={184} y={170} type="+" />
          <Node x={184} y={238} type="×" />
          <Node x={184} y={66} type="×" color={C.ice} />
          <Node x={290} y={118} type="+" color={C.ice} />
          <Box x={290} y={170}>Q</Box>
          <Box x={290} y={238}>{delay}</Box>
          <Box x={290} y={66} color={C.ice}>{delay}</Box>
          <circle cx="230" cy="170" r="3.5" fill={C.muted} />
          <circle cx="350" cy="170" r="3.5" fill={C.muted} />

          <Label x={20} y={175}>x(n)</Label>
          <Label x={94} y={104}>K</Label>
          <Label x={184} y={308}>a</Label>
          <Label x={132} y={71}>−1</Label>
          <Label x={262} y={136}>−</Label>
          <Label x={320} y={136}>+</Label>
          <Label x={300} y={101} anchor="start">v(n)</Label>
          <Label x={418} y={175}>y(n)</Label>
        </svg>
      </div>
      <figcaption>Q rounds each sample. The blue loop subtracts that error from the next one.</figcaption>
    </figure>
  );
}

// One small panel of a step-by-step diagram.
function Panel({ title, label, children }) {
  return (
    <div>
      <p className="diagram-title">{title}</p>
      <svg viewBox="0 0 220 140" role="img" aria-label={label}>{children}</svg>
    </div>
  );
}

function Taps({ h, slots, color }) {
  const top = Math.max(...h.map(Math.abs)), X = (i) => 8 + ((i + 0.5) * 204) / slots, y0 = 90;
  return (
    <>
      <line x1="4" x2="216" y1={y0} y2={y0} stroke={C.faint} />
      {h.map((v, i) => (
        <g key={i} stroke={color} fill={color}>
          <line x1={X(i)} x2={X(i)} y1={y0} y2={y0 - (v / top) * 76} strokeWidth="1.5" />
          <circle cx={X(i)} cy={y0 - (v / top) * 76} r="2" />
        </g>
      ))}
    </>
  );
}

const M = Qt.length - 2;
const { a: cosines } = design([4500, 8000]);
const eigenTaps = range(2 * M + 1, (i) => (i === M ? cosines[0] : cosines[Math.abs(i - M)] / 2));
const largest = Math.max(...Qt.flat().map(Math.abs));

function EigenDiagram() {
  const X = (khz) => 8 + khz * 17, Y = (v) => 110 - v * 85, cell = 130 / Qt.length;
  return (
    <figure className="diagram">
      <div className="diagram-row">
        <Panel title="1. Choose a shape" label="Desired response: a passband, a ramp and two notches.">
          <line x1="4" x2="216" y1={Y(0)} y2={Y(0)} stroke={C.faint} />
          {[[[0, 1], [4, 1]], [[5, 0], [7, 0]], [[7.5, 0], [8.5, 1]], [[9, 0], [12, 0]]].map((seg, i) => (
            <polyline key={i} points={line(seg.map(([f, v]) => [X(f), Y(v)]))} fill="none" stroke={C.gold} strokeWidth="3" />
          ))}
          {[4.5, 8].map((f) => <circle key={f} cx={X(f)} cy={Y(0)} r="5" fill={C.rose} />)}
          <Label x={X(4.5)} y={132} size={12}>notch</Label>
          <Label x={X(8)} y={132} size={12}>notch</Label>
        </Panel>
        <Panel title="2. Build the error matrix" label="Heat map of the 27 by 27 error matrix.">
          {Qt.flatMap((row, i) => row.map((v, j) => (
            <rect key={`${i}-${j}`} x={45 + j * cell} y={5 + i * cell} width={cell + 0.2} height={cell + 0.2} fill={v < 0 ? C.rose : C.ice} opacity={(Math.abs(v) / largest) ** 0.6} />
          )))}
          <rect x="45" y="5" width="130" height="130" fill="none" stroke={C.faint} />
        </Panel>
        <Panel title="3. Take the smallest eigenvector" label="The 51 filter taps given by the eigenvector.">
          <Taps h={eigenTaps} slots={eigenTaps.length} color={C.ice} />
          <Label x={110} y={134} size={12}>51 filter taps</Label>
        </Panel>
      </div>
      <figcaption>The matrix measures the design error. Its smallest eigenvector gives the best filter (from Courant–Fischer).</figcaption>
    </figure>
  );
}

const { b, g } = data;
const mid = (b.length - 1) / 2;
const amplitude = (w) => b.reduce((s, v, k) => s + v * Math.cos((k - mid) * w), 0);
const STOP = range(240, (i) => 4.3 + (i * 5.7) / 239); // kHz, at 20 kHz sampling
const ripple = STOP.map((f) => amplitude((2 * Math.PI * f) / 20));
const lift = -Math.min(...ripple);

function MinPhaseDiagram() {
  const curve = (up) => line(STOP.map((f, i) => [8 + ((f - 4.3) / 5.7) * 204, 90 - (ripple[i] + up) * 520]).filter((p) => p[1] > 4));
  return (
    <figure className="diagram">
      <div className="diagram-row">
        <Panel title="1. Parks–McClellan" label="37 symmetric taps.">
          <Taps h={b} slots={b.length} color={C.rose} />
          <Label x={110} y={134} size={12}>37 symmetric taps</Label>
        </Panel>
        <Panel title="2. Lift the stopband" label="Stopband ripple before and after lifting. The lifted ripple only touches zero.">
          <line x1="4" x2="216" y1="90" y2="90" stroke={C.faint} />
          <polyline points={curve(0)} fill="none" stroke={C.rose} strokeWidth="2" strokeDasharray="5 4" />
          <polyline points={curve(lift)} fill="none" stroke={C.ice} strokeWidth="2" />
          <Label x={110} y={134} size={12}>ripple now touches zero</Label>
        </Panel>
        <Panel title="3. Keep the inner zeros" label="19 taps with most of their energy first.">
          <Taps h={g} slots={b.length} color={C.ice} />
          <Label x={110} y={134} size={12}>19 taps, less delay</Label>
        </Panel>
      </div>
      <figcaption>Lifting makes every zero part of a pair. Keeping one of each pair halves the order.</figcaption>
    </figure>
  );
}

// A resistor or capacitor between two points on a straight wire.
function Part({ from: [x0, y0], to: [x1, y1], type }) {
  const d = Math.hypot(x1 - x0, y1 - y0), angle = (Math.atan2(y1 - y0, x1 - x0) * 180) / Math.PI, m = d / 2;
  const shape = type === 'R'
    ? `M0 0H${m - 15}l2.5 -6l5 12l5 -12l5 12l5 -12l5 12l2.5 -6H${d}`
    : `M0 0H${m - 3}M${m - 3} -10V10M${m + 3} -10V10M${m + 3} 0H${d}`;
  return <path d={shape} transform={`translate(${x0} ${y0}) rotate(${angle})`} fill="none" stroke={C.ice} strokeWidth="2" strokeLinejoin="round" />;
}

function Ground({ x, y }) {
  return <path d={`M${x - 9} ${y}H${x + 9}M${x - 5.5} ${y + 4}H${x + 5.5}M${x - 2} ${y + 8}H${x + 2}`} stroke={C.muted} strokeWidth="2" />;
}

function SallenKey({ title, series, shunt, seriesValue, shuntValue }) {
  return (
    <div>
      <p className="diagram-title">{title}</p>
      <svg viewBox="0 0 340 262" role="img" aria-label={`${title}: Sallen–Key stage with series ${seriesValue} and shunt ${shuntValue}.`}>
        <Part from={[26, 150]} to={[92, 150]} type={series} />
        <Part from={[92, 150]} to={[164, 150]} type={series} />
        <Wire pts={[[164, 150], [206, 150]]} />
        <Part from={[164, 150]} to={[164, 206]} type={shunt} />
        <Ground x={164} y={206} />
        <Part from={[92, 150]} to={[92, 206]} type={shunt} />
        <Wire pts={[[92, 206], [92, 244], [300, 244], [300, 130]]} />
        <Wire pts={[[266, 130], [326, 130]]} />
        <Wire pts={[[206, 110], [186, 110], [186, 40]]} />
        <Wire pts={[[92, 40], [92, 54]]} />
        <Ground x={92} y={54} />
        <Part from={[92, 40]} to={[186, 40]} type="R" />
        <Part from={[186, 40]} to={[300, 40]} type="R" />
        <Wire pts={[[300, 40], [300, 130]]} />
        <polygon points="206,88 206,172 266,130" fill={C.panel} stroke={C.ink} strokeWidth="2" strokeLinejoin="round" />
        {[[92, 150], [164, 150], [186, 40], [300, 130]].map(([x, y]) => <circle key={`${x}-${y}`} cx={x} cy={y} r="3.5" fill={C.muted} />)}
        <Label x={216} y={115}>−</Label>
        <Label x={216} y={155}>+</Label>
        <Label x={12} y={155}>in</Label>
        <Label x={326} y={122} size={13}>out</Label>
        <Label x={59} y={134} size={12}>{seriesValue}</Label>
        <Label x={130} y={134} size={12}>{seriesValue}</Label>
        <Label x={80} y={182} size={12} anchor="end">{shuntValue}</Label>
        <Label x={178} y={194} size={12} anchor="start">{shuntValue}</Label>
        <Label x={139} y={26} size={12}>5.1 kΩ</Label>
        <Label x={243} y={26} size={12}>R′</Label>
      </svg>
    </div>
  );
}

function BandpassDiagram() {
  return (
    <figure className="diagram">
      <div className="diagram-row two">
        <SallenKey title="High-pass stage" series="C" shunt="R" seriesValue="0.1 µF" shuntValue="800 Ω" />
        <SallenKey title="Low-pass stage" series="R" shunt="C" seriesValue="550 Ω" shuntValue="0.1 µF" />
      </div>
      <figcaption>Swapping the resistors and capacitors swaps the filter type. R′ sets the damping.</figcaption>
    </figure>
  );
}

const DIAGRAMS = { noise: NoiseDiagram, eigen: EigenDiagram, minphase: MinPhaseDiagram, bandpass: BandpassDiagram };

function Diagram({ id }) {
  const Drawing = DIAGRAMS[id];
  return Drawing ? <Drawing /> : null;
}

export default Diagram;
