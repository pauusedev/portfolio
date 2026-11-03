import { ChangeEvent, FormEvent, KeyboardEvent as ReactKeyboardEvent, MouseEvent, useEffect, useRef, useState } from 'react';
import { supabase } from '@/lib/supabase';

const matrixCharacters = '01ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const matrixColumns = Array.from({ length: 24 }, (_, columnIndex) =>
  Array.from({ length: 20 }, (_, glyphIndex) => matrixCharacters[(columnIndex * 7 + glyphIndex * 11) % matrixCharacters.length]),
);

type SoundPack = 'clean' | 'mechanical' | 'synth';
type ContactStatus = 'idle' | 'sending' | 'success' | 'error';

const soundPacks: Record<SoundPack, { label: string; waveform: OscillatorType; duration: number; gain: number }> = {
  clean: { label: 'CLEAN', waveform: 'triangle', duration: 0.05, gain: 1 },
  mechanical: { label: 'MECH', waveform: 'square', duration: 0.035, gain: 0.65 },
  synth: { label: 'SYNTH', waveform: 'sawtooth', duration: 0.08, gain: 0.7 },
};

const navItems = [
  { label: 'Home', href: '#home' },
  { label: 'About', href: '#about' },
  { label: 'Contact', href: '#contact' },
];

const commandResponses: Record<string, string[]> = {
  help: ['available commands:', '  about    who is behind the screen', '  skills   current tools and obsessions', '  stack    preferred technologies', '  contact  open a line of communication', '  clear    clear the terminal'],
  about: ['[YOUR NAME] is an independent software developer.', 'building thoughtful digital experiences at the', 'intersection of systems, design, and human behavior.'],
  skills: ['focus areas:', '  / product engineering', '  / interaction design', '  / creative technology', '  / systems thinking'],
  stack: ['preferred stack:', '  react · typescript · node', '  postgres · css · whatever fits the problem'],
  contact: ['contact channel: initializing...', 'email will be available when the system is ready.'],
};

