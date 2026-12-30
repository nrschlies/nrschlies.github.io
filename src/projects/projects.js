// Projects in display order: signal processing first.
// `code` is the @core region of the simulation that is actually running.
import genes from './sims/genes';
import motor from './sims/motor';
import lift from './sims/lift';
import noise from './sims/noise';
import spectra from './sims/spectra';
import eigen from './sims/eigen';
import minphase from './sims/minphase';
import queens from './sims/queens';
import bandpass from './sims/bandpass';
import rover from './sims/rover';
import transformer from './sims/transformer';

const sources = import.meta.glob('./sims/*.js', { query: '?raw', import: 'default', eager: true });
const core = (name) => sources[`./sims/${name}.js`].split('// @core\n')[1].split('// @end')[0].trim();

export const PROJECTS = [
  {
    id: 'genes', sim: genes, size: 'lead', height: 400,
    name: 'Graph Filtering for scRNA Neuro Data',
    context: 'Engineering Optimization, SDSU, 2026',
    line: 'A graph filter that cleans up single-cell RNA data.',
    body: 'Sequencing misses many active genes. I use known gene interactions to smooth the data. The filter is a convex quadratic program.',
    alt: 'Map of 3,005 mouse brain cells moving between their unfiltered and filtered positions, with one cell type highlighted.',
    caption: '3,005 mouse brain cells before and after filtering. Motion between the two is interpolated.',
    table: { head: ['Mean of 10 seeds', 'No filter', 'GRN filter'], rows: [['Adjusted Rand index', '0.350', '0.389'], ['Normalized mutual information', '0.585', '0.584'], ['Clusters found', '22.7', '20.6']] },
    pdf: 'Graph_Filtering_scRNA.pdf',
  },
  {
    id: 'spectra', sim: spectra, size: 'lead', height: 380,
    name: 'Spectral Estimation',
    context: 'Advanced DSP, SDSU, 2026',
    line: 'Five estimators of one noisy spectrum.',
    body: 'Averaging lowers the variance. It does not remove the bias.',
    alt: 'Power spectral density estimates of colored noise, averaging toward the ideal spectrum.',
    caption: 'Each frame averages in a new realization.',
    table: {
      head: ['300 realizations', 'Bias of average', 'Variance'],
      rows: [['Periodogram', '3.2 × 10⁻⁴', '3.0 × 10⁻⁴'], ['Blackman–Tukey', '1.0 × 10⁻³', '4.5 × 10⁻⁵'], ['Minimum variance', '1.1 × 10⁻³', '4.5 × 10⁻⁵'], ['Welch, 50% overlap', '1.5 × 10⁻³', '3.4 × 10⁻⁵'], ['Multitaper', '1.3 × 10⁻³', '4.2 × 10⁻⁵']],
      note: 'All values use a two-sided scale. The report mixes one-sided and two-sided estimates. Its ranking differs.',
    },
    pdf: 'Spectral_Estimation.pdf',
  },
  {
    id: 'noise', sim: noise, size: 'lead', height: 420,
    name: 'Noise Shaping for Fixed-Point Filtering',
    context: 'Advanced DSP, SDSU, 2026',
    line: 'Error feedback that reduces rounding noise.',
    body: 'Rounding adds noise to every sample. Feeding the error back gains 15.8 dB at a = 0.95.',
    alt: 'Output of a fixed-point filter with and without noise shaping above the noise spectrum of each.',
    caption: 'Move the pole toward 1 to widen the gap.',
    table: { head: ['SNR at 8 bits', 'a = 0.6', 'a = 0.95'], rows: [['Rounded', '33.37 dB', '11.56 dB'], ['Noise shaped', '37.41 dB', '27.33 dB']] },
    pdf: 'Noise_Shaping.pdf',
  },
  {
    id: 'lift', sim: lift, size: 'lead', height: 420,
    name: 'LiftSwitch',
    context: 'Senior Design Project and Business, 2023–2024',
    line: 'Snowboard orientation tracking (Madgwick Quaternion Filtering).',
    body: 'An ESP32 reads the wearable’s motion sensors. It streams to an iPhone over Bluetooth.',
    alt: 'Two sensor boards tracking the same motion. The gyro-only board drifts away from the true orientation and the fused board stays with it.',
    caption: 'Simulated data. The gyro drifts on its own. Sensor fusion corrects it.',
  },
  {
    id: 'eigen', sim: eigen, size: 'mid', height: 360,
    name: 'Eigen-Filter',
    context: 'Advanced DSP, SDSU, 2026',
    line: 'FIR filter design as an eigenvalue problem.',
    body: 'A notch forces the gain to zero at one frequency. The rest of the filter adapts around it.',
    alt: 'Amplitude response of an eigenfilter following a desired shape while a notch sweeps through it.',
    caption: 'The filter is redesigned as the notch moves.',
    table: { head: ['', 'No notches', '4.5 and 8 kHz'], rows: [['Smallest eigenvalue', '5.79 × 10⁻⁴', '1.67 × 10⁻²'], ['Passband', '−0.12 to 0.05 dB', '−1.12 to 0.45 dB'], ['Gain at 4.5 kHz', '0.576', '≈ 10⁻¹⁶']] },
    pdf: 'Eigen_Filter.pdf',
  },
  {
    id: 'minphase', sim: minphase, size: 'mid', height: 420,
    name: 'Minimum-Phase Parks–McClellan',
    context: 'Advanced DSP, SDSU, 2026',
    line: 'A low-pass filter at half the order.',
    body: 'Parks–McClellan needs order 36. The minimum-phase version needs 18. It gives up linear phase and some stopband attenuation.',
    alt: 'Zeros of a low-pass filter being lifted onto the unit circle and halved, then a pulse passing through both filters.',
    caption: 'Pink is order 36. Blue is order 18.',
    pdf: 'Minimum_Phase_Parks_McClellan.pdf',
  },
  {
    id: 'bandpass', sim: bandpass, size: 'mid', height: 420,
    name: 'Sallen–Key Bandpass Design',
    context: 'Electronics II, USD, 2023',
    line: 'A Butterworth filter that passes 2 to 2.9 kHz.',
    body: 'A third-order high-pass feeds a seventh-order low-pass.',
    alt: 'Frequency response of a bandpass filter with a tone sweeping through it.',
    caption: 'Computed from the design values with ideal op-amps.',
    table: {
      head: ['Stage', 'Order', 'Damping ζ', 'R′'],
      rows: [['High-pass 1', '2', '0.500', '5.1 kΩ'], ['High-pass 2', '1', '', ''], ['Low-pass 1', '2', '0.223', '8 kΩ'], ['Low-pass 2', '2', '0.624', '3.8 kΩ'], ['Low-pass 3', '2', '0.901', '1 kΩ'], ['Low-pass 4', '1', '', '']],
    },
  },
  {
    id: 'motor', sim: motor, size: 'mid', height: 400,
    name: 'Three-Phase Motor Drive Design',
    context: 'Build Fellowship, 2023',
    line: 'A motor drive built in PSIM.',
    body: 'Grid power becomes DC. An inverter turns it back into AC. Two control loops hold the motor speed.',
    alt: 'Motor drive waveforms: rectified grid voltage, inverter output, or a 48-pole rotor spinning up to 700 rpm.',
    caption: 'Rectifier and Inverter show my PSIM recordings. Motor is a new simulation.',
  },
  {
    id: 'rover', sim: rover, size: 'small', height: 420,
    name: 'Line Rover',
    context: 'Electromechanical Design, USD, 2021. Technical lead',
    line: 'A Raspberry Pi car that follows a line.',
    body: 'It steers around obstacles. Then it finds the line again.',
    alt: 'Top view of a small robot car following a line and driving around obstacles.',
    caption: 'A simulation of the car.',
    image: { src: '/project_images/rover.jpg', alt: 'The finished car: ultrasonic sensor in front, Raspberry Pi and battery on top, line sensors under the bumper.' },
  },
  {
    id: 'queens', sim: queens, size: 'small', height: 400,
    name: 'Eight Queens',
    context: 'Intro to AI, USD',
    line: 'Three search methods solve one chessboard.',
    body: 'I first wrote this in Python with Tkinter.',
    alt: 'A chessboard on which eight queens move until none attack each other.',
    caption: 'Lines connect queens that attack each other.',
  },
  {
    id: 'transformer', sim: transformer, size: 'small', height: 380,
    name: 'Transformer Voltage Regulation',
    context: 'Electric Power, USD, 2023',
    line: 'How load changes a transformer’s voltage.',
    body: 'A lagging load lowers the voltage. A leading load raises it.',
    alt: 'Phasor diagram of a loaded transformer beside its voltage regulation curves.',
    caption: 'Full load: 1.00% lagging, 0.37% unity, −0.37% leading.',
  },
].map((p) => ({ ...p, code: core(p.id) }));
