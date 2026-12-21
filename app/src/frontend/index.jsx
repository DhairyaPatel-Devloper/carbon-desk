import React, { useEffect, useState } from 'react';
import ForgeReconciler, { Heading, Text, Stack, SectionMessage, Spinner } from '@forge/react';
import { invoke } from '@forge/bridge';

const App = () => {
  const [info, setInfo] = useState(null);
  const [error, setError] = useState(null);

  useEffect(() => {
    invoke('bootstrap')
      .then((r) => (r.ok ? setInfo(r.value) : setError(r.error.message)))
      .catch((e) => setError(String(e && e.message ? e.message : e)));
  }, []);

  if (error) {
    return (
      <SectionMessage appearance="error" title="Carbon Desk could not start">
        <Text>{error}</Text>
      </SectionMessage>
    );
  }
  if (!info) return <Spinner label="Loading Carbon Desk" />;

  return (
    <Stack space="space.200">
      <Heading as="h1">Carbon Desk</Heading>
      <Text>Version {info.version}</Text>
    </Stack>
  );
};

ForgeReconciler.render(
  <React.StrictMode>
    <App />
  </React.StrictMode>
);
