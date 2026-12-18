// Copy for the Forge: the hub of open-source tools (/forge/) and the Agent
// Bundler page (/forge/agent-bundler/). All page text lives here.
export interface GuideBlock {
  lead?: string;
  mac?: string[];
  linux?: string[];
  windows?: string[];
  all?: string[];
}
export interface GuideStep { id: string; title: string; text: string; blocks: GuideBlock[] }

/** A tool on the Forge hub. `open` is its page on this site, if it has one. */
export interface Product { id: string; name: string; tagline: string; description: string; links: { open?: string; github: string; npm?: string } }

export const products: Product[] = [
  {
    id: 'agent-bundler',
    name: 'Agent Bundler',
    tagline: 'Compose agent setups, install them with one command.',
    description:
      'Pick the skills, agents, rules, MCP servers and lifecycle steps each of your repositories needs, in the browser. Share the setup as a link or a file, and install it with one command: the CLI shows a review first and does the APM work on your machine.',
    links: {
      open: '/forge/agent-bundler/',
      github: 'https://github.com/ihorleleka/agent-bundler',
      npm: 'https://www.npmjs.com/package/@ihorleleka/agent-bundler',
    },
  },
  {
    id: 'local-rag-wiki',
    name: 'Local RAG Wiki',
    tagline: 'A project wiki your coding agents can search.',
    description:
      'A searchable, repository-scoped project wiki for coding agents: short Markdown notes in your repository that agents search before they decide and update when contracts change. It runs locally in Docker, with MCP tools and semantic plus lexical search. Works with Claude Code, Codex, OpenCode, VS Code and DeepSeek Harness.',
    links: {
      github: 'https://github.com/ihorleleka/Local-Rag-Wiki',
      npm: 'https://www.npmjs.com/package/@ihorleleka/wiki-kit',
    },
  },
  {
    id: 'http-load-testing',
    name: 'HTTP Load Testing',
    tagline: 'Load, stress and crawl tests for a website from one command.',
    description:
      'Build a test in the browser: pick the pages or a sitemap, choose a health check, crawl, busy day, breaking point, surge or endurance test, and get a ready command. The CLI shows a live dashboard and a readable report, and can gate a deploy in CI.',
    links: {
      open: '/forge/http-load-testing/',
      github: 'https://github.com/ihorleleka/http-load-testing',
      npm: 'https://www.npmjs.com/package/@ihorleleka/http-load-testing',
    },
  },
];

/** A ready-made bundle on the hub: `src/data/forge-samples/<id>.agentbundle.yaml`. */
export interface Sample { id: string; title: string; description: string }

export const samples: Sample[] = [
  {
    id: 'wiki-superpowers',
    title: 'Wiki + Superpowers',
    description: 'The project wiki and its search server, plus the Superpowers skills, for Claude Code in one repository.',
  },
];

/** The hub page (/forge/). */
export const forgeHub = {
  title: 'Forge',
  lead: 'Open-source tools I build and maintain. Each one is free to use, and the code is on GitHub.',
  teleportBack: 'Teleport back',
  productsTitle: 'Tools',
  open: 'Open {name}',
  /** Accessible names of the external links; `{name}` is the product. */
  github: { label: 'GitHub', aria: 'GitHub, {name} repository (opens in new tab)' },
  npm: { label: 'npm', aria: 'npm, {name} package (opens in new tab)' },
  /** Old share links (/forge/#b=…) are forwarded by a script; without it, say where they live now. */
  noJs: 'Opened a shared Agent Bundler link? Share links now live on the Agent Bundler page: replace /forge/ with /forge/agent-bundler/ in the address.',
  samples: {
    title: 'Quick samples',
    intro: 'Ready-made setups to start from. Open one in Agent Bundler to change it, or run its command in the folder of your repository.',
    packages: 'Packages:',
    mcp: 'MCP servers:',
    lifecycle: 'Lifecycle steps:',
    none: 'none',
    open: 'Open in Agent Bundler',
    commandLabel: 'Install command for {title}',
    globalInstall: 'Already installed globally',
    commandNote: 'The CLI shows a review and asks before it writes anything or trusts a lifecycle step.',
  },
};

