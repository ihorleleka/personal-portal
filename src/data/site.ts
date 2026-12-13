import type { ArcadeGame } from '../world/locations';

export const profile: {
  name: string;
  handle: string;
  role: string;
  /** Where Ihor works from at the moment: temporary, not a home base. */
  location: string;
  /** Who the work is for: the UK, whatever the current location. */
  worksFor: string;
  tagline: string;
  about: string[];
} = {
  name: 'Ihor Leleka',
  handle: 'ihorleleka',
  role: 'Solutions Architect · agentic systems, distributed platforms & .NET',
  location: 'Valencia, Spain (for now)',
  worksFor: 'UK-based teams',
  tagline: 'I build agentic systems and distributed platforms hands-on, and I stay with every one until it runs reliably in production.',
  about: [
    "Nothing I build is hands-off. I write the code, read the logs, sit in the workshops and stay accountable after release, so every project here has my fingerprints on every layer. I care how it feels to the people who use it and the people who run it, not only whether the build is green.",
    "I'm a Solutions Architect with 10+ years of building software, mostly on .NET. Lately that means agentic systems first: reusable skills, specifications, repository knowledge and architectural contracts, so AI-assisted delivery is repeatable instead of lucky. Generated changes get validated against real application hosts, isolated databases and Playwright browser tests, because a green diff that has never run is just optimism.",
    "I'm a generalist by choice. I pick the stack for the problem, not the other way round, and I've worked across every layer and every phase of the SDLC, from the first discovery workshop to running the system in production.",
    "I lead small teams of engineers, set technical direction and make architecture decisions clear to engineers and stakeholders alike. Between the big pieces I like to build shared platforms, tune performance and wire up tracing so the next outage is a short story.",
  ],
};

/** How I work: shown as traits on the About player card and in llms.txt. */
export const traits: { name: string; text: string }[] = [
  {
    name: 'Pragmatic',
    text: 'Decisions from evidence, not theory. No debating which database scales furthest on paper: Postgres until it actually breaks.',
  },
  {
    name: 'Hard-working',
    text: 'Long, hard and smart, all three at once. I put in the hours and keep thinking while I do.',
  },
  {
    name: 'Curious',
    text: 'Always learning: new frameworks, new tools and better answers to old engineering problems.',
  },
  {
    name: 'Fast-moving',
    text: 'Deploy daily, iterate quickly and fix what is broken without waiting to be asked.',
  },
];

export const socials: { label: 'GitHub' | 'LinkedIn'; href: string }[] = [
  { label: 'GitHub', href: 'https://github.com/ihorleleka' },
  { label: 'LinkedIn', href: 'https://www.linkedin.com/in/ihorleleka' },
];

export const nav: { label: string; href: `/#${string}` | '/forge/' }[] = [
  { label: 'About', href: '/#about' },
  { label: 'Skills', href: '/#skills' },
  { label: 'Built', href: '/#built' },
  { label: 'Forge', href: '/forge/' },
];

export const skillGroups: { title: string; items: string[] }[] = [
  {
    title: 'Agentic Systems',
    items: [
      'AI agents',
      'MCP integrations',
      'Skills & specifications',
      'RAG',
      'Vector & hybrid search',
      'Repository knowledge',
      'Evals through real hosts',
    ],
  },
  {
    title: 'Delivery',
    items: [
      'Discovery',
      'Architecture & design',
      'Build',
      'Testing',
      'Release',
      'Operations',
      'Team leadership',
    ],
  },
  {
    title: 'Distributed Platforms',
    items: [
      'Microservices',
      'Service boundaries',
      'Event-driven messaging',
      'CQRS',
      'Sagas',
      'Resilience',
      'Distributed tracing',
    ],
  },
  {
    title: 'Cloud & DevOps',
    items: ['Azure', 'Docker', 'Aspire', 'OpenTelemetry', 'CI/CD'],
  },
  {
    title: 'Backend',
    items: ['C#', '.NET', 'ASP.NET Core', 'SQL', 'Search (Lucene, Azure AI Search)', 'Caching', 'Concurrency'],
  },
  {
    title: 'Frontend',
    items: ['TypeScript', 'Vue', 'Astro'],
  },
  {
    title: 'Developer Tooling',
    items: ['Static analysis', 'Code generation', 'Playwright', 'Agent Bundler'],
  },
];

/** Each project has an arcade cabinet in the Built scene; `game` picks its attract screen. */
export const projects: { name: string; blurb: string; repo: string; nuget?: string; game: ArcadeGame }[] = [
  {
    name: 'IL.UmbracoSearch',
    game: 'snake',
    blurb:
      'Search for Umbraco 17/18 over Lucene or Azure AI Search: typed filters, facets, hybrid/vector search, Roslyn analyzers, source-generated field projections and MCP search tools. Used across many production sites.',
    repo: 'https://github.com/ihorleleka/IL.UmbracoSearch',
    nuget: 'https://www.nuget.org/packages/IL.UmbracoSearch',
  },
  {
    name: 'Local-Rag-Wiki',
    game: 'gems',
    blurb:
      'Searchable, repository-scoped project wiki for AI coding agents: a local Docker service with MCP tools and semantic plus lexical retrieval. Works with Claude Code, Codex, OpenCode, VS Code and DeepSeek Harness.',
    repo: 'https://github.com/ihorleleka/Local-Rag-Wiki',
  },
  {
    name: 'IL.AttributeBasedDI',
    game: 'racer',
    blurb:
      'Register services and decorators with attributes on top of Microsoft.Extensions.DependencyInjection, with a bundled Roslyn analyzer.',
    repo: 'https://github.com/ihorleleka/IL.AttributeBasedDI',
    nuget: 'https://www.nuget.org/packages/IL.AttributeBasedDI',
  },
  {
    name: 'IL.VirtualViews',
    game: 'platformer',
    blurb: 'Razor templates inside feature slices, compiled at build time to virtual MVC view paths.',
    repo: 'https://github.com/ihorleleka/IL.VirtualViews',
    nuget: 'https://www.nuget.org/packages/IL.VirtualViews',
  },
  {
    name: 'IL.RulesBasedOutputCache',
    game: 'shooter',
    blurb:
      'ASP.NET Core output caching driven by rules, with tag eviction, Redis/SQL storage and a protected admin.',
    repo: 'https://github.com/ihorleleka/IL.RulesBasedOutputCache',
    nuget: 'https://www.nuget.org/packages/IL.RulesBasedOutputCache',
  },
];

/**
 * Short copy shown inside the side-scrolling world. The long text above stays
 * the source of the detail panels. Draft wording: review before release.
 */
export const worldCopy = {
  bootLine: 'booting ihor.exe ... OK',
  /** Label of the teleport pad in the Lab (a link to /forge/). */
  teleport: 'Teleport to the Forge',
  about: {
    title: 'About',
    headline: 'Hands-on in every layer, every phase.',
    cta: 'Read player card',
    traits: 'Traits',
  },
  skills: {
    title: 'Skills',
    headline: 'Seven shops, one inventory.',
  },
  built: {
    title: 'Built',
    headline: 'Open-source cartridges. Pick one.',
  },
  links: {
    title: 'Continue?',
    headline: 'Thanks for playing. Find me here.',
  },
};
