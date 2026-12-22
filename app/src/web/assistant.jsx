// The AI side of the app, where people can find it: the Rovo agent and the MCP address.

import React, { useEffect, useState } from 'react';
import { MCP_URL, askAgent, rovoAvailable } from './bridge.js';
import { Banner, Button, Card, CopyButton, PageHead, clean } from './kit.jsx';

const TOOLS = [
  ['See what is due', 'Lists the open requests with dates, missing data and cost.'],
  ['Explain a number', 'Cost with the EU default and with your data, what is missing, and what to do first.'],
  ['Look up the EU default', 'What the EU assumes for a customs code when you give no data.'],
  ['Try a “what if”', 'What an order would cost if a supplier gave a certain verified figure. Saves nothing.'],
  ['Create a Jira task', 'Turns a suggested action into a task, only after you say yes.'],
  ['Add a mill', 'Adds a supplier from the chat, only after you say yes.'],
];

const USES = [
  ['Ask AI line, on every page', 'AI (Rovo agent)', 'Answers in plain words. It must call the app for every figure.'],
  ['Ask AI to explain this, on a request', 'AI (Rovo agent)', 'Explains one number, what is missing and what to do first.'],
  ['Outside AI tools', 'MCP', 'Another assistant can ask the same questions, with your own Jira permissions.'],
  ['The carbon number', 'No AI', "Calculated with the EU's formula and official values. The same input always gives the same answer."],
  ["Reading a mill's PDF report", 'No AI', 'The app searches the text for the figure they typed and shows the line. A person accepts it.'],
];

export const Assistant = ({ boot }) => {
  const [rovo, setRovo] = useState(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    rovoAvailable().then(setRovo);
  }, []);
  const buyer = clean((boot.requests.find((r) => r.summary.ready) || boot.requests[0])?.request.buyerName) || 'my latest buyer';
  const questions = [
    'Which carbon requests are due soon, and what is missing?',
    `Explain the carbon number for ${buyer}.`,
    'What does the EU assume for CN 7318 15 88 with no data?',
    `What would cut the carbon cost most for ${buyer}?`,
  ];
  const ask = async (prompt) => setFailed(!(await askAgent(prompt)));
  const claude = `claude mcp add --transport http carbon-desk ${MCP_URL}`;
  return (
    <div className="stack">
      <PageHead title="AI assistant" sub="Where AI is used in Carbon Desk, and where it is not. The AI never makes up a figure: it reads them from the app." />
      {rovo === false || failed ? (
        <Banner tone="warn" title="Rovo is not available on this site">
          The agent runs in Rovo, Atlassian's AI. A site administrator can turn Rovo on in Atlassian Administration. Everything else in Carbon Desk works without it.
        </Banner>
      ) : null}
      <Card title="Ask a question" sub="Opens Rovo chat beside this page, on the Carbon Desk agent. The Ask AI line at the top of every page does the same.">
        <ul className="questions">
          {questions.map((q) => (
            <li key={q}>
              <button type="button" onClick={() => ask(q)}>
                {q}
              </button>
            </li>
          ))}
        </ul>
        <div className="actions">
          <Button onClick={() => ask()}>Open the agent</Button>
        </div>
      </Card>
      <Card title="Where AI works, and where it does not">
        <table className="plain">
          <tbody>
            {USES.map(([what, how, text]) => (
              <tr key={what}>
                <th scope="row">{what}</th>
                <td>
                  <strong>{how}</strong>
                </td>
                <td>{text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card title="What the agent can do" sub="Six tools. The same six are open to other AI tools through MCP.">
        <table className="plain">
          <tbody>
            {TOOLS.map(([name, text]) => (
              <tr key={name}>
                <th scope="row">{name}</th>
                <td>{text}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </Card>
      <Card title="Use it from other AI tools (MCP)" sub="MCP lets an AI tool outside Jira use the same five tools, with your own Jira permissions.">
        <ol className="how-steps">
          <li>
            <b>1</b>
            <span>A site administrator opens Atlassian Administration: Apps, Sites, your site, Connected apps, Carbon Desk, View app details, Tools, and turns the tools on.</span>
          </li>
          <li>
            <b>2</b>
            <span>Add this address to your AI tool and sign in with your Atlassian account.</span>
          </li>
          <li>
            <b>3</b>
            <span>Ask your question. If a tool says consent is needed, run it once in Rovo chat first.</span>
          </li>
        </ol>
        <p className="label">Server address</p>
        <div className="copyline">
          <input type="text" readOnly value={MCP_URL} aria-label="MCP server address" onFocus={(e) => e.target.select()} />
          <CopyButton text={MCP_URL} label="Copy address" />
        </div>
        <p className="label">In Claude Code</p>
        <div className="copyline">
          <code>{claude}</code>
          <CopyButton text={claude} label="Copy command" />
        </div>
      </Card>
    </div>
  );
};