function App() {
  const [isTerminalOpen, setIsTerminalOpen] = useState(false);
  const [command, setCommand] = useState('');
  const [history, setHistory] = useState<string[]>(['type “help” to see what you can ask.']);
  const [isSoundMuted, setIsSoundMuted] = useState(false);
  const [soundPack, setSoundPack] = useState<SoundPack>('mechanical');
  const [volumeLevel, setVolumeLevel] = useState(55);
  const [exportMessage, setExportMessage] = useState('');
  const [contactName, setContactName] = useState('');
  const [contactEmail, setContactEmail] = useState('');
  const [contactMessage, setContactMessage] = useState('');
  const [contactStatus, setContactStatus] = useState<ContactStatus>('idle');
  const [isMatrixRainEnabled, setIsMatrixRainEnabled] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);
  const visualizerRef = useRef<HTMLCanvasElement>(null);
  const audioContextRef = useRef<AudioContext | null>(null);
  const analyserRef = useRef<AnalyserNode | null>(null);
  const animationFrameRef = useRef<number | null>(null);

  useEffect(() => {
    if (isTerminalOpen) inputRef.current?.focus();
  }, [isTerminalOpen]);

  useEffect(() => {
    const handleKeyDown = (event: KeyboardEvent): void => {
      if (event.key === 'Escape') setIsTerminalOpen(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, []);

  useEffect(() => {
    const canvas = visualizerRef.current;
    const context = canvas?.getContext('2d');
    if (!canvas || !context) return;

    const waveform = new Uint8Array(64);
    const drawWaveform = (): void => {
      const analyser = analyserRef.current;
      if (analyser) analyser.getByteTimeDomainData(waveform);
      else waveform.fill(128);

      context.clearRect(0, 0, canvas.width, canvas.height);
      context.beginPath();
      waveform.forEach((value: number, index: number): void => {
        const x = (index / (waveform.length - 1)) * canvas.width;
        const y = (value / 255) * canvas.height;
        if (index === 0) context.moveTo(x, y);
        else context.lineTo(x, y);
      });
      context.strokeStyle = 'rgba(139, 255, 95, 0.72)';
      context.lineWidth = 1;
      context.stroke();
      animationFrameRef.current = requestAnimationFrame(drawWaveform);
    };

    drawWaveform();
    return () => {
      if (animationFrameRef.current !== null) cancelAnimationFrame(animationFrameRef.current);
    };
  }, []);

  useEffect(() => {
    return () => {
      void audioContextRef.current?.close();
    };
  }, []);

  const getAudioContext = (): AudioContext => {
    if (!audioContextRef.current) {
      const audioContext = new AudioContext();
      const analyser = audioContext.createAnalyser();
      analyser.fftSize = 64;
      analyser.smoothingTimeConstant = 0.78;
      analyser.connect(audioContext.destination);
      audioContextRef.current = audioContext;
      analyserRef.current = analyser;
    }
    void audioContextRef.current.resume();
    return audioContextRef.current;
  };

  const openTerminal = (): void => {
    getAudioContext();
    playFeedbackSound(220, 0.012);
    setIsTerminalOpen(true);
  };

  const playFeedbackSound = (frequency: number, volume: number, selectedPack: SoundPack = soundPack): void => {
    if (isSoundMuted) return;

    const audioContext = getAudioContext();
    const profile = soundPacks[selectedPack];
    const oscillator = audioContext.createOscillator();
    const gain = audioContext.createGain();
    const now = audioContext.currentTime;

    oscillator.type = profile.waveform;
    oscillator.frequency.setValueAtTime(frequency, now);
    gain.gain.setValueAtTime(0.0001, now);
    const targetVolume = Math.max(0.0001, volume * profile.gain * (volumeLevel / 100));
    gain.gain.exponentialRampToValueAtTime(targetVolume, now + 0.003);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + profile.duration);
    oscillator.connect(gain);
    gain.connect(analyserRef.current ?? audioContext.destination);
    oscillator.start(now);
    oscillator.stop(now + profile.duration + 0.01);
  };

  const playKeySound = (key: string): void => {
    if (key.length > 1 && !['Backspace', 'Delete', 'Enter'].includes(key)) return;
    const isModifierKey = key === 'Backspace' || key === 'Delete' || key === 'Enter';
    playFeedbackSound(isModifierKey ? 125 : 175, isModifierKey ? 0.025 : 0.018);
  };

  const toggleMatrixRain = (): void => {
    playFeedbackSound(isMatrixRainEnabled ? 125 : 220, 0.018);
    setIsMatrixRainEnabled((enabled) => !enabled);
  };

  const handleSoundPackChange = (event: ChangeEvent<HTMLSelectElement>): void => {
    const nextPack = event.target.value as SoundPack;
    setSoundPack(nextPack);
    playFeedbackSound(185, 0.018, nextPack);
  };

  const closeTerminal = (): void => {
    setIsTerminalOpen(false);
    setCommand('');
    setExportMessage('');
  };

  const getSessionText = (): string => [
    'guest@yourname:~ // local terminal session',
    'secure shell // connection established',
    ...history,
  ].join('\\n');

  const submitContact = async (event: FormEvent<HTMLFormElement>): Promise<void> => {
    event.preventDefault();
    const name = contactName.trim();
    const email = contactEmail.trim();
    const message = contactMessage.trim();

    if (!name || !email || !message) {
      setContactStatus('error');
      return;
    }

    setContactStatus('sending');

    try {
      const { error } = await supabase.from('contact_messages').insert({ name, email, message });
      if (error) {
        playFeedbackSound(95, 0.012);
        setContactStatus('error');
        return;
      }

      playFeedbackSound(330, 0.018);
      setContactName('');
      setContactEmail('');
      setContactMessage('');
      setContactStatus('success');
    } catch {
      playFeedbackSound(95, 0.012);
      setContactStatus('error');
    }
  };

  const copySession = async (): Promise<void> => {
    try {
      await navigator.clipboard.writeText(getSessionText());
      setExportMessage('COPIED TO CLIPBOARD');
    } catch {
      setExportMessage('COPY UNAVAILABLE');
    }
  };

  const downloadSession = (): void => {
    const file = new Blob([getSessionText()], { type: 'text/plain;charset=utf-8' });
    const fileUrl = URL.createObjectURL(file);
    const link = document.createElement('a');
    link.href = fileUrl;
    link.download = 'terminal-session.txt';
    link.click();
    URL.revokeObjectURL(fileUrl);
    setExportMessage('SESSION DOWNLOADED');
  };

  const submitCommand = (event: FormEvent<HTMLFormElement>): void => {
    event.preventDefault();
    const normalizedCommand = command.trim().toLowerCase();
    if (!normalizedCommand) return;

    if (normalizedCommand === 'clear') {
      setHistory([]);
      setCommand('');
      return;
    }

    const response = commandResponses[normalizedCommand];
    setHistory((currentHistory) => [
      ...currentHistory,
      `$ ${normalizedCommand}`,
      ...(response ?? [`command not found: ${normalizedCommand}`, 'type “help” for available commands.']),
    ]);
    setCommand('');
  };

  return (
    <main className="site-shell" id="home">
      <div className="ambient-glow" aria-hidden="true" />
      <div className="grid-overlay" aria-hidden="true" />
      {isMatrixRainEnabled && (
        <div className="matrix-rain" aria-hidden="true">
          {matrixColumns.map((column, columnIndex) => (
            <div
              className="matrix-column"
              key={columnIndex}
              style={{ left: `${(columnIndex / matrixColumns.length) * 100}%`, animationDelay: `${-columnIndex * 0.42}s` }}
            >
              {column.map((glyph, glyphIndex) => <span key={`${columnIndex}-${glyphIndex}`}>{glyph}</span>)}
            </div>
          ))}
        </div>
      )}

      <header className="site-header">
        <a className="wordmark" href="#home" aria-label="Go to homepage">
          <span className="wordmark-mark">/</span>
          <span>PAUUSE</span>
        </a>
        <div className="header-tools">
          <nav aria-label="Primary navigation">
          <ul className="nav-list">
            {navItems.map((item, index) => (
              <li key={item.href}>
                <a className={index === 0 ? 'nav-link active' : 'nav-link'} href={item.href} onClick={(): void => playFeedbackSound(145, 0.009)}>
                  <span className="nav-index">0{index + 1}</span>
                  {item.label}
                </a>
              </li>
            ))}
            </ul>
          </nav>
          <canvas className="audio-visualizer" ref={visualizerRef} width="96" height="24" aria-hidden="true" />
          <button
            className={isMatrixRainEnabled ? 'matrix-toggle active' : 'matrix-toggle'}
            type="button"
            aria-pressed={isMatrixRainEnabled}
            onClick={toggleMatrixRain}
          >
            <span className="matrix-toggle-dot" aria-hidden="true" />
            RAIN {isMatrixRainEnabled ? 'ON' : 'OFF'}
          </button>
          <label className="sound-pack-control">
            <span>SFX</span>
            <select aria-label="Sound effect pack" value={soundPack} onChange={handleSoundPackChange}>
              {Object.entries(soundPacks).map(([pack, profile]) => (
                <option key={pack} value={pack}>{profile.label}</option>
              ))}
            </select>
          </label>
          <label className="sound-volume-control">
            <span>VOL</span>
            <input
              type="range"
              min="0"
              max="100"
              value={volumeLevel}
              onChange={(event: ChangeEvent<HTMLInputElement>): void => setVolumeLevel(Number(event.target.value))}
              aria-label="Sound volume"
            />
            <output>{volumeLevel}%</output>
          </label>
          <button
            className="matrix-toggle header-sound-toggle"
            type="button"
            aria-pressed={isSoundMuted}
            onClick={(): void => {
              playFeedbackSound(145, 0.01);
              setIsSoundMuted((muted) => !muted);
            }}
          >
            SOUND {isSoundMuted ? 'OFF' : 'ON'}
          </button>
        </div>
      </header>

      <section className="hero" aria-labelledby="hero-title">
        <div className="hero-kicker">
          <span className="kicker-line" aria-hidden="true" />
          <span>INDEPENDENT SOFTWARE DEVELOPER</span>
        </div>
        <div className="hero-copy">
          <p className="eyebrow">[ 00 / 00 / 26 ]</p>
          <h1 id="hero-title">PAUUSE</h1>
          <p className="hero-subtitle">Something is being built.</p>
        </div>
        <div className="hero-status-card">
          <div className="system-status" role="status">
            <span className="status-dot" aria-hidden="true" />
            <span>SYSTEM STATUS:</span>
            <strong>UNDER DEVELOPMENT</strong>
          </div>
          <span className="status-readout">NODE 01 / BUILD 001</span>
        </div>
        <button className="terminal-trigger" type="button" onClick={openTerminal}>
          <span className="terminal-trigger-mark" aria-hidden="true">&gt;_</span>
          OPEN TERMINAL
        </button>
        <span className="hero-note">TYPE <strong>HELP</strong> TO EXPLORE <span aria-hidden="true">//</span> LOCAL SHELL</span>
      </section>

      <div className="scroll-cue" aria-hidden="true">
        <span>SCROLL TO EXPLORE</span>
        <span className="scroll-line" />
      </div>

      <section className="contact-section" id="contact" aria-labelledby="contact-title">
        <div className="contact-heading">
          <p className="section-index">03 / CONTACT</p>
          <h2 id="contact-title">OPEN A CHANNEL.</h2>
          <p>Have a project, question, or signal to send? Leave a message below.</p>
        </div>
        <form className="contact-terminal" onSubmit={submitContact}>
          <div className="contact-terminal-bar">
            <span><span className="terminal-header-dot" aria-hidden="true" /> guest@yourname:~/contact</span>
            <span>SECURE INPUT</span>
          </div>
          <div className="contact-terminal-body">
            <label className="contact-field">
              <span>01 / NAME</span>
              <input
                value={contactName}
                onChange={(event: ChangeEvent<HTMLInputElement>): void => setContactName(event.target.value)}
                onFocus={(): void => playFeedbackSound(155, 0.008)}
                maxLength={120}
                required
                autoComplete="name"
                placeholder="your name"
              />
            </label>
            <label className="contact-field">
              <span>02 / EMAIL</span>
              <input
                type="email"
                value={contactEmail}
                onChange={(event: ChangeEvent<HTMLInputElement>): void => setContactEmail(event.target.value)}
                onFocus={(): void => playFeedbackSound(155, 0.008)}
                maxLength={320}
                required
                autoComplete="email"
                placeholder="you@example.com"
              />
            </label>
            <label className="contact-field contact-field-message">
              <span>03 / MESSAGE</span>
              <textarea
                value={contactMessage}
                onChange={(event: ChangeEvent<HTMLTextAreaElement>): void => setContactMessage(event.target.value)}
                onFocus={(): void => playFeedbackSound(155, 0.008)}
                maxLength={4000}
                required
                rows={5}
                placeholder="type your message..."
              />
            </label>
            <div className="contact-submit-row">
              <span className="contact-feedback" aria-live="polite">
                {contactStatus === 'sending' && 'TRANSMITTING...'}
                {contactStatus === 'success' && 'MESSAGE SENT // THANK YOU'}
                {contactStatus === 'error' && 'TRANSMISSION FAILED // CHECK YOUR INPUT'}
              </span>
              <button className="contact-submit" type="submit" onClick={(): void => playFeedbackSound(205, 0.01)} disabled={contactStatus === 'sending'}>
                {contactStatus === 'sending' ? 'SENDING...' : 'SEND MESSAGE'}
                <span aria-hidden="true">&gt;</span>
              </button>
            </div>
          </div>
        </form>
      </section>

      <footer className="site-footer">
        <p>© 2026 PAUUSE <span className="footer-separator">—</span> All rights reserved.</p>
        <p className="footer-build">BUILD 001 <span className="footer-square" /></p>
      </footer>

      {isTerminalOpen && (
        <div className="terminal-backdrop" role="presentation" onMouseDown={closeTerminal}>
          <section
            className="terminal-modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="terminal-title"
            onMouseDown={(event: MouseEvent<HTMLElement>): void => event.stopPropagation()}
          >
            <div className="terminal-header">
              <div className="terminal-title-group">
                <span className="terminal-header-dot" aria-hidden="true" />
                <span id="terminal-title">guest@yourname:~</span>
              </div>
              <button className="terminal-close" type="button" onClick={(): void => { playFeedbackSound(125, 0.01); closeTerminal(); }} aria-label="Close terminal">×</button>
            </div>
            <div className="terminal-body" aria-live="polite">
              <div className="terminal-welcome">secure shell // connection established</div>
              {history.map((line: string, index: number) => (
                <div className={line.startsWith('$') ? 'terminal-line command-line' : 'terminal-line'} key={`${line}-${index}`}>
                  {line}
                </div>
              ))}
              <form className="terminal-form" onSubmit={submitCommand}>
                <label className="terminal-prompt" htmlFor="terminal-command">$</label>
                <input
                  ref={inputRef}
                  id="terminal-command"
                  value={command}
                  onChange={(event: ChangeEvent<HTMLInputElement>): void => setCommand(event.target.value)}
                  onKeyDown={(event: ReactKeyboardEvent<HTMLInputElement>): void => playKeySound(event.key)}
                  autoComplete="off"
                  spellCheck="false"
                  aria-label="Terminal command"
                />
              </form>
            </div>
            <div className="terminal-footer">
              <span>{exportMessage || 'LOCAL SESSION'}</span>
              <div className="terminal-footer-actions">
                <button className="terminal-action" type="button" onClick={(): void => { playFeedbackSound(145, 0.009); void copySession(); }}>COPY LOG</button>
                <button className="terminal-action" type="button" onClick={(): void => { playFeedbackSound(145, 0.009); downloadSession(); }}>DOWNLOAD</button>
                <span>ESC TO CLOSE</span>
              </div>
            </div>
          </section>
        </div>
      )}

      <section className="sr-only" id="about" aria-label="About">
        This is the personal website of [YOUR NAME], an independent software developer.
      </section>
    </main>
  );
}

export default App;
