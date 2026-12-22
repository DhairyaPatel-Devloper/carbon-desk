// The few things the screens ask of Jira itself: theme, links, and the Rovo chat.
// Each one is wrapped so that a site without the feature still shows a working screen.

import { router, rovo, view } from '@forge/bridge';

export const AGENT = { type: 'forge', agentKey: 'carbon-desk-agent', agentName: 'Carbon Desk' };

// The address AI tools outside Jira use to reach the app's tools (MCP). It carries the app id.
export const MCP_URL = 'https://mcp.atlassian.com/forge/ef6c4da8-efbc-4fb6-846d-4e6f58eacc4c';

export function startTheme() {
  try {
    view.theme.enable()?.catch?.(() => {});
  } catch {
    // Without Jira's theme the stylesheet's own colours are used.
  }
}

export async function rovoAvailable() {
  try {
    return Boolean(await rovo.isEnabled());
  } catch {
    return false;
  }
}

// Opens the Rovo side bar on the Carbon Desk agent. Answers false when Rovo cannot be opened.
export async function askAgent(prompt) {
  if (!(await rovoAvailable())) return false;
  try {
    await rovo.open(prompt ? { ...AGENT, prompt } : AGENT);
    return true;
  } catch {
    return false;
  }
}

export function openIssue(key) {
  try {
    router.open(`/browse/${key}`)?.catch?.(() => {});
  } catch {
    // Outside Jira there is nowhere to open it.
  }
}

export function openLink(url) {
  try {
    router.open(url)?.catch?.(() => {});
  } catch {
    // The link stays on the screen to be copied.
  }
}

export async function copyText(text) {
  try {
    await navigator.clipboard.writeText(text);
    return true;
  } catch {
    // Some browsers block the clipboard inside Jira's frame: select a hidden box and copy from it.
    const box = document.createElement('textarea');
    box.value = text;
    box.setAttribute('readonly', '');
    box.className = 'offscreen';
    document.body.appendChild(box);
    box.select();
    let done = false;
    try {
      done = document.execCommand('copy');
    } catch {
      done = false;
    }
    box.remove();
    return done;
  }
}
