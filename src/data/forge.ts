// Copy for the /forge page ("Agent Bundler"). All page text lives here.
export interface GuideBlock {
  lead?: string;
  mac?: string[];
  linux?: string[];
  windows?: string[];
  all?: string[];
}
export interface GuideStep { id: string; title: string; text: string; blocks: GuideBlock[] }

export const forge = {
  title: 'Agent Bundler',
  lead: 'Pick the skills, agents and rules your project needs, and get a ready-to-run APM setup for your coding agent. Everything is composed in your browser.',
  teleportBack: 'Teleport back',
  noJs: 'Agent Bundler needs JavaScript to compose a setup. The guide below works without it.',
  /** Composer island copy (plain strings: Astro serialises island props). `{n}` is replaced in code. */
  composer: {
    label: 'Composer',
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
    noFlags: 'Nothing flagged in dependencies or devDependencies: no commands, plain http://, literal secrets, local folders, unpinned packages or executables approved in advance.',
    noErrors: 'No errors.',
    errors: ['{n} error', '{n} errors'],
    errorsHelp: 'apm.yml and .zip downloads are off until they are fixed.',
    draft: ['Draft with 1 error', 'Draft with {n} errors'],
    draftHelp: 'The setup you opened is not finished. Fix the marked fields before you download it.',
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
  },
  /** Share link, downloads and opening links. */
  actions: {
    title: 'Share and download',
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
    downloadApm: 'Download apm.yml',
    downloadApmOf: 'of {repo}',
    downloadZip: 'Download .zip',
    downloadBundle: 'Download .agentbundle.yaml',
    filesHint: 'apm.yml is the selected repository. The .zip holds every repository’s apm.yml in its folder plus .agentbundle.yaml. The .agentbundle.yaml file opens again in Agent Bundler and downloads even with errors.',
    disabled: ['Fix the error above to download apm.yml and the .zip.', 'Fix the {n} errors above to download apm.yml and the .zip.'],
    disabledPaused: 'Fix the YAML errors to download apm.yml and the .zip.',
    shareFailed: 'The share link could not be made in this browser. Use "Download .agentbundle.yaml" instead.',
    noRepos: 'bundle needs at least one repository',
    linkVersion: 'This link was made by a newer Agent Bundler, so it cannot be opened here. Your draft is unchanged.',
    linkDamaged: 'This link is incomplete or damaged. Your draft is unchanged.',
    linkTooLarge: 'This link holds a setup that is too large to open here (over 1 MB). Your draft is unchanged.',
    linkInvalid: 'This link does not hold a setup Agent Bundler can open. Your draft is unchanged.',
    dismiss: 'Dismiss',
    replaceTitle: 'Replace your current draft?',
    replaceText: 'The link holds a different setup. Replacing it discards the draft saved in this browser.',
    replaceYes: 'Replace draft',
    replaceNo: 'Keep my draft',
  },
  /** Install the setup with the Agent Bundler CLI. */
  cli: {
    title: 'Install with the command line',
    button: 'Copy install command',
    copied: 'Command copied',
    copyFallback: 'Press Ctrl+C / Cmd+C to copy',
    label: 'Install command for this setup',
    note: 'Installs APM if needed and asks before writing anything.',
    failed: 'The command could not be made in this browser. Use "Download .agentbundle.yaml" instead.',
    commandLong: 'This command is {n} characters long: some chat tools cut long links, and commands over about 8,000 characters may not fit the Windows command line (cmd.exe). Use "Download .agentbundle.yaml" instead and run "npx @ihorleleka/agent-bundler@latest apply <file>".',
  },
  getStarted: {
    title: 'Get started',
    intro: 'Install APM once, then add the setup you composed above to any repository. Six short steps.',
    osLabel: 'Operating system',
    oses: [
      { id: 'mac', label: 'macOS' },
      { id: 'linux', label: 'Linux' },
      { id: 'windows', label: 'Windows' },
    ],
    copy: 'Copy',
    copied: 'Copied',
    copyFallback: 'Press Ctrl+C / Cmd+C to copy',
    docs: { label: 'APM documentation', href: 'https://microsoft.github.io/apm/' },
    steps: [
      {
        id: 'prerequisites',
        title: 'Check the prerequisites',
        text: 'You need git. Python 3.11 or newer is only needed if you install APM with pip, and Node is only needed for MCP servers that start with npx.',
        blocks: [],
      },
      {
        id: 'install',
        title: 'Install APM',
        text: 'These are the official install commands for APM v0.40. Pick the one that fits your machine, then check it worked.',
        blocks: [
          { lead: 'With Homebrew', mac: ['brew install apm'] },
          { lead: 'Without Homebrew', mac: ['curl -sSL https://aka.ms/apm-unix | sh'] },
          { lead: 'Install script', linux: ['curl -sSL https://aka.ms/apm-unix | sh'] },
          { lead: 'With winget', windows: ['winget install --id Microsoft.APM --exact --source winget'] },
          { lead: 'Or with the PowerShell installer', windows: ['irm https://aka.ms/apm-windows | iex'] },
          { lead: 'Or with Scoop', windows: ['scoop install apm'] },
          { lead: 'Verify', all: ['apm --version'] },
        ],
      },
      {
        id: 'place',
        title: 'Put the file in place',
        text: 'With one repository, download apm.yml and save it in the repository root. With several, download the bundle’s .zip file and extract it in the folder that contains the repositories: it holds one <path>/apm.yml for each repository plus .agentbundle.yaml, so every file lands where it belongs. Each repository tab also offers its own apm.yml for repositories that live elsewhere.',
        blocks: [
          { lead: 'Extract the zip (use your bundle’s file name instead of my-setup.zip). unzip asks before it overwrites an existing apm.yml; the PowerShell command uses -Force and replaces existing files without asking.', mac: ['unzip "my-setup.zip"'], linux: ['unzip "my-setup.zip"'], windows: ['Expand-Archive -Path "my-setup.zip" -DestinationPath . -Force'] },
        ],
      },
      {
        id: 'install-deps',
        title: 'Preview, then install',
        text: 'Run these inside each repository. The dry run shows what would be installed without changing anything. The real install writes apm.lock.yaml next to apm.yml: commit both files.',
        blocks: [
          { lead: 'Preview', all: ['apm install --dry-run'] },
          { lead: 'Install', all: ['apm install'] },
        ],
      },
      {
        id: 'team',
        title: 'Teammates and CI',
        text: 'Anyone who clones the repository reproduces exactly what the lockfile recorded. In CI this is already the default whenever a lockfile exists.',
        blocks: [{ all: ['apm install --frozen'] }],
      },
      {
        id: 'update',
        title: 'Updating',
        text: 'When you want newer versions, re-resolve everything and review the lockfile diff before you commit it.',
        blocks: [{ all: ['apm install --update'] }],
      },
    ] as GuideStep[],
    exampleTitle: 'What apm.yml looks like',
    example: `name: my-setup
version: 1.0.0
targets:
  - claude
  - copilot
dependencies:
  apm:
    - microsoft/apm-sample-package#v1.0.0
  mcp:
    - io.github.github/github-mcp-server
`,
  },
  howItWorks: {
    title: 'How it works',
    intro: 'Agent Bundler turns your picks into plain files that your coding agent reads from the repository. Nothing runs on this page and nothing is uploaded: it only writes text.',
    cards: [
      {
        title: 'Bundle, apm.yml and lockfile',
        text: 'A bundle is Agent Bundler’s own sharing format: one or more repositories, each with its apm.yml. APM only ever reads apm.yml, which states what you want. apm.lock.yaml, written by apm install, records what was actually resolved, so a later install gives the same result.',
      },
      {
        title: 'Targets',
        text: 'A target is a coding agent, such as Claude, Copilot, Cursor or Codex. APM writes each package’s instructions, skills and agents in the layout that agent expects, so one apm.yml serves every target you list.',
      },
      {
        title: 'MCP servers and trust',
        text: 'MCP servers are programs your agent can start. Servers that a transitive package defines for itself are held back until you approve them with apm approve, or until you declare them in your own apm.yml. The review panel flags commands and secrets so you can read them first.',
      },
      {
        title: 'CI',
        text: 'Run apm install --frozen in CI. It fails if apm.yml and apm.lock.yaml disagree, so a pipeline never installs something nobody reviewed.',
      },
    ],
    more: 'Everything else, including every apm.yml field, is in the',
  },
};

export type ComposerCopy = typeof forge.composer;
export type ReviewCopy = typeof forge.review;
export type FlagsCopy = typeof forge.flags;
export type ActionsCopy = typeof forge.actions;
export type CliCopy = typeof forge.cli;

export const forgeMeta = {
  title: 'Agent Bundler — compose APM agent setups',
  description:
    'Agent Bundler is an in-browser composer for APM agent setups: pick skills, agents and rules, then share a link or install it with one command.',
};
