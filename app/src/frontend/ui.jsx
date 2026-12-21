// Small building blocks shared by the screens.

import React from 'react';
import { Box, ErrorMessage, Heading, HelperMessage, Inline, Label, Lozenge, SectionMessage, Stack, Text, xcss } from '@forge/react';

const statStyle = xcss({ minWidth: '190px', padding: 'space.200', borderRadius: 'border.radius.200', backgroundColor: 'color.background.neutral' });
const cardStyle = xcss({ padding: 'space.200', borderRadius: 'border.radius.200', borderColor: 'color.border', borderWidth: 'border.width', borderStyle: 'solid' });

export const Field = ({ id, label, help, error, children }) => (
  <Stack space="space.050">
    <Label labelFor={id}>{label}</Label>
    {children}
    {help ? <HelperMessage>{help}</HelperMessage> : null}
    {error ? <ErrorMessage>{error}</ErrorMessage> : null}
  </Stack>
);

export const Stat = ({ label, value, hint }) => (
  <Box xcss={statStyle}>
    <Stack space="space.050">
      <Text size="small" color="color.text.subtle">{label}</Text>
      <Heading size="medium" as="div">{value}</Heading>
      {hint ? <Text size="small" color="color.text.subtlest">{hint}</Text> : null}
    </Stack>
  </Box>
);

export const Card = ({ children }) => <Box xcss={cardStyle}>{children}</Box>;

export const Problem = ({ error, title = 'That did not work' }) =>
  error ? (
    <SectionMessage appearance="error" title={title}>
      <Text>{error.message || String(error)}</Text>
    </SectionMessage>
  ) : null;

export const Warnings = ({ items, title = 'Please note' }) =>
  items && items.length ? (
    <SectionMessage appearance="warning" title={title}>
      <Stack space="space.050">
        {items.map((w, i) => (
          <Text key={i}>{w}</Text>
        ))}
      </Stack>
    </SectionMessage>
  ) : null;

const TASK_STATUS = {
  open: ['To do', 'default'],
  submitted: ['Waiting for your check', 'inprogress'],
  accepted: ['Done', 'success'],
};

export const TaskStatus = ({ status }) => {
  const [text, appearance] = TASK_STATUS[status] || TASK_STATUS.open;
  return <Lozenge appearance={appearance}>{text}</Lozenge>;
};

const COUNTS = {
  verified: ['Verified: replaces the EU default', 'success'],
  estimate: ['Estimate: EU default still applies', 'moved'],
  default: ['No figure: EU default applies', 'removed'],
};

export const Counts = ({ kind }) => {
  if (!kind) return null;
  const [text, appearance] = COUNTS[kind];
  return <Lozenge appearance={appearance}>{text}</Lozenge>;
};

export const Row = ({ children }) => (
  <Inline space="space.200" alignBlock="start" shouldWrap>
    {children}
  </Inline>
);

export const Progress = ({ progress }) =>
  progress.total === 0 ? (
    <Lozenge>EU default only</Lozenge>
  ) : progress.done === progress.total ? (
    <Lozenge appearance="success">All data in</Lozenge>
  ) : progress.waiting > 0 ? (
    <Lozenge appearance="inprogress">{`${progress.done}/${progress.total} done, ${progress.waiting} to check`}</Lozenge>
  ) : (
    <Lozenge appearance="default">{`${progress.done}/${progress.total} done`}</Lozenge>
  );