export const forge = {
  title: 'Agent Bundler',
  lead: 'Compose an agent setup here: the skills, agents, rules, MCP servers and lifecycle steps each of your repositories needs. Then install it in your repositories with one command. Everything is composed in your browser; nothing is uploaded.',
  /** Product strip under the h1: back to the hub, and the CLI's code and package. */
  product: {
    partOf: { label: 'Part of the Forge', href: '/forge/' },
    github: { label: 'GitHub', aria: 'GitHub, Agent Bundler repository (opens in new tab)', href: 'https://github.com/ihorleleka/agent-bundler' },
    npm: { label: 'npm', aria: 'npm, @ihorleleka/agent-bundler package (opens in new tab)', href: 'https://www.npmjs.com/package/@ihorleleka/agent-bundler' },
  },
  teleportBack: 'Teleport back',
  noJs: 'The composer needs JavaScript to compose a setup. The guide below works without it.',
  /** Composer island copy (plain strings: Astro serialises island props). `{n}` is replaced in code. */
  composer: {
    label: 'Composer',
    libraryLabel: 'Your bundles',
    libraryPreview: 'Preview: {name}',
    libraryNew: 'New',
    libraryRename: 'Rename',
    libraryRenameLabel: 'Bundle name in your library',
    libraryDuplicate: 'Duplicate',
    libraryDelete: 'Delete',
    previewBanner: 'Previewing a shared bundle. Not saved.',
    previewSave: 'Save to library',
    previewStale: 'This link is an older state of “{name}”, which is saved in your library. Not saved.',
    previewSaveNew: 'Save as new',
    previewReplace: 'Replace “{name}”',
    confirmReplaceTitle: 'Replace “{name}”?',
    confirmReplaceText: 'Your saved version is overwritten by this older state. This cannot be undone.',
    confirmReplaceYes: 'Replace',
    confirmReplaceNo: 'Keep mine',
    previewDiscard: 'Discard',
    sharedBundleName: 'Shared bundle',
    confirmDiscardTitle: 'Discard this preview?',
    confirmDiscardText: 'You changed the preview. Discarding it loses those changes.',
    confirmDiscardYes: 'Discard preview',
    confirmDiscardNo: 'Keep previewing',
    confirmDeleteTitle: 'Delete this bundle?',
    confirmDeleteText: 'It is removed from this browser and cannot be recovered.',
    confirmDeleteYes: 'Delete bundle',
    confirmDeleteNo: 'Keep it',
    bundleName: 'Bundle name',
    repos: 'Repositories',
    addRepo: 'Add repository',
    removeRepo: 'Remove this repository',
    unnamedRepo: '(unnamed)',
    repoName: 'Repository name',
    repoPath: 'Path in the bundle',
    repoPathHint: 'Use . for a single repository, or a child folder such as apps/web.',
    repoPathInvalid: 'Use . or a relative child path like apps/web: no .., no leading /, / separators.',
    view: 'Show',
    viewForm: 'Form',
    viewYaml: 'YAML',
    viewBundle: 'Bundle',
    bundleTitle: '.agentbundle.yaml',
    bundleHint: 'Read-only: every repository in one file. Edit each repository in Form or YAML.',
    bundleStale: 'The YAML has errors: this shows the last version that parsed.',
    synced: 'Synced',
    paused: 'YAML has errors — form paused',
    pausedHelp: 'Fix the marked lines in the YAML and the form comes back.',
    editFailed: 'Last form change not applied',
    editFailedHelp: 'The YAML has a shape this form control cannot change; edit it in YAML instead:',
    brokenAlias: 'This change would break a YAML anchor used elsewhere. Edit it in YAML.',
    editorLabel: 'apm.yml of the selected repository',
    editorTitle: 'apm.yml',
    editorLoading: 'Loading the YAML editor…',
    editorFailed: 'The YAML editor could not load. The form still works.',
    formTitle: 'Form',
    manifest: 'Manifest',
    name: 'Name',
    version: 'Version',
    versionHint: 'Semver, for example 1.0.0.',
    description: 'Description',
    targets: 'Targets',
    targetsHint: 'The coding agents APM writes files for.',
    moreTargets: 'More targets',
    packages: 'Packages',
    packagesHint: 'Skills, agents and rules from git repositories or local folders.',
    noPackages: 'No packages yet.',
    addPackage: 'Add package',
    removePackage: 'Remove package {n}',
    packageKind: 'Source',
    kindShort: 'Shorthand',
    kindGit: 'Git',
    kindLocal: 'Local',
    spec: 'Package',
    specPlaceholder: 'owner/repo/path#v1.0.0',
    git: 'Repository',
    gitPlaceholder: 'owner/repo or https://…',
    subPath: 'Subfolder',
    ref: 'Ref',
    refPlaceholder: 'tag, branch or commit',
    alias: 'Alias',
    skills: 'Skills (comma-separated)',
    localPath: 'Local path',
    localPlaceholder: './packages/my-rules',
    localHint: 'Only for folders already in this repository: the bundle carries apm.yml, not the folder\'s files. To share a skill, push it to git and use Shorthand: owner/repo/path#v1.0.0.',
    mcp: 'MCP servers',
    mcpHint: 'Registry servers by name, or your own server with its command or URL.',
    noMcp: 'No MCP servers yet.',
    addMcp: 'Add MCP server',
    removeMcp: 'Remove MCP server {n}',
    mcpKind: 'Source',
    kindRegistry: 'Registry',
    kindSelf: 'Self-defined',
    kindDropConfirm: 'A registry entry is just a name. Switching removes this server\'s command, URL, arguments, environment and headers. Switch to Registry?',
    mcpName: 'Name',
    transport: 'Transport',
    command: 'Command',
    commandPlaceholder: 'npx',
    args: 'Arguments (one per line)',
    url: 'URL',
    urlPlaceholder: 'https://',
    env: 'Environment (one KEY=value per line)',
    headers: 'Headers (one Name=value per line)',
    secretHint: 'Prefer ${VAR} references over literal secrets.',
    yamlOnly: 'This entry has a shape the form does not edit. Edit it in YAML.',
    lifecycle: 'Lifecycle steps',
    lifecycleHint: 'Run during apm install/update/uninstall. Receivers must trust them before they run.',
    noLifecycle: 'No lifecycle steps yet.',
    addStep: 'Add step',
    removeStep: 'Remove lifecycle step {n}',
    stepEvent: 'When',
    /** Event labels, shown with the raw name: "After install (post-install)". */
    events: {
      'pre-install': 'Before install',
      'post-install': 'After install',
      'pre-update': 'Before update',
      'post-update': 'After update',
      'pre-uninstall': 'Before uninstall',
      'post-uninstall': 'After uninstall',
      'pre-compile': 'Before compile',
    } as Record<string, string>,
    unknownEvent: 'Unknown event',
    stepType: 'Type',
    typeCommand: 'Command',
    typeHttp: 'Web call',
    stepDescription: 'Description',
    stepCommand: 'Command (all systems)',
    stepCommandPlaceholder: 'npx -y my-tool setup',
    stepBash: 'Unix command (bash, optional)',
    stepBashHint: 'Runs instead of the command on macOS and Linux.',
    stepCwd: 'Folder (optional)',
    stepCwdPlaceholder: '.',
    stepUrl: 'HTTPS URL',
    stepUrlPlaceholder: 'https://',
    stepTimeout: 'Timeout (seconds)',
    stepTypeDropConfirm: 'Switching the type keeps only the description and timeout. This step\'s command or URL and its other settings (env, headers, allowedEnvVars) are removed. Switch the type?',
    stepAdvanced: 'Also has settings edited in YAML (env, headers or allowedEnvVars). The form keeps them.',
    stepYamlOnly: 'This step has a shape the form does not edit. Edit it in YAML.',
    moreKeys: '{n} more keys, edit in YAML:',
    moreKey: '1 more key, edit in YAML:',
  },
  /** Review panel. Pairs are [one, many]; `{n}` and `{repo}` are replaced in code. */
  review: {
    title: 'Review',
    intro: 'What this setup will do, in plain words. Read it before you install a setup someone sent you.',
    repos: ['{n} repo', '{n} repos'],
    packages: ['{n} package', '{n} packages'],
    mcp: ['{n} MCP server', '{n} MCP servers'],
    targets: 'Targets:',
    noTargets: 'none',
    flagsTitle: 'Check these before you install',
    noFlags: 'Nothing flagged: no commands, lifecycle steps, plain http://, literal secrets, local folders, unpinned packages or executables approved in advance.',
    noErrors: 'No errors.',
    errors: ['{n} error', '{n} errors'],
    errorsHelp: 'The install command refuses the setup, and the apm.yml and .zip downloads are off, until they are fixed.',
    draft: ['Draft with 1 error', 'Draft with {n} errors'],
    draftHelp: 'The setup you opened is not finished. Fix the marked fields before you install it.',
    inRepo: 'in {repo}',
    insideTitle: 'What each repository pulls in',
    packagesLabel: 'Packages:',
    mcpLabel: 'MCP servers:',
    none: 'none',
    noRef: 'no ref',
    local: 'local: {path}',
    otherPackage: 'an entry the form does not show (see YAML)',
    unnamedMcp: 'an unnamed server (see YAML)',
    /** Marks devDependencies entries (APM installs them locally, not for consumers). */
    dev: '(dev)',
    unreadable: 'Could not read this manifest safely (too many YAML aliases or a broken reference). Inspect the YAML before you install it.',
    credentials: 'has a user name or password written into its URL',
    localPath: 'is a folder, not part of this bundle',
    preApproved: 'arrives with executables already approved; approvals should be your own decision',
    lifecycle: 'runs once trusted',
  },
  /** Plain-spoken risk flags: what each one means for the person installing. */
  flags: {
    unreadable: {
      title: 'Could not be checked',
      text: 'The review could not read this apm.yml safely, so it may hide commands or secrets. Read the YAML yourself before you install it.',
    },
    'runs-command': {
      title: 'Runs a command',
      text: 'Runs a command on your machine when the agent starts it. Only keep it if you trust the command.',
    },
    'possible-secret': {
      title: 'Possible secret',
      text: 'A value is written in the file instead of a ${VAR} reference. Anyone with the link or file can read it.',
    },
    'insecure-source': {
      title: 'Plain http://',
      text: 'Fetched without encryption, so anyone on the network path can change what you get.',
    },
    'local-path': {
      title: 'Local folder',
      text: 'The bundle and the link carry apm.yml only, not the files in this folder. The install only works where the folder already exists in the repository. To share it, push it to git and add it as owner/repo/path#ref.',
    },
    'pre-approved': {
      title: 'Pre-approved',
      text: 'This apm.yml arrives with executables already approved. Approving is your decision: remove the approval or check each one before you install.',
    },
    unpinned: {
      title: 'Not pinned',
      text: 'No version pin: you get whatever the source holds on the day you install.',
    },
    lifecycle: {
      title: 'Lifecycle step',
      text: 'Runs a command or web call during install, update or uninstall once trusted. Read it before you trust it.',
    },
  },
  /** Share link, downloads and opening links (the install command copy is in `cli`). */
  actions: {
    title: 'Install, share and download',
    copyLink: 'Copy share link',
    copied: 'Link copied',
    copyFallback: 'Press Ctrl+C / Cmd+C to copy',
    showQr: 'Show as QR code',
    hideQr: 'Hide QR code',
    qrLabel: 'QR code of the share link',
    qrHint: 'Point a phone camera at it. Raise the screen brightness and make the code as large as you can for a room.',
    qrTooLarge: 'This setup is too big for a QR code. Copy the link or send the file instead.',
    linkField: 'Share link',
    linkStale: 'The YAML has errors: the link holds the last version that parsed.',
    linkLong: 'This link is {n} characters long and some chat tools cut long links. Send the file from "Download .agentbundle.yaml" instead.',
    bundleHint: 'One file with every repository: apply it with the CLI, or open it here again. Downloads even with errors.',
    plainTitle: 'Plain APM files',
    plainHint: 'For using APM directly, without Agent Bundler.',
    downloadApm: 'Download apm.yml',
    downloadApmOf: 'of {repo}',
    downloadZip: 'Download .zip',
    downloadBundle: 'Download .agentbundle.yaml',
    filesHint: 'apm.yml is the selected repository. The .zip holds every repository’s apm.yml in its folder plus .agentbundle.yaml.',
    disabled: ['Fix the error above to download apm.yml and the .zip.', 'Fix the {n} errors above to download apm.yml and the .zip.'],
    disabledPaused: 'Fix the YAML errors to download apm.yml and the .zip.',
    shareFailed: 'The share link could not be made in this browser. Use "Download .agentbundle.yaml" instead.',
    noRepos: 'bundle needs at least one repository',
    linkVersion: 'This link was made by a newer Agent Bundler, so it cannot be opened here. Your bundles are unchanged.',
    linkDamaged: 'This link is incomplete or damaged. Your bundles are unchanged.',
    linkTooLarge: 'This link holds a setup that is too large to open here (over 1 MB). Your bundles are unchanged.',
    linkInvalid: 'This link does not hold a setup Agent Bundler can open. Your bundles are unchanged.',
    dismiss: 'Dismiss',
  },
  /** Install the setup with the Agent Bundler CLI. */
  cli: {
    title: 'Install with one command',
    button: 'Copy install command',
    trustAll: 'Trust everything (adds --trust-all)',
    globalInstall: 'Already installed globally (use agent-bundler, not npx)',
    trustAllHint: 'Trusts the bundle’s lifecycle steps, transitive MCP servers and executables without asking. Only for setups you trust.',
    copied: 'Command copied',
    copyFallback: 'Press Ctrl+C / Cmd+C to copy',
    label: 'Install command for this setup',
    note: 'Run it from the folder that holds your repositories. It fetches APM if needed and asks before writing anything.',
    failed: 'The command could not be made in this browser. Use "Download .agentbundle.yaml" instead.',
    commandLong: 'This command is {n} characters long: some chat tools cut long links, and commands over about 8,000 characters may not fit the Windows command line (cmd.exe). Use "Download .agentbundle.yaml" instead and run "npx @ihorleleka/agent-bundler@latest apply <file>".',
  },
  getStarted: {
    title: 'Get started',
    intro: 'Install the setup you composed above with one command. Nothing to install globally: npx runs the Agent Bundler CLI, and the CLI fetches APM for you.',
    osLabel: 'Operating system',
    oses: [
      { id: 'mac', label: 'macOS' },
      { id: 'linux', label: 'Linux' },
      { id: 'windows', label: 'Windows' },
    ],
    copy: 'Copy',
    copied: 'Copied',
    copyFallback: 'Press Ctrl+C / Cmd+C to copy',
    docs: { label: 'Agent Bundler README', href: 'https://github.com/ihorleleka/agent-bundler#readme' },
    apmDocs: { label: 'APM documentation', href: 'https://microsoft.github.io/apm/' },
    steps: [
      {
        id: 'prerequisites',
        title: 'Check the prerequisites',
        text: 'You need Node.js 20.12 or newer and git. APM is not a prerequisite: the CLI downloads a pinned APM release, verifies its SHA-256 checksum and keeps it in a cache folder. Get Node.js from nodejs.org or your package manager if you do not have it.',
        blocks: [
          { lead: 'Install Node.js', mac: ['brew install node'], windows: ['winget install --id OpenJS.NodeJS.LTS --exact --source winget'] },
          { lead: 'Check', all: ['node --version', 'git --version'] },
        ],
      },
      {
        id: 'apply',
        title: 'Run the install command',
        text: 'Press "Copy install command" above and run it in a terminal opened in the folder that holds your repositories; each repository must already be a folder there, nothing is cloned. It prints a review of what the setup pulls in, shows what changes in each apm.yml, asks once, then writes the files and installs. Keep the quotes around the link: # starts a comment in bash and zsh.',
        blocks: [{ lead: 'The copied command has this shape', all: ['npx @ihorleleka/agent-bundler@latest apply "<link>"'] }],
      },
      {
        id: 'file',
        title: 'Or use the bundle file',
        text: 'Download .agentbundle.yaml, save it in the same folder and apply it (use your file’s name instead of my-setup.agentbundle.yaml). check validates the bundle and lists what it pulls in; diff shows what apply would change. Neither writes anything.',
        blocks: [
          { lead: 'Preview without writing', all: ['npx @ihorleleka/agent-bundler@latest check ./my-setup.agentbundle.yaml', 'npx @ihorleleka/agent-bundler@latest diff ./my-setup.agentbundle.yaml'] },
          { lead: 'Apply', all: ['npx @ihorleleka/agent-bundler@latest apply ./my-setup.agentbundle.yaml'] },
        ],
      },
      {
        id: 'ci',
        title: 'Teammates and CI',
        text: 'Commit the bundle file and the apm.yml and apm.lock.yaml files the install writes, so everyone gets the same result. In CI nobody can answer the question, so apply refuses unless you pass --yes, which only skips the question. --trust-all approves the bundle’s lifecycle scripts, transitive MCP servers and executables: pass it only for a bundle you trust.',
        blocks: [{ all: ['npx -y @ihorleleka/agent-bundler@latest apply ./my-setup.agentbundle.yaml --yes --trust-all'] }],
      },
      {
        id: 'update',
        title: 'Update and re-share',
        text: 'Run these from the same folder. update runs apm update in each repository: review the lockfile changes before you commit them. status says whether each apm.yml still matches .agentbundle.yaml and what is outdated. share prints a link to your repositories as they are now, without approvals; with --pin it uses the versions recorded in apm.lock.yaml.',
        blocks: [
          {
            all: [
              'npx @ihorleleka/agent-bundler@latest update',
              'npx @ihorleleka/agent-bundler@latest status',
              'npx @ihorleleka/agent-bundler@latest share --pin',
            ],
          },
        ],
      },
    ] as GuideStep[],
    exampleTitle: 'In GitHub Actions',
    example: `- uses: actions/checkout@v4
- uses: actions/setup-node@v4
  with:
    node-version: 24
- run: npx -y @ihorleleka/agent-bundler@latest apply ./my-setup.agentbundle.yaml --yes --trust-all
`,
  },
  howItWorks: {
    title: 'How it works',
    intro: 'You compose here; the Agent Bundler CLI does the APM work on your machine. Nothing runs on this page and nothing is uploaded: it only writes text. APM, Microsoft’s Agent Package Manager, is the engine underneath.',
    cards: [
      {
        title: 'Bundle, apm.yml and lockfile',
        text: 'A bundle (.agentbundle.yaml, or a link that carries it) lists your repositories and the apm.yml each one gets. The CLI writes those apm.yml files, keeps the bundle file in the root, then runs APM to install. APM records what it resolved in apm.lock.yaml, so a later install gives the same result.',
      },
      {
        title: 'Targets',
        text: 'A target is a coding agent, such as Claude, Copilot, Cursor or Codex. APM writes each package’s instructions, skills and agents in the layout that agent expects, so one apm.yml serves every target you list.',
      },
      {
        title: 'Trust',
        text: 'A link or bundle is untrusted text: the CLI prints its review and never executes it, and the review panel here flags commands and secrets so you can read them first. Unless you pass --trust-all, every apm.yml that apply writes has APM’s approval gate on, so executables wait for your approval, and approvals that arrive in a link or bundle are left out (--keep-approvals keeps them).',
      },
      {
        title: 'Lifecycle steps',
        text: 'An apm.yml can run commands or web calls during apm install, update or uninstall. They run only once trusted on that machine: apply lists every step and asks per repository, --yes never answers that question, and in CI only --trust-all trusts them. Changing the steps revokes the trust.',
      },
      {
        title: 'CI',
        text: 'Without a terminal, apply refuses unless you pass --yes, and --yes only skips the question. Trust stays explicit: neither --yes nor a CI variable implies --trust-all or --allow-insecure.',
      },
    ],
    more: 'Every command and flag is in the',
    apmMore: 'Powered by APM: every apm.yml field is in the',
  },
};

