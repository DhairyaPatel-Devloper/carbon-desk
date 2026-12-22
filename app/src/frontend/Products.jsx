// What the exporter sells to the EU, and which bought metal goes into each tonne of it.

import React, { useState } from 'react';
import { Button, DynamicTable, EmptyState, Heading, HelperMessage, LoadingButton, Lozenge, SectionMessage, Select, Stack, Text, Textfield } from '@forge/react';
import { call } from './api.js';
import { eur, num, option } from './format.js';
import { Card, Field, Problem, Row, Warnings } from './ui.jsx';

const SOURCES = [
  { label: 'Bought from a supplier', value: 'supplier' },
  { label: 'Scrap', value: 'scrap' },
  { label: 'Made in the EU', value: 'eu' },
];
const newInput = () => ({ name: '', source: 'supplier', supplierId: '', cn: '', tonnesPerTonne: '' });

export const Products = ({ boot, reload }) => {
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [warnings, setWarnings] = useState([]);
  const [lookup, setLookup] = useState(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const canEdit = boot.access.edit;
  const suppliers = boot.suppliers.map((s) => ({ label: `${s.name} (${s.country})`, value: s.id }));

  const set = (key) => (value) => setForm((f) => ({ ...f, [key]: value }));
  const setInput = (i, key) => (value) => setForm((f) => ({ ...f, inputs: f.inputs.map((x, j) => (j === i ? { ...x, [key]: value } : x)) }));
  const open = (product) => {
    setError(null);
    setWarnings([]);
    setLookup(null);
    setFound(null);
    setQuery('');
    setForm(product ? { ...product, inputs: product.inputs.map((x) => ({ ...x, cn: x.cn || '', supplierId: x.supplierId || '', tonnesPerTonne: String(x.tonnesPerTonne) })) } : { name: '', cn: '', inputs: [newInput()] });
  };

  const [goodNames, setGoodNames] = useState({});
  const nameOptions = async (options) => {
    const names = {};
    for (const o of options.slice(0, 12)) {
      if (o.description || o.routeLabel) continue;
      const r = await call('searchGoods', { query: o.cn });
      names[o.cn] = r.ok ? r.value[0]?.description : '';
    }
    setGoodNames(names);
  };
  const check = async () => {
    setError(null);
    const r = await call('lookupGood', { cn: form.cn });
    if (!r.ok) {
      setLookup(null);
      setError(r.error);
      return nameOptions(r.error.options || []);
    }
    return setLookup(r.value);
  };
  const search = async () => {
    const r = await call('searchGoods', { query });
    setFound(r.ok ? r.value : []);
  };
  const save = async () => {
    setBusy(true);
    setError(null);
    const r = await call('saveProduct', form);
    setBusy(false);
    if (!r.ok) return setError(r.error);
    setWarnings(r.warnings || []);
    setForm(null);
    return reload();
  };
  const remove = async (id) => {
    const r = await call('deleteProduct', { id });
    if (!r.ok) return setError(r.error);
    return reload();
  };

  if (form) {
    const total = form.inputs.reduce((sum, x) => sum + (Number(String(x.tonnesPerTonne).replace(',', '.')) || 0), 0);
    return (
      <Stack space="space.200">
        <Heading size="small">{form.id ? 'Edit product' : 'Add a product'}</Heading>
        <Problem error={error} />
        {error && Array.isArray(error.options) && error.options.length ? (
          <Card>
            <Stack space="space.100">
              <Text weight="medium">{error.line === undefined ? 'Pick the code for your product' : `Pick the code for material ${error.line + 1}`}</Text>
              {error.options.slice(0, 12).map((o) => (
                <Row key={o.cn}>
                  <Button
                    spacing="compact"
                    onClick={() => {
                      setLookup(null);
                      setError(null);
                      if (error.line === undefined) set('cn')(o.cn);
                      else setInput(error.line, 'cn')(o.cn);
                    }}
                  >{`Use ${o.cn}`}</Button>
                  <Text>{o.description || o.routeLabel || goodNames[o.cn] || ''}</Text>
                </Row>
              ))}
            </Stack>
          </Card>
        ) : null}
        <Row>
          <Field id="prdName" label="Product name" error={error?.field === 'name' ? error.message : null}>
            <Textfield id="prdName" value={form.name} onChange={(e) => set('name')(e.target.value)} placeholder="For example Hex bolts M12" />
          </Field>
          <Field id="prdCn" label="EU CN code (8 digits)" help="The first 6 digits are the same as on your export invoice; the last 2 can differ in the EU. Ask your buyer, or search below. Example: 7318 15 88">
            <Textfield id="prdCn" value={form.cn} onChange={(e) => { setLookup(null); set('cn')(e.target.value); }} placeholder="7318 15 88" />
          </Field>
          <Stack space="space.050">
            <Text size="small" color="color.text.subtle">Check the code</Text>
            <Button onClick={check}>What does the EU assume?</Button>
          </Stack>
        </Row>
        {lookup ? (
          <SectionMessage appearance="information" title={`CN ${lookup.good.cn}: ${lookup.good.description}`}>
            <Text>
              {`With no data from you, the EU assumes ${num(lookup.default.defaultValue?.value ?? lookup.default.see, 3)} t CO2e per tonne for goods from ${boot.settings.country}, plus a ${Math.round((lookup.default.markup || 0) * 100)}% mark-up. That costs your buyer ${eur(lookup.default.costPerTonneEur, 2)} per tonne in ${boot.settings.year}.`}
            </Text>
            {lookup.makesMetal ? <Text>This good is made by melting or smelting metal. This version shows the EU default value for it, but calculates actual numbers only for goods made from bought metal.</Text> : null}
          </SectionMessage>
        ) : null}
        <Card>
          <Stack space="space.100">
            <Text weight="medium">Do not know the code? Search by words.</Text>
            <Row>
              <Textfield value={query} onChange={(e) => setQuery(e.target.value)} placeholder="bolts, wire rod, aluminium bars" aria-labelledby="search" />
              <Button onClick={search}>Search</Button>
            </Row>
            {found && found.length === 0 ? <HelperMessage>Nothing found. Try another word, or ask your customs agent for the code.</HelperMessage> : null}
            {(found || []).slice(0, 8).map((g) => (
              <Row key={g.cn}>
                <Button spacing="compact" onClick={() => { setLookup(null); set('cn')(g.cn); }}>{`Use ${g.cn}`}</Button>
                <Text>{g.description}</Text>
              </Row>
            ))}
          </Stack>
        </Card>

        <Heading size="xsmall">Metal that goes into one tonne of this product</Heading>
        <Text color="color.text.subtle">List what you buy to make it. For cement, fertilisers, hydrogen, ingots, billets and slabs, leave this as it is: the EU default value is used. The tonnes should add up to a little more than 1, because some metal is lost as scrap.</Text>
        {form.inputs.map((input, i) => (
          <Card key={i}>
            <Stack space="space.100">
              <Row>
                <Field id={`inName${i}`} label="Material">
                  <Textfield id={`inName${i}`} value={input.name} onChange={(e) => setInput(i, 'name')(e.target.value)} placeholder="Wire rod" />
                </Field>
                <Field id={`inSource${i}`} label="Where it comes from">
                  <Select inputId={`inSource${i}`} options={SOURCES} value={option(SOURCES, input.source)} onChange={(o) => setInput(i, 'source')(o ? o.value : 'supplier')} />
                </Field>
                <Field id={`inRatio${i}`} label="Tonnes used per tonne of product">
                  <Textfield id={`inRatio${i}`} value={input.tonnesPerTonne} onChange={(e) => setInput(i, 'tonnesPerTonne')(e.target.value)} placeholder="1.05" />
                </Field>
              </Row>
              {input.source === 'supplier' ? (
                <Row>
                  <Field id={`inSupplier${i}`} label="Supplier" help={suppliers.length ? null : 'Add the supplier on the Suppliers tab first.'}>
                    <Select inputId={`inSupplier${i}`} options={suppliers} value={option(suppliers, input.supplierId)} onChange={(o) => setInput(i, 'supplierId')(o ? o.value : '')} placeholder="Choose a supplier" />
                  </Field>
                  <Field id={`inCn${i}`} label="CN code of the material" help="Often 4 digits are enough. Example: 7213 for wire rod.">
                    <Textfield id={`inCn${i}`} value={input.cn} onChange={(e) => setInput(i, 'cn')(e.target.value)} placeholder="7213" />
                  </Field>
                </Row>
              ) : (
                <HelperMessage>{input.source === 'scrap' ? 'Scrap is not a CBAM good, so it counts as zero.' : 'Metal made in the EU already paid the EU carbon price, so it counts as zero.'}</HelperMessage>
              )}
              {form.inputs.length > 1 ? <Button spacing="compact" appearance="subtle" onClick={() => setForm((f) => ({ ...f, inputs: f.inputs.filter((_, j) => j !== i) }))}>Remove this material</Button> : null}
            </Stack>
          </Card>
        ))}
        <Row>
          <Button onClick={() => setForm((f) => ({ ...f, inputs: [...f.inputs, newInput()] }))}>Add another material</Button>
          <Text color="color.text.subtle">{`Total: ${num(total, 3)} tonnes per tonne of product`}</Text>
        </Row>
        <Row>
          <LoadingButton appearance="primary" isLoading={busy} onClick={save}>Save product</LoadingButton>
          <Button onClick={() => { setForm(null); setError(null); }}>Cancel</Button>
        </Row>
      </Stack>
    );
  }

  const rows = boot.products.map((p) => ({
    key: p.id,
    cells: [
      { key: 'name', content: <Text weight="medium">{p.name}</Text> },
      { key: 'cn', content: <Text>{p.cn}</Text> },
      {
        key: 'inputs',
        content: p.actualSupported ? (
          <Text>{p.inputs.map((x) => `${num(x.tonnesPerTonne, 3)} t ${x.name}${x.supplierName ? ` from ${x.supplierName}` : x.source === 'scrap' ? ' (scrap)' : ' (EU-made)'}`).join('; ')}</Text>
        ) : (
          <Lozenge>EU default value only</Lozenge>
        ),
      },
      {
        key: 'actions',
        content: canEdit ? (
          <Row>
            <Button spacing="compact" onClick={() => open(p)}>Edit</Button>
            {confirmId === p.id ? (
              <>
                <Button spacing="compact" appearance="danger" onClick={() => { setConfirmId(null); remove(p.id); }}>Yes, remove</Button>
                <Button spacing="compact" onClick={() => setConfirmId(null)}>Keep</Button>
              </>
            ) : (
              <Button spacing="compact" appearance="subtle" onClick={() => setConfirmId(p.id)}>Remove</Button>
            )}
          </Row>
        ) : null,
      },
    ],
  }));

  return (
    <Stack space="space.200">
      <Row>
        <Heading size="small">Products</Heading>
        {canEdit ? <Button appearance="primary" onClick={() => open(null)}>Add product</Button> : null}
      </Row>
      <Problem error={error} />
      <Warnings items={warnings} />
      {rows.length ? (
        <DynamicTable
          label="Products"
          head={{ cells: [{ key: 'name', content: 'Product' }, { key: 'cn', content: 'CN code' }, { key: 'inputs', content: 'Made from (per tonne)' }, { key: 'actions', content: '' }] }}
          rows={rows}
        />
      ) : (
        <EmptyState header="No products yet" description="Add what you sell to the EU and the metal that goes into it. Add your suppliers first, so you can pick them here." />
      )}
    </Stack>
  );
};
