// The question line at the top of every page. It opens Rovo chat on the Carbon Desk agent and
// adds what the person is looking at, so "what is missing?" is understood on a request.

import React, { useState } from 'react';
import { askAgent } from './bridge.js';
import { clean } from './kit.jsx';

export function suggestionFor(page, request, boot) {
  if (request) return `What is missing for ${clean(request.buyerName)}, and what should I do next?`;
  const example = boot.products[0]?.cn || '7318 15 88';
  const next = clean(boot.requests[0]?.request.buyerName);
  return {
    requests: 'Which requests are due soon, and what is missing?',
    products: `What does the EU assume for CN ${example} with no data?`,
    suppliers: 'Which suppliers have not answered yet?',
    how: next ? `Explain how the carbon number for ${next} is calculated.` : 'What is a carbon number, and why does my buyer ask for it?',
    settings: 'What does Carbon Desk need from me to get started?',
  }[page] || 'What would cut my carbon cost most?';
}

export const AskBar = ({ page, request, boot }) => {
  const [text, setText] = useState('');
  const [off, setOff] = useState(false);
  const suggestion = suggestionFor(page, request, boot);
  const ask = async (e) => {
    e.preventDefault();
    const question = text.trim() || suggestion;
    const about = request && !question.includes(request.issueKey) ? ` (This is about carbon request ${request.issueKey}, buyer ${clean(request.buyerName)}.)` : '';
    setOff(!(await askAgent(`${question}${about}`)));
  };
  return (
    <form className="askbar" onSubmit={ask}>
      <label htmlFor="ask">Ask AI</label>
      <input id="ask" type="text" value={text} onChange={(e) => setText(e.target.value)} placeholder={suggestion} maxLength={400} autoComplete="off" />
      <button type="submit" className="btn btn-default">
        <span>Ask</span>
      </button>
      {off ? <p className="hint">Rovo, Atlassian's AI, is not turned on for this site, so the question could not be opened.</p> : null}
    </form>
  );
};
