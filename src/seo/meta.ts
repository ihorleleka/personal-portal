// Search, social and AI metadata, derived from the site content so it never
// drifts from the page. Keep the content rules (wiki: content-and-privacy):
// no contact details, no employer or client names, public work only.
import { agentBundlerMeta, forgeMeta, httpLoadTestingMeta } from '../data/forge';
import { profile, projects, skillGroups, socials, traits } from '../data/site';

export const SITE_URL = 'https://ihorleleka.dev/';

export const homeMeta = {
  title: `${profile.name} · Solutions Architect`,
  description:
    'Solutions Architect building agentic systems, distributed platforms and .NET software, across every phase of the SDLC from discovery to production.',
  image: {
    path: '/og.png',
    width: 1200,
    height: 630,
    alt: `${profile.name}, Solutions Architect: a 16-bit pixel-art lab with a city view, the player character and two rabbits.`,
  },
};

const abs = (path: string) => new URL(path, SITE_URL).href;

export { agentBundlerMeta, forgeMeta, httpLoadTestingMeta };

/** schema.org graph for the home page: who the person is and what they built. */
export function homeStructuredData(): object {
  const person = `${SITE_URL}#person`;
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'WebSite',
        '@id': `${SITE_URL}#website`,
        url: SITE_URL,
        name: profile.name,
        description: homeMeta.description,
        inLanguage: 'en',
        publisher: { '@id': person },
      },
      {
        '@type': 'ProfilePage',
        '@id': `${SITE_URL}#profile`,
        url: SITE_URL,
        name: homeMeta.title,
        isPartOf: { '@id': `${SITE_URL}#website` },
        mainEntity: { '@id': person },
        primaryImageOfPage: { '@type': 'ImageObject', url: abs(homeMeta.image.path), width: 1200, height: 630 },
      },
      {
        '@type': 'Person',
        '@id': person,
        name: profile.name,
        alternateName: profile.handle,
        url: SITE_URL,
        image: { '@type': 'ImageObject', url: abs('/avatar.png'), width: 432, height: 432 },
        jobTitle: 'Solutions Architect',
        description: profile.tagline,
        knowsAbout: skillGroups.flatMap((g) => [g.title, ...g.items]),
        sameAs: socials.map((s) => s.href),
      },
      ...projects.map((p) => ({
        '@type': 'SoftwareSourceCode',
        '@id': `${p.repo}#code`,
        name: p.name,
        description: p.blurb,
        codeRepository: p.repo,
        url: p.nuget ?? p.repo,
        author: { '@id': person },
      })),
    ],
  };
}

/** JSON for a <script type="application/ld+json">, safe to inline in HTML. */
export const jsonLd = (data: object) => JSON.stringify(data).replace(/</g, '\\u003c');

/** llms.txt (https://llmstxt.org): a plain summary of the site for AI engines. */
export function llmsTxt(): string {
  const lines = [
    `# ${profile.name}`,
    '',
    `> ${homeMeta.description}`,
    '',
    `${profile.role}. Works for ${profile.worksFor}, currently from ${profile.location.replace(/ \(for now\)$/, '')}.`,
    '',
    ...profile.about.flatMap((p) => [p, '']),
    '## How I work',
    '',
    ...traits.map((t) => `- ${t.name}: ${t.text}`),
    '',
    '## Skills',
    '',
    ...skillGroups.map((g) => `- ${g.title}: ${g.items.join(', ')}`),
    '',
    '## Open-source projects',
    '',
    ...projects.map((p) => `- [${p.name}](${p.repo}): ${p.blurb}${p.nuget ? ` NuGet: ${p.nuget}` : ''}`),
    '',
    '## Tools',
    '',
    `- [${forgeMeta.title}](${SITE_URL}forge/): ${forgeMeta.description}`,
    `- [${agentBundlerMeta.title}](${SITE_URL}forge/agent-bundler/): ${agentBundlerMeta.description}`,
    `- [${httpLoadTestingMeta.title}](${SITE_URL}forge/http-load-testing/): ${httpLoadTestingMeta.description}`,
    '',
    '## Links',
    '',
    `- [Website](${SITE_URL})`,
    ...socials.map((s) => `- [${s.label}](${s.href})`),
    '',
  ];
  return lines.join('\n');
}
