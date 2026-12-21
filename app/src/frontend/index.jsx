// The Carbon Desk page in Jira.

import React, { useCallback, useEffect, useState } from 'react';
import ForgeReconciler, { Box, Button, Heading, Inline, LoadingButton, SectionMessage, Spinner, Stack, Tab, TabList, TabPanel, Tabs, Text } from '@forge/react';
import { call } from './api.js';
import { Method } from './Method.jsx';
import { Overview } from './Overview.jsx';
import { Products } from './Products.jsx';
import { RequestDetail } from './RequestDetail.jsx';
import { NewRequest, Requests } from './Requests.jsx';
import { Settings } from './Settings.jsx';
import { Suppliers } from './Suppliers.jsx';
import { Problem, Row } from './ui.jsx';

const TABS = ['overview', 'requests', 'products', 'suppliers', 'method', 'settings'];
const TAB_NAMES = { overview: 'Overview', requests: 'Requests', products: 'Products', suppliers: 'Suppliers', method: 'Method and sources', settings: 'Settings' };

const SampleControls = ({ boot, reload }) => {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  if (!boot.access.admin || !boot.sampleLoaded) return null;
  const remove = async () => {
    setBusy(true);
    const r = await call('removeSample', {});
    setBusy(false);
    if (!r.ok) return setError(r.error);
    return reload();
  };
  return (
    <Stack space="space.100">
      <Heading size="small">Sample data</Heading>
      <Text color="color.text.subtle">The sample exporter is loaded. Removing it deletes the sample suppliers, products and requests from Carbon Desk. The sample work items stay in Jira.</Text>
      <Problem error={error} />
      <Row>
        <LoadingButton isLoading={busy} onClick={remove}>Remove the sample data</LoadingButton>
      </Row>
    </Stack>
  );
};

const App = () => {
  const [boot, setBoot] = useState(null);
  const [error, setError] = useState(null);
  const [tab, setTab] = useState(0);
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
      <Stack space="space.200">
        <Problem error={error} title="Carbon Desk could not start" />
        <Row>
          <Button onClick={reload}>Try again</Button>
        </Row>
      </Stack>
    );
  }
  if (!boot) return <Spinner label="Loading Carbon Desk" />;

  const header = (
    <Inline spread="space-between" alignBlock="center">
      <Stack space="space.0">
        <Heading size="large">Carbon Desk</Heading>
        <Text color="color.text.subtle">Your product's carbon number for EU buyers, and the proof behind it</Text>
      </Stack>
      {boot.settings ? <Text color="color.text.subtle">{`${boot.settings.companyName} · ${boot.settings.country} · ${boot.settings.year} · project ${boot.settings.projectKey}`}</Text> : null}
    </Inline>
  );

  // First run: nothing works until the company and the Jira project are chosen.
  if (!boot.settings) {
    return (
      <Stack space="space.300">
        {header}
        {boot.access.setup ? (
          <SectionMessage appearance="information" title="Welcome. Two minutes to set up.">
            <Stack space="space.050">
              <Text>Since 2026 the EU charges importers for the carbon in steel, aluminium and other goods. If you cannot give your buyer a verified number, the EU assumes a high default value and your buyer pays more.</Text>
              <Text>Carbon Desk turns a buyer's request into Jira tasks, collects figures and proof from your suppliers through a private link, and calculates your number with the EU method. It is an estimate until a verifier has checked it; it shows what verification is worth and gets the evidence ready.</Text>
            </Stack>
          </SectionMessage>
        ) : null}
        <Settings boot={boot} onSaved={reload} firstRun />
      </Stack>
    );
  }
  if (!boot.access.view) {
    return (
      <Stack space="space.300">
        {header}
        <SectionMessage appearance="information" title="You do not have access to the carbon work">
          <Text>Carbon Desk follows Jira's permissions. Ask an administrator for access to the project that holds the carbon work.</Text>
        </SectionMessage>
      </Stack>
    );
  }

  const goTo = (name) => {
    setOpenRequest(null);
    setTab(TABS.indexOf(name));
  };
  const open = (id, extra) => {
    setOpenRequest({ id, initial: extra && extra.request ? extra : null, links: extra?.links || [], warnings: extra?.warnings || [] });
    setTab(TABS.indexOf('requests'));
  };

  let requestsPanel;
  if (openRequest === 'new') {
    requestsPanel = <NewRequest boot={boot} onCancel={() => setOpenRequest(null)} onCreated={(value, warnings) => { reload(); setOpenRequest({ id: value.request.id, initial: value, links: value.links || [], warnings: warnings || [] }); }} />;
  } else if (openRequest) {
    requestsPanel = <RequestDetail key={openRequest.id} boot={boot} id={openRequest.id} initial={openRequest.initial} firstLinks={openRequest.links} firstWarnings={openRequest.warnings} onBack={() => setOpenRequest(null)} reload={reload} />;
  } else {
    requestsPanel = <Requests boot={boot} onOpen={(id) => open(id)} onNew={() => setOpenRequest('new')} />;
  }

  return (
    <Stack space="space.200">
      {header}
      {boot.access.projectGone ? (
        <SectionMessage appearance="error" title="The Jira project for the carbon work cannot be found">
          <Text>It may have been deleted or hidden. Choose another project in Settings.</Text>
        </SectionMessage>
      ) : null}
      <Tabs id="carbon-desk-tabs" selected={tab} onChange={(index) => setTab(index)}>
        <TabList>
          {TABS.map((name) => (
            <Tab key={name}>{TAB_NAMES[name]}</Tab>
          ))}
        </TabList>
        <TabPanel>
          <Box paddingBlockStart="space.300"><Overview boot={boot} reload={reload} onOpen={open} goTo={goTo} /></Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlockStart="space.300">{requestsPanel}</Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlockStart="space.300"><Products boot={boot} reload={reload} /></Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlockStart="space.300"><Suppliers boot={boot} reload={reload} /></Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlockStart="space.300"><Method boot={boot} /></Box>
        </TabPanel>
        <TabPanel>
          <Box paddingBlockStart="space.300">
            <Stack space="space.400">
              <Settings boot={boot} onSaved={reload} />
              <SampleControls boot={boot} reload={reload} />
            </Stack>
          </Box>
        </TabPanel>
      </Tabs>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
