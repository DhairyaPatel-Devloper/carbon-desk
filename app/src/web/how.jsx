// The method and the sources in plain words, so a buyer, a verifier or a judge can check the numbers.

import React from 'react';
import { Banner, Card, PageHead } from './kit.jsx';

const STORED = [
  ['Settings, suppliers, products, requests, figures', 'Forge storage: Atlassian keeps it for this app, on this Jira site only'],
  ["Mills' report files", 'Attachments on the Jira task of that mill'],
  ['Data sheets you attach', 'Attachments on the Jira work item of the request'],
  ["Mills' answers, as a record", 'Comments on their Jira task'],
  ['Private links', 'Not stored. Only a fingerprint (SHA-256) is kept, to recognise the link'],
];

export const How = ({ boot }) => (
  <div className="stack">
    <PageHead title="How the number is calculated" sub="The EU method, in plain words" />
    <Card title="What a carbon number is">
      <p>It is the CO₂ released to make one tonne of your product: from the fuel in your own factory, and from making the metal you buy. A lower number means a lower charge for your buyer.</p>
    </Card>
    <Card title="The rule in one line">
      <p>Under the EU carbon border rule (CBAM), an importer buys one certificate for each tonne of CO2e in the goods, less a free allowance that is being phased out until 2034.</p>
      <p className="formula">Certificates per tonne = emissions per tonne, minus (CBAM factor × correction factor × benchmark). Cost = certificates × certificate price.</p>
    </Card>
    <div className="grid">
      <Card title="With no data from the producer" tone="red">
        <p>Emissions per tonne = the EU default value for the good and country, plus a mark-up of 10% in 2026, 20% in 2027 and 30% from 2028. The benchmark is Column B of the benchmark table (the whole production chain).</p>
      </Card>
      <Card title="With the producer's own data" tone="green">
        <p>Your factory's own direct emissions per tonne (fuel × net calorific value × emission factor), plus for each bought input: tonnes used × the supplier's emissions per tonne. The free allowance is the Column A benchmark for your own step plus the inputs' own free allowance.</p>
      </Card>
    </div>
    <Card title="Supplier figures">
      <p>A supplier's figure replaces the default only when the supplier states it is verified, a proof file for that answer is attached and someone on your team has accepted it. An unverified figure is shown as “if supplier figures are verified”, never as today's number. With no figure, the default with mark-up applies to that input, for the country the supplier is registered in. Scrap and metal made in the EU count as zero.</p>
    </Card>
    <Card title="When a number counts">
      <p>A number can be declared only when your factory's own fuel and production figures have been verified by an accredited verifier. Until then every figure here is labelled an estimate, and the buyer pays on the default. The rules allow default values for bought metal next to your own verified data.</p>
    </Card>
    <Banner tone="warn" title="What this app does not do">
      <ul>
        <li>It does not replace an accredited verifier, and it does not file anything with the EU. Results are estimates until verified.</li>
        <li>It calculates real numbers for iron, steel and aluminium goods made from bought metal, such as bolts, wire and tubes (direct emissions only, as the rule requires for these goods). For making steel or aluminium itself, and for cement, fertilisers and hydrogen, it shows the default only.</li>
        <li>Biomass, process emissions without fuel, and carbon prices already paid in the country of origin are not calculated.</li>
        <li>Benchmarks and the correction factor after 2030 are not published yet; later years are marked as preliminary.</li>
        <li>The screens and the supplier form are in English.</li>
      </ul>
    </Banner>
    <Card title="Where your data is stored" sub="Everything stays in Atlassian. Carbon Desk has no server or database of its own.">
      <table className="plain">
        <tbody>
          {STORED.map(([what, where]) => (
            <tr key={what}>
              <th scope="row">{what}</th>
              <td>{where}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="hint">People who can see the Jira project can see this data. Removing the app deletes its storage; the Jira work items stay.</p>
    </Card>
    <Card title="Sources" sub="Default values and benchmarks are imported from the European Commission's own workbooks. The calculation reproduces the Commission's worked examples in the automated tests.">
      <ul className="sources">
        {Object.entries(boot.sources || {}).map(([key, s]) => (
          <li key={key}>
            <strong>{s.title}</strong>
            <span className="muted">{[s.note, s.publisher, s.published ? `published ${s.published}` : null, s.file].filter(Boolean).join(' · ')}</span>
          </li>
        ))}
      </ul>
    </Card>
    {boot.version ? <p className="hint">{`Carbon Desk version ${boot.version}`}</p> : null}
  </div>
);
