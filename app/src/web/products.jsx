// What the exporter sells to the EU, and which bought metal goes into each tonne of it.

import React, { useState } from 'react';
import { call } from '../frontend/api.js';
import { eur, num } from '../frontend/format.js';
import { Banner, Button, Card, Chip, Empty, Field, Input, PageHead, Problem, Select, Warnings, clean } from './kit.jsx';

const SOURCES = [
  { label: 'Bought from a supplier', value: 'supplier' },
  { label: 'Scrap', value: 'scrap' },
  { label: 'Made in the EU', value: 'eu' },
];
const newInput = () => ({ name: '', source: 'supplier', supplierId: '', cn: '', tonnesPerTonne: '' });
const where = (x) => (x.supplierName ? ` from ${clean(x.supplierName)}` : x.source === 'scrap' ? ' (scrap)' : ' (EU-made)');

export const Products = ({ boot, reload }) => {
  const [form, setForm] = useState(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [warnings, setWarnings] = useState([]);
  const [lookup, setLookup] = useState(null);
  const [query, setQuery] = useState('');
  const [found, setFound] = useState(null);
  const [looking, setLooking] = useState(null); // 'check' | 'search' while the app is asked
  const [searchError, setSearchError] = useState(null);
  const [confirmId, setConfirmId] = useState(null);
  const [goodNames, setGoodNames] = useState({});
  const canEdit = boot.access.edit;
  const suppliers = boot.suppliers.map((s) => ({ label: `${clean(s.name)} (${s.country})`, value: s.id }));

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
  const nameOptions = async (options) => {
    const unnamed = options.slice(0, 12).filter((o) => !o.description && !o.routeLabel);
    const names = await Promise.all(unnamed.map(async (o) => {
      const r = await call('searchGoods', { query: o.cn });
      return [o.cn, r.ok ? r.value[0]?.description : ''];
    }));
    setGoodNames(Object.fromEntries(names));
  };
  const check = async () => {
    setError(null);
    setLooking('check');
    const r = await call('lookupGood', { cn: form.cn });
    setLooking(null);
    if (!r.ok) {
      setLookup(null);
      setError(r.error);
      return nameOptions(r.error.options || []);
    }
    return setLookup(r.value);
  };
  const search = async () => {
    setLooking('search');
    setSearchError(null);
    const r = await call('searchGoods', { query });
    setLooking(null);
    setFound(r.ok ? r.value : null);
    if (!r.ok) setSearchError(r.error);
  };
  const save = async () => {
    setBusy(true);
    setError(null);
    const r = await call('saveProduct', form);
    if (!r.ok) {
      setBusy(false);
      return setError(r.error);
    }
    setWarnings(r.warnings || []);
    await reload();
    setBusy(false);
    return setForm(null);
  };
  const remove = async (id) => {
    setError(null);
    setBusy(true);
    const r = await call('deleteProduct', { id });
    if (r.ok) await reload();
    else setError(r.error);
    setBusy(false);
    setConfirmId(null);
  };
  const use = (cn, line) => {
    setLookup(null);
    setError(null);
    if (line === undefined) set('cn')(cn);
    else setInput(line, 'cn')(cn);
  };

  if (form) {
    const total = form.inputs.reduce((sum, x) => sum + (Number(String(x.tonnesPerTonne).replace(',', '.')) || 0), 0);
    return (
      <div className="stack">
        <PageHead title={form.id ? 'Edit product' : 'Add a product'} />
        <Problem error={error} />
        {error && Array.isArray(error.options) && error.options.length ? (
          <Card title={error.line === undefined ? 'Pick the code for your product' : `Pick the code for material ${error.line + 1}`}>
            <ul className="pick">
              {error.options.slice(0, 12).map((o) => (
                <li key={o.cn}>
                  <Button small onClick={() => use(o.cn, error.line)}>{`Use ${o.cn}`}</Button>
                  <span>{o.description || o.routeLabel || goodNames[o.cn] || ''}</span>
                </li>
              ))}
            </ul>
          </Card>
        ) : null}
        <Card title="1. The product you sell">
          <div className="form">
            <Field id="prdName" label="Product name" error={error?.field === 'name' ? error.message : null}>
              <Input id="prdName" value={form.name} onChange={set('name')} placeholder="For example Hex bolts M12" />
            </Field>
            <Field id="prdCn" label="EU CN code (8 digits)" hint="The first 6 digits match your export invoice; the last 2 can differ in the EU. Example: 7318 15 88">
              <Input
                id="prdCn"
                value={form.cn}
                onChange={(v) => {
                  setLookup(null);
                  set('cn')(v);
                }}
                placeholder="7318 15 88"
                inputMode="numeric"
              />
            </Field>
          </div>
          <div className="actions">
            <Button busy={looking === 'check'} onClick={check}>What does the EU assume?</Button>
          </div>
          {lookup ? (
            <Banner tone="info" title={`CN ${lookup.good.cn}: ${lookup.good.description}`}>
              <p>{`With no data from you, the EU assumes ${num(lookup.default.defaultValue?.value ?? lookup.default.see, 3)} t CO2e per tonne for goods from ${boot.settings.country}, plus a ${Math.round((lookup.default.markup || 0) * 100)}% mark-up. That costs your buyer ${eur(lookup.default.costPerTonneEur, 2)} per tonne in ${boot.settings.year}.`}</p>
              {lookup.makesMetal ? <p>This good is made by melting or smelting metal. This version shows the EU default for it, and calculates real numbers only for goods made from bought metal.</p> : null}
            </Banner>
          ) : null}
          <div className="search">
            <label htmlFor="search">Do not know the code? Search by words</label>
            <div className="copyline">
              <Input id="search" value={query} onChange={setQuery} placeholder="bolts, wire rod, aluminium bars" onKeyDown={(e) => e.key === 'Enter' && search()} />
              <Button busy={looking === 'search'} onClick={search}>Search</Button>
            </div>
            <Problem error={searchError} />
            {found && found.length === 0 ? <p className="hint">Nothing found. Try another word, or ask your customs agent for the code.</p> : null}
            {found && found.length ? (
              <ul className="pick">
                {found.slice(0, 8).map((g) => (
                  <li key={g.cn}>
                    <Button small onClick={() => use(g.cn)}>{`Use ${g.cn}`}</Button>
                    <span>{g.description}</span>
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </Card>

        <Card title="2. Metal that goes into one tonne of it" sub="What you buy to make it. The tonnes usually add up to a little more than 1, because some is lost as scrap.">
          <p className="hint">For cement, fertilisers, hydrogen, ingots, billets and slabs, leave this as it is: the EU default is used.</p>
          {form.inputs.map((input, i) => (
            <div className="line" key={i}>
              <div className="form">
                <Field id={`inName${i}`} label="Material">
                  <Input id={`inName${i}`} value={input.name} onChange={setInput(i, 'name')} placeholder="Wire rod" />
                </Field>
                <Field id={`inSource${i}`} label="Where it comes from">
                  <Select id={`inSource${i}`} options={SOURCES} value={input.source} onChange={setInput(i, 'source')} />
                </Field>
                <Field id={`inRatio${i}`} label="Tonnes used per tonne of product">
                  <Input id={`inRatio${i}`} value={input.tonnesPerTonne} onChange={setInput(i, 'tonnesPerTonne')} placeholder="1.05" inputMode="decimal" />
                </Field>
                {input.source === 'supplier' ? (
                  <>
                    <Field id={`inSupplier${i}`} label="Supplier" hint={suppliers.length ? null : 'Add the supplier on the Suppliers tab first.'}>
                      <Select id={`inSupplier${i}`} options={suppliers} value={input.supplierId} onChange={setInput(i, 'supplierId')} placeholder="Choose a supplier" />
                    </Field>
                    <Field id={`inCn${i}`} label="CN code of the material" hint="Often 4 digits are enough. Example: 7213 for wire rod.">
                      <Input id={`inCn${i}`} value={input.cn} onChange={setInput(i, 'cn')} placeholder="7213" inputMode="numeric" />
                    </Field>
                  </>
                ) : null}
              </div>
              {input.source !== 'supplier' ? <p className="hint">{input.source === 'scrap' ? 'Scrap is not a CBAM good, so it counts as zero.' : 'Metal made in the EU already paid the EU carbon price, so it counts as zero.'}</p> : null}
              {form.inputs.length > 1 ? (
                <Button small kind="subtle" onClick={() => setForm((f) => ({ ...f, inputs: f.inputs.filter((_, j) => j !== i) }))}>
                  Remove this material
                </Button>
              ) : null}
            </div>
          ))}
          <div className="actions">
            <Button small icon="plus" onClick={() => setForm((f) => ({ ...f, inputs: [...f.inputs, newInput()] }))}>
              Add another material
            </Button>
            <span className="muted">{`Total: ${num(total, 3)} tonnes per tonne of product`}</span>
          </div>
        </Card>
        <div className="actions">
          <Button kind="primary" busy={busy} onClick={save}>
            Save product
          </Button>
          <Button
            onClick={() => {
              setForm(null);
              setError(null);
            }}
          >
            Cancel
          </Button>
        </div>
      </div>
    );
  }

  return (
    <div className="stack">
      <PageHead title="Products" sub="What you sell to the EU, and the metal in one tonne of it">
        {canEdit ? (
          <Button kind="primary" icon="plus" onClick={() => open(null)}>
            Add product
          </Button>
        ) : null}
      </PageHead>
      <Problem error={error} />
      <Warnings items={warnings} />
      {boot.products.length ? (
        <div className="grid">
          {boot.products.map((p) => (
            <article className="card item" key={p.id}>
              <div className="req-top">
                <div>
                  <h3>{clean(p.name)}</h3>
                  <p className="muted">{`CN ${p.cn}`}</p>
                </div>
                {p.sample ? <Chip tone="purple">Sample</Chip> : null}
              </div>
              {p.actualSupported ? (
                <ul className="made-of">
                  {p.inputs.map((x) => (
                    <li key={x.id}>
                      <strong>{`${num(x.tonnesPerTonne, 3)} t`}</strong>
                      <span>{`${x.name}${where(x)}`}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <Chip>EU default value only</Chip>
              )}
              {canEdit ? (
                <div className="actions">
                  <Button small onClick={() => open(p)}>
                    Edit
                  </Button>
                  {confirmId === p.id ? (
                    <>
                      <Button
                        small
                        kind="danger"
                        busy={busy}
                        onClick={() => remove(p.id)}
                      >
                        Yes, remove
                      </Button>
                      <Button small onClick={() => setConfirmId(null)}>
                        Keep
                      </Button>
                    </>
                  ) : (
                    <Button small kind="subtle" onClick={() => setConfirmId(p.id)}>
                      Remove
                    </Button>
                  )}
                </div>
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <Card>
          <Empty title="No products yet" text="Add what you sell to the EU and the metal that goes into it. Add your suppliers first, so you can pick them here." />
        </Card>
      )}
    </div>
  );
};