export type ComposerCopy = typeof forge.composer;
export type ReviewCopy = typeof forge.review;
export type FlagsCopy = typeof forge.flags;
export type ActionsCopy = typeof forge.actions;
export type CliCopy = typeof forge.cli;

/** The hub (/forge/). */
export const forgeMeta = {
  title: 'Forge — open-source developer tools by Ihor Leleka',
  description:
    'Open-source developer tools built and maintained by Ihor Leleka. Each one is free to use, with the code on GitHub and a ready command or setup to start from.',
};

/** The Agent Bundler page (/forge/agent-bundler/). */
export const agentBundlerMeta = {
  title: 'Agent Bundler — an open-source agent setup composer · Forge',
  description:
    'Compose APM agent setups for your repositories in the browser, then install them with one command using Agent Bundler, an open-source CLI.',
};

export const loadTesting = {
  title: 'HTTP Load Testing',
  lead: 'Build a load-test command here, then run it on your own machine. Choose what to test and how hard, and this page writes the command for you. Nothing is sent from this page, and nothing is tested until you run the command yourself. Only test websites you own or have permission to test.',
  /** Product strip under the h1: back to the hub, and the CLI's code and package. */
  product: {
    partOf: { label: 'Part of the Forge', href: '/forge/' },
    github: { label: 'GitHub', aria: 'GitHub, HTTP Load Testing repository (opens in new tab)', href: 'https://github.com/ihorleleka/http-load-testing' },
    npm: { label: 'npm', aria: 'npm, @ihorleleka/http-load-testing package (opens in new tab)', href: 'https://www.npmjs.com/package/@ihorleleka/http-load-testing' },
  },
  teleportBack: 'Teleport back',
  noJs: 'The command builder needs JavaScript. The guide below works without it.',
  /** Wizard island copy (plain strings: Astro serialises island props). Extended by the island. */
  builder: {
    label: 'Command builder',
    stepperLabel: 'Steps',
    steps: [
      { id: 'what', title: 'What' },
      { id: 'pages', title: 'Pages' },
      { id: 'traffic', title: 'Traffic' },
      { id: 'run', title: 'Run' },
    ],
    stepOf: 'Step {n} of 4',
    back: '← Back',
    next: 'Next →',
    startOver: 'Start over',
    problemsTitle: 'Fix this to continue:',
    q1: 'What do you want to find out?',
    q1Hint: 'Pick the closest match. You can change anything later.',
    scenarios: [
      { id: 'health', tag: '01 Health check', title: 'Is my site healthy?', text: 'A quick look at a few pages. Takes about a minute.' },
      { id: 'every-page', tag: '02 Every page', title: 'Check every page', text: 'Open each page once. Finds broken, slow or looping pages.' },
      { id: 'busy-day', tag: '03 Busy day', title: 'How does it cope with a busy day?', text: 'Many visitors browsing at once, like a normal peak.' },
      { id: 'breaking-point', tag: '04 Breaking point', title: 'Where does it start to struggle?', text: 'Adds visitors step by step until it slows down or fails.' },
      { id: 'surge', tag: '05 Surge', title: 'What if a crowd arrives suddenly?', text: 'Like a newsletter or a news story. Also checks recovery.' },
      { id: 'endurance', tag: '06 Endurance', title: 'Does it slow down over time?', text: 'A steady load for a long while. Good for finding leaks.' },
    ],
    q2: 'Which pages should be tested?',
    q2Hint: 'Visitors will browse these pages. Use your own website.',
    modeLabel: 'Where do the pages come from?',
    modeList: 'A list of pages',
    modeSitemap: 'A sitemap',
    listLabel: 'Page addresses',
    listHint: 'One per line (or separated by commas). Start with https://. One address is a homepage-only test.',
    sitemapLabel: 'Sitemap address',
    sitemapHint: 'Usually ends in sitemap.xml. Several sitemaps can go on separate lines.',
    recognised: '{n} pages recognised',
    recognisedOne: '1 page recognised',
    notRecognised: '“{x}” doesn’t look like a web address.',
    sampleLabel: 'How many pages?',
    sampleAll: 'Every page',
    sampleRandom: 'A random sample',
    sampleCount: 'Number of pages',
    sampleHint: 'The same pages are picked every time.',
    filtersTitle: 'Narrow it down (optional)',
    includeLabel: 'Only pages matching',
    excludeLabel: 'Skip pages matching',
    filterHint: 'A text pattern, one per line, for example /products/. Leave empty for no filter.',
    q3: 'How much traffic?',
    q3Hint: 'Visitors browse your pages with a short pause between page views, like real people.',
    asks: {
      users: { label: 'Visitors at the same time', hint: 'A small shop on a normal day: 10–30. A big campaign: 200 or more.' },
      usersSurge: { label: 'Visitors at the peak of the surge', hint: 'The crowd that arrives all at once.' },
      rise: { label: 'Start with this many visitors', hint: 'They browse for a while before the number rises.' },
      startDuration: { label: 'Time at the starting level', hint: 'For example 2m (minutes) or 30s (seconds).' },
      ramp: { label: 'Build up over', hint: 'How long the rise takes, for example 3m.' },
      hold: { label: 'Then hold for', hint: 'For example 5m (minutes) or 1h (hours).' },
      maxUsers: { label: 'Stop adding visitors at', hint: 'The highest number of visitors to try.' },
      stepUsers: { label: 'Add this many visitors each step', hint: 'Smaller steps find the limit more exactly.' },
      stepDuration: { label: 'Time on each step', hint: 'For example 1m. Long enough for the site to settle.' },
    },
    sloTitle: 'What counts as “fast enough”?',
    sloMsLabel: '95% of pages load in under (milliseconds)',
    sloMsReadout: '= {t}',
    sloMsHint: '1000 milliseconds = 1 second. Most visitors expect a page within about 3 seconds.',
    sloQuick: 'Quick pick:',
    sloChips: [
      { ms: '500', label: 'Strict 500 ms' },
      { ms: '1000', label: 'Good 1000 ms' },
      { ms: '3000', label: 'Typical 3000 ms' },
    ],
    sloErrorsLabel: 'At most this percent of requests may fail',
    previewTitle: 'What this looks like',
    previewChart: 'Visitors over time, from the start of the test to the end',
    advancedTitle: 'Advanced options',
    advancedHint: 'Most tests need none of these. They match the options of the command.',
    headersLabel: 'Extra headers (one per line, Name: value)',
    stagesLabel: 'Your own stages (one per line, for example 30@2m or 30-50@3m)',
    stagesHint: 'When you add stages the test follows them instead of the shape above.',
    q4: 'Run it',
    reviewTitle: 'Here is what will happen',
    reviewAfter: 'You will see live results, then a report with a verdict. Nothing on your site is changed.',
    reportsTitle: 'Also save a report file?',
    reportsConsole: 'Show results in the terminal (always)',
    reportHtml: 'Web page (HTML)',
    reportMd: 'Markdown',
    reportJson: 'JSON',
    permission: 'Only test websites you own or have permission to test.',
    heavyWarning: 'This kind of test can slow a website down or take it offline. Do not run it against a live site at peak hours.',
    skipYes: 'Skip the YES confirmation (only for automated runs)',
    skipYesHint: 'Without this, the tool asks you to type YES before it starts.',
    autoInstall: 'Install the tool without asking',
    autoInstallHint: 'Adds -y, so npx does not ask “Ok to proceed?” before it downloads the tool. Handy for copy and paste.',
    runTitle: 'Run it on your computer',
    run1Title: '1 · Install Node.js (once)',
    run1Text: 'Version 24 or newer, from nodejs.org. Check with node --version.',
    run2Title: '2 · Open a terminal',
    osLabel: 'Operating system',
    oses: [
      { id: 'windows', label: 'Windows', how: 'Press the Start key, type powershell, press Enter.' },
      { id: 'mac', label: 'Mac', how: 'Press Cmd+Space, type Terminal, press Enter.' },
      { id: 'linux', label: 'Linux', how: 'Open your terminal application (often Ctrl+Alt+T).' },
    ],
    run3Title: '3 · Paste this and press Enter',
    commandLabel: 'Command to run',
    shellLabel: 'Quoted for',
    shells: [
      { id: 'bash', label: 'Mac / Linux (bash, zsh)' },
      { id: 'powershell', label: 'PowerShell' },
      { id: 'cmd', label: 'Command Prompt' },
    ],
    copyCommand: 'Copy command',
    copyLink: 'Copy share link',
    copied: 'Command copied',
    linkCopied: 'Share link copied',
    copyFallback: 'Press Ctrl+C / Cmd+C to copy',
    shareFailed: 'The share link could not be made in this browser.',
    linkBanner: {
      damaged: 'This link is damaged, so it was not used. Your form is unchanged.',
      version: 'This link comes from a newer version of this page, so it was not used.',
      'too-large': 'This link is too large to open, so it was not used.',
    },
    pagesRequiredStatus: 'Add at least one page to test.',
    placeholderList: 'https://example.com/\nhttps://example.com/pricing',
    placeholderSitemap: 'https://example.com/sitemap.xml',
  },
  safety: {
    warning: 'This kind of test can slow a website down or take it offline. Run it only against sites you own or have permission to test, and not against a live site at peak hours.',
    yesLabel: 'Skip the YES confirmation (adds --yes)',
  },
  guide: {
    title: 'Guide',
    intro: 'What you need, what each test does and what you get back.',
    steps: [
      {
        id: 'requirements',
        title: 'What you need',
        text: 'Node.js 24 or newer and a terminal. Nothing else to install: npx downloads and runs the tool.',
        blocks: [{ lead: 'Check Node.js', all: ['node --version'] }],
      },
      {
        id: 'scenarios',
        title: 'The six tests',
        text: 'A health check opens a few pages with two visitors. A full crawl opens every page once. A busy day ramps visitors up, holds, and ramps down. A breaking-point test adds visitors step by step until the site misses its targets. A surge adds a sudden spike. An endurance test keeps a steady load for a long time. The last three need an explicit YES because they can take a site down.',
        blocks: [
          { lead: 'A quick health check of one page', all: ['npx @ihorleleka/http-load-testing@latest smoke --urls https://example.com/'] },
          { lead: 'Every page of a sitemap, once', all: ['npx @ihorleleka/http-load-testing@latest crawl --sitemap https://example.com/sitemap.xml'] },
          { lead: 'A busy day: 30 visitors rising to 50', all: ['npx @ihorleleka/http-load-testing@latest load --sitemap https://example.com/sitemap.xml --start-users 30 --users 50'] },
        ],
      },
      {
        id: 'reports',
        title: 'What you get back',
        text: 'A live dashboard while the test runs and a plain verdict at the end: did the site meet its targets, which pages are slow, what is broken. Tick the file formats on the last step to also write an HTML, Markdown or JSON report. The command exits with 0 on a pass and 2 on a fail, so it can also gate a deploy.',
        blocks: [{ lead: 'Also write report files', all: ['npx @ihorleleka/http-load-testing@latest load --urls https://example.com/ --report html,json,md'] }],
      },
      {
        id: 'safety',
        title: 'Test only what you may',
        text: 'A load test looks exactly like an attack to the site it targets. Only test websites you own or have permission to test. Stress, surge and endurance tests ask you to type YES before they start; tick the box on the last step only for automated runs.',
        blocks: [],
      },
    ] as GuideStep[],
  },
};

export type LoadTestingCopy = typeof loadTesting.builder;

export const httpLoadTestingMeta = {
  title: 'HTTP Load Testing — load, stress and crawl tests from one command · Forge',
  description: 'Build a load, stress or crawl test for your website in the browser, then run it with one command using HTTP Load Testing, an open-source CLI.',
};
