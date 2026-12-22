// The Carbon Desk page in Jira: the header, the menu and the screen chosen.

import React, { useCallback, useEffect, useState } from 'react';
import { createRoot } from 'react-dom/client';
import { call } from '../frontend/api.js';
import { startTheme } from './bridge.js';
import { AskBar } from './ask.jsx';
import { Assistant } from './assistant.jsx';
import { Home } from './home.jsx';
import { How } from './how.jsx';
import { Banner, Button, Loading, Logo, Problem } from './kit.jsx';
import { Products } from './products.jsx';
import { QuickStart } from './quick.jsx';
import { RequestDetail } from './request.jsx';
import { NewRequest, Requests } from './requests.jsx';
import { SampleControls, Settings } from './settings.jsx';
import { Suppliers } from './suppliers.jsx';

const PAGES = [
  ['home', 'Home'],
  ['requests', 'Requests'],
  ['products', 'Products'],
  ['suppliers', 'Suppliers'],
  ['assistant', 'AI assistant'],
  ['how', 'How it works'],
  ['settings', 'Settings'],
];

const App = () => {
  const [boot, setBoot] = useState(null);
  const [error, setError] = useState(null);
  const [page, setPage] = useState('home');
  const [openRequest, setOpenRequest] = useState(null); // { id, initial } | 'new' | null

  const reload = useCallback(async () => {
    const r = await call('bootstrap', {});
    if (r.ok) {
      setBoot(r.value);
      setError(null);
    } else {
      setError(r.error);
    }
    return r.ok;
  }, []);

  useEffect(() => {
    reload();
  }, [reload]);

  if (error && !boot) {
    return (
      <main className="app stack">
        <Problem error={error} title="Carbon Desk could not start" />
        <div>
          <Button onClick={reload}>Try again</Button>
        </div>
      </main>
    );
  }
  if (!boot) return <Loading label="Loading Carbon Desk" />;

  const header = (
    <header className="masthead">
      <Logo />
      <div className="brand">
        <h1>Carbon Desk</h1>
      </div>
      {boot.settings ? <p className="company">{`${boot.settings.companyName} · ${boot.settings.country} · ${boot.settings.year} · project ${boot.settings.projectKey}`}</p> : null}
    </header>
  );

  // First run: nothing works until the company and the Jira project are chosen.
  if (!boot.settings) {
    return (
      <main className="app stack">
        {header}
        {boot.access.setup ? (
          <Banner tone="info" title="Welcome. Two minutes to set up.">
            <p>Since 2026 the EU charges importers for the carbon in steel, aluminium and other goods. If you cannot give your buyer a verified number, the EU assumes a high default and your buyer pays more.</p>
            <p>What your buyer needs is the product's carbon number: the CO₂ released to make one tonne of it, including the metal you buy.</p>
            <p>Carbon Desk turns a buyer's request into Jira tasks, collects figures and proof from your suppliers through a private link, and calculates your number with the EU method. It is an estimate until a verifier has checked it.</p>
          </Banner>
        ) : null}
        <Settings boot={boot} onSaved={reload} firstRun />
      </main>
    );
  }
  if (!boot.access.view) {
    return (
      <main className="app stack">
        {header}
        <Banner tone="info" title="You do not have access to the carbon work">
          Carbon Desk follows Jira's permissions. Ask an administrator for access to the project that holds the carbon work.
        </Banner>
      </main>
    );
  }

  const goTo = (name) => {
    setOpenRequest(null);
    setPage(name);
    window.scrollTo?.(0, 0);
    reload(); // the agent, a supplier or a colleague may have changed something since the last load
  };
  const open = (id, extra) => {
    setOpenRequest({ id, initial: extra && extra.request ? extra : null, links: extra?.links || [], warnings: extra?.warnings || [] });
    setPage('requests');
    window.scrollTo?.(0, 0);
  };

  const openId = page === 'requests' && openRequest && openRequest !== 'new' ? openRequest.id : null;
  let body;
  if (page === 'home') body = <Home boot={boot} reload={reload} onOpen={open} goTo={goTo} />;
  else if (page === 'quick') {
    body = (
      <QuickStart
        boot={boot}
        onCancel={() => goTo('home')}
        onCreated={(value, warnings) => {
          reload();
          open(value.request.id, { ...value, warnings });
        }}
      />
    );
  } else if (page === 'products') body = <Products boot={boot} reload={reload} />;
  else if (page === 'suppliers') body = <Suppliers boot={boot} reload={reload} />;
  else if (page === 'assistant') body = <Assistant boot={boot} />;
  else if (page === 'how') body = <How boot={boot} />;
  else if (page === 'settings') {
    body = (
      <div className="stack">
        <Settings boot={boot} onSaved={reload} />
        <SampleControls boot={boot} reload={reload} />
      </div>
    );
  } else if (openRequest === 'new') {
    body = (
      <NewRequest
        boot={boot}
        onCancel={() => setOpenRequest(null)}
        onCreated={(value, warnings) => {
          reload();
          setOpenRequest({ id: value.request.id, initial: value, links: value.links || [], warnings: warnings || [] });
        }}
      />
    );
  } else if (openRequest) {
    body = <RequestDetail key={openRequest.id} boot={boot} id={openRequest.id} initial={openRequest.initial} firstLinks={openRequest.links} firstWarnings={openRequest.warnings} onBack={() => setOpenRequest(null)} reload={reload} />;
  } else {
    body = <Requests boot={boot} onOpen={(id) => open(id)} onNew={() => setOpenRequest('new')} />;
  }

  return (
    <main className="app">
      {header}
      <nav className="tabs" aria-label="Carbon Desk">
        {PAGES.map(([name, label]) => (
          <button type="button" key={name} className={page === name ? 'tab tab-on' : 'tab'} aria-current={page === name ? 'page' : undefined} onClick={() => goTo(name)}>
            {label}
          </button>
        ))}
      </nav>
      <AskBar key={`${page}-${openId || ''}`} page={page} request={openId ? boot.requests.find((r) => r.request.id === openId)?.request || openRequest.initial?.request : null} boot={boot} />
      <div className="stack">
        {error ? (
          <Banner tone="error" title="The page could not be brought up to date">
            <p>{error.message}</p>
            <Button small onClick={reload}>
              Try again
            </Button>
          </Banner>
        ) : null}
        {boot.access.projectGone ? (
          <Banner tone="error" title="The Jira project for the carbon work cannot be found">
            It may have been deleted or hidden. Choose another project in Settings.
          </Banner>
        ) : null}
        {body}
      </div>
    </main>
  );
};

startTheme();
createRoot(document.getElementById('root')).render(<App />);
