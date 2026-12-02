import {
  Avatar,
  Badge,
  Button,
  Card,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
  HStack,
  Switch,
  Text,
  TextField,
  VStack,
} from '@universal-ds/ui';
import './intro.css';

const SITE = 'https://nikolai-tatianenko.github.io/react-native-universal-monorepo/';
const SOURCE = 'https://github.com/nikolai-tatianenko/react-native-universal-monorepo';

/** Storybook manager URL for a docs page. The intro renders inside the preview iframe. */
const docs = (id: string) => `./?path=/docs/${id}--docs`;

const RUNTIMES = ['iOS', 'Android', 'Vite', 'Next.js', 'Rsbuild', 'Electron', 'Tauri', 'Extension'];

const STATS = [
  { value: '19', label: 'components' },
  { value: '8', label: 'runtimes, one API' },
  { value: 'AA', label: 'contrast on every token pair' },
  { value: '2', label: 'themes from one token set' },
];

const START = [
  {
    id: 'foundations-tokens',
    kicker: 'Foundations',
    title: 'Tokens',
    body: 'Colour, radius, spacing and type, compiled from W3C DTCG JSON.',
  },
  {
    id: 'foundations-typography',
    kicker: 'Foundations',
    title: 'Typography',
    body: 'Headings and text variants that read the same on every screen.',
  },
  {
    id: 'components-button',
    kicker: 'Components',
    title: 'Button',
    body: 'Six variants, four sizes, keyboard and screen-reader ready.',
  },
  {
    id: 'components-text-field',
    kicker: 'Components',
    title: 'Text Field',
    body: 'Label, hint and error wired to ARIA on the web, accessibility props on native.',
  },
  {
    id: 'components-dialog',
    kicker: 'Components',
    title: 'Dialog',
    body: 'Focus trapped, Escape to close, scroll locked behind it.',
  },
  {
    id: 'components-toast',
    kicker: 'Components',
    title: 'Toast',
    body: 'Queued, pausable on hover, announced politely.',
  },
];

const PILLARS = [
  {
    title: 'Tokens first',
    body: 'Style Dictionary turns one JSON source into a Tailwind v4 theme, light and dark CSS variables and typed JS values. A test fails the build if any pair drops below WCAG AA.',
    code: 'packages/tokens',
  },
  {
    title: 'One className',
    body: 'Tailwind v4 on the web, NativeWind v5 on iOS and Android. Components are React Native primitives, so the same markup ships everywhere.',
    code: '<Button variant="outline" />',
  },
  {
    title: 'Theme anywhere',
    body: 'setColorScheme("dark") sets data-theme on the web and Appearance on native. Any subtree can force its own theme, like the preview above.',
    code: 'data-theme="dark"',
  },
];

/** The hero's live panel: real library components, forced into the dark theme. */
function LivePreview() {
  return (
    <div className="uds-intro__device" data-theme="dark" aria-label="Live components preview">
      <div className="uds-intro__device-bar" aria-hidden="true">
        <span />
        <span />
        <span />
        <em>@universal-ds/ui · rendered live</em>
      </div>
      <div className="uds-intro__device-body">
        <Card className="w-full">
          <CardHeader>
            <HStack justify="between" align="center">
              <HStack gap={3} align="center">
                <Avatar name="Ada Lovelace" size="sm" />
                <VStack>
                  <CardTitle>Release 2.0</CardTitle>
                  <CardDescription>Shipping to every device</CardDescription>
                </VStack>
              </HStack>
              <Badge variant="success">Live</Badge>
            </HStack>
          </CardHeader>
          <CardContent>
            <VStack gap={4}>
              <TextField
                label="Workspace"
                defaultValue="universal-ds"
                helperText="Same field on iOS, Android and web."
              />
              <HStack justify="between" align="center">
                <Text variant="muted">Sync across devices</Text>
                <Switch defaultChecked aria-label="Sync across devices" />
              </HStack>
            </VStack>
          </CardContent>
          <CardFooter>
            <HStack gap={2}>
              <Button>Publish</Button>
              <Button variant="outline">Preview</Button>
            </HStack>
          </CardFooter>
        </Card>
      </div>
    </div>
  );
}

/** Storybook landing page: what the system is, proof it renders, and where to start. */
export function Introduction() {
  return (
    <div className="uds-intro" data-testid="intro">
      <div className="uds-intro__glow" aria-hidden="true" />

      <header className="uds-intro__top">
        <span className="uds-intro__mark" aria-hidden="true">
          <i />
          <i />
          <i />
        </span>
        <span className="uds-intro__brand">universal-ds</span>
        <a className="uds-intro__toplink" href={SOURCE} target="_blank" rel="noreferrer">
          GitHub ↗
        </a>
      </header>

      <section className="uds-intro__hero">
        <div className="uds-intro__copy">
          <p className="uds-intro__eyebrow">
            <span className="uds-intro__dot" aria-hidden="true" />
            Design system · Storybook
          </p>
          <h1 className="uds-intro__title">
            One interface.
            <br />
            <span>Every device.</span>
          </h1>
          <p className="uds-intro__lead">
            Tokens and components built on React Native primitives. The same code renders natively
            on iOS and Android, and through react-native-web in browsers, desktop apps and
            extensions.
          </p>
          <div className="uds-intro__actions">
            <a
              className="uds-intro__btn uds-intro__btn--primary"
              href={docs('components-button')}
              target="_top"
            >
              Explore components
            </a>
            <a className="uds-intro__btn" href={SITE} target="_blank" rel="noreferrer">
              Open the live app ↗
            </a>
          </div>
          <ul className="uds-intro__chips" aria-label="Supported runtimes">
            {RUNTIMES.map((r) => (
              <li key={r}>{r}</li>
            ))}
          </ul>
        </div>
        <LivePreview />
      </section>

      <dl className="uds-intro__stats">
        {STATS.map((s) => (
          <div key={s.label}>
            <dt>{s.label}</dt>
            <dd>{s.value}</dd>
          </div>
        ))}
      </dl>

      <section className="uds-intro__section" aria-labelledby="uds-intro-start">
        <h2 id="uds-intro-start">Start here</h2>
        <p className="uds-intro__sub">
          Every page has live controls. Use the toolbar to switch light and dark, or open the Canvas
          board tab to see every story at once.
        </p>
        <div className="uds-intro__grid">
          {START.map((s) => (
            <a key={s.id} className="uds-intro__card" href={docs(s.id)} target="_top">
              <small>{s.kicker}</small>
              <strong>{s.title}</strong>
              <span>{s.body}</span>
              <b aria-hidden="true">→</b>
            </a>
          ))}
        </div>
      </section>

      <section className="uds-intro__section" aria-labelledby="uds-intro-how">
        <h2 id="uds-intro-how">What holds it together</h2>
        <div className="uds-intro__pillars">
          {PILLARS.map((p, i) => (
            <article key={p.title}>
              <span className="uds-intro__num">0{i + 1}</span>
              <h3>{p.title}</h3>
              <p>{p.body}</p>
              <code>{p.code}</code>
            </article>
          ))}
        </div>
      </section>

      <footer className="uds-intro__footer">
        <span>Open source under Apache-2.0</span>
        <a href={SOURCE} target="_blank" rel="noreferrer">
          Read the source ↗
        </a>
      </footer>
    </div>
  );
}
