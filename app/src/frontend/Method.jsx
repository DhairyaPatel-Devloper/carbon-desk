// The method and the sources, in plain words, so a buyer, a verifier or a judge can check the numbers.

import React from 'react';
import { DynamicTable, Heading, SectionMessage, Stack, Text } from '@forge/react';

export const Method = ({ boot }) => {
  const rows = Object.entries(boot.sources || {}).map(([key, s]) => ({
    key,
    cells: [
      { key: 'title', content: <Text weight="medium">{s.title}</Text> },
      { key: 'note', content: <Text>{[s.note, s.publisher, s.published ? `published ${s.published}` : null, s.file].filter(Boolean).join(' · ')}</Text> },
    ],
  }));
  return (
    <Stack space="space.200">
      <Heading size="small">How the number is calculated</Heading>
      <Text>Under the EU carbon border rule (CBAM), an importer buys one certificate for each tonne of CO2e in the goods, less a free allocation that is being phased out until 2034.</Text>
      <SectionMessage appearance="information" title="The rule in one line">
        <Text>Certificates per tonne = emissions per tonne, minus (CBAM factor x correction factor x benchmark). Cost = certificates x certificate price.</Text>
      </SectionMessage>
      <Stack space="space.100">
        <Text weight="bold">With no data from the producer</Text>
        <Text>Emissions per tonne = the EU default value for the good and country, plus a mark-up of 10% in 2026, 20% in 2027 and 30% from 2028. The benchmark is taken from Column B of the benchmark table (whole production chain).</Text>
        <Text weight="bold">With the producer's own data</Text>
        <Text>Emissions per tonne = the factory's own direct emissions per tonne (fuel x net calorific value x emission factor), plus, for each bought input, tonnes used x the supplier's emissions per tonne. The free allocation is the Column A benchmark for the factory's own step plus the inputs' own free allocation.</Text>
        <Text weight="bold">Supplier figures</Text>
        <Text>A supplier's figure replaces the default value only when the supplier states it is verified, a proof file for that answer is attached and someone on your team has accepted it. An unverified figure is shown as "if supplier figures are verified", never as today's number. With no figure, the default value with mark-up applies to that input, for the country the supplier is registered in. Scrap and metal made in the EU count as zero.</Text>
        <Text weight="bold">When a number counts</Text>
        <Text>A number can be declared only when the factory's own fuel and production figures have been verified by an accredited verifier. Until then every figure here is labelled an estimate, and the buyer pays on the default value. The rules allow default values for bought metal next to the factory's own verified data.</Text>
      </Stack>
      <SectionMessage appearance="warning" title="What this app does not do">
        <Stack space="space.050">
          <Text>It does not replace an accredited verifier, and it does not file anything with the EU. Results are estimates until verified.</Text>
          <Text>It calculates actual numbers for iron, steel and aluminium goods made from bought metal, such as bolts, wire and tubes (direct emissions only, as the rule requires for these goods). For the making of steel or aluminium itself, and for cement, fertilisers and hydrogen, it shows the default value only.</Text>
          <Text>Biomass, process emissions without fuel, and carbon prices already paid in the country of origin are not calculated.</Text>
          <Text>Benchmarks and the correction factor after 2030 are not published yet; later years are marked as preliminary.</Text>
          <Text>The screens are in English. The supplier form is in English, Hindi and Gujarati.</Text>
        </Stack>
      </SectionMessage>
      <Heading size="small">Sources</Heading>
      <Text color="color.text.subtle">Default values and benchmarks are imported from the European Commission's own workbooks by scripts in the repository. The calculation reproduces the Commission's worked examples in its automated tests.</Text>
      <DynamicTable label="Sources" head={{ cells: [{ key: 'title', content: 'Source' }, { key: 'note', content: 'What it provides' }] }} rows={rows} />
      <Text size="small" color="color.text.subtlest">{`Carbon Desk version ${boot.version}`}</Text>
    </Stack>
  );
};
